import type {
  ApiErrorPayload,
  MessageChannel,
  RiskLevel,
  ScanAnalysisResult,
  ScanMode,
} from '../shared/types.ts';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly retryable: boolean;
  public readonly status: number;

  constructor(message: string, code = 'REQUEST_FAILED', retryable = true, status = 500) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.retryable = retryable;
    this.status = status;
  }
}

const REQUEST_TIMEOUT_MS = 28_000;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      if (!response.ok) {
        throw new ApiClientError(
          `Server returned an unreadable error (${response.status}).`,
          'INVALID_SERVER_RESPONSE',
          true,
          response.status
        );
      }
      throw new ApiClientError(
        'Received an unreadable response from the server.',
        'INVALID_SERVER_RESPONSE',
        true,
        502
      );
    }

    if (!response.ok) {
      const errPayload = data as Partial<ApiErrorPayload> | null;
      const errInfo = errPayload?.error;
      throw new ApiClientError(
        errInfo?.message || `Analysis request failed (${response.status}).`,
        errInfo?.code || 'REQUEST_FAILED',
        errInfo?.retryable ?? response.status >= 500,
        response.status
      );
    }

    return data as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError(
        'The scan timed out while waiting for the analysis service. Please try again.',
        'TIMEOUT',
        true,
        504
      );
    }
    throw new ApiClientError(
      'Unable to reach the Fraud Shield server. Check your connection and retry.',
      'NETWORK_ERROR',
      true,
      0
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export function scanMessage(content: string, channel: MessageChannel): Promise<ScanAnalysisResult> {
  return postJson<ScanAnalysisResult>('/api/analyze/message', { content, channel });
}

export function scanUrl(url: string): Promise<ScanAnalysisResult> {
  return postJson<ScanAnalysisResult>('/api/analyze/url', { url });
}

export function askSafetyAssistant(params: {
  question: string;
  scanContext: {
    mode: ScanMode;
    riskLevel: RiskLevel;
    summary: string;
    indicators: string[];
  };
}): Promise<{ answer: string; safetyReminder: string }> {
  return postJson<{ answer: string; safetyReminder: string }>('/api/assistant', params);
}
