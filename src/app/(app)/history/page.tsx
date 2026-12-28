// src/app/(app)/history/page.tsx
'use client';

import { useState, useEffect, Suspense } from 'react';
import { Search, Filter, ChevronRight, Clock, Download, FileText, Database, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ScanHistoryItem } from '@/types/scan';
import { downloadForensicReport } from '@/lib/export';
import SeverityBadge from '@/components/SeverityBadge';

const RISK_FILTERS = ['ALL', 'SAFE', 'HALLUCINATED', 'CRITICAL'] as const;
type RiskFilter = (typeof RISK_FILTERS)[number];
const PAGE_SIZE = 20;

const scoreBarColor = (score: number) =>
    score > 7 ? 'bg-safe' : score > 4 ? 'bg-hallucinated' : 'bg-vulnerable';

const formatLangBadge = (lang: string) => {
    const normalized = lang.trim().toLowerCase();
    if (normalized === 'javascript' || normalized === 'js') return 'JS';
    if (normalized === 'python' || normalized === 'py') return 'PY';
    return normalized.slice(0, 2).toUpperCase() || 'CD';
};

function HistoryContent() {
    const searchParams = useSearchParams();
    const queryParam = searchParams.get('q') ?? '';
    const [history, setHistory] = useState<ScanHistoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);
    const [searchDraft, setSearchDraft] = useState<{ urlQuery: string; value: string } | null>(null);
    const searchTerm =
        searchDraft && searchDraft.urlQuery === queryParam
            ? searchDraft.value
            : queryParam;
    const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL');
    const [page, setPage] = useState(1);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        const handleNavSearch = () => {
            setSearchDraft(null);
            setPage(1);
        };
        window.addEventListener('codetrust:history-search', handleNavSearch);
        return () => window.removeEventListener('codetrust:history-search', handleNavSearch);
    }, []);

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const res = await fetch('/api/history');
                if (!res.ok) {
                    throw new Error(`Failed to fetch history (${res.status})`);
                }
                const data = await res.json();
                setHistory(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("Failed to fetch history:", error);
                setLoadError("Unable to load scan history right now.");
            } finally {
                setIsLoading(false);
            }
        };

        void fetchHistory();
    }, []);

    const normalizedSearch = searchTerm.trim().toLowerCase();

    const filteredHistory = history.filter((item) => {
        if (riskFilter !== 'ALL' && item.risk !== riskFilter) {
            return false;
        }
        if (!normalizedSearch) {
            return true;
        }

        return [
            item.project,
            item.id,
            item.realId,
            item.branch,
            item.status,
            item.risk,
            item.score,
            item.date,
            item.language,
        ].some((value) => value.toLowerCase().includes(normalizedSearch));
    });

    const cycleFilter = () => {
        const idx = RISK_FILTERS.indexOf(riskFilter);
        setRiskFilter(RISK_FILTERS[(idx + 1) % RISK_FILTERS.length]);
        setPage(1);
    };

    const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const paginatedHistory = filteredHistory.slice(
        (currentPage - 1) * PAGE_SIZE,
        currentPage * PAGE_SIZE
    );

    const handleExport = async () => {
        setIsExporting(true);
        setExportError(null);
        try {
            await downloadForensicReport();
        } catch (error) {
            console.error('HISTORY_EXPORT_ERROR', error);
            setExportError('Unable to download report right now. Please try again.');
        } finally {
            setIsExporting(false);
        }
    };

    // Calculate dynamic stats
    const totalArchives = history.length;
    const safeScans = history.filter(h => h.risk === 'SAFE').length;
    const neuralProtection = totalArchives > 0 ? Math.round((safeScans / totalArchives) * 100) : 0;
    const activeAlerts = history.filter(h => h.risk === 'CRITICAL' || h.risk === 'HIGH' || h.risk === 'HALLUCINATED').length;
    const avgScore = totalArchives > 0
        ? (history.reduce((acc, curr) => acc + parseFloat(curr.score), 0) / totalArchives).toFixed(1)
        : '0.0';

    if (isLoading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-secondary gap-3">
                <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                <p className="text-sm">Loading scan history...</p>
            </div>
        );
    }

    return (
        <div className="px-4 sm:px-6 py-6 sm:py-8 space-y-6 max-w-[1400px] mx-auto">
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-card-border pb-5">
                <div>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                        {'// Scan history'}
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
                        Scan archive
                    </h1>
                    <p className="mt-1 text-sm text-secondary">
                        Every scan recorded on your account.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2.5 w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={cycleFilter}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 bg-card border border-card-border text-foreground rounded-full text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                    >
                        <Filter className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                        Filter: {riskFilter}
                    </button>
                    <button
                        type="button"
                        onClick={handleExport}
                        disabled={isExporting}
                        className="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                    >
                        {isExporting ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        Export
                    </button>
                </div>
            </header>

            {(loadError || exportError) && (
                <div
                    role="alert"
                    className="px-4 py-3 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
                >
                    {loadError || exportError}
                </div>
            )}

            <section aria-label="Summary">
                <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    {[
                        { label: 'Total scans', value: totalArchives.toString(), color: 'text-foreground', icon: Database },
                        { label: 'Safe scans', value: `${neuralProtection}%`, color: 'text-safe', icon: ShieldCheck },
                        { label: 'Average score', value: avgScore, color: 'text-foreground', icon: FileText },
                        { label: 'Active alerts', value: activeAlerts.toString(), color: activeAlerts > 0 ? 'text-vulnerable' : 'text-safe', icon: AlertCircle },
                    ].map((stat) => {
                        const Icon = stat.icon;
                        return (
                            <div
                                key={stat.label}
                                className="surface-raised rounded-xl border border-card-border bg-card p-5 flex flex-col justify-between gap-3 hover:border-card-border-strong transition-colors"
                            >
                                <dt className="flex items-center justify-between gap-2 text-xs font-medium text-secondary">
                                    <span>{stat.label}</span>
                                    <Icon
                                        className={`w-4 h-4 shrink-0 ${stat.color}`}
                                        aria-hidden="true"
                                    />
                                </dt>
                                <dd className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${stat.color}`}>
                                    {stat.value}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            </section>

            <section aria-label="Scan list" className="surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
                <div className="p-3 sm:p-4 border-b border-card-border bg-card-elevated flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                    <div className="relative flex-1 lg:max-w-sm w-full">
                        <Search
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchDraft({ urlQuery: queryParam, value: e.target.value });
                                setPage(1);
                            }}
                            aria-label="Search scans"
                            placeholder="Search by ID, risk, date, branch, language"
                            className="w-full pl-9 pr-3.5 py-2 bg-background border border-card-border rounded-lg text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors"
                        />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {[
                            { filter: 'SAFE' as const, label: 'Safe', dot: 'bg-safe' },
                            { filter: 'HALLUCINATED' as const, label: 'Warning', dot: 'bg-hallucinated' },
                            { filter: 'CRITICAL' as const, label: 'Critical', dot: 'bg-vulnerable' },
                        ].map((item) => (
                            <button
                                key={item.filter}
                                type="button"
                                aria-pressed={riskFilter === item.filter}
                                onClick={() => setRiskFilter(riskFilter === item.filter ? 'ALL' : item.filter)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-colors ${
                                    riskFilter === item.filter
                                        ? 'bg-background border-card-border-strong text-foreground font-medium'
                                        : 'bg-background/60 border-card-border text-secondary hover:text-foreground hover:bg-background'
                                }`}
                            >
                                <span className={`w-2 h-2 rounded-full ${item.dot}`} aria-hidden="true" />
                                <span>{item.label}</span>
                            </button>
                        ))}
                        {(riskFilter !== 'ALL' || searchTerm.trim().length > 0) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setRiskFilter('ALL');
                                    setSearchDraft({ urlQuery: queryParam, value: '' });
                                    setPage(1);
                                }}
                                className="px-3 py-1.5 rounded-full text-xs text-primary hover:underline"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                </div>

                {/* Mobile list */}
                <div className="md:hidden divide-y divide-card-border">
                    {paginatedHistory.length === 0 ? (
                        <div className="px-4 py-10 text-center text-secondary text-sm">
                            No scans found.
                        </div>
                    ) : paginatedHistory.map((scan) => {
                        const scoreNum = parseFloat(scan.score);
                        return (
                            <Link
                                key={scan.realId}
                                href={`/reports?scanId=${scan.realId}`}
                                className="block px-4 py-3 space-y-2 hover:bg-card-elevated transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs text-primary tabular-nums">
                                        {scan.id}
                                    </span>
                                    <SeverityBadge severity={scan.risk} label={scan.risk} />
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="w-7 h-7 rounded-md bg-surface-code border border-card-border flex items-center justify-center font-mono text-xs font-medium text-secondary shrink-0">
                                            {formatLangBadge(scan.language)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-sm text-foreground font-mono truncate">
                                                {scan.project}
                                            </p>
                                            <p className="text-xs text-secondary font-mono truncate">
                                                {scan.branch}
                                            </p>
                                        </div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                                </div>
                                <div className="flex items-center justify-between gap-3 text-xs text-secondary">
                                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                        {scan.date}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                                            {scan.score}
                                        </span>
                                        <div className="w-14 h-1.5 bg-background rounded-full overflow-hidden">
                                            <div
                                                style={{ width: `${Math.min(scoreNum * 10, 100)}%` }}
                                                className={`h-full ${scoreBarColor(scoreNum)}`}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[780px] lg:min-w-[900px]">
                        <thead>
                            <tr className="bg-background/60 text-xs font-medium text-secondary border-b border-card-border">
                                <th className="px-4 py-2.5 font-medium">ID</th>
                                <th className="px-4 py-2.5 font-medium">Target</th>
                                <th className="px-4 py-2.5 font-medium">Status</th>
                                <th className="px-4 py-2.5 font-medium">Risk</th>
                                <th className="px-4 py-2.5 font-medium">Score</th>
                                <th className="px-4 py-2.5 font-medium">Date</th>
                                <th className="px-4 py-2.5 font-medium text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-card-border">
                            {paginatedHistory.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-secondary text-sm">
                                        No scans found.
                                    </td>
                                </tr>
                            ) : paginatedHistory.map((scan) => {
                                const scoreNum = parseFloat(scan.score);
                                return (
                                    <tr
                                        key={scan.realId}
                                        className="hover:bg-card-elevated transition-colors"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs text-primary tabular-nums">
                                            {scan.id}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2.5">
                                                <span className="w-7 h-7 rounded-md bg-surface-code border border-card-border flex items-center justify-center font-mono text-xs font-medium text-secondary shrink-0">
                                                    {formatLangBadge(scan.language)}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-sm text-foreground font-mono truncate">{scan.project}</p>
                                                    <p className="text-xs text-secondary font-mono truncate">{scan.branch}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                                                <span className="w-1.5 h-1.5 rounded-full bg-safe" aria-hidden="true" />
                                                Logged
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <SeverityBadge severity={scan.risk} label={scan.risk} />
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <span className="font-mono text-xs font-medium text-foreground w-8 tabular-nums">
                                                    {scan.score}
                                                </span>
                                                <div className="w-16 h-1.5 bg-background rounded-full overflow-hidden">
                                                    <div
                                                        style={{ width: `${Math.min(scoreNum * 10, 100)}%` }}
                                                        className={`h-full ${scoreBarColor(scoreNum)}`}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-1.5 font-mono text-xs text-secondary tabular-nums">
                                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                                {scan.date}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Link
                                                href={`/reports?scanId=${scan.realId}`}
                                                aria-label={`View report for ${scan.id}`}
                                                className="inline-flex p-1.5 rounded-md text-secondary hover:text-primary hover:bg-background transition-colors"
                                            >
                                                <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                            </Link>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {filteredHistory.length > PAGE_SIZE && (
                    <div className="p-3 border-t border-card-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-secondary">
                        <span className="font-mono tabular-nums">
                            Page {currentPage} of {totalPages} ({filteredHistory.length} scans)
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-4 py-1.5 rounded-full border border-card-border bg-background text-foreground hover:bg-card-elevated hover:border-card-border-strong disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-4 py-1.5 rounded-full border border-card-border bg-background text-foreground hover:bg-card-elevated hover:border-card-border-strong disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}

export default function HistoryPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[60vh] flex flex-col items-center justify-center text-secondary gap-3">
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                    <p className="text-sm">Loading scan history...</p>
                </div>
            }
        >
            <HistoryContent />
        </Suspense>
    );
}