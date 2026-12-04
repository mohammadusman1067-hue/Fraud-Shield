import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';
import { SCAM_GUIDE_TOPICS, type ScamGuideTopic } from '../data/scamPresets.ts';

interface EducationViewProps {
  onLoadExample: (topic: ScamGuideTopic) => void;
}

const VERIFICATION_HABITS = [
  {
    step: '01. Pause Before Reacting',
    detail:
      'Urgency, account-freeze threats, and countdown timers are engineered to stop you from thinking clearly.',
  },
  {
    step: '02. Switch Channels Independently',
    detail:
      'Close the message and open your bank or payment app directly—or call the number printed on the back of your card.',
  },
  {
    step: '03. Never Share Secrets or Approve Blindly',
    detail:
      'No legitimate support agent needs your OTP, PIN, CVV, or screen-sharing access, and receiving money never requires a PIN.',
  },
  {
    step: '04. Inspect Links From Right to Left',
    detail:
      'Read the domain immediately before the first single "/" to spot brand names disguised inside subdomains.',
  },
];

export function EducationView({ onLoadExample }: EducationViewProps) {
  return (
    <div className="space-y-6">
      {/* Universal Safe Habits */}
      <section
        aria-labelledby="guide-habits-heading"
        className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-blue-400" aria-hidden="true" />
          <h2 id="guide-habits-heading" className="text-lg font-semibold text-slate-100">
            Four Habits That Block Most Payment Scams
          </h2>
        </div>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {VERIFICATION_HABITS.map((habit) => (
            <div key={habit.step} className="border-t border-navy-700/70 pt-3.5">
              <h3 className="text-sm font-semibold text-slate-100">{habit.step}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{habit.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Common Scam Patterns */}
      <section
        aria-labelledby="guide-patterns-heading"
        className="rounded-xl border border-navy-700 bg-navy-900 p-6 sm:p-7"
      >
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-blue-400" aria-hidden="true" />
          <h2 id="guide-patterns-heading" className="text-lg font-semibold text-slate-100">
            Common Digital Payment Scams &amp; Red Flags
          </h2>
        </div>

        <div className="mt-6 divide-y divide-navy-700/70">
          {SCAM_GUIDE_TOPICS.map((topic) => (
            <article key={topic.id} className="py-6 first:pt-0 last:pb-0">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs text-slate-400">{topic.channel}</p>
                  <h3 className="mt-1 text-base font-semibold text-slate-100">
                    {topic.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onLoadExample(topic)}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-navy-700 bg-navy-950 px-3.5 py-2 text-xs font-medium text-blue-300 whitespace-nowrap shrink-0 transition-colors hover:border-blue-500/60 hover:text-white"
                >
                  <span>Test Example in Scanner</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-slate-300">
                {topic.summary}
              </p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-200">Warning signs</h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-400">
                    {topic.warningSigns.map((sign) => (
                      <li key={sign}>{sign}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-200">How to verify safely</h4>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    {topic.safeHabit}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
