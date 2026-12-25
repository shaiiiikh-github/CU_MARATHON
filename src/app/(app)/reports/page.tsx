'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Zap,
  ArrowRight,
  Bug,
  Info,
  ChevronDown,
  ChevronUp,
  Loader2,
  Share2,
  Sparkles,
  Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams, useRouter } from 'next/navigation';
import { downloadForensicReport } from '@/lib/export';

interface Finding {
  id: string;
  title: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  description: string;
  file: string;
  line: number;
  unsafeCode: string;
  label?: number;
  labelName?: string;
  ruleName?: string | null;
  confidence?: number | null;
}

interface ReportResponse {
  scan: {
    id: string;
    displayId: string;
    createdAt: string;
    fixedCode?: string | null;
    originalCode?: string;
  };
  findings: Finding[];
}

function ReportsPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const scanId = searchParams.get('scanId');

  const [findings, setFindings] = useState<Finding[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [applyingFix, setApplyingFix] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showToast, setShowToast] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(scanId));
  const [reportDisplayId, setReportDisplayId] = useState('N/A');
  const [scanCreatedAt, setScanCreatedAt] = useState<string | null>(null);
  const [fallbackScanId, setFallbackScanId] = useState<string | null>(null);
  const [sourceCode, setSourceCode] = useState('');
  const [fixedCode, setFixedCode] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resolvedScanId = scanId ?? fallbackScanId;

  const triggerToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setShowToast(msg);
    toastTimerRef.current = setTimeout(() => setShowToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchAndApplyReport = useCallback(async (targetScanId: string) => {
    const res = await fetch(`/api/reports/${targetScanId}`);
    if (!res.ok) {
      throw new Error('Failed to load report');
    }

    const data: ReportResponse = await res.json();
    setFindings(data.findings);
    setExpandedId(data.findings[0]?.id ?? null);
    setReportDisplayId(data.scan.displayId);
    setScanCreatedAt(data.scan.createdAt);
    setSourceCode(data.scan.originalCode ?? '');
    setFixedCode(data.scan.fixedCode ?? null);
  }, []);

  useEffect(() => {
    if (scanId) {
      return;
    }

    let cancelled = false;
    const loadLatestScanId = async () => {
      try {
        const res = await fetch('/api/history');
        if (!res.ok) {
          throw new Error('Failed to load history');
        }

        const data: Array<{ realId: string }> = await res.json();
        const latestScanId = data[0]?.realId;
        if (cancelled) return;

        if (!latestScanId) {
          setIsLoading(false);
          return;
        }

        setFallbackScanId(latestScanId);
        router.replace(`/reports?scanId=${latestScanId}`);
      } catch (error) {
        console.error('REPORT_LATEST_SCAN_RESOLVE_ERROR', error);
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void loadLatestScanId();
    return () => {
      cancelled = true;
    };
  }, [scanId, router]);

  useEffect(() => {
    if (!resolvedScanId) {
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        await fetchAndApplyReport(resolvedScanId);
      } catch (error) {
        console.error('REPORT_LOAD_ERROR', error);
        if (!cancelled) {
          triggerToast('Unable to load report data');
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [resolvedScanId, fetchAndApplyReport, triggerToast]);

  const getSeverityStyles = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-vulnerable/20 text-vulnerable border-vulnerable/30';
      case 'HIGH':
      case 'MEDIUM':
        return 'bg-hallucinated/20 text-hallucinated border-hallucinated/30';
      default:
        return 'bg-safe/20 text-safe border-safe/30';
    }
  };

  const handleGeneratePatch = async () => {
    if (!resolvedScanId) {
      triggerToast('Open a scan report from Dashboard or History first');
      return;
    }

    setApplyingFix(true);
    try {
      const res = await fetch('/api/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scanId: resolvedScanId,
          code: sourceCode,
          scan_results: findings.map((f) => ({
            line_number: f.line,
            code: f.unsafeCode,
            label: f.label ?? (f.severity === 'CRITICAL' ? 0 : 2),
            label_name: f.labelName ?? f.severity,
            rule_name: f.ruleName ?? null,
            confidence:
              typeof f.confidence === 'number' && f.confidence >= 0
                ? f.confidence
                : null,
          })),
        }),
      });

      if (!res.ok) {
        let message = 'Failed to apply security patch';
        try {
          const errData = await res.json();
          if (errData?.error) message = errData.error;
        } catch {
          // Keep default error message when upstream returns non-JSON.
        }
        throw new Error(message);
      }

      await fetchAndApplyReport(resolvedScanId);
      triggerToast('Security patch generated and saved');
    } catch (error) {
      console.error('REPORT_FIX_ERROR', error);
      triggerToast(
        error instanceof Error ? error.message : 'Failed to apply security patch'
      );
    } finally {
      setApplyingFix(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await downloadForensicReport();
      triggerToast('Forensic PDF exported');
    } catch (error) {
      console.error('REPORT_EXPORT_ERROR', error);
      triggerToast('Unable to export PDF report');
    } finally {
      setIsExporting(false);
    }
  };

  const criticalCount = findings.filter((f) => f.severity === 'CRITICAL').length;
  const highCount = findings.filter((f) => f.severity === 'HIGH').length;
  const modelFindings = findings.filter(
    (f) => typeof f.confidence === 'number' && f.confidence >= 0
  );
  const avgConfidence =
    modelFindings.length > 0
      ? `${Math.round(
          (modelFindings.reduce((sum, f) => sum + (f.confidence ?? 0), 0) /
            modelFindings.length) *
            100
        )}%`
      : findings.length > 0
        ? 'Rule-based'
        : 'N/A';

  return (
    <div className="p-4 md:p-8 space-y-6 md:space-y-8 max-w-6xl mx-auto relative">
      <div className="flex flex-col md:flex-row items-start justify-between gap-6 relative z-10">
        <div>
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center gap-2 mb-3 text-primary font-black text-[10px] md:text-xs tracking-[0.2em] uppercase"
          >
            <span>Audit forensic</span> <ArrowRight className="w-3 h-3" />{' '}
            <span>ID: {reportDisplayId}</span>
          </motion.div>
          <h1 className="text-3xl md:text-4xl font-black mb-3 italic">
            Security <span className="gradient-text">Manifest</span>
          </h1>
          <p className="text-secondary text-sm max-w-2xl leading-relaxed">
            {scanCreatedAt
              ? `Scanned on ${new Date(scanCreatedAt).toLocaleString()}. `
              : ''}
            {avgConfidence === 'Rule-based' ? (
              <>
                Detection method:{' '}
                <span className="text-primary font-bold">Deterministic rules</span>.
              </>
            ) : (
              <>
                Average detection confidence:{' '}
                <span className="text-primary font-bold">{avgConfidence}</span>.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                triggerToast('Report link copied to clipboard');
              } catch {
                triggerToast('Unable to copy report link');
              }
            }}
            className="flex-1 md:flex-none px-4 sm:px-6 py-3 glass border border-card-border rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-card hover:border-primary/30 transition-all active:scale-95"
          >
            <Share2 className="w-4 h-4 shrink-0" /> Share
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="flex-1 md:flex-none px-4 sm:px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl text-xs font-black uppercase tracking-widest text-white transition-all shadow-xl shadow-primary/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4 shrink-0" />
            )}
            Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 relative z-10">
        {[
          { label: 'Total Findings', value: findings.length, color: 'foreground' },
          { label: 'Critical', value: criticalCount, color: 'vulnerable' },
          { label: 'High / Hallucinated', value: highCount, color: 'hallucinated' },
          {
            label: 'Patch Status',
            value: fixedCode ? 'Generated' : 'Pending',
            color: fixedCode ? 'safe' : 'foreground',
          },
        ].map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05 }}
            className="glass p-4 sm:p-5 rounded-2xl border border-card-border bg-card/10 group hover:border-primary/20 transition-all"
          >
            <p className="text-[10px] text-secondary uppercase font-black tracking-widest mb-1">
              {stat.label}
            </p>
            <p
              className={`text-2xl sm:text-3xl font-black ${
                stat.color === 'foreground'
                  ? 'text-foreground'
                  : stat.color === 'vulnerable'
                    ? 'text-vulnerable'
                    : stat.color === 'hallucinated'
                      ? 'text-hallucinated'
                      : 'text-safe'
              }`}
            >
              {stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      {resolvedScanId && !isLoading && (
        <div className="glass rounded-2xl border border-card-border p-4 sm:p-6 space-y-6 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black flex items-center gap-2">
                <Zap className="w-5 h-5 text-primary" />
                Scan-Level Remediation
              </h2>
              <p className="text-xs text-secondary">
                Generates a full-snippet patch for this scan via the backend remediation model.
              </p>
            </div>
            {findings.length > 0 && (
              <button
                type="button"
                onClick={handleGeneratePatch}
                disabled={applyingFix}
                className="w-full sm:w-auto px-5 sm:px-6 py-3 rounded-xl text-xs font-black uppercase tracking-widest bg-foreground text-background hover:bg-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {applyingFix ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Patch...
                  </>
                ) : fixedCode ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Regenerate Patch
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Security Patch
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass rounded-xl border border-vulnerable/20 overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-vulnerable/5 border-b border-vulnerable/10 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-vulnerable">
                  Original Code
                </span>
                <span className="text-[10px] font-black text-vulnerable tracking-widest uppercase">
                  Scanned Input
                </span>
              </div>
              <div className="p-4 sm:p-5 bg-[#050812] font-mono text-xs md:text-sm text-gray-300 overflow-x-auto max-h-80">
                <pre>
                  <code>{sourceCode || 'No source code recorded.'}</code>
                </pre>
              </div>
            </div>

            <div className="glass rounded-xl border border-safe/30 overflow-hidden flex flex-col bg-safe/5">
              <div className="px-4 py-3 bg-safe/10 border-b border-safe/20 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-safe">
                  Remediated Code
                </span>
                <span className="text-[10px] font-black text-safe tracking-widest uppercase">
                  {fixedCode ? 'Saved Patch' : 'Not Generated'}
                </span>
              </div>
              <div className="p-4 sm:p-5 bg-[#050812] font-mono text-xs md:text-sm text-blue-300 overflow-x-auto max-h-80">
                <pre>
                  <code>{fixedCode || 'Secure patch not generated yet.'}</code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4 relative z-10">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xl font-black flex items-center gap-3">
            <Bug className="w-6 h-6 text-primary" />
            Line-Level Findings
          </h2>
          <p className="text-[10px] text-secondary font-bold uppercase tracking-widest">
            {findings.length} Issues
          </p>
        </div>

        <AnimatePresence>
          {!resolvedScanId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="glass rounded-2xl border border-card-border p-8 text-center text-secondary"
            >
              Open a report from Dashboard or History to view scan findings.
            </motion.div>
          )}
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="glass rounded-2xl border border-card-border p-8 text-center"
            >
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-3 text-primary" />
              <p className="text-sm text-secondary">Loading forensic findings...</p>
            </motion.div>
          )}
          {!isLoading && resolvedScanId && findings.length === 0 && (
            <div className="glass rounded-2xl border border-safe/30 p-8 text-center text-safe font-bold">
              No vulnerable or hallucinated lines detected in this scan.
            </div>
          )}
          {findings.map((finding) => (
            <div
              key={finding.id}
              className="glass rounded-2xl border border-card-border overflow-hidden transition-all duration-300 hover:shadow-2xl hover:shadow-primary/5"
            >
              <button
                type="button"
                aria-expanded={expandedId === finding.id}
                className="w-full p-4 sm:p-5 flex items-center justify-between cursor-pointer group gap-3 sm:gap-4 text-left"
                onClick={() =>
                  setExpandedId(expandedId === finding.id ? null : finding.id)
                }
              >
                <div className="flex items-start sm:items-center gap-3 sm:gap-5 min-w-0">
                  <div
                    className={`w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl flex items-center justify-center transition-all ${
                      fixedCode
                        ? 'bg-safe/20 text-safe border border-safe/30'
                        : 'bg-card border border-card-border group-hover:border-primary/30'
                    }`}
                  >
                    {fixedCode ? (
                      <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
                    ) : (
                      <AlertCircle
                        className={`w-5 h-5 sm:w-6 sm:h-6 ${
                          finding.severity === 'CRITICAL'
                            ? 'text-vulnerable'
                            : 'text-hallucinated'
                        }`}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-1">
                      <h3 className="font-black text-base sm:text-lg md:text-xl tracking-tight wrap-break-word">
                        {finding.title}
                      </h3>
                      <span
                        className={`px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] font-black border shrink-0 ${getSeverityStyles(
                          finding.severity
                        )} uppercase tracking-widest`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] md:text-xs text-secondary font-bold uppercase tracking-wide wrap-break-word">
                      <span className="text-primary font-black italic">{finding.id}</span>
                      <span className="opacity-30">|</span>
                      <span className="font-mono">
                        {finding.file}:{finding.line}
                      </span>
                      {finding.labelName && (
                        <>
                          <span className="opacity-30">|</span>
                          <span className="font-mono">{finding.labelName}</span>
                        </>
                      )}
                      {finding.ruleName && (
                        <>
                          <span className="opacity-30">|</span>
                          <span className="font-mono text-primary">
                            Rule: {finding.ruleName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-6 shrink-0">
                  {expandedId === finding.id ? (
                    <ChevronUp className="w-6 h-6 text-primary" />
                  ) : (
                    <ChevronDown className="w-6 h-6 text-secondary group-hover:text-foreground transition-colors" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {expandedId === finding.id && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-4 sm:p-6 md:p-8 border-t border-card-border bg-card/5 space-y-6">
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-black text-secondary uppercase tracking-[0.2em] flex items-center gap-2">
                          <Info className="w-4 h-4 text-primary" /> Detection Details
                        </h4>
                        <p className="text-sm md:text-base leading-relaxed text-secondary border-l-2 border-primary/20 pl-6 italic">
                          {finding.description}
                        </p>
                      </div>

                      <div className="glass rounded-xl border border-vulnerable/20 overflow-hidden">
                        <div className="px-4 py-3 bg-vulnerable/5 border-b border-vulnerable/10 flex justify-between items-center">
                          <span className="text-[10px] font-mono font-bold text-vulnerable">
                            Line {finding.line}
                          </span>
                          <span className="text-[10px] font-black text-vulnerable tracking-widest uppercase">
                            Flagged Code
                          </span>
                        </div>
                        <div className="p-5 bg-[#050812] font-mono text-xs md:text-sm text-gray-300 overflow-x-auto">
                          <pre>
                            <code>{finding.unsafeCode}</code>
                          </pre>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 20, x: '-50%' }}
            className="fixed bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto glass px-4 sm:px-8 py-3 sm:py-4 rounded-3xl border border-primary/30 shadow-2xl shadow-primary/20 flex items-center justify-center gap-3 sm:gap-4 z-100"
          >
            <div className="w-2 h-2 rounded-full bg-primary animate-ping"></div>
            <span className="text-xs font-black uppercase tracking-widest text-foreground">
              {showToast}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-secondary">Loading report...</div>
      }
    >
      <ReportsPageContent />
    </Suspense>
  );
}
