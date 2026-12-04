import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { RiskLevel, SignalSeverity } from '../shared/types.ts';

interface RiskIndicatorProps {
  level: RiskLevel | SignalSeverity;
  variant?: 'verdict' | 'inline';
}

const RISK_CONFIG: Record<
  RiskLevel,
  {
    label: string;
    shortLabel: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: typeof ShieldCheck;
  }
> = {
  low: {
    label: 'Low Risk',
    shortLabel: 'Low',
    borderClass: 'border-emerald-500/35',
    bgClass: 'bg-emerald-950/50',
    textClass: 'text-emerald-300',
    Icon: ShieldCheck,
  },
  medium: {
    label: 'Medium Risk',
    shortLabel: 'Medium',
    borderClass: 'border-amber-500/35',
    bgClass: 'bg-amber-950/50',
    textClass: 'text-amber-300',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High Risk',
    shortLabel: 'High',
    borderClass: 'border-red-500/40',
    bgClass: 'bg-red-950/50',
    textClass: 'text-red-300',
    Icon: ShieldAlert,
  },
};

export function RiskBadge({ level, variant = 'verdict' }: RiskIndicatorProps) {
  const config = RISK_CONFIG[level];
  const Icon = config.Icon;

  if (variant === 'inline') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${config.textClass}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{config.label}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 ${config.borderClass} ${config.bgClass} ${config.textClass}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
