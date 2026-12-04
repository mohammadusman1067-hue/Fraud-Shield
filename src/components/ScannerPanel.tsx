import type { FormEvent, KeyboardEvent } from 'react';
import { Link2, Lock, MessageSquareWarning, Search, Trash2 } from 'lucide-react';
import type { MessageChannel, ScanMode } from '../shared/types.ts';
import { MAX_MESSAGE_LENGTH, MAX_URL_LENGTH } from '../shared/validation.ts';
import { SCAN_PRESETS, type ScanPreset } from '../data/scamPresets.ts';

interface ScannerPanelProps {
  mode: ScanMode;
  channel: MessageChannel;
  messageInput: string;
  urlInput: string;
  validationError: string | null;
  isScanning: boolean;
  onModeChange: (mode: ScanMode) => void;
  onChannelChange: (channel: MessageChannel) => void;
  onMessageChange: (value: string) => void;
  onUrlChange: (value: string) => void;
  onSelectPreset: (preset: ScanPreset) => void;
  onClearInput: () => void;
  onSubmit: () => void;
}

const CHANNEL_OPTIONS: Array<{ value: MessageChannel; label: string }> = [
  { value: 'sms', label: 'SMS / Text' },
  { value: 'email', label: 'Email' },
  { value: 'payment_request', label: 'Payment Request' },
  { value: 'other', label: 'Other' },
];

export function ScannerPanel({
  mode,
  channel,
  messageInput,
  urlInput,
  validationError,
  isScanning,
  onModeChange,
  onChannelChange,
  onMessageChange,
  onUrlChange,
  onSelectPreset,
  onClearInput,
  onSubmit,
}: ScannerPanelProps) {
  const modePresets = SCAN_PRESETS.filter((p) => p.mode === mode);
  const currentValue = mode === 'message' ? messageInput : urlInput;
  const maxLength = mode === 'message' ? MAX_MESSAGE_LENGTH : MAX_URL_LENGTH;

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isScanning) {
      onSubmit();
    }
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, targetMode: ScanMode) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      onModeChange(targetMode === 'message' ? 'url' : 'message');
    }
  }

  function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !isScanning) {
      e.preventDefault();
      onSubmit();
    }
  }

  return (
    <section
      aria-labelledby="scanner-heading"
      className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="scanner-heading"
            className="text-lg font-semibold tracking-tight text-slate-100"
          >
            Inspect Suspicious Content
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Paste a message or link to review verified structural facts and explainable AI risk indicators.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Scanner mode"
          className="inline-flex self-start rounded-lg border border-navy-700 bg-navy-950 p-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-message"
            aria-selected={mode === 'message'}
            aria-controls="panel-scanner-input"
            onClick={() => onModeChange('message')}
            onKeyDown={(e) => handleTabKeyDown(e, 'message')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
              mode === 'message'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MessageSquareWarning className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Message Scanner</span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-url"
            aria-selected={mode === 'url'}
            aria-controls="panel-scanner-input"
            onClick={() => onModeChange('url')}
            onKeyDown={(e) => handleTabKeyDown(e, 'url')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
              mode === 'url'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>URL Analyser</span>
          </button>
        </div>
      </div>

      <form
        id="panel-scanner-input"
        role="tabpanel"
        aria-labelledby={mode === 'message' ? 'tab-message' : 'tab-url'}
        onSubmit={handleFormSubmit}
        className="mt-6 space-y-5"
      >
        {mode === 'message' ? (
          <>
            <div>
              <span
                id="channel-group-label"
                className="block text-xs font-medium text-slate-300"
              >
                Message source
              </span>
              <div
                role="radiogroup"
                aria-labelledby="channel-group-label"
                className="mt-2 flex flex-wrap gap-2"
              >
                {CHANNEL_OPTIONS.map((opt) => {
                  const active = channel === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onChannelChange(opt.value)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                        active
                          ? 'border-blue-500/70 bg-blue-950/60 text-blue-200'
                          : 'border-navy-700 bg-navy-950 text-slate-400 hover:border-navy-600 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="message-scanner-input"
                  className="text-sm font-medium text-slate-200"
                >
                  Suspicious SMS, email, or payment request
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {messageInput.length.toLocaleString()} / {maxLength.toLocaleString()}
                </span>
              </div>
              <textarea
                id="message-scanner-input"
                rows={6}
                value={messageInput}
                maxLength={maxLength}
                onChange={(e) => onMessageChange(e.target.value)}
                onKeyDown={handleTextareaKeyDown}
                placeholder="Paste the full message text here (avoid pasting your own passwords or full card numbers)..."
                aria-describedby="message-input-help"
                className="mt-2 w-full rounded-lg border border-navy-700 bg-navy-800 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <p id="message-input-help" className="mt-2 text-xs text-slate-400">
                Tip: Press Ctrl + Enter (Cmd + Enter on Mac) to run the scan. Sensitive numbers are redacted before saving to local history.
              </p>
            </div>
          </>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="url-scanner-input"
                className="text-sm font-medium text-slate-200"
              >
                Web link to inspect structurally
              </label>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {urlInput.length.toLocaleString()} / {maxLength.toLocaleString()}
              </span>
            </div>
            <input
              id="url-scanner-input"
              type="text"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              value={urlInput}
              maxLength={maxLength}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="https://example.com/verify-account"
              aria-describedby="url-safety-help"
              className="mt-2 w-full rounded-lg border border-navy-700 bg-navy-800 px-4 py-3 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <p
              id="url-safety-help"
              className="mt-2 flex items-center gap-2 text-xs text-slate-400"
            >
              <Lock className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
              <span>
                Static inspection only: Fraud Shield never opens, fetches, or follows submitted links.
              </span>
            </p>
          </div>
        )}

        {validationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200"
          >
            {validationError}
          </div>
        )}

        <div className="flex flex-col gap-4 border-t border-navy-700/80 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">Try sample:</span>
            {modePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isScanning}
                onClick={() => onSelectPreset(preset)}
                className="rounded-md border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs text-slate-300 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-blue-500/50 hover:text-white disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            {currentValue.trim().length > 0 && (
              <button
                type="button"
                disabled={isScanning}
                onClick={onClearInput}
                className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3.5 py-2.5 text-xs font-medium text-slate-300 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-navy-600 hover:text-white disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}

            <button
              type="submit"
              disabled={isScanning}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isScanning ? 'Analyzing...' : 'Analyze Risk'}</span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
