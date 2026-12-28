// src/app/(app)/analyze/page.tsx
'use client';

import {
  useState,
  useRef,
  useMemo,
  useEffect,
  useSyncExternalStore,
} from 'react';
import { useSession } from 'next-auth/react';
import {
  Play,
  FileCode,
  AlertCircle,
  Wrench,
  CheckCircle2,
  RotateCcw,
  ChevronDown,
  Loader2,
  X,
  ShieldAlert,
  AlertTriangle,
  CornerDownRight,
  Copy,
  Check,
} from 'lucide-react';
import Link from 'next/link';
import { normalizeConfidence, parseRuleName } from '@/lib/scan-utils';
import {
  clearAllAnalyzeStates,
  clearAnalyzeState,
  loadAnalyzeState,
  saveAnalyzeState,
  type AnalyzeLanguageKey,
  type StoredAnalyzeScanResult,
} from '@/lib/analyze-storage';
import SeverityBadge from '@/components/SeverityBadge';
import DiffViewer from '@/components/DiffViewer';

type ScanResult = StoredAnalyzeScanResult;

interface ApiVulnerability {
  lineNumber: number;
  codeSnippet: string;
  label: number;
  labelName: string;
  ruleName?: string | null;
  confidence: number | null;
}

interface AnalyzeDraft {
  ownerKey: string | null;
  selectedLang: AnalyzeLanguageKey;
  code: string;
  scanResults: ScanResult[];
  currentScanId: string | null;
  analyzed: boolean;
}

const LANGUAGES = {
  python: {
    name: 'Python',
    filename: 'snippet.py',
    snippet: `import sqlite3

def get_user(id):
    clean = SQLSanitizer.clean(id)
    query = 'SELECT * FROM users WHERE id=' + clean
    cursor.execute(query)
    return cursor.fetchone()`,
  },
  javascript: {
    name: 'JavaScript',
    filename: 'handler.js',
    snippet: `const express = require('express');
const app = express();
const db = require('./db');

app.get('/search', (req, res) => {
    const query = req.query.q;
    const sql = "SELECT * FROM items WHERE name = '" + query + "'";
    db.query(sql, (err, result) => {
        if (err) throw err;
        res.send(result);
    });
});`,
  },
};

const SYNTAX_KEYWORDS = new Set([
  'import', 'from', 'def', 'async', 'await', 'return', 'class', 'try', 'except',
  'const', 'let', 'var', 'function', 'if', 'else', 'for', 'while', 'throw', 'export',
]);

type LanguageKey = AnalyzeLanguageKey;

const subscribeNoop = () => () => {};
const EDITOR_LINE_HEIGHT_PX = 21;

export default function AnalyzePage() {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const { data: session, status } = useSession();
  const userKey =
    isClient && status === 'authenticated'
      ? session?.user?.id || session?.user?.email || null
      : null;

  const [storageRevision, setStorageRevision] = useState(0);
  const [localDraft, setLocalDraft] = useState<AnalyzeDraft | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);

  const [showFix, setShowFix] = useState(false);
  const [fixViewMode, setFixViewMode] = useState<'diff' | 'raw'>('diff');
  const [isFixing, setIsFixing] = useState(false);
  const [fixError, setFixError] = useState<string | null>(null);
  const [fixedCode, setFixedCode] = useState('');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isClient) return;
    if (status === 'unauthenticated') {
      clearAllAnalyzeStates();
    } else if (status === 'authenticated' && userKey) {
      clearAllAnalyzeStates(userKey);
    }
  }, [isClient, status, userKey]);

  const storedState = useMemo(() => {
    void storageRevision;
    if (!userKey) return null;
    return loadAnalyzeState(userKey);
  }, [userKey, storageRevision]);

  const activeDraft =
    localDraft && localDraft.ownerKey === userKey ? localDraft : null;

  const selectedLang: LanguageKey =
    activeDraft?.selectedLang ?? storedState?.selectedLang ?? 'python';
  const code: string =
    activeDraft?.code ?? storedState?.code ?? LANGUAGES[selectedLang].snippet;
  const scanResults: ScanResult[] = useMemo(
    () => activeDraft?.scanResults ?? storedState?.scanResults ?? [],
    [activeDraft, storedState]
  );
  const currentScanId: string | null =
    activeDraft !== null
      ? activeDraft.currentScanId
      : (storedState?.currentScanId ?? null);
  const analyzed: boolean =
    activeDraft !== null
      ? activeDraft.analyzed
      : (storedState?.analyzed ?? false);

  const persistDraft = (next: Omit<AnalyzeDraft, 'ownerKey'>) => {
    setLocalDraft({ ownerKey: userKey, ...next });
    if (userKey) {
      saveAnalyzeState({ userId: userKey, ...next });
    }
  };

  const syncEditorScroll = () => {
    if (textAreaRef.current && preRef.current) {
      preRef.current.scrollTop = textAreaRef.current.scrollTop;
      preRef.current.scrollLeft = textAreaRef.current.scrollLeft;
    }
  };

  const jumpToLine = (lineNumber: number) => {
    setSelectedLine(lineNumber);
    const targetTop = Math.max(0, (lineNumber - 3) * EDITOR_LINE_HEIGHT_PX);
    if (textAreaRef.current) {
      textAreaRef.current.scrollTop = targetTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = targetTop;
    }
  };

  const handleCodeChange = (nextCode: string) => {
    if (nextCode === code) return;
    setScanError(null);
    setFixError(null);
    setFixedCode('');
    setShowFix(false);
    setSelectedLine(null);
    persistDraft({
      selectedLang,
      code: nextCode,
      scanResults: [],
      currentScanId: null,
      analyzed: false,
    });
  };

  const handleAnalyze = async () => {
    if (!code.trim()) {
      setScanError('Enter source code before running analysis.');
      return;
    }

    setAnalyzing(true);
    setScanError(null);
    setSelectedLine(null);
    persistDraft({
      selectedLang,
      code,
      scanResults: [],
      currentScanId: null,
      analyzed: false,
    });

    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language: LANGUAGES[selectedLang].name }),
      });

      if (!res.ok) {
        let message = `Scan failed (${res.status})`;
        try {
          const errBody = await res.json();
          if (errBody?.error) message = errBody.error;
        } catch {
          // Keep status fallback when upstream returns plain text.
        }
        setScanError(message);
        return;
      }

      const data = await res.json();

      const nextScanId = typeof data.id === 'string' ? data.id : null;
      const formattedResults: ScanResult[] = Array.isArray(data.vulnerabilities)
        ? (data.vulnerabilities as ApiVulnerability[]).map((v) => {
            const ruleName = v.ruleName ?? parseRuleName(v.labelName);
            return {
              line_number: v.lineNumber,
              code: v.codeSnippet,
              label: v.label,
              label_name: ruleName ? 'VULNERABLE' : v.labelName,
              rule_name: ruleName,
              confidence: normalizeConfidence(v.confidence, v.labelName),
            };
          })
        : [];

      const firstFlaggedLine =
        formattedResults.find((item) => item.label !== 1)?.line_number ?? null;
      setSelectedLine(firstFlaggedLine);

      persistDraft({
        selectedLang,
        code,
        scanResults: formattedResults,
        currentScanId: nextScanId,
        analyzed: true,
      });
    } catch (error) {
      console.error('Scan failed:', error);
      setScanError(
        'Unable to reach the scan service. Ensure the backend is running.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateFix = async () => {
    if (!currentScanId) return;

    setShowFix(true);
    setFixViewMode('diff');
    setIsFixing(true);
    setFixError(null);
    setFixedCode('');

    try {
      const res = await fetch('/api/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          scan_results: scanResults,
          scanId: currentScanId,
        }),
      });

      if (!res.ok) {
        let message = `Fix generation failed (${res.status})`;
        try {
          const errBody = await res.json();
          if (errBody?.error) message = errBody.error;
        } catch {
          // Keep status fallback when upstream returns plain text.
        }
        setFixError(message);
        return;
      }

      const data = await res.json();

      if (data.fixed_code) {
        setFixedCode(data.fixed_code);
      } else {
        setFixError('No remediation was returned by the model.');
      }
    } catch (error) {
      console.error('Fix failed:', error);
      setFixError('Unable to reach the remediation service.');
    } finally {
      setIsFixing(false);
    }
  };

  const resetCode = () => {
    if (userKey) {
      clearAnalyzeState(userKey);
    } else {
      clearAllAnalyzeStates();
    }
    setStorageRevision((rev) => rev + 1);
    setLocalDraft({
      ownerKey: userKey,
      selectedLang,
      code: LANGUAGES[selectedLang].snippet,
      scanResults: [],
      currentScanId: null,
      analyzed: false,
    });
    setScanError(null);
    setFixError(null);
    setFixedCode('');
    setShowFix(false);
    setSelectedLine(null);
  };

  const handleLanguageChange = (lang: LanguageKey) => {
    setIsDropdownOpen(false);
    setScanError(null);
    setFixError(null);
    setFixedCode('');
    setShowFix(false);
    setSelectedLine(null);
    persistDraft({
      selectedLang: lang,
      code: LANGUAGES[lang].snippet,
      scanResults: [],
      currentScanId: null,
      analyzed: false,
    });
  };

  const issues = useMemo(
    () => scanResults.filter((res) => res.label !== 1),
    [scanResults]
  );

  const lineCount = useMemo(() => code.split('\n').length, [code]);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedSnippet(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  };

  const renderedCodeLines = useMemo(
    () =>
      code.split('\n').map((line, i) => {
        const lineNum = i + 1;
        const flaggedIssue = analyzed
          ? scanResults.find((r) => r.line_number === lineNum && r.label !== 1)
          : undefined;
        const isSelected = selectedLine === lineNum;
        const isCritical = flaggedIssue?.label === 0;

        const railClass = !flaggedIssue
          ? isSelected
            ? 'bg-primary'
            : 'bg-transparent'
          : isCritical
            ? 'bg-vulnerable'
            : 'bg-hallucinated';

        const rowClass = !flaggedIssue
          ? isSelected
            ? 'bg-primary/10'
            : ''
          : isSelected
            ? isCritical
              ? 'bg-vulnerable/20'
              : 'bg-hallucinated/20'
            : isCritical
              ? 'bg-vulnerable/10'
              : 'bg-hallucinated/10';

        const trimmed = line.trimStart();
        const isCommentLine =
          trimmed.startsWith('#') || trimmed.startsWith('//');

        return (
          <div
            key={i}
            className={`flex items-stretch w-full min-h-[21px] ${rowClass}`}
          >
            <span className={`w-1 shrink-0 ${railClass}`} aria-hidden="true" />
            <span
              className={`w-[60px] shrink-0 text-right pr-3 select-none flex items-center justify-end gap-1 tabular-nums ${
                isSelected ? 'text-foreground font-semibold' : 'text-secondary'
              }`}
            >
              {flaggedIssue &&
                (isCritical ? (
                  <ShieldAlert
                    className="w-3 h-3 text-vulnerable shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="w-3 h-3 text-hallucinated shrink-0"
                    aria-hidden="true"
                  />
                ))}
              <span>{lineNum}</span>
            </span>
            <span className="whitespace-pre pr-4">
              {isCommentLine ? (
                <span className="text-secondary italic">{line}</span>
              ) : (
                line
                  .match(/(".*?"|'.*?'|`.*?`|\s+|[^\s"'`]+)/g)
                  ?.map((token, j) => {
                    const isString =
                      (token.startsWith('"') && token.endsWith('"') && token.length >= 2) ||
                      (token.startsWith("'") && token.endsWith("'") && token.length >= 2) ||
                      (token.startsWith('`') && token.endsWith('`') && token.length >= 2);
                    const isKeyword =
                      !isString && SYNTAX_KEYWORDS.has(token.trim());
                    const isFunction =
                      !isString && !isKeyword && token.includes('(');
                    return (
                      <span
                        key={j}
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
                  }) || line
              )}
            </span>
          </div>
        );
      }),
    [code, scanResults, analyzed, selectedLine]
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] flex flex-col lg:flex-row overflow-visible lg:overflow-hidden bg-background">
      <h1 className="sr-only">Code security analyzer</h1>

      {/* Left IDE Editor Pane */}
      <div className="flex-1 flex flex-col bg-surface-code h-[400px] sm:h-[460px] lg:h-auto lg:min-h-[420px] min-w-0">
        <div className="min-h-12 bg-card border-b border-card-border px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
            </span>
            <FileCode className="w-4 h-4 text-secondary hidden sm:inline shrink-0" aria-hidden="true" />

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                aria-haspopup="menu"
                aria-expanded={isDropdownOpen}
                className="flex items-center gap-1.5 px-3 py-1 rounded-full border border-card-border bg-background text-sm font-medium text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
              >
                {LANGUAGES[selectedLang].name}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-secondary transition-transform ${
                    isDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isDropdownOpen && (
                <div
                  role="menu"
                  className="surface-overlay absolute top-full left-0 mt-1.5 w-44 bg-card border border-card-border-strong rounded-xl overflow-hidden z-50 py-1"
                >
                  {(Object.keys(LANGUAGES) as LanguageKey[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      role="menuitem"
                      onClick={() => handleLanguageChange(lang)}
                      className={`w-full px-3 py-1.5 text-left text-sm hover:bg-card-elevated transition-colors ${
                        selectedLang === lang
                          ? 'text-primary font-medium'
                          : 'text-foreground'
                      }`}
                    >
                      {LANGUAGES[lang].name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <span className="hidden sm:inline font-mono text-xs text-secondary">
              {LANGUAGES[selectedLang].filename}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleCopySnippet}
              aria-label="Copy source code"
              title="Copy source code"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-card-border bg-background text-xs text-secondary hover:text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
            >
              {copiedSnippet ? (
                <Check className="w-3.5 h-3.5 text-safe" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {copiedSnippet ? 'Copied' : 'Copy'}
              </span>
            </button>
            <button
              type="button"
              onClick={resetCode}
              aria-label="Reset code snippet"
              title="Reset snippet and clear saved scan state"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-card-border bg-background text-xs text-secondary hover:text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              title="Analyze code (Ctrl+Enter)"
              className="btn-primary px-4 py-1.5 bg-primary text-primary-foreground rounded-full text-sm font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity whitespace-nowrap"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  Analyze code
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex-1 relative overflow-hidden min-h-[300px]">
          <textarea
            ref={textAreaRef}
            value={code}
            onChange={(e) => handleCodeChange(e.target.value)}
            onScroll={syncEditorScroll}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !analyzing) {
                e.preventDefault();
                void handleAnalyze();
              }
            }}
            wrap="off"
            spellCheck={false}
            aria-label="Source code editor"
            className="absolute inset-0 w-full h-full py-4 pr-4 pl-16 bg-transparent text-transparent caret-foreground font-mono text-[13px] leading-[21px] resize-none whitespace-pre overflow-auto focus:outline-none z-10"
          />
          <pre
            ref={preRef}
            aria-hidden="true"
            className="absolute inset-0 py-4 px-0 font-mono text-[13px] leading-[21px] pointer-events-none overflow-auto"
          >
            <code className="block w-full min-w-max">{renderedCodeLines}</code>
          </pre>
        </div>

        <div className="h-7 px-3 bg-card border-t border-card-border flex items-center justify-between gap-3 text-[11px] font-mono text-secondary shrink-0">
          <div className="flex items-center gap-3 min-w-0 truncate tabular-nums">
            <span>{LANGUAGES[selectedLang].name}</span>
            <span aria-hidden="true">·</span>
            <span>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{code.length} chars</span>
          </div>
          <span className="truncate tabular-nums">
            {selectedLine
              ? `Line ${selectedLine}`
              : 'Ctrl+Enter to analyze'}
          </span>
        </div>
      </div>

      {/* Right Findings Inspector Pane */}
      <aside
        aria-label="Review findings"
        className="w-full lg:w-[440px] flex flex-col bg-card border-t lg:border-t-0 lg:border-l border-card-border min-h-[280px] lg:h-auto overflow-hidden min-w-0"
      >
        <div className="h-12 border-b border-card-border px-4 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              Review findings
            </h2>
            {analyzed && !scanError && (
              <span className="px-2.5 py-0.5 rounded-full bg-surface-code border border-card-border font-mono text-xs text-secondary tabular-nums">
                {issues.length}
              </span>
            )}
          </div>
          {analyzed && currentScanId && (
            <Link
              href={`/reports?scanId=${currentScanId}`}
              className="text-xs font-medium text-primary hover:underline"
            >
              Open full report
            </Link>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col">
          {!analyzed && !analyzing && !scanError && (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 border border-dashed border-card-border rounded-xl bg-background/50">
              <p className="text-sm font-medium text-foreground">
                Ready for review
              </p>
              <p className="mt-1 text-xs text-secondary max-w-xs">
                Click Analyze code to check Python or JavaScript lines against deterministic security rules and GraphCodeBERT.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-2">
              <Loader2
                className="w-5 h-5 animate-spin text-primary"
                aria-hidden="true"
              />
              <p className="text-sm text-secondary">
                Running rules and classifier...
              </p>
            </div>
          )}

          {!analyzing && scanError && (
            <div className="flex-1 flex items-center justify-center">
              <div
                role="alert"
                className="p-4 border border-vulnerable/40 bg-vulnerable/10 rounded-xl space-y-1.5 w-full"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-vulnerable">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Scan failed</span>
                </div>
                <p className="text-xs text-foreground break-words">
                  {scanError}
                </p>
              </div>
            </div>
          )}

          {analyzed && !scanError && (
            <div className="space-y-3">
              {issues.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-secondary pb-1">
                    <span>
                      {issues.filter((i) => Boolean(i.rule_name)).length} deterministic rule{' '}
                      {issues.filter((i) => Boolean(i.rule_name)).length === 1 ? 'match' : 'matches'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {issues.filter((i) => !i.rule_name).length} classifier{' '}
                      {issues.filter((i) => !i.rule_name).length === 1 ? 'flag' : 'flags'}
                    </span>
                  </div>
                  <ul className="space-y-2.5">
                    {issues.map((issue, idx) => {
                      const isSelected = selectedLine === issue.line_number;
                      const isCritical = issue.label === 0;
                      return (
                        <li key={`${issue.line_number}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => jumpToLine(issue.line_number)}
                            aria-pressed={isSelected}
                            className={`w-full text-left border rounded-xl p-3.5 transition-colors border-l-4 ${
                              isCritical
                                ? 'border-l-vulnerable'
                                : 'border-l-hallucinated'
                            } ${
                              isSelected
                                ? 'border-primary bg-card-elevated'
                                : 'border-card-border bg-background hover:border-card-border-strong'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <SeverityBadge
                                severity={issue.label_name}
                                label={issue.label_name}
                              />
                              <span className="inline-flex items-center gap-1 font-mono text-xs text-secondary tabular-nums">
                                <CornerDownRight
                                  className="w-3 h-3"
                                  aria-hidden="true"
                                />
                                Line {issue.line_number}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              {issue.rule_name ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-surface-code border border-card-border font-mono text-xs text-foreground">
                                  Rule: {issue.rule_name}
                                </span>
                              ) : typeof issue.confidence === 'number' &&
                                issue.confidence >= 0 ? (
                                <span className="text-xs text-secondary">
                                  {Math.round(issue.confidence * 100)}% model confidence
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-2 p-2.5 rounded-lg bg-surface-code border border-card-border font-mono text-xs text-foreground whitespace-pre-wrap break-words">
                              {issue.code}
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <div className="p-5 border border-card-border rounded-xl bg-background space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2
                      className="w-4 h-4 text-safe shrink-0"
                      aria-hidden="true"
                    />
                    <SeverityBadge severity="SAFE" label="SAFE" />
                  </div>
                  <p className="text-sm text-secondary">
                    No issues found. This does not guarantee the code is safe.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {analyzed && !scanError && issues.length > 0 && (
          <div className="p-3 sm:p-4 border-t border-card-border bg-card shrink-0">
            <button
              type="button"
              onClick={handleGenerateFix}
              className="btn-primary w-full py-2.5 px-4 bg-primary text-primary-foreground rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <Wrench className="w-4 h-4" aria-hidden="true" />
              Generate secure fix
            </button>
          </div>
        )}
      </aside>

      {/* Proposed Fix Diff Modal */}
      {showFix && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fix-modal-heading"
            className="surface-overlay w-full max-w-3xl bg-card border border-card-border-strong rounded-xl p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex justify-between items-center gap-3 border-b border-card-border pb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <h2
                  id="fix-modal-heading"
                  className="text-base font-semibold text-foreground"
                >
                  Proposed fix diff
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {fixedCode && !fixError && (
                  <div
                    className="inline-flex rounded-full border border-card-border bg-background p-0.5"
                    role="group"
                    aria-label="Fix view mode"
                  >
                    <button
                      type="button"
                      onClick={() => setFixViewMode('diff')}
                      aria-pressed={fixViewMode === 'diff'}
                      className={`px-2.5 py-1 rounded-full text-xs ${
                        fixViewMode === 'diff'
                          ? 'bg-card-elevated text-foreground font-medium'
                          : 'text-secondary hover:text-foreground'
                      }`}
                    >
                      Diff
                    </button>
                    <button
                      type="button"
                      onClick={() => setFixViewMode('raw')}
                      aria-pressed={fixViewMode === 'raw'}
                      className={`px-2.5 py-1 rounded-full text-xs ${
                        fixViewMode === 'raw'
                          ? 'bg-card-elevated text-foreground font-medium'
                          : 'text-secondary hover:text-foreground'
                      }`}
                    >
                      Fixed file
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowFix(false)}
                  aria-label="Close proposed fix modal"
                  className="p-1.5 rounded-lg text-secondary hover:text-foreground hover:bg-card-elevated shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {isFixing ? (
              <div className="p-8 border border-card-border rounded-xl bg-surface-code flex items-center justify-center gap-2.5 text-sm text-secondary">
                <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                Generating and verifying remediation patch...
              </div>
            ) : fixError ? (
              <div
                role="alert"
                className="p-4 border border-vulnerable/40 bg-vulnerable/10 rounded-xl space-y-1 text-sm text-vulnerable"
              >
                <p className="font-semibold">Fix rejected or unavailable</p>
                <p className="text-xs text-foreground">{fixError}</p>
              </div>
            ) : fixViewMode === 'diff' ? (
              <DiffViewer
                originalCode={code}
                fixedCode={fixedCode}
                title={`${LANGUAGES[selectedLang].filename} — proposed patch`}
              />
            ) : (
              <div className="border border-card-border rounded-xl bg-surface-code overflow-hidden">
                <div className="px-3.5 py-2 border-b border-card-border bg-card text-xs font-medium text-secondary">
                  Verified remediated code
                </div>
                <div className="p-4 font-mono text-[13px] leading-[1.6] text-foreground overflow-auto max-h-[340px]">
                  <pre>
                    <code>{fixedCode}</code>
                  </pre>
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowFix(false)}
                className="px-5 py-2 rounded-full border border-card-border bg-background text-sm text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!fixedCode || fixError) return;
                  setShowFix(false);
                  handleCodeChange(fixedCode);
                }}
                disabled={isFixing || Boolean(fixError) || !fixedCode}
                className="btn-primary px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
              >
                Apply fix locally
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
