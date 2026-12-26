// src/app/(app)/analyze/page.tsx
'use client';

import { useState, useRef, useMemo, useEffect, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';
import { Play, FileCode, AlertCircle, Sparkles, CheckCircle2, RotateCcw, ChevronDown, Loader2, X } from 'lucide-react';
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
        version: '3.10',
        snippet: `import sqlite3

def get_user(id):
    clean = SQLSanitizer.clean(id)
    query = 'SELECT * FROM users WHERE id=' + clean
    cursor.execute(query)
    return cursor.fetchone()`
    },
    javascript: {
        name: 'JavaScript',
        version: 'Node.js 18',
        snippet: `const express = require('express');\nconst app = express();\nconst db = require('./db');\n\napp.get('/search', (req, res) => {\n    const query = req.query.q;\n    const sql = "SELECT * FROM items WHERE name = '" + query + "'";\n    db.query(sql, (err, result) => {\n        if (err) throw err;\n        res.send(result);\n    });\n});`
    }
};

const SYNTAX_KEYWORDS = new Set([
    'import', 'from', 'def', 'async', 'await', 'return', 'class', 'try', 'except',
    'const', 'let', 'var', 'function', 'if', 'else', 'for', 'while', 'throw', 'export',
]);

type LanguageKey = AnalyzeLanguageKey;

const subscribeNoop = () => () => {};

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

    const [showFix, setShowFix] = useState(false);
    const [isFixing, setIsFixing] = useState(false);
    const [fixError, setFixError] = useState<string | null>(null);
    const [fixedCode, setFixedCode] = useState("");

    const textAreaRef = useRef<HTMLTextAreaElement>(null);
    const preRef = useRef<HTMLPreElement>(null);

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

    const handleCodeChange = (nextCode: string) => {
        if (nextCode === code) return;
        setScanError(null);
        setFixError(null);
        setFixedCode("");
        setShowFix(false);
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
            setScanError("Enter source code before running analysis.");
            return;
        }

        setAnalyzing(true);
        setScanError(null);
        persistDraft({
            selectedLang,
            code,
            scanResults: [],
            currentScanId: null,
            analyzed: false,
        });

        try {
            const res = await fetch('/api/scan', {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, language: LANGUAGES[selectedLang].name })
            });

            if (!res.ok) {
                let message = `Scan failed (${res.status})`;
                try {
                    const errBody = await res.json();
                    if (errBody?.error) message = errBody.error;
                } catch {
                    // Use status fallback when upstream returns plain text.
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

            persistDraft({
                selectedLang,
                code,
                scanResults: formattedResults,
                currentScanId: nextScanId,
                analyzed: true,
            });
        } catch (error) {
            console.error("Scan failed:", error);
            setScanError("Unable to reach the scan service. Ensure the backend is running.");
        } finally {
            setAnalyzing(false);
        }
    };

    const handleGenerateFix = async () => {
        if (!currentScanId) return;

        setShowFix(true);
        setIsFixing(true);
        setFixError(null);
        setFixedCode("");

        try {
            const res = await fetch('/api/fix', {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    code,
                    scan_results: scanResults,
                    scanId: currentScanId
                })
            });

            if (!res.ok) {
                let message = `Fix generation failed (${res.status})`;
                try {
                    const errBody = await res.json();
                    if (errBody?.error) message = errBody.error;
                } catch {
                    // Use status fallback when upstream returns plain text.
                }
                setFixError(message);
                return;
            }

            const data = await res.json();

            if (data.fixed_code) {
                setFixedCode(data.fixed_code);
            } else {
                setFixError("No remediation was returned by the model.");
            }
        } catch (error) {
            console.error("Fix failed:", error);
            setFixError("Unable to reach the remediation service.");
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
        setFixedCode("");
        setShowFix(false);
    };

    const handleLanguageChange = (lang: LanguageKey) => {
        setIsDropdownOpen(false);
        setScanError(null);
        setFixError(null);
        setFixedCode("");
        setShowFix(false);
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

    const renderedCodeLines = useMemo(
        () =>
            code.split('\n').map((line, i) => {
                const lineNum = i + 1;
                const flaggedIssue = scanResults.find(
                    (r) => r.line_number === lineNum && r.label !== 1
                );

                let highlightClass = '';
                if (analyzed && flaggedIssue) {
                    highlightClass =
                        flaggedIssue.label === 0
                            ? 'bg-vulnerable/10 border-l-2 border-vulnerable'
                            : 'bg-hallucinated/10 border-l-2 border-hallucinated';
                }

                return (
                    <div key={i} className={`flex w-full ${highlightClass}`}>
                        <span className="text-secondary w-9 sm:w-12 flex-shrink-0 text-right pr-2 sm:pr-4 select-none">
                            {lineNum}
                        </span>
                        <span className="text-foreground whitespace-pre">
                            {line.match(/(\s+|\S+)/g)?.map((word, j) => {
                                const isKeyword = SYNTAX_KEYWORDS.has(word.trim());
                                const isFunction = word.includes('(');
                                return (
                                    <span
                                        key={j}
                                        className={
                                            isKeyword
                                                ? 'text-primary font-medium'
                                                : isFunction
                                                    ? 'text-hallucinated'
                                                    : 'text-foreground'
                                        }
                                    >
                                        {word}
                                    </span>
                                );
                            }) || line}
                        </span>
                    </div>
                );
            }),
        [code, scanResults, analyzed]
    );

    return (
        <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] flex flex-col lg:flex-row overflow-visible lg:overflow-hidden">
            <h1 className="sr-only">Code security analyzer</h1>

            <div className="flex-1 flex flex-col border-r-0 lg:border-r border-card-border bg-card h-[380px] sm:h-[440px] lg:h-auto lg:min-h-[400px] min-w-0">
                <div className="min-h-14 border-b border-card-border px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <span className="p-1.5 rounded-md bg-background border border-card-border">
                            <FileCode className="w-4 h-4 text-secondary" aria-hidden="true" />
                        </span>
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                aria-haspopup="menu"
                                aria-expanded={isDropdownOpen}
                                className="flex items-center gap-1.5 text-sm text-foreground hover:text-primary transition-colors"
                            >
                                {LANGUAGES[selectedLang].name}
                                <ChevronDown
                                    className={`w-3.5 h-3.5 text-secondary transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
                                    aria-hidden="true"
                                />
                            </button>
                            {isDropdownOpen && (
                                <div
                                    role="menu"
                                    className="absolute top-full left-0 mt-1 w-44 bg-background border border-card-border rounded-md overflow-hidden z-50 py-1"
                                >
                                    {(Object.keys(LANGUAGES) as LanguageKey[]).map((lang) => (
                                        <button
                                            key={lang}
                                            type="button"
                                            role="menuitem"
                                            onClick={() => handleLanguageChange(lang)}
                                            className={`w-full px-3 py-1.5 text-left text-sm hover:bg-card transition-colors ${
                                                selectedLang === lang
                                                    ? 'text-primary'
                                                    : 'text-foreground'
                                            }`}
                                        >
                                            {LANGUAGES[lang].name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                        <button
                            type="button"
                            onClick={resetCode}
                            aria-label="Reset code snippet"
                            className="p-2 text-secondary hover:text-foreground hover:bg-background rounded-md transition-colors"
                        >
                            <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={handleAnalyze}
                            disabled={analyzing}
                            className="px-3 sm:px-4 py-2 bg-primary text-background rounded-md text-sm font-medium flex items-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity whitespace-nowrap"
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

                <div className="flex-1 relative overflow-hidden min-h-[280px]">
                    <textarea
                        ref={textAreaRef}
                        value={code}
                        onChange={(e) => handleCodeChange(e.target.value)}
                        onScroll={syncEditorScroll}
                        wrap="off"
                        spellCheck={false}
                        aria-label="Source code editor"
                        className="absolute inset-0 w-full h-full py-4 sm:py-6 pr-3 sm:pr-6 pl-11 sm:pl-16 bg-transparent text-transparent caret-foreground font-mono text-xs sm:text-sm leading-relaxed resize-none whitespace-pre overflow-auto focus:outline-none z-10"
                    />
                    <pre
                        ref={preRef}
                        aria-hidden="true"
                        className="absolute inset-0 py-4 sm:py-6 pr-3 sm:pr-6 pl-2 sm:pl-4 font-mono text-xs sm:text-sm leading-relaxed pointer-events-none overflow-auto"
                    >
                        <code className="block w-full">
                            {renderedCodeLines}
                        </code>
                    </pre>
                </div>
            </div>

            <div className="w-full lg:w-[420px] flex flex-col bg-background border-t lg:border-t-0 lg:border-l border-card-border min-h-[260px] lg:h-auto overflow-auto min-w-0">
                <div className="h-14 border-b border-card-border px-4 sm:px-6 flex items-center justify-between flex-shrink-0">
                    <h2 className="text-sm font-medium text-foreground">
                        Scan results
                    </h2>
                </div>

                {!analyzed && !analyzing && !scanError && (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                        <p className="text-sm text-secondary">
                            Run a scan to see findings.
                        </p>
                    </div>
                )}

                {analyzing && (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 gap-2">
                        <Loader2 className="w-5 h-5 animate-spin text-secondary" aria-hidden="true" />
                        <p className="text-sm text-secondary">Scanning...</p>
                    </div>
                )}

                {!analyzing && scanError && (
                    <div className="flex-1 p-4 flex items-center justify-center">
                        <div
                            role="alert"
                            className="p-4 text-center border border-vulnerable/30 bg-vulnerable/10 rounded-md space-y-2 w-full"
                        >
                            <AlertCircle
                                className="w-5 h-5 text-vulnerable mx-auto"
                                aria-hidden="true"
                            />
                            <p className="text-sm font-medium text-vulnerable">
                                Scan failed
                            </p>
                            <p className="text-xs text-secondary break-words">
                                {scanError}
                            </p>
                        </div>
                    </div>
                )}

                {analyzed && !scanError && (
                    <div className="flex-1 p-4 space-y-4">
                        {issues.length > 0 ? (
                            <>
                                <ul className="space-y-3">
                                    {issues.map((issue, idx) => (
                                        <li
                                            key={idx}
                                            className={`border rounded-md p-3 ${
                                                issue.label === 0
                                                    ? 'border-vulnerable/30'
                                                    : 'border-hallucinated/30'
                                            }`}
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span
                                                    className={`text-xs font-medium ${
                                                        issue.label === 0
                                                            ? 'text-vulnerable'
                                                            : 'text-hallucinated'
                                                    }`}
                                                >
                                                    {issue.label_name} (line {issue.line_number})
                                                </span>
                                                {issue.rule_name ? (
                                                    <span className="px-1.5 py-0.5 rounded border border-card-border text-xs font-mono text-foreground">
                                                        Rule: {issue.rule_name}
                                                    </span>
                                                ) : typeof issue.confidence === 'number' &&
                                                  issue.confidence >= 0 ? (
                                                    <span className="text-xs text-secondary">
                                                        {Math.round(issue.confidence * 100)}% confidence
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div className="mt-2 p-2 rounded-md bg-background border border-card-border font-mono text-xs text-foreground whitespace-pre-wrap break-words">
                                                {issue.code}
                                            </div>
                                        </li>
                                    ))}
                                </ul>

                                <button
                                    type="button"
                                    onClick={handleGenerateFix}
                                    className="w-full py-2 px-3 bg-primary text-background rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                                >
                                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                                    Generate secure fix
                                </button>

                                {currentScanId && (
                                    <Link
                                        href={`/reports?scanId=${currentScanId}`}
                                        className="w-full inline-flex py-2 px-3 border border-card-border rounded-md text-sm text-foreground justify-center hover:bg-card transition-colors"
                                    >
                                        Open full report
                                    </Link>
                                )}
                            </>
                        ) : (
                            <div className="p-6 text-center border border-card-border rounded-md">
                                <CheckCircle2
                                    className="w-6 h-6 text-secondary mx-auto mb-2"
                                    aria-hidden="true"
                                />
                                <p className="text-sm text-secondary">
                                    No issues found. This does not guarantee the code is safe.
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {showFix && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="fix-modal-heading"
                        className="w-full max-w-2xl bg-background border border-card-border rounded-md p-4 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
                    >
                        <div className="flex justify-between items-center gap-3">
                            <h2
                                id="fix-modal-heading"
                                className="text-base font-medium text-foreground flex gap-2 items-center"
                            >
                                <Sparkles className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                                Proposed fix
                            </h2>
                            <button
                                type="button"
                                onClick={() => setShowFix(false)}
                                aria-label="Close proposed fix modal"
                                className="p-1.5 rounded-md text-secondary hover:text-foreground hover:bg-card shrink-0"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="border border-card-border rounded-md overflow-hidden">
                            <div className="px-3 py-2 border-b border-card-border text-xs font-medium text-secondary">
                                Remediated code
                            </div>
                            <div className="p-3 bg-background font-mono text-sm text-foreground overflow-auto max-h-[240px] sm:max-h-[300px]">
                                {isFixing ? (
                                    <div className="flex items-center gap-2 text-sm text-secondary">
                                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                        Generating fix...
                                    </div>
                                ) : fixError ? (
                                    <div className="text-vulnerable text-sm">
                                        {fixError}
                                    </div>
                                ) : (
                                    <pre><code>{fixedCode}</code></pre>
                                )}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                if (!fixedCode || fixError) return;
                                setShowFix(false);
                                handleCodeChange(fixedCode);
                            }}
                            disabled={isFixing || Boolean(fixError) || !fixedCode}
                            className="w-full py-2 px-3 bg-primary text-background rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                        >
                            Apply fix locally
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}