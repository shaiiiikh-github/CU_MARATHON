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
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-vulnerable/40 bg-vulnerable/10 text-vulnerable text-xs font-medium shrink-0">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? upper}</span>
      </span>
    );
  }

  if (isWarning) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-hallucinated/40 bg-hallucinated/10 text-hallucinated text-xs font-medium shrink-0">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label ?? upper}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-safe/40 bg-safe/10 text-safe text-xs font-medium shrink-0">
      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? upper}</span>
    </span>
  );
}
