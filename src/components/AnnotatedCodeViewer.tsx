// src/components/AnnotatedCodeViewer.tsx
'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import SeverityBadge from './SeverityBadge';

export interface CodeAnnotation {
  id: string;
  line: number;
  severity: 'CRITICAL' | 'HIGH' | 'VULNERABLE' | 'HALLUCINATED' | string;
  title: string;
  description: string;
  ruleName?: string | null;
  confidence?: number | null;
}

interface AnnotatedCodeViewerProps {
  code: string;
  filename?: string;
  languageLabel?: string;
  annotations: CodeAnnotation[];
  selectedLine?: number | null;
  onSelectLine?: (line: number) => void;
  showInlineAnnotation?: boolean;
  showHeader?: boolean;
  maxHeightClass?: string;
}

const SYNTAX_KEYWORDS = new Set([
  'import', 'from', 'def', 'async', 'await', 'return', 'class', 'try', 'except',
  'const', 'let', 'var', 'function', 'if', 'else', 'for', 'while', 'throw', 'export',
]);

function renderHighlightedTokens(line: string) {
  const trimmedLine = line.trimStart();
  if (trimmedLine.startsWith('#') || trimmedLine.startsWith('//')) {
    return <span className="text-secondary italic">{line}</span>;
  }

  const tokens = line.match(/(".*?"|'.*?'|`.*?`|\s+|[^\s"'`]+)/g);
  if (!tokens) return line;

  return tokens.map((token, idx) => {
    const isString =
      (token.startsWith('"') && token.endsWith('"') && token.length >= 2) ||
      (token.startsWith("'") && token.endsWith("'") && token.length >= 2) ||
      (token.startsWith('`') && token.endsWith('`') && token.length >= 2);
    const trimmed = token.trim();
    const isKeyword = !isString && SYNTAX_KEYWORDS.has(trimmed);
    const isFunction = !isString && !isKeyword && trimmed.includes('(');
    return (
      <span
        key={idx}
        className={
          isString
            ? 'text-safe'
            : isKeyword
              ? 'text-primary font-medium'
              : isFunction
                ? 'text-hallucinated'
                : 'text-foreground'
        }
      >
        {token}
      </span>
    );
  });
}

export default function AnnotatedCodeViewer({
  code,
  filename = 'snippet',
  languageLabel,
  annotations,
  selectedLine = null,
  onSelectLine,
  showInlineAnnotation = true,
  showHeader = true,
  maxHeightClass = 'max-h-[460px]',
}: AnnotatedCodeViewerProps) {
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const lines = code.replace(/\r\n?/g, '\n').split('\n');

  useEffect(() => {
    if (!selectedLine) return;
    const node = lineRefs.current.get(selectedLine);
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedLine]);

  return (
    <div className="border border-card-border rounded-xl bg-surface-code overflow-hidden">
      {showHeader && (
        <div className="px-3.5 py-2.5 bg-card border-b border-card-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
            </span>
            <span className="font-mono text-xs text-foreground truncate">
              {filename}
            </span>
            {languageLabel && (
              <span className="px-2 py-0.5 rounded-full bg-background border border-card-border font-mono text-[11px] text-secondary shrink-0">
                {languageLabel}
              </span>
            )}
          </div>
          <span className="text-xs text-secondary font-mono tabular-nums shrink-0">
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </span>
        </div>
      )}

      <div
        tabIndex={0}
        aria-label={`${filename} source lines`}
        className={`@container overflow-auto ${maxHeightClass} font-mono text-[13px] leading-[1.6] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40`}
      >
        <div className="min-w-full w-max py-2">
          {lines.map((lineText, idx) => {
            const lineNum = idx + 1;
            const matching = annotations.filter((a) => a.line === lineNum);
            const primaryAnn = matching[0];
            const isSelected = selectedLine === lineNum;
            const isCritical =
              primaryAnn &&
              (primaryAnn.severity === 'CRITICAL' ||
                primaryAnn.severity === 'VULNERABLE');

            const railClass = !primaryAnn
              ? 'bg-transparent'
              : isCritical
                ? 'bg-vulnerable'
                : 'bg-hallucinated';

            const rowHighlightClass = !primaryAnn
              ? ''
              : isSelected
                ? isCritical
                  ? 'bg-vulnerable/15'
                  : 'bg-hallucinated/15'
                : isCritical
                  ? 'bg-vulnerable/8 hover:bg-vulnerable/12'
                  : 'bg-hallucinated/8 hover:bg-hallucinated/12';

            return (
              <div
                key={lineNum}
                ref={(el) => {
                  if (el) lineRefs.current.set(lineNum, el);
                  else lineRefs.current.delete(lineNum);
                }}
              >
                <div className={`flex items-stretch ${rowHighlightClass} transition-colors`}>
                  <span
                    className={`w-1 shrink-0 ${railClass}`}
                    aria-hidden="true"
                  />

                  {primaryAnn && onSelectLine ? (
                    <button
                      type="button"
                      onClick={() => onSelectLine(lineNum)}
                      aria-label={`Select finding on line ${lineNum}: ${primaryAnn.title}`}
                      aria-pressed={isSelected}
                      className="w-16 px-2 flex items-center justify-end gap-1.5 text-xs text-secondary hover:text-foreground tabular-nums select-none shrink-0"
                    >
                      {isCritical ? (
                        <ShieldAlert
                          className="w-3.5 h-3.5 text-vulnerable shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-hallucinated shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>{lineNum}</span>
                    </button>
                  ) : (
                    <span className="w-16 px-2 flex items-center justify-end gap-1.5 text-xs text-secondary tabular-nums select-none shrink-0">
                      {primaryAnn &&
                        (isCritical ? (
                          <ShieldAlert
                            className="w-3.5 h-3.5 text-vulnerable shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-hallucinated shrink-0"
                            aria-hidden="true"
                          />
                        ))}
                      <span>{lineNum}</span>
                    </span>
                  )}

                  <pre className="px-3 py-0.5 whitespace-pre flex-1">
                    <code>{renderHighlightedTokens(lineText)}</code>
                  </pre>
                </div>

                {showInlineAnnotation &&
                  matching.length > 0 &&
                  (isSelected || selectedLine === null) && (
                    <div
                      className={`sticky left-0 w-[100cqi] flex items-stretch ${
                        isCritical ? 'bg-vulnerable/5' : 'bg-hallucinated/5'
                      }`}
                    >
                      <span
                        className={`w-1 shrink-0 ${railClass}`}
                        aria-hidden="true"
                      />
                      <div className="ml-4 sm:ml-14 mr-3 my-2 flex-1 min-w-0 rounded-xl border border-card-border bg-card p-3 font-sans space-y-1.5">
                        {matching.map((ann) => (
                          <div key={ann.id} className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <SeverityBadge severity={ann.severity} />
                              <span className="text-xs font-semibold text-foreground">
                                {ann.title}
                              </span>
                              {ann.ruleName ? (
                                <span className="px-2 py-0.5 rounded-full bg-surface-code border border-card-border font-mono text-[11px] text-foreground">
                                  Rule: {ann.ruleName}
                                </span>
                              ) : typeof ann.confidence === 'number' &&
                                ann.confidence >= 0 ? (
                                <span className="text-xs text-secondary">
                                  {Math.round(ann.confidence * 100)}% model confidence
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-secondary leading-relaxed whitespace-normal">
                              {ann.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
