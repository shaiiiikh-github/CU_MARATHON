'use client';

import { useState, useRef, useMemo, useEffect, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';
import { Play, FileCode, AlertCircle, Sparkles, CheckCircle2, RotateCcw, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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
                            ? 'bg-red-500/20 border-l-2 border-red-500'
                            : 'bg-yellow-500/20 border-l-2 border-yellow-500';
                }

                return (
                    <div key={i} className={`flex w-full ${highlightClass}`}>
                        <span className="text-gray-600 w-9 sm:w-12 flex-shrink-0 text-right pr-2 sm:pr-4 select-none italic">
                            {lineNum}
                        </span>
                        <span className="text-gray-400 whitespace-pre">
                            {line.match(/(\s+|\S+)/g)?.map((word, j) => {
                                const isKeyword = SYNTAX_KEYWORDS.has(word.trim());
                                const isFunction = word.includes('(');
                                return (
                                    <span
                                        key={j}
                                        className={
                                            isKeyword
                                                ? 'text-purple-400'
                                                : isFunction
                                                    ? 'text-yellow-300'
                                                    : 'text-blue-300'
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
        <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] flex flex-col lg:flex-row overflow-visible lg:overflow-hidden relative">
            <h1 className="sr-only">Code Security Analyzer</h1>
            <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-20">
                <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-primary/20 blur-[120px] rounded-full animate-pulse-glow"></div>
                <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-purple-500/10 blur-[120px] rounded-full animate-pulse-glow" style={{ animationDelay: '2s' }}></div>
            </div>

            <div className="flex-1 flex flex-col border-r-0 lg:border-r border-card-border bg-[#0A0F1E] h-[380px] sm:h-[440px] lg:h-auto lg:min-h-[400px] z-10 min-w-0">
                <div className="min-h-14 glass border-b border-card-border px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-3 flex-shrink-0 relative">
                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="p-1.5 rounded bg-blue-500/10 border border-blue-500/20">
                            <FileCode className="w-4 h-4 text-primary" />
                        </div>
                        <div className="relative">
                            <button onClick={() => setIsDropdownOpen(!isDropdownOpen)} className="flex items-center gap-2 font-medium text-sm hover:text-primary transition-colors focus:outline-none">
                                {LANGUAGES[selectedLang].name}
                                <ChevronDown className={`w-3 h-3 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>
                            <AnimatePresence>
                                {isDropdownOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                                        className="absolute top-full left-0 mt-2 w-48 bg-[#0A0F1E] border border-card-border rounded-xl shadow-2xl overflow-hidden z-50 py-1"
                                    >
                                        {(Object.keys(LANGUAGES) as LanguageKey[]).map((lang) => (
                                            <button key={lang} onClick={() => handleLanguageChange(lang)} className={`w-full px-4 py-2 text-left text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-colors ${selectedLang === lang ? 'text-primary bg-white/5' : 'text-secondary'}`}>
                                                {LANGUAGES[lang].name}
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                        <button
                            type="button"
                            onClick={resetCode}
                            aria-label="Reset code snippet"
                            className="p-2 text-secondary hover:text-foreground hover:bg-card/50 rounded-lg transition-colors"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={handleAnalyze}
                            disabled={analyzing}
                            className="px-3.5 sm:px-5 md:px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs md:text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-50 shadow-lg shadow-primary/20 whitespace-nowrap"
                        >
                            {analyzing ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>Analyzing...</> : <><Play className="w-4 h-4" />Analyze Code</>}
                        </button>
                    </div>
                </div>

                <div className="flex-1 relative overflow-hidden group min-h-[280px]">
                    <textarea
                        ref={textAreaRef}
                        value={code}
                        onChange={(e) => handleCodeChange(e.target.value)}
                        onScroll={syncEditorScroll}
                        wrap="off"
                        spellCheck={false}
                        aria-label="Source code editor"
                        className="absolute inset-0 w-full h-full py-4 sm:py-6 pr-3 sm:pr-6 pl-11 sm:pl-16 bg-transparent text-transparent caret-white font-mono text-xs sm:text-sm leading-relaxed resize-none whitespace-pre overflow-auto focus:outline-none z-10"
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

            <div className="w-full lg:w-[420px] flex flex-col bg-background/80 backdrop-blur-xl border-t lg:border-t-0 lg:border-l border-card-border min-h-[260px] lg:h-auto overflow-auto z-10 min-w-0">
                <div className="h-14 glass border-b border-card-border px-4 sm:px-6 flex items-center justify-between flex-shrink-0">
                    <h2 className="font-bold tracking-tight">AI Audit Results</h2>
                </div>

                <AnimatePresence mode="wait">
                    {!analyzed && !analyzing && !scanError && (
                        <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center space-y-6">
                            <div className="relative w-24 h-24 rounded-3xl glass border border-primary/40 flex items-center justify-center animate-float"><Sparkles className="w-10 h-10 text-primary" /></div>
                            <p className="font-extrabold text-xl text-foreground">Awaiting Analysis</p>
                        </motion.div>
                    )}

                    {analyzing && (
                        <motion.div key="analyzing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 space-y-8">
                            <p className="text-sm font-bold text-primary animate-pulse tracking-widest uppercase">Scanning Neural Patterns</p>
                        </motion.div>
                    )}

                    {!analyzing && scanError && (
                        <motion.div key="scan-error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 p-6 flex items-center justify-center">
                            <div className="p-6 text-center glass rounded-2xl border border-vulnerable/30 bg-vulnerable/5 space-y-3 w-full">
                                <AlertCircle className="w-10 h-10 text-vulnerable mx-auto" />
                                <p className="font-bold text-vulnerable text-sm">Scan Failed</p>
                                <p className="text-xs text-secondary break-words">{scanError}</p>
                            </div>
                        </motion.div>
                    )}

                    {analyzed && !scanError && (
                        <motion.div key="results" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="flex-1 p-4 sm:p-6 space-y-6">
                            {issues.length > 0 ? (
                                <>
                                    {issues.map((issue, idx) => (
                                        <motion.div key={idx} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`glass p-4 sm:p-6 rounded-2xl border ${issue.label === 0 ? 'border-red-500/30 bg-red-500/5' : 'border-yellow-500/30 bg-yellow-500/5'}`}>
                                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                                <span className={`text-[10px] font-black tracking-widest uppercase ${issue.label === 0 ? 'text-red-500' : 'text-yellow-500'}`}>
                                                    {issue.label_name} (Line {issue.line_number})
                                                </span>
                                                {issue.rule_name ? (
                                                    <span className="px-2 py-0.5 rounded-md bg-primary/15 border border-primary/30 text-[10px] font-bold text-primary">
                                                        Rule: {issue.rule_name}
                                                    </span>
                                                ) : typeof issue.confidence === 'number' ? (
                                                    <span className="text-[10px] font-bold text-secondary">
                                                        {Math.round(issue.confidence * 100)}% confidence
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div className="mt-2 p-3 rounded-xl bg-black/20 border border-white/5 font-mono text-xs text-secondary whitespace-pre-wrap wrap-break-word">
                                                {issue.code}
                                            </div>
                                        </motion.div>
                                    ))}

                                    <button onClick={handleGenerateFix} className="w-full py-4 bg-foreground text-background rounded-xl font-bold hover:bg-gray-200 transition-all shadow-xl flex items-center justify-center gap-3">
                                        <Sparkles className="w-5 h-5" /> Generate Secure Fix
                                    </button>
                                    {currentScanId && (
                                        <Link
                                            href={`/reports?scanId=${currentScanId}`}
                                            className="w-full inline-flex py-3 border border-card-border rounded-xl text-xs font-black uppercase tracking-widest justify-center hover:border-primary/30 hover:bg-card/30 transition-all"
                                        >
                                            Open Full Report
                                        </Link>
                                    )}
                                </>
                            ) : (
                                <div className="p-8 text-center glass rounded-2xl border border-safe/30">
                                    <CheckCircle2 className="w-12 h-12 text-safe mx-auto mb-4" />
                                    <p className="font-bold text-safe">No issues found. This does not guarantee the code is safe.</p>
                                </div>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <AnimatePresence>
                {showFix && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-background/80 backdrop-blur-md">
                        <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="w-full max-w-2xl glass rounded-3xl border border-primary/30 p-4 sm:p-8 space-y-5 sm:space-y-8 shadow-2xl max-h-[90dvh] overflow-y-auto">
                            <div className="flex justify-between items-center gap-3">
                                <h2 className="text-lg sm:text-2xl font-black flex gap-2 sm:gap-3 items-center"><Sparkles className="w-5 h-5 sm:w-6 sm:h-6 text-primary shrink-0" /> AI Proposed Fix</h2>
                                <button
                                    type="button"
                                    onClick={() => setShowFix(false)}
                                    aria-label="Close proposed fix modal"
                                    className="text-secondary hover:text-white shrink-0"
                                >
                                    <AlertCircle className="rotate-45" />
                                </button>
                            </div>

                            <div className="glass rounded-xl border border-safe/30 overflow-hidden">
                                <div className="px-4 py-2 border-b border-safe/20 bg-safe/5 text-[10px] font-bold text-safe uppercase tracking-widest">Remediated Code</div>
                                <div className="p-4 sm:p-6 bg-[#0A0F1E] font-mono text-xs sm:text-sm text-blue-300 overflow-auto max-h-[240px] sm:max-h-[300px]">
                                    {isFixing ? (
                                        <div className="flex items-center gap-3 animate-pulse text-secondary"><Sparkles className="w-4 h-4 animate-spin" /> Generating secure logic offline...</div>
                                    ) : fixError ? (
                                        <div className="text-vulnerable text-xs font-semibold">{fixError}</div>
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
                                className="w-full py-4 bg-primary text-white rounded-xl font-bold hover:bg-blue-600 transition-all disabled:opacity-50"
                            >
                                Apply Fix Locally
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}