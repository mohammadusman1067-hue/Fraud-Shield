import { useCallback, useEffect, useState } from 'react';
import { BookOpen, History, Menu, Plus, Shield, ShieldCheck, X } from 'lucide-react';
import type {
  MessageChannel,
  ScanAnalysisResult,
  ScanHistoryEntry,
  ScanMode,
} from './shared/types.ts';
import { validateMessageInput, validateUrlInput } from './shared/validation.ts';
import { ApiClientError, scanMessage, scanUrl } from './services/apiClient.ts';
import {
  addScanToHistory,
  clearScanHistory,
  createRedactedHistoryEntry,
  loadScanHistory,
  removeScanFromHistory,
} from './services/historyStore.ts';
import type { ScamGuideTopic, ScanPreset } from './data/scamPresets.ts';
import { ScannerPanel } from './components/ScannerPanel.tsx';
import { AnalysisResultView } from './components/AnalysisResultView.tsx';
import { SafetyAssistant } from './components/SafetyAssistant.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { EducationView } from './components/EducationView.tsx';

type ActiveSection = 'scanner' | 'history' | 'guide';

const SECTION_TITLES: Record<ActiveSection, { title: string; subtitle: string }> = {
  scanner: {
    title: 'Scam & URL Scanner',
    subtitle: 'Analyze suspicious messages and web links safely',
  },
  history: {
    title: 'Scan History',
    subtitle: 'Locally stored assessments with automatic PII redaction',
  },
  guide: {
    title: 'Digital Scam Guide',
    subtitle: 'Learn common payment fraud patterns and verification habits',
  },
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('scanner');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [mode, setMode] = useState<ScanMode>('message');
  const [channel, setChannel] = useState<MessageChannel>('sms');
  const [messageInput, setMessageInput] = useState('');
  const [urlInput, setUrlInput] = useState('');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [activeResult, setActiveResult] = useState<ScanAnalysisResult | null>(null);
  const [history, setHistory] = useState<ScanHistoryEntry[]>(() => loadScanHistory());

  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [mobileMenuOpen]);

  const handleNewScan = useCallback(() => {
    setActiveSection('scanner');
    setValidationError(null);
    setApiError(null);
    setActiveResult(null);
    setMessageInput('');
    setUrlInput('');
    setMobileMenuOpen(false);
  }, []);

  const handleModeChange = useCallback((nextMode: ScanMode) => {
    setMode(nextMode);
    setValidationError(null);
    setApiError(null);
  }, []);

  const handleSelectPreset = useCallback((preset: ScanPreset) => {
    setMode(preset.mode);
    setValidationError(null);
    setApiError(null);
    if (preset.mode === 'message') {
      setChannel(preset.channel ?? 'sms');
      setMessageInput(preset.content);
    } else {
      setUrlInput(preset.content);
    }
  }, []);

  const handleClearInput = useCallback(() => {
    setValidationError(null);
    if (mode === 'message') {
      setMessageInput('');
    } else {
      setUrlInput('');
    }
  }, [mode]);

  const runScan = useCallback(async () => {
    setValidationError(null);
    setApiError(null);

    if (mode === 'message') {
      const check = validateMessageInput(messageInput, channel);
      if (!check.ok) {
        setValidationError(check.message);
        return;
      }

      setIsScanning(true);
      try {
        const result = await scanMessage(check.content, check.channel);
        setActiveResult(result);
        const entry = createRedactedHistoryEntry({
          rawInput: check.content,
          channel: check.channel,
          result,
        });
        setHistory((prev) => addScanToHistory(prev, entry));
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Unable to complete the message scan. Please try again.';
        setApiError(msg);
      } finally {
        setIsScanning(false);
      }
    } else {
      const check = validateUrlInput(urlInput);
      if (!check.ok) {
        setValidationError(check.message);
        return;
      }

      setIsScanning(true);
      try {
        const result = await scanUrl(check.url);
        setActiveResult(result);
        const entry = createRedactedHistoryEntry({
          rawInput: check.url,
          result,
        });
        setHistory((prev) => addScanToHistory(prev, entry));
      } catch (err) {
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'Unable to complete the URL inspection. Please try again.';
        setApiError(msg);
      } finally {
        setIsScanning(false);
      }
    }
  }, [channel, messageInput, mode, urlInput]);

  const handleInspectHistoryEntry = useCallback((entry: ScanHistoryEntry) => {
    setMode(entry.mode);
    if (entry.mode === 'message') {
      setChannel(entry.channel ?? 'other');
      setMessageInput(entry.redactedInput);
    } else {
      setUrlInput(entry.redactedInput);
    }
    setValidationError(null);
    setApiError(null);
    setActiveResult(entry.result);
    setActiveSection('scanner');
  }, []);

  const handleDeleteHistoryEntry = useCallback((id: string) => {
    setHistory((prev) => removeScanFromHistory(prev, id));
  }, []);

  const handleClearAllHistory = useCallback(() => {
    setHistory(clearScanHistory());
  }, []);

  const handleLoadGuideExample = useCallback((topic: ScamGuideTopic) => {
    setMode(topic.exampleMode);
    if (topic.exampleMode === 'message') {
      setChannel(topic.exampleChannel ?? 'sms');
      setMessageInput(topic.exampleContent);
    } else {
      setUrlInput(topic.exampleContent);
    }
    setValidationError(null);
    setApiError(null);
    setActiveResult(null);
    setActiveSection('scanner');
  }, []);

  const navItems: Array<{
    id: ActiveSection;
    label: string;
    Icon: typeof Shield;
    count?: number;
  }> = [
    { id: 'scanner', label: 'Scanner', Icon: Shield },
    { id: 'history', label: 'Scan History', Icon: History, count: history.length },
    { id: 'guide', label: 'Scam Guide', Icon: BookOpen },
  ];

  const sectionMeta = SECTION_TITLES[activeSection];

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-navy-700 bg-navy-900 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-navy-700 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-blue-400" aria-hidden="true" />
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Fraud Shield
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map(({ id, label, Icon, count }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setActiveSection(id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? 'bg-blue-600/15 text-white border border-blue-500/30'
                    : 'border border-transparent text-slate-300 hover:bg-navy-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {typeof count === 'number' && (
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-navy-700 px-5 py-4">
          <p className="text-xs leading-relaxed text-slate-400">
            Submitted links are inspected structurally and never opened. Automated checks assist verification and cannot guarantee certainty.
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-navy-700 bg-navy-900/70 px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-navy-700 bg-navy-950 p-2 text-slate-300 hover:text-white lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold text-white sm:text-lg">
                {sectionMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-400 sm:block">
                {sectionMeta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNewScan}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-950 px-3.5 py-2 text-xs font-semibold text-slate-100 whitespace-nowrap shrink-0 transition-colors hover:border-blue-500/60 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            <span>New Scan</span>
          </button>
        </header>

        {/* Main Viewport */}
        <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {activeSection === 'scanner' && (
            <div className="space-y-6">
              <ScannerPanel
                mode={mode}
                channel={channel}
                messageInput={messageInput}
                urlInput={urlInput}
                validationError={validationError}
                isScanning={isScanning}
                onModeChange={handleModeChange}
                onChannelChange={setChannel}
                onMessageChange={(val) => {
                  setMessageInput(val);
                  if (validationError) setValidationError(null);
                }}
                onUrlChange={(val) => {
                  setUrlInput(val);
                  if (validationError) setValidationError(null);
                }}
                onSelectPreset={handleSelectPreset}
                onClearInput={handleClearInput}
                onSubmit={() => void runScan()}
              />

              <AnalysisResultView
                mode={mode}
                result={activeResult}
                isScanning={isScanning}
                error={apiError}
                onRetry={() => void runScan()}
              />

              {activeResult && !isScanning && !apiError && (
                <SafetyAssistant result={activeResult} />
              )}
            </div>
          )}

          {activeSection === 'history' && (
            <HistoryView
              entries={history}
              onInspectEntry={handleInspectHistoryEntry}
              onDeleteEntry={handleDeleteHistoryEntry}
              onClearAll={handleClearAllHistory}
              onGoToScanner={() => setActiveSection('scanner')}
            />
          )}

          {activeSection === 'guide' && (
            <EducationView onLoadExample={handleLoadGuideExample} />
          )}
        </main>
      </div>
    </div>
  );
}
