// src/components/SeverityBadge.tsx
import { AlertTriangle, ShieldAlert, ShieldCheck } from 'lucide-react';

interface SeverityBadgeProps {
  severity: string;
  label?: string;
}

export default function SeverityBadge({ severity, label }: SeverityBadgeProps) {
  const upper = severity.toUpperCase();
  const isCritical = upper === 'CRITICAL' || upper === 'VULNERABLE';
  const isWarning =
    upper === 'HIGH' || upper === 'MEDIUM' || upper === 'HALLUCINATED';

  if (isCritical) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-vulnerable/35 bg-vulnerable/10 text-vulnerable font-mono text-[11px] font-medium shrink-0">
        <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{label ?? upper}</span>
      </span>
    );
  }

  if (isWarning) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-hallucinated/35 bg-hallucinated/10 text-hallucinated font-mono text-[11px] font-medium shrink-0">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{label ?? upper}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-safe/35 bg-safe/10 text-safe font-mono text-[11px] font-medium shrink-0">
      <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{label ?? upper}</span>
    </span>
  );
}
