'use client';

import { useState, useEffect, Suspense } from 'react';
import { Search, Filter, ChevronRight, Clock, Download, FileText, Database, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ScanHistoryItem } from '@/types/scan';
import { downloadForensicReport } from '@/lib/export';

const RISK_FILTERS = ['ALL', 'SAFE', 'HALLUCINATED', 'CRITICAL'] as const;
type RiskFilter = (typeof RISK_FILTERS)[number];
const PAGE_SIZE = 20;

const getStatusStyles = (risk: string) => {
    switch (risk) {
        case 'SAFE': return 'text-safe bg-safe/10 border-safe/20';
        case 'LOW': return 'text-safe bg-safe/10 border-safe/20';
        case 'MEDIUM': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/20';
        case 'HIGH': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/20';
        case 'CRITICAL': return 'text-vulnerable bg-vulnerable/10 border-vulnerable/20';
        case 'HALLUCINATED': return 'text-hallucinated bg-hallucinated/10 border-hallucinated/20';
        default: return 'text-secondary bg-card/50 border-card-border';
    }
};

function HistoryContent() {
    const searchParams = useSearchParams();
    const queryParam = searchParams.get('q') ?? '';
    const [history, setHistory] = useState<ScanHistoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);
    const [searchOverride, setSearchOverride] = useState<string | null>(null);
    const searchTerm = searchOverride ?? queryParam;
    const [riskFilter, setRiskFilter] = useState<RiskFilter>('ALL');
    const [page, setPage] = useState(1);
    const [isExporting, setIsExporting] = useState(false);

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
            <div className="min-h-screen flex flex-col items-center justify-center text-primary gap-4">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="font-bold tracking-widest uppercase text-xs">Syncing Archives...</p>
            </div>
        );
    }

    return (
        <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto relative min-h-screen">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black italic mb-3">Audit <span className="gradient-text">Log</span></h1>
                    <p className="text-secondary text-sm font-medium">Archival record of every neural security audit performed by the AI engine.</p>
                </div>
                <div className="flex flex-wrap gap-3 w-full md:w-auto">
                    <button
                        type="button"
                        onClick={cycleFilter}
                        className="flex-1 sm:flex-none px-4 sm:px-5 py-3 glass border border-card-border rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-card hover:border-primary/20 transition-all active:scale-95"
                    >
                        <Filter className="w-4 h-4 shrink-0" /> Filter: {riskFilter}
                    </button>
                    <button
                        type="button"
                        onClick={handleExport}
                        disabled={isExporting}
                        className="flex-1 sm:flex-none px-4 sm:px-5 py-3 glass border border-card-border rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-primary/10 hover:border-primary/30 transition-all active:scale-95 disabled:opacity-50"
                    >
                        {isExporting ? <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div> : <Download className="w-4 h-4 shrink-0" />}
                        Export
                    </button>
                </div>
            </div>

            {(loadError || exportError) && (
                <div className="p-4 rounded-xl border border-vulnerable/30 bg-vulnerable/10 text-vulnerable text-xs font-bold relative z-10">
                    {loadError || exportError}
                </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 relative z-10">
                {[
                    { label: 'Total Archives', value: totalArchives.toString(), icon: Database },
                    { label: 'Neural Protection', value: `${neuralProtection}%`, color: 'safe', icon: ShieldCheck },
                    { label: 'Average Risk', value: avgScore, icon: FileText },
                    { label: 'Active Alerts', value: activeAlerts.toString(), color: 'vulnerable', icon: AlertCircle },
                ].map((stat, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="glass p-4 sm:p-5 rounded-2xl border border-card-border bg-card/10 group hover:border-primary/20 transition-all"
                    >
                        <div className="flex justify-between items-start mb-2">
                            <p className="text-[10px] text-secondary uppercase font-black tracking-[0.15em]">{stat.label}</p>
                            <stat.icon className={`w-4 h-4 ${stat.color === 'safe' ? 'text-safe' :
                                    stat.color === 'vulnerable' ? 'text-vulnerable' :
                                        stat.color === 'hallucinated' ? 'text-hallucinated' : 'text-secondary'
                                }`} />
                        </div>
                        <p className={`text-2xl md:text-3xl font-black ${stat.color === 'safe' ? 'text-safe' :
                                stat.color === 'vulnerable' ? 'text-vulnerable' :
                                    stat.color === 'hallucinated' ? 'text-hallucinated' : 'text-foreground'
                            }`}>{stat.value}</p>
                    </motion.div>
                ))}
            </div>

            <div className="glass rounded-3xl border border-card-border overflow-hidden relative z-10 shadow-2xl shadow-primary/5">
                <div className="p-4 sm:p-5 border-b border-card-border bg-card/20 flex flex-col lg:flex-row gap-3 sm:gap-4 items-stretch lg:items-center justify-between">
                    <div className="relative flex-1 lg:max-w-sm w-full group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary group-focus-within:text-primary transition-colors" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchOverride(e.target.value);
                                setPage(1);
                            }}
                            placeholder="Search by ID, risk, date, branch, language..."
                            className="w-full pl-11 pr-4 py-2.5 sm:py-3 bg-background/50 border border-card-border rounded-xl text-sm font-bold focus:outline-none focus:border-primary/50 focus:bg-background transition-all"
                        />
                    </div>
                    <div className="flex flex-wrap gap-2 lg:gap-4">
                        {[
                            { filter: 'SAFE' as const, label: 'Safe', dot: 'bg-safe shadow-[0_0_8px_rgba(34,197,94,0.4)]' },
                            { filter: 'HALLUCINATED' as const, label: 'Warning', dot: 'bg-hallucinated shadow-[0_0_8px_rgba(245,158,11,0.4)]' },
                            { filter: 'CRITICAL' as const, label: 'Critical', dot: 'bg-vulnerable shadow-[0_0_8px_rgba(239,68,68,0.4)]' },
                        ].map((item) => (
                            <button
                                key={item.filter}
                                type="button"
                                onClick={() => setRiskFilter(riskFilter === item.filter ? 'ALL' : item.filter)}
                                className={`flex items-center gap-2 px-2.5 py-1 rounded-lg transition-colors ${riskFilter === item.filter ? 'bg-card border border-primary/30 text-foreground' : 'text-secondary hover:text-foreground'}`}
                            >
                                <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`}></span>
                                <span className="text-[10px] font-black uppercase tracking-widest">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Mobile card view */}
                <div className="md:hidden divide-y divide-card-border/50">
                    {paginatedHistory.length === 0 ? (
                        <div className="px-4 py-12 text-center text-secondary font-bold text-sm">
                            No scan archives found.
                        </div>
                    ) : paginatedHistory.map((scan) => (
                        <Link
                            key={scan.realId}
                            href={`/reports?scanId=${scan.realId}`}
                            className="block p-4 space-y-3 hover:bg-primary/5 transition-colors"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs text-primary font-black italic tracking-tight">{scan.id}</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${getStatusStyles(scan.risk)} tracking-widest uppercase`}>
                                    {scan.risk}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-9 h-9 rounded-xl bg-card border border-card-border flex items-center justify-center text-[10px] font-black text-secondary shrink-0">
                                        {scan.language.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-sm font-black tracking-tight truncate">{scan.project}</p>
                                        <p className="text-[10px] text-secondary font-bold font-mono opacity-60 truncate">{scan.branch}</p>
                                    </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-secondary shrink-0" />
                            </div>
                            <div className="flex items-center justify-between gap-3 text-[10px] text-secondary font-bold uppercase tracking-wide">
                                <span className="inline-flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5" /> {scan.date}
                                </span>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-black text-foreground">{scan.score}</span>
                                    <div className="w-14 h-1.5 bg-card rounded-full overflow-hidden">
                                        <div
                                            style={{ width: `${Math.min(parseFloat(scan.score) * 10, 100)}%` }}
                                            className={`h-full ${parseFloat(scan.score) > 7 ? 'bg-safe' : parseFloat(scan.score) > 4 ? 'bg-hallucinated' : 'bg-vulnerable'}`}
                                        />
                                    </div>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[780px] lg:min-w-[900px]">
                        <thead>
                            <tr className="bg-card/40 text-[10px] font-black uppercase tracking-[0.2em] text-secondary border-b border-card-border">
                                <th className="px-4 md:px-8 py-4 md:py-5">Scan Identifier</th>
                                <th className="px-4 md:px-8 py-4 md:py-5">Neural Target</th>
                                <th className="px-4 md:px-8 py-4 md:py-5">Audit Status</th>
                                <th className="px-4 md:px-8 py-4 md:py-5">Risk Matrix</th>
                                <th className="px-4 md:px-8 py-4 md:py-5">Score</th>
                                <th className="px-4 md:px-8 py-4 md:py-5">Timestamp</th>
                                <th className="px-4 md:px-8 py-4 md:py-5 text-right">Access</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-card-border/50">
                            {paginatedHistory.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 md:px-8 py-12 text-center text-secondary font-bold text-sm">
                                        No scan archives found.
                                    </td>
                                </tr>
                            ) : paginatedHistory.map((scan) => (
                                <tr
                                    key={scan.realId}
                                    className="group hover:bg-primary/5 transition-colors duration-200"
                                >
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <span className="font-mono text-xs text-primary font-black italic tracking-tight">{scan.id}</span>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <div className="flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-card border border-card-border flex items-center justify-center text-[10px] font-black text-secondary group-hover:text-primary group-hover:border-primary/30 transition-all">
                                                {scan.language.substring(0, 2).toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="text-sm font-black tracking-tight">{scan.project}</p>
                                                <p className="text-[10px] text-secondary font-bold font-mono">{scan.branch}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <div className="flex items-center gap-2 text-xs text-safe font-black uppercase tracking-widest">
                                            <div className="w-1.5 h-1.5 rounded-full bg-safe shadow-[0_0_8px_rgba(34,197,94,0.4)]"></div>
                                            Logged
                                        </div>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <span className={`px-3 py-1 rounded-full text-[10px] font-black border ${getStatusStyles(scan.risk)} tracking-widest uppercase`}>
                                            {scan.risk}
                                        </span>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <div className="flex items-center gap-4">
                                            <span className="text-xs font-black">{scan.score}</span>
                                            <div className="w-16 h-1.5 bg-card rounded-full overflow-hidden">
                                                <div
                                                    style={{ width: `${Math.min(parseFloat(scan.score) * 10, 100)}%` }}
                                                    className={`h-full ${parseFloat(scan.score) > 7 ? 'bg-safe' : parseFloat(scan.score) > 4 ? 'bg-hallucinated' : 'bg-vulnerable'}`}
                                                />
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5">
                                        <div className="flex items-center gap-2 text-[10px] text-secondary font-bold uppercase tracking-wide">
                                            <Clock className="w-3.5 h-3.5" /> {scan.date}
                                        </div>
                                    </td>
                                    <td className="px-4 md:px-8 py-4 md:py-5 text-right">
                                        <Link href={`/reports?scanId=${scan.realId}`} aria-label={`View report for ${scan.id}`} className="inline-flex p-3 glass border border-card-border rounded-xl hover:bg-primary hover:border-primary group/btn transition-all shadow-xl active:scale-95">
                                            <ChevronRight className="w-5 h-5 text-secondary group-hover/btn:text-background" />
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {filteredHistory.length > PAGE_SIZE && (
                    <div className="p-4 border-t border-card-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold text-secondary">
                        <span>
                            Page {currentPage} of {totalPages} ({filteredHistory.length} scans)
                        </span>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-3 py-1.5 rounded-lg border border-card-border hover:text-foreground disabled:opacity-40"
                            >
                                Previous
                            </button>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="px-3 py-1.5 rounded-lg border border-card-border hover:text-foreground disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function HistoryPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex flex-col items-center justify-center text-primary gap-4">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    <p className="font-bold tracking-widest uppercase text-xs">Loading Archives...</p>
                </div>
            }
        >
            <HistoryContent />
        </Suspense>
    );
}