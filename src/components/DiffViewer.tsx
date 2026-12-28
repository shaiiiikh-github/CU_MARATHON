// src/components/DiffViewer.tsx
'use client';

import { useMemo } from 'react';
import { computeLineDiff } from '@/lib/line-diff';

interface DiffViewerProps {
  originalCode: string;
  fixedCode: string;
  title?: string;
  showHeader?: boolean;
  maxHeightClass?: string;
}

export default function DiffViewer({
  originalCode,
  fixedCode,
  title = 'Patch diff',
  showHeader = true,
  maxHeightClass = 'max-h-[340px]',
}: DiffViewerProps) {
  const diff = useMemo(
    () => computeLineDiff(originalCode, fixedCode),
    [originalCode, fixedCode]
  );

  return (
    <div className="border border-card-border rounded-xl bg-surface-code overflow-hidden">
      {showHeader && (
        <div className="px-3.5 py-2.5 bg-card border-b border-card-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
            </span>
            <span className="text-xs font-semibold text-foreground truncate">{title}</span>
          </div>
          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
            <span className="text-vulnerable">-{diff.removedCount} removed</span>
            <span className="text-safe">+{diff.addedCount} added</span>
          </div>
        </div>
      )}

      <div
        tabIndex={0}
        aria-label={title}
        className={`overflow-auto ${maxHeightClass} font-mono text-[13px] leading-[1.6] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40`}
      >
        <div className="min-w-full w-max py-1">
          {diff.lines.map((line, idx) => {
            const isRemoved = line.type === 'removed';
            const isAdded = line.type === 'added';
            const rowClass = isRemoved
              ? 'bg-vulnerable/10'
              : isAdded
                ? 'bg-safe/10'
                : '';
            const railClass = isRemoved
              ? 'bg-vulnerable'
              : isAdded
                ? 'bg-safe'
                : 'bg-transparent';
            const marker = isRemoved ? '-' : isAdded ? '+' : ' ';
            const markerColor = isRemoved
              ? 'text-vulnerable font-semibold'
              : isAdded
                ? 'text-safe font-semibold'
                : 'text-secondary';

            return (
              <div key={idx} className={`flex items-stretch ${rowClass}`}>
                <span className={`w-1 shrink-0 ${railClass}`} aria-hidden="true" />
                <span className="w-10 px-1.5 text-right text-xs text-secondary tabular-nums select-none shrink-0">
                  {line.oldLine ?? ''}
                </span>
                <span className="w-10 px-1.5 text-right text-xs text-secondary tabular-nums select-none shrink-0 border-r border-card-border">
                  {line.newLine ?? ''}
                </span>
                <span
                  aria-hidden="true"
                  className={`w-6 text-center select-none shrink-0 ${markerColor}`}
                >
                  {marker}
                </span>
                <pre className="pr-4 py-0.5 whitespace-pre text-foreground flex-1">
                  <code>{line.text}</code>
                </pre>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
