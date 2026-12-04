import { useMemo, useState } from 'react';
import { ArrowUpRight, History, Search, Trash2 } from 'lucide-react';
import type { RiskLevel, ScanHistoryEntry } from '../shared/types.ts';
import { RiskBadge } from './RiskBadge.tsx';

interface HistoryViewProps {
  entries: ScanHistoryEntry[];
  onInspectEntry: (entry: ScanHistoryEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearAll: () => void;
  onGoToScanner: () => void;
}

type RiskFilter = 'all' | RiskLevel;

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistoryView({
  entries,
  onInspectEntry,
  onDeleteEntry,
  onClearAll,
  onGoToScanner,
}: HistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredEntries = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return entries.filter((entry) => {
      if (riskFilter !== 'all' && entry.riskLevel !== riskFilter) {
        return false;
      }
      if (!query) return true;
      return (
        entry.redactedPreview.toLowerCase().includes(query) ||
        entry.result.summary.toLowerCase().includes(query)
      );
    });
  }, [entries, riskFilter, searchTerm]);

  if (entries.length === 0) {
    return (
      <section
        aria-labelledby="history-empty-heading"
        className="rounded-xl border border-navy-700 bg-navy-900 p-8 text-center"
      >
        <History className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
        <h2 id="history-empty-heading" className="mt-4 text-lg font-semibold text-slate-100">
          No Scan History Yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Completed message and URL checks appear here automatically. Personal identifiers such as card numbers, phone numbers, and emails are redacted before saving locally.
        </p>
        <button
          type="button"
          onClick={onGoToScanner}
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-500"
        >
          Run First Scan
        </button>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="history-heading"
      className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="history-heading" className="text-lg font-semibold text-slate-100">
            Local Scan History
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Stored only in your browser with sensitive numbers, emails, and OTPs redacted.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {confirmClear ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded-lg border border-red-500/60 bg-red-950/60 px-3 py-2 text-xs font-semibold text-red-200 whitespace-nowrap hover:bg-red-900/60"
              >
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-slate-300 whitespace-nowrap hover:text-white"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3.5 py-2 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:border-red-500/40 hover:text-red-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <label htmlFor="history-search" className="sr-only">
            Search scan history
          </label>
          <input
            id="history-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by excerpt or summary..."
            className="w-full rounded-lg border border-navy-700 bg-navy-800 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter by risk level"
          className="inline-flex self-start rounded-lg border border-navy-700 bg-navy-950 p-1"
        >
          {(['all', 'high', 'medium', 'low'] as const).map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={riskFilter === level}
              onClick={() => setRiskFilter(level)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                riskFilter === level
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Results List */}
      {filteredEntries.length === 0 ? (
        <div className="mt-6 border-t border-navy-700/80 py-8 text-center text-sm text-slate-400">
          No scans match your current filter.
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-navy-700/70 border-t border-navy-700/80">
          {filteredEntries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-col gap-3 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <RiskBadge level={entry.riskLevel} variant="inline" />
                  <span aria-hidden="true">·</span>
                  <span>{entry.mode === 'url' ? 'URL Analyser' : 'Message Scanner'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {entry.observationCount} checks, {entry.indicatorCount} indicators
                  </span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={entry.timestamp} className="font-mono tabular-nums">
                    {formatShortDate(entry.timestamp)}
                  </time>
                </div>
                <p
                  className={`mt-1.5 truncate text-sm text-slate-100 ${
                    entry.mode === 'url' ? 'font-mono text-xs sm:text-sm' : ''
                  }`}
                >
                  {entry.redactedPreview}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectEntry(entry)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:border-blue-500/60 hover:text-white"
                >
                  <span>Open Report</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete scan from ${formatShortDate(entry.timestamp)}`}
                  onClick={() => onDeleteEntry(entry.id)}
                  className="rounded-lg border border-navy-700 bg-navy-950 p-1.5 text-slate-400 transition-colors hover:border-red-500/40 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
