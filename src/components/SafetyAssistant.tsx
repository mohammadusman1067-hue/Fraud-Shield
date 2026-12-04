import { useEffect, useState, type FormEvent } from 'react';
import { CheckSquare, LifeBuoy, Send, Square } from 'lucide-react';
import type { AssistantMessage, ScanAnalysisResult } from '../shared/types.ts';
import { MAX_ASSISTANT_QUESTION_LENGTH } from '../shared/validation.ts';
import { askSafetyAssistant } from '../services/apiClient.ts';

interface SafetyAssistantProps {
  result: ScanAnalysisResult;
}

const QUICK_QUESTIONS = [
  'What if I already clicked the link?',
  'How do I verify the sender independently?',
  'What if I shared a code or card detail?',
];

export function SafetyAssistant({ result }: SafetyAssistantProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [assistantError, setAssistantError] = useState<string | null>(null);

  useEffect(() => {
    setCheckedSteps({});
    setMessages([]);
    setAssistantError(null);
    setQuestion('');
  }, [result.analyzedAt, result.summary]);

  const completedCount = result.recommendedSteps.filter((step) => checkedSteps[step.id]).length;

  function toggleStep(id: string) {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function submitQuestion(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isAsking) return;

    setAssistantError(null);
    setIsAsking(true);

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');

    try {
      const reply = await askSafetyAssistant({
        question: trimmed,
        scanContext: {
          mode: result.mode,
          riskLevel: result.riskLevel,
          summary: result.summary,
          indicators: result.aiInterpretations.map((item) => item.indicator),
        },
      });

      const assistantMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: `${reply.answer}\n\nSafety reminder: ${reply.safetyReminder}`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setAssistantError(
        err instanceof Error ? err.message : 'Unable to reach the Safety Assistant right now.'
      );
    } finally {
      setIsAsking(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(question);
  }

  return (
    <section
      aria-labelledby="safety-assistant-heading"
      className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <LifeBuoy className="h-5 w-5 text-blue-400" aria-hidden="true" />
          <h3 id="safety-assistant-heading" className="text-base font-semibold text-slate-100">
            Safety Assistant &amp; Verification Checklist
          </h3>
        </div>
        <span className="font-mono text-xs text-slate-400 tabular-nums">
          {completedCount} of {result.recommendedSteps.length} completed
        </span>
      </div>

      {/* Verification Checklist */}
      <ul className="mt-5 divide-y divide-navy-700/60">
        {result.recommendedSteps.map((step) => {
          const checked = Boolean(checkedSteps[step.id]);
          return (
            <li key={step.id} className="py-3 first:pt-0 last:pb-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleStep(step.id)}
                className="flex w-full items-start gap-3 text-left transition-colors hover:text-white"
              >
                {checked ? (
                  <CheckSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <span
                    className={`block text-sm font-medium ${
                      checked ? 'text-slate-400 line-through' : 'text-slate-100'
                    }`}
                  >
                    {step.action}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-400">
                    {step.rationale}
                  </span>
                </div>
              </button>
            </li>
          );
        })}
      </ul>

      {/* Interactive Follow-Up Q&A */}
      <div className="mt-6 border-t border-navy-700/80 pt-5">
        <h4 className="text-sm font-semibold text-slate-200">
          Ask a Safe Follow-Up Question
        </h4>
        <p className="mt-1 text-xs text-slate-400">
          Never enter passwords, PINs, or account numbers here. Ask how to verify or respond safely.
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((promptText) => (
            <button
              key={promptText}
              type="button"
              disabled={isAsking}
              onClick={() => void submitQuestion(promptText)}
              className="rounded-md border border-navy-700 bg-navy-950 px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:border-blue-500/50 hover:text-white disabled:opacity-50"
            >
              {promptText}
            </button>
          ))}
        </div>

        {messages.length > 0 && (
          <div
            aria-live="polite"
            className="mt-4 space-y-3 border-t border-navy-700/60 pt-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-navy-800 text-slate-200'
                    : 'border border-navy-700 bg-navy-950 text-slate-200'
                }`}
              >
                <span className="block text-xs font-semibold text-slate-400">
                  {msg.role === 'user' ? 'You' : 'Safety Assistant'}
                </span>
                <p className="mt-1 whitespace-pre-line">{msg.content}</p>
              </div>
            ))}
          </div>
        )}

        {assistantError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-500/40 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200"
          >
            {assistantError}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="safety-followup-input" className="sr-only">
            Follow-up safety question
          </label>
          <input
            id="safety-followup-input"
            type="text"
            value={question}
            maxLength={MAX_ASSISTANT_QUESTION_LENGTH}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a follow-up question about verifying this request..."
            className="flex-1 rounded-lg border border-navy-700 bg-navy-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isAsking || question.trim().length < 3}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAsking ? 'Checking...' : 'Ask Assistant'}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
