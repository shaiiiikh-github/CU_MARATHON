// src/app/(app)/history/page.tsx
'use client';

import { useState, useEffect, Suspense } from 'react';
import { Search, Filter, ChevronRight, Clock, Download, FileText, Database, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ScanHistoryItem } from '@/types/scan';
import { downloadForensicReport } from '@/lib/export';

const RISK_FILTERS = ['ALL', 'SAFE', 'HALLUCINATED', 'CRITICAL'] as const;
type RiskFilter = (typeof RISK_FILTERS)[number];
const PAGE_SIZE = 20;

const getStatusStyles = (risk: string) => {
    switch (risk) {
        case 'SAFE': return 'text-safe bg-safe/10 border-safe/30';
        case 'LOW': return 'text-safe bg-safe/10 border-safe/30';
        case 'MEDIUM': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/30';
        case 'HIGH': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/30';
        case 'CRITICAL': return 'text-vulnerable bg-vulnerable/10 border-vulnerable/30';
        case 'HALLUCINATED': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/30';
        default: return 'text-secondary bg-card border-card-border';
    }
};

const scoreBarColor = (score: number) =>
    score > 7 ? 'bg-safe' : score > 4 ? 'bg-hallucinated' : 'bg-vulnerable';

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
            <div className="min-h-screen flex flex-col items-center justify-center text-secondary gap-3">
                <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                <p className="text-sm">Loading scan history...</p>
            </div>
        );
    }

    return (
        <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                    <h1 className="text-lg font-semibold text-foreground">
                        Scan history
                    </h1>
                    <p className="mt-1 text-sm text-secondary">
                        Every scan run on your account.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={cycleFilter}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-background border border-card-border text-foreground rounded-md text-sm font-medium hover:bg-card transition-colors"
                    >
                        <Filter className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                        Filter: {riskFilter}
                    </button>
                    <button
                        type="button"
                        onClick={handleExport}
                        disabled={isExporting}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-primary text-background rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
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
                    className="px-3 py-2 rounded-md border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-sm"
                >
                    {loadError || exportError}
                </div>
            )}

            <section aria-label="Summary">
                <dl className="border border-card-border rounded-md divide-y divide-card-border">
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
                                className="flex items-center justify-between gap-4 px-4 py-3"
                            >
                                <div className="flex items-start gap-3 min-w-0">
                                    <Icon
                                        className={`w-4 h-4 mt-0.5 shrink-0 ${stat.color}`}
                                        aria-hidden="true"
                                    />
                                    <dt className="text-sm font-medium text-foreground">
                                        {stat.label}
                                    </dt>
                                </div>
                                <dd className={`text-lg font-semibold shrink-0 ${stat.color}`}>
                                    {stat.value}
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            </section>

            <section aria-label="Scan list" className="border border-card-border rounded-md overflow-hidden">
                <div className="p-3 sm:p-4 border-b border-card-border flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
                    <div className="relative flex-1 lg:max-w-sm w-full">
                        <Search
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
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
                            className="w-full pl-9 pr-3 py-2 bg-background border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2">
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
                                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs transition-colors ${
                                    riskFilter === item.filter
                                        ? 'bg-card border-card-border text-foreground'
                                        : 'border-transparent text-secondary hover:text-foreground hover:bg-card'
                                }`}
                            >
                                <span className={`w-2 h-2 rounded-full ${item.dot}`} aria-hidden="true" />
                                <span>{item.label}</span>
                            </button>
                        ))}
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
                                className="block px-4 py-3 space-y-2 hover:bg-card transition-colors"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono text-xs text-primary">
                                        {scan.id}
                                    </span>
                                    <span className={`px-1.5 py-0.5 rounded border text-xs font-medium ${getStatusStyles(scan.risk)}`}>
                                        {scan.risk}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="w-7 h-7 rounded-md bg-card border border-card-border flex items-center justify-center text-xs font-medium text-secondary shrink-0">
                                            {scan.language.substring(0, 2).toUpperCase()}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-sm text-foreground truncate">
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
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                        {scan.date}
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium text-foreground">
                                            {scan.score}
                                        </span>
                                        <div className="w-14 h-1.5 bg-card rounded-full overflow-hidden">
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
                            <tr className="bg-card text-xs font-medium text-secondary border-b border-card-border">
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
                                        className="hover:bg-card transition-colors"
                                    >
                                        <td className="px-4 py-3 font-mono text-xs text-primary">
                                            {scan.id}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2.5">
                                                <span className="w-7 h-7 rounded-md bg-card border border-card-border flex items-center justify-center text-xs font-medium text-secondary shrink-0">
                                                    {scan.language.substring(0, 2).toUpperCase()}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="text-sm text-foreground truncate">{scan.project}</p>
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
                                            <span className={`px-1.5 py-0.5 rounded border text-xs font-medium ${getStatusStyles(scan.risk)}`}>
                                                {scan.risk}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <span className="text-xs font-medium text-foreground w-8">
                                                    {scan.score}
                                                </span>
                                                <div className="w-16 h-1.5 bg-card rounded-full overflow-hidden">
                                                    <div
                                                        style={{ width: `${Math.min(scoreNum * 10, 100)}%` }}
                                                        className={`h-full ${scoreBarColor(scoreNum)}`}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-1.5 text-xs text-secondary">
                                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                                {scan.date}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Link
                                                href={`/reports?scanId=${scan.realId}`}
                                                aria-label={`View report for ${scan.id}`}
                                                className="inline-flex p-1.5 rounded-md text-secondary hover:text-primary hover:bg-card transition-colors"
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
                        <span>
                            Page {currentPage} of {totalPages} ({filteredHistory.length} scans)
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-3 py-1.5 rounded-md border border-card-border text-foreground hover:bg-card disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 rounded-md border border-card-border text-foreground hover:bg-card disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
                <div className="min-h-screen flex flex-col items-center justify-center text-secondary gap-3">
                    <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                    <p className="text-sm">Loading scan history...</p>
                </div>
            }
        >
            <HistoryContent />
        </Suspense>
    );
}