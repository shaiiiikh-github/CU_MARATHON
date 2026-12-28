// src/app/(app)/reports/page.tsx
'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Zap,
  Bug,
  Info,
  ChevronDown,
  ChevronUp,
  Loader2,
  Share2,
  Wrench,
  Download,
} from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import { downloadForensicReport } from '@/lib/export';
import AnnotatedCodeViewer from '@/components/AnnotatedCodeViewer';
import DiffViewer from '@/components/DiffViewer';
import SeverityBadge from '@/components/SeverityBadge';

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
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reportDisplayId, setReportDisplayId] = useState('N/A');
  const [scanCreatedAt, setScanCreatedAt] = useState<string | null>(null);
  const [fallbackScanId, setFallbackScanId] = useState<string | null>(null);
  const [sourceCode, setSourceCode] = useState('');
  const [fixedCode, setFixedCode] = useState<string | null>(null);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [patchViewMode, setPatchViewMode] = useState<'diff' | 'split'>('diff');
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
    const res = await fetch(`/api/reports/${encodeURIComponent(targetScanId)}`);
    if (!res.ok) {
      throw new Error(
        res.status === 404 || res.status === 401 || res.status === 403
          ? 'Report not found or access denied. Shared report links require the scan owner to be signed in.'
          : 'Unable to load report data.'
      );
    }

    const data: ReportResponse = await res.json();
    setLoadError(null);
    setFindings(data.findings);
    setExpandedId(data.findings[0]?.id ?? null);
    setSelectedLine(data.findings[0]?.line ?? null);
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
        if (!cancelled) {
          setFindings([]);
          setExpandedId(null);
          setSelectedLine(null);
          setReportDisplayId('N/A');
          setScanCreatedAt(null);
          setSourceCode('');
          setFixedCode(null);
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Report not found or access denied'
          );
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
    if (!resolvedScanId || loadError) {
      triggerToast('Open a valid scan report before exporting');
      return;
    }
    setIsExporting(true);
    try {
      await downloadForensicReport(resolvedScanId);
      triggerToast('Scan report PDF exported');
    } catch (error) {
      console.error('REPORT_EXPORT_ERROR', error);
      triggerToast('Unable to export PDF report');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSelectLine = (lineNum: number) => {
    setSelectedLine(lineNum);
    const matching = findings.find((f) => f.line === lineNum);
    if (matching) {
      setExpandedId(matching.id);
    }
  };

  const codeAnnotations = findings.map((f) => ({
    id: f.id,
    line: f.line,
    severity: f.severity,
    title: f.title,
    description: f.description,
    ruleName: f.ruleName ?? null,
    confidence: f.confidence ?? null,
  }));

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 space-y-6 max-w-[1400px] mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-card-border pb-5">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            {'// Report · '}
            {reportDisplayId}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
            Scan report
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {scanCreatedAt
              ? `Scanned ${new Date(scanCreatedAt).toLocaleString([], {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}. `
              : ''}
            {avgConfidence === 'Rule-based' ? (
              <>
                Detection method:{' '}
                <span className="text-foreground">deterministic rules</span>.
              </>
            ) : (
              <>
                Average detection confidence:{' '}
                <span className="text-foreground">{avgConfidence}</span>.
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            disabled={!resolvedScanId || Boolean(loadError) || isLoading}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                triggerToast('Report link copied (requires the scan owner to sign in)');
              } catch {
                triggerToast('Unable to copy report link');
              }
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 bg-card border border-card-border text-foreground rounded-full text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <Share2 className="w-4 h-4 text-secondary" aria-hidden="true" />
            Share
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting || !resolvedScanId || Boolean(loadError) || isLoading}
            className="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
          >
            {isExporting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            Export
          </button>
        </div>
      </header>

      {loadError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
        >
          {loadError}
        </div>
      )}

      {!loadError && (
        <section aria-label="Summary">
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                label: 'Total findings',
                value: findings.length.toString(),
                color: 'text-foreground',
              },
              {
                label: 'Critical',
                value: criticalCount.toString(),
                color: criticalCount > 0 ? 'text-vulnerable' : 'text-foreground',
              },
              {
                label: 'High / hallucinated',
                value: highCount.toString(),
                color: highCount > 0 ? 'text-hallucinated' : 'text-foreground',
              },
              {
                label: 'Patch status',
                value: fixedCode ? 'Generated' : 'Pending',
                color: fixedCode ? 'text-safe' : 'text-foreground',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="surface-raised rounded-xl border border-card-border bg-card p-5 flex flex-col justify-between gap-3 hover:border-card-border-strong transition-colors"
              >
                <dt className="text-xs font-medium text-secondary">
                  {stat.label}
                </dt>
                <dd className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${stat.color}`}>
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!loadError && resolvedScanId && !isLoading && sourceCode && (
        <section aria-labelledby="annotated-source-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="annotated-source-heading"
                className="text-sm font-semibold text-foreground"
              >
                Annotated source inspection
              </h2>
              <p className="text-xs text-secondary">
                Select any highlighted line in the margin rail or pick a finding below to inspect rule attribution.
              </p>
            </div>
          </div>

          <AnnotatedCodeViewer
            code={sourceCode}
            filename={findings[0]?.file ?? 'scanned_snippet'}
            annotations={codeAnnotations}
            selectedLine={selectedLine}
            onSelectLine={handleSelectLine}
            showInlineAnnotation={true}
            maxHeightClass="max-h-[420px]"
          />
        </section>
      )}

      {!loadError && resolvedScanId && !isLoading && (
        <section
          className="surface-raised border border-card-border rounded-xl bg-card overflow-hidden"
          aria-labelledby="patch-heading"
        >
          <div className="p-4 sm:px-5 border-b border-card-border bg-card-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="patch-heading"
                  className="text-sm font-semibold text-foreground flex items-center gap-1.5"
                >
                  <Zap className="w-4 h-4 text-primary" aria-hidden="true" />
                  Patch diff &amp; remediation
                </h2>
                {fixedCode && (
                  <SeverityBadge severity="SAFE" label="Patch saved" />
                )}
              </div>
              <p className="text-xs text-secondary">
                Generates a full-snippet patch for this scan via the backend remediation model.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {fixedCode && (
                <div
                  className="inline-flex rounded-full border border-card-border bg-background p-0.5"
                  role="group"
                  aria-label="Patch view mode"
                >
                  <button
                    type="button"
                    onClick={() => setPatchViewMode('diff')}
                    aria-pressed={patchViewMode === 'diff'}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${
                      patchViewMode === 'diff'
                        ? 'bg-card-elevated text-foreground font-medium'
                        : 'text-secondary hover:text-foreground'
                    }`}
                  >
                    Unified diff
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatchViewMode('split')}
                    aria-pressed={patchViewMode === 'split'}
                    className={`px-3 py-1 rounded-full text-xs transition-colors ${
                      patchViewMode === 'split'
                        ? 'bg-card-elevated text-foreground font-medium'
                        : 'text-secondary hover:text-foreground'
                    }`}
                  >
                    Original / Fixed
                  </button>
                </div>
              )}

              {findings.length > 0 && (
                <button
                  type="button"
                  onClick={handleGeneratePatch}
                  disabled={applyingFix}
                  className="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                >
                  {applyingFix ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Generating...
                    </>
                  ) : fixedCode ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      Regenerate patch
                    </>
                  ) : (
                    <>
                      <Wrench className="w-4 h-4" aria-hidden="true" />
                      Generate patch
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="p-4">
            {fixedCode && patchViewMode === 'diff' ? (
              <DiffViewer
                originalCode={sourceCode}
                fixedCode={fixedCode}
                title="Original vs remediated diff"
                maxHeightClass="max-h-[380px]"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-vulnerable/30 rounded-xl overflow-hidden flex flex-col">
                  <div className="px-3.5 py-2 border-b border-card-border bg-background flex justify-between items-center gap-2">
                    <span className="text-xs font-medium text-vulnerable">
                      Original code
                    </span>
                    <span className="text-xs text-secondary">
                      Scanned input
                    </span>
                  </div>
                  <div className="p-3 bg-surface-code font-mono text-[13px] leading-[1.6] overflow-x-auto max-h-80">
                    <pre className={sourceCode ? 'text-foreground' : 'text-secondary'}>
                      <code>{sourceCode || 'No source code recorded.'}</code>
                    </pre>
                  </div>
                </div>

                <div className="border border-safe/30 rounded-xl overflow-hidden flex flex-col">
                  <div className="px-3.5 py-2 border-b border-card-border bg-background flex justify-between items-center gap-2">
                    <span className="text-xs font-medium text-safe">
                      Remediated code
                    </span>
                    <span className="text-xs text-secondary">
                      {fixedCode ? 'Saved patch' : 'Not generated'}
                    </span>
                  </div>
                  <div className="p-3 bg-surface-code font-mono text-[13px] leading-[1.6] overflow-x-auto max-h-80">
                    <pre className={fixedCode ? 'text-foreground' : 'text-secondary'}>
                      <code>{fixedCode || 'Secure patch not generated yet.'}</code>
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="space-y-3" aria-labelledby="findings-heading">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="findings-heading"
            className="text-sm font-semibold text-foreground flex items-center gap-1.5"
          >
            <Bug className="w-4 h-4 text-secondary" aria-hidden="true" />
            Line-level findings
          </h2>
          <p className="font-mono text-xs text-secondary tabular-nums shrink-0">
            {findings.length}{' '}
            {findings.length === 1 ? 'finding' : 'findings'}
          </p>
        </div>

        {!resolvedScanId && (
          <div className="border border-card-border rounded-xl bg-card p-6 text-center text-sm text-secondary">
            Open a report from Dashboard or History to view scan findings.
          </div>
        )}

        {isLoading && (
          <div className="border border-card-border rounded-xl bg-card p-6 text-center">
            <Loader2
              className="w-5 h-5 animate-spin mx-auto mb-2 text-secondary"
              aria-hidden="true"
            />
            <p className="text-sm text-secondary">
              Loading forensic findings...
            </p>
          </div>
        )}

        {!isLoading && !loadError && resolvedScanId && findings.length === 0 && (
          <div className="border border-card-border rounded-xl bg-card p-6 text-center text-sm text-secondary">
            No issues found. This does not guarantee the code is safe.
          </div>
        )}

        {findings.length > 0 && (
          <ul className="surface-raised border border-card-border rounded-xl bg-card divide-y divide-card-border overflow-hidden">
            {findings.map((finding) => {
              const isSelected = selectedLine === finding.line;
              return (
                <li key={finding.id}>
                  <button
                    type="button"
                    aria-expanded={expandedId === finding.id}
                    className={`w-full p-4 flex items-start gap-3 text-left transition-colors border-l-2 ${
                      isSelected
                        ? 'border-l-primary bg-card-elevated'
                        : 'border-l-transparent hover:bg-card-elevated'
                    }`}
                    onClick={() => {
                      setSelectedLine(finding.line);
                      setExpandedId(
                        expandedId === finding.id ? null : finding.id
                      );
                    }}
                  >
                    <span className="mt-0.5 shrink-0">
                      {finding.severity === 'CRITICAL' ? (
                        <AlertCircle
                          className="w-4 h-4 text-vulnerable"
                          aria-hidden="true"
                        />
                      ) : finding.severity === 'HIGH' || finding.severity === 'MEDIUM' ? (
                        <AlertTriangle
                          className="w-4 h-4 text-hallucinated"
                          aria-hidden="true"
                        />
                      ) : (
                        <Info
                          className="w-4 h-4 text-safe"
                          aria-hidden="true"
                        />
                      )}
                    </span>

                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {finding.title}
                        </span>
                        <SeverityBadge
                          severity={finding.severity}
                          label={finding.severity}
                        />
                      </span>

                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-secondary">
                        <span className="font-mono text-foreground">
                          {finding.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {finding.file}:{finding.line}
                        </span>
                        {finding.labelName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{finding.labelName}</span>
                          </>
                        )}
                        {finding.ruleName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="px-2 py-0.5 rounded-full bg-surface-code border border-card-border font-mono text-foreground">
                              Rule: {finding.ruleName}
                            </span>
                          </>
                        )}
                      </span>
                    </span>

                    <span className="shrink-0">
                      {expandedId === finding.id ? (
                        <ChevronUp
                          className="w-4 h-4 text-secondary"
                          aria-hidden="true"
                        />
                      ) : (
                        <ChevronDown
                          className="w-4 h-4 text-secondary"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>

                  {expandedId === finding.id && (
                    <div className="p-4 border-t border-card-border bg-background space-y-4">
                      <div>
                        <h3 className="text-xs font-medium text-secondary flex items-center gap-1.5">
                          <Info
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                          Detection details
                        </h3>
                        <p className="mt-2 text-sm text-secondary border-l-2 border-card-border-strong pl-3">
                          {finding.description}
                        </p>
                      </div>

                      <div className="border border-card-border rounded-xl overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-card-border bg-card flex justify-between items-center gap-2">
                          <span className="text-xs font-mono text-foreground">
                            Line {finding.line}
                          </span>
                          <span className="text-xs text-secondary">
                            Flagged code
                          </span>
                        </div>
                        <div className="p-3 bg-surface-code font-mono text-[13px] overflow-x-auto">
                          <pre className="text-foreground">
                            <code>{finding.unsafeCode}</code>
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {showToast && (
        <div
          role="status"
          aria-live="polite"
          className="surface-overlay fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] sm:w-auto max-w-md bg-card-elevated border border-card-border-strong rounded-full px-5 py-2 text-sm text-foreground text-center z-40"
        >
          {showToast}
        </div>
      )}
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