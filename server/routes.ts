import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type { ApiErrorPayload, RiskLevel, ScanAnalysisResult } from '../src/shared/types.ts';
import {
  validateAssistantQuestion,
  validateMessageInput,
  validateUrlInput,
} from '../src/shared/validation.ts';
import {
  analyzeMessageDeterministically,
  analyzeUrlStructure,
} from '../src/shared/urlAnalyzer.ts';
import {
  analyzeMessageWithGemini,
  analyzeUrlWithGemini,
  askSafetyAssistantWithGemini,
  normalizeGeminiError,
  ServiceError,
} from './geminiService.ts';

export interface RouteDependencies {
  analyzeMessage?: typeof analyzeMessageWithGemini;
  analyzeUrl?: typeof analyzeUrlWithGemini;
  askAssistant?: typeof askSafetyAssistantWithGemini;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);

    if (!existing || now > existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 2000) {
        // Evict expired entries opportunistically
        for (const [entryKey, bucket] of buckets) {
          if (now > bucket.resetAt) buckets.delete(entryKey);
        }
      }
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many scan requests in a short period. Please wait a minute before scanning again.',
          retryable: true,
        },
      };
      res.status(429).json(payload);
      return;
    }

    existing.count += 1;
    next();
  };
}

function sendError(res: Response, err: unknown) {
  const normalized = err instanceof ServiceError ? err : normalizeGeminiError(err);
  const payload: ApiErrorPayload = {
    error: {
      code: normalized.code,
      message: normalized.message,
      retryable: normalized.retryable,
    },
  };
  res.status(normalized.status).json(payload);
}

const VALID_RISK_LEVELS = new Set<RiskLevel>(['low', 'medium', 'high']);

export function createApiRouter(deps: RouteDependencies = {}) {
  const router = express.Router();
  const analyzeMessage = deps.analyzeMessage ?? analyzeMessageWithGemini;
  const analyzeUrl = deps.analyzeUrl ?? analyzeUrlWithGemini;
  const askAssistant = deps.askAssistant ?? askSafetyAssistantWithGemini;

  const limiter = createRateLimiter(30, 60_000);

  router.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'fraud-shield',
      timestamp: new Date().toISOString(),
    });
  });

  router.post('/analyze/message', limiter, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const validation = validateMessageInput(body?.content, body?.channel);
    if (!validation.ok) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'INVALID_INPUT',
          message: validation.message,
          retryable: false,
        },
      };
      res.status(400).json(payload);
      return;
    }

    try {
      const verifiedObservations = analyzeMessageDeterministically(validation.content);
      const result: ScanAnalysisResult = await analyzeMessage({
        content: validation.content,
        channel: validation.channel,
        verifiedObservations,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/analyze/url', limiter, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const validation = validateUrlInput(body?.url);
    if (!validation.ok) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'INVALID_URL',
          message: validation.message,
          retryable: false,
        },
      };
      res.status(400).json(payload);
      return;
    }

    try {
      // Pure static parsing — never fetches or opens the submitted URL
      const { breakdown, observations } = analyzeUrlStructure(validation.url);
      const result: ScanAnalysisResult = await analyzeUrl({
        url: validation.url,
        breakdown,
        verifiedObservations: observations,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/assistant', limiter, async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | undefined;
    const qValidation = validateAssistantQuestion(body?.question);
    if (!qValidation.ok) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'INVALID_INPUT',
          message: qValidation.message,
          retryable: false,
        },
      };
      res.status(400).json(payload);
      return;
    }

    const rawContext = (body?.scanContext ?? {}) as Record<string, unknown>;
    const rawRisk = typeof rawContext.riskLevel === 'string' ? rawContext.riskLevel : 'medium';
    const riskLevel: RiskLevel = VALID_RISK_LEVELS.has(rawRisk as RiskLevel)
      ? (rawRisk as RiskLevel)
      : 'medium';
    const mode = rawContext.mode === 'url' ? 'url' : 'message';
    const summary =
      typeof rawContext.summary === 'string' ? rawContext.summary.slice(0, 500) : 'User scan';
    const indicators = Array.isArray(rawContext.indicators)
      ? rawContext.indicators
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.slice(0, 120))
          .slice(0, 6)
      : [];

    try {
      const reply = await askAssistant({
        question: qValidation.question,
        scanSummary: { mode, riskLevel, summary, indicators },
      });
      res.json(reply);
    } catch (err) {
      sendError(res, err);
    }
  });

  return router;
}
