import { AlertCircle, CheckCircle2, Info, RotateCcw, Shield, Sparkles } from 'lucide-react';
import type { ScanAnalysisResult, ScanMode } from '../shared/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface AnalysisResultViewProps {
  mode: ScanMode;
  result: ScanAnalysisResult | null;
  isScanning: boolean;
  error: string | null;
  onRetry: () => void;
}

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AnalysisResultView({
  mode,
  result,
  isScanning,
  error,
  onRetry,
}: AnalysisResultViewProps) {
  if (isScanning) {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        aria-label="Analyzing submission"
        className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="h-7 w-32 animate-pulse rounded-md bg-navy-800" />
          <div className="h-4 w-40 animate-pulse rounded bg-navy-800" />
        </div>
        <div className="mt-5 space-y-2.5">
          <div className="h-4 w-full animate-pulse rounded bg-navy-800" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-navy-800" />
        </div>
        <div className="mt-6 grid gap-4 border-t border-navy-700/80 pt-6 md:grid-cols-2">
          <div className="h-28 animate-pulse rounded-lg bg-navy-800" />
          <div className="h-28 animate-pulse rounded-lg bg-navy-800" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        aria-live="assertive"
        className="rounded-xl border border-red-500/40 bg-navy-900 p-6 sm:p-7"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Analysis Could Not Be Completed
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-red-200">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-navy-700 bg-navy-950 px-4 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:border-blue-500/60 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Scan</span>
          </button>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section
        aria-label="Scan readiness overview"
        className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
      >
        <div className="flex items-start gap-3.5">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
          <div>
            <h3 className="text-base font-semibold text-slate-100">
              Ready for {mode === 'url' ? 'Static URL Inspection' : 'Message & Payment Inspection'}
            </h3>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">
              Submit content above or pick a sample scenario. Fraud Shield separates deterministic checks—like link syntax, domain spoofing, and credential requests—from AI contextual reasoning, and clearly explains uncertainty rather than guessing.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-live="polite"
      aria-labelledby="result-verdict-heading"
      className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
    >
      {/* Verdict Summary Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <RiskBadge level={result.riskLevel} variant="verdict" />
          <h3 id="result-verdict-heading" className="text-lg font-semibold text-slate-100">
            Assessment Report
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>{result.mode === 'url' ? 'URL Inspection' : 'Message Inspection'}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={result.analyzedAt} className="font-mono tabular-nums">
            {formatTimestamp(result.analyzedAt)}
          </time>
        </div>
      </div>

      <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-200">
        {result.summary}
      </p>

      {/* Uncertainty & Limitations Notice */}
      <div className="mt-5 flex items-start gap-3 rounded-lg border border-navy-700 bg-navy-950/70 px-4 py-3.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
        <div className="text-xs leading-relaxed text-slate-300">
          <span className="font-semibold text-slate-200">Confidence &amp; Uncertainty: </span>
          {result.uncertaintyNote}
        </div>
      </div>

      {/* Static URL Structural Breakdown (Plain Text Only, Never Clickable) */}
      {result.urlBreakdown && (
        <div className="mt-7 border-t border-navy-700/80 pt-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100">
              URL Structural Breakdown
            </h4>
            <span className="text-xs text-slate-400">
              Rendered as non-clickable text for safety
            </span>
          </div>

          <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-400">Protocol</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-200">
                {result.urlBreakdown.protocol}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Destination Hostname</dt>
              <dd className="mt-0.5 break-all font-mono text-xs text-slate-100">
                {result.urlBreakdown.hostname}
                {result.urlBreakdown.port ? `:${result.urlBreakdown.port}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Subdomain Depth</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-200 tabular-nums">
                {result.urlBreakdown.subdomainCount}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-slate-400">Path &amp; Query Summary</dt>
              <dd className="mt-0.5 break-all font-mono text-xs text-slate-300">
                {result.urlBreakdown.pathAndQuerySummary}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Structural Flags</dt>
              <dd className="mt-0.5 font-mono text-xs text-slate-200">
                {[
                  result.urlBreakdown.isIpHost ? 'IP Host' : null,
                  result.urlBreakdown.hasPunycode || result.urlBreakdown.hasNonAsciiHost
                    ? 'IDN/Punycode'
                    : null,
                  result.urlBreakdown.hasUserInfoTrap ? '@ Delimiter' : null,
                  result.urlBreakdown.isShortener ? 'Shortener' : null,
                ]
                  .filter(Boolean)
                  .join(', ') || 'None detected'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Layer 1: Verified Deterministic Observations */}
      <div className="mt-7 border-t border-navy-700/80 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-slate-100">
              Verified Observations
            </h4>
          </div>
          <span className="text-xs text-slate-400">
            Deterministic structural checks · <span className="font-mono tabular-nums">{result.verifiedObservations.length}</span> recorded
          </span>
        </div>

        <ul className="mt-4 divide-y divide-navy-700/60">
          {result.verifiedObservations.map((obs) => (
            <li key={obs.id} className="py-3.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-100">{obs.label}</span>
                <RiskBadge level={obs.severity} variant="inline" />
              </div>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{obs.detail}</p>
              <p className="mt-1.5 font-mono text-xs text-slate-400 break-all">
                Observed trait: <span className="text-slate-200">{obs.evidence}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      {/* Layer 2: AI Indicator Interpretations */}
      <div className="mt-7 border-t border-navy-700/80 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h4 className="text-sm font-semibold text-slate-100">
              AI Interpretations
            </h4>
          </div>
          <span className="text-xs text-slate-400">
            Contextual reasoning · <span className="font-mono tabular-nums">{result.aiInterpretations.length}</span> indicators
          </span>
        </div>

        <ul className="mt-4 divide-y divide-navy-700/60">
          {result.aiInterpretations.map((item) => (
            <li key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {item.indicator}
                  </span>
                  <span className="text-xs text-slate-400">
                    · {item.category}
                  </span>
                </div>
                <RiskBadge level={item.severity} variant="inline" />
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {item.whyItMatters}
              </p>
              <p className="mt-2 font-mono text-xs text-slate-400 break-words">
                Excerpt: <span className="text-slate-200">“{item.evidenceQuote}”</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
