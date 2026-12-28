// src/app/(app)/dashboard/page.tsx
'use client';

import { useState, useEffect } from 'react';
import {
    ShieldCheck, AlertTriangle, Code2,
    Terminal, Download, Activity, Zap, ChevronRight
} from 'lucide-react';
import Link from 'next/link';
import type { ScanHistoryItem } from '@/types/scan';
import { downloadForensicReport } from '@/lib/export';
import SeverityBadge from '@/components/SeverityBadge';

export default function Dashboard() {
    const [scans, setScans] = useState<ScanHistoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);
    const [isGenerating, setIsGenerating] = useState(false);

    useEffect(() => {
        const fetchDashboardData = async () => {
            try {
                const res = await fetch('/api/history');
                if (!res.ok) {
                    throw new Error(`Failed to load dashboard data (${res.status})`);
                }
                const data = await res.json();
                setScans(Array.isArray(data) ? data : []);
            } catch (error) {
                console.error("Failed to load dashboard data", error);
                setLoadError("Unable to load scan history right now.");
            } finally {
                setIsLoading(false);
            }
        };
        void fetchDashboardData();
    }, []);

    const handleGeneratePDF = async () => {
        setIsGenerating(true);
        setExportError(null);
        try {
            await downloadForensicReport();
        } catch (error) {
            console.error('REPORT_EXPORT_ERROR', error);
            setExportError('Unable to download report right now. Please try again.');
        } finally {
            setIsGenerating(false);
        }
    };

    // Calculate Dynamic Stats
    const totalScans = scans.length;
    const criticalScans = scans.filter(s => s.risk === 'CRITICAL' || s.risk === 'HIGH').length;
    const avgScoreValue = totalScans > 0
        ? (scans.reduce((acc, curr) => acc + parseFloat(curr.score), 0) / totalScans).toFixed(1)
        : null;

    // Determine overall system health color
    const healthColor = avgScoreValue === null
        ? 'text-secondary'
        : parseFloat(avgScoreValue) >= 8.5
            ? 'text-safe'
            : parseFloat(avgScoreValue) >= 6.0
                ? 'text-hallucinated'
                : 'text-vulnerable';

    const topStats = [
        {
            title: "Average score",
            value: avgScoreValue !== null ? `${avgScoreValue}/10` : "N/A",
            sub: "Overall codebase health",
            icon: Activity,
            color: healthColor
        },
        {
            title: "High-risk scans",
            value: criticalScans.toString(),
            sub: "Critical and high risk",
            icon: AlertTriangle,
            color: criticalScans > 0 ? "text-vulnerable" : "text-safe"
        },
        {
            title: "Safe scans",
            value: (totalScans - criticalScans).toString(),
            sub: "No critical or high risk findings",
            icon: ShieldCheck,
            color: "text-safe"
        },
        {
            title: "Total scans",
            value: totalScans.toString(),
            sub: "All time",
            icon: Zap,
            color: "text-foreground"
        }
    ];

    return (
        <div className="px-4 sm:px-6 py-6 sm:py-8 space-y-6 max-w-[1400px] mx-auto">
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-card-border pb-5">
                <div>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                        {'// Dashboard'}
                    </p>
                    <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
                        Workspace overview
                    </h1>
                    <p className="mt-1 text-sm text-secondary">
                        Summary of your code security scans and recent findings.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
                    <Link
                        href="/analyze"
                        className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 transition-opacity"
                    >
                        <Terminal className="w-4 h-4" aria-hidden="true" />
                        New scan
                    </Link>
                    <button
                        type="button"
                        onClick={handleGeneratePDF}
                        disabled={isGenerating}
                        className="surface-raised inline-flex items-center justify-center gap-2 px-5 py-2 bg-card border border-card-border text-foreground rounded-full text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                    >
                        {isGenerating ? (
                            <Activity className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Download className="w-4 h-4" aria-hidden="true" />
                        )}
                        Export report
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
                    {topStats.map((stat) => {
                        const Icon = stat.icon;
                        return (
                            <div
                                key={stat.title}
                                className="surface-raised rounded-xl border border-card-border bg-card p-5 flex flex-col justify-between gap-3 hover:border-card-border-strong transition-colors"
                            >
                                <dt className="flex items-center justify-between gap-2 text-xs font-medium text-secondary">
                                    <span>{stat.title}</span>
                                    <Icon
                                        className={`w-4 h-4 shrink-0 ${stat.color}`}
                                        aria-hidden="true"
                                    />
                                </dt>
                                <dd className="space-y-1">
                                    <span className={`block font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${stat.color}`}>
                                        {stat.value}
                                    </span>
                                    <span className="block text-xs text-secondary">
                                        {stat.sub}
                                    </span>
                                </dd>
                            </div>
                        );
                    })}
                </dl>
            </section>

            {totalScans > 0 && (
                <section
                    aria-label="Scan coverage breakdown"
                    className="surface-raised border border-card-border rounded-xl bg-card p-5 space-y-3"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                            Clean vs flagged scan ratio
                        </span>
                        <span className="font-mono text-secondary tabular-nums">
                            {totalScans - criticalScans} clean · {criticalScans} flagged ({Math.round(((totalScans - criticalScans) / totalScans) * 100)}% clean)
                        </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-code overflow-hidden flex border border-card-border">
                        <div
                            style={{ width: `${((totalScans - criticalScans) / totalScans) * 100}%` }}
                            className="h-full bg-safe transition-all"
                        />
                        <div
                            style={{ width: `${(criticalScans / totalScans) * 100}%` }}
                            className="h-full bg-vulnerable transition-all"
                        />
                    </div>
                </section>
            )}

            <section aria-labelledby="recent-scans-heading" className="surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-card-border bg-card-elevated flex items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h2
                            id="recent-scans-heading"
                            className="text-sm font-semibold text-foreground"
                        >
                            Recent scans
                        </h2>
                        <p className="text-xs text-secondary">
                            Latest scans across your account
                        </p>
                    </div>
                    <Link
                        href="/history"
                        className="text-xs font-medium text-primary underline underline-offset-2 shrink-0"
                    >
                        View all
                    </Link>
                </div>

                <div>
                    {/* Mobile list */}
                    <div className="md:hidden divide-y divide-card-border">
                        {isLoading ? (
                            <div className="px-4 py-8 text-center text-secondary">
                                <Activity className="w-5 h-5 animate-spin mx-auto mb-2" aria-hidden="true" />
                                <p className="text-xs">Loading...</p>
                            </div>
                        ) : scans.length === 0 ? (
                            <div className="px-4 py-8 text-center text-secondary text-sm">
                                No scans yet. Run a scan to see it here.
                            </div>
                        ) : (
                            scans.slice(0, 5).map((scan) => (
                                <Link
                                    key={scan.realId}
                                    href={`/reports?scanId=${scan.realId}`}
                                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-card-elevated transition-colors"
                                >
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono text-xs text-primary">
                                                {scan.id}
                                            </span>
                                            <SeverityBadge severity={scan.risk} label={scan.risk} />
                                        </div>
                                        <div className="flex items-center gap-2 min-w-0">
                                            <Code2 className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                                            <span className="text-sm text-foreground truncate font-mono">
                                                {scan.project}
                                            </span>
                                        </div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                                </Link>
                            ))
                        )}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full min-w-[620px] text-left border-collapse">
                            <thead>
                                <tr className="bg-background/60 text-xs font-medium text-secondary border-b border-card-border">
                                    <th className="px-4 py-2.5 font-medium">ID</th>
                                    <th className="px-4 py-2.5 font-medium">Target</th>
                                    <th className="px-4 py-2.5 font-medium">Risk</th>
                                    <th className="px-4 py-2.5 font-medium">Score</th>
                                    <th className="px-4 py-2.5 font-medium text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-card-border">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-10 text-center text-secondary">
                                            <Activity className="w-5 h-5 animate-spin mx-auto mb-2" aria-hidden="true" />
                                            <p className="text-xs">Loading...</p>
                                        </td>
                                    </tr>
                                ) : scans.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-10 text-center text-secondary text-sm">
                                            No scans yet. Run a scan to see it here.
                                        </td>
                                    </tr>
                                ) : (
                                    scans.slice(0, 5).map((scan) => (
                                        <tr
                                            key={scan.realId}
                                            className="hover:bg-card-elevated transition-colors"
                                        >
                                            <td className="px-4 py-3 font-mono text-xs text-primary tabular-nums">
                                                {scan.id}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <Code2 className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                                                    <span className="text-sm text-foreground font-mono">
                                                        {scan.project}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <SeverityBadge severity={scan.risk} label={scan.risk} />
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs font-medium text-foreground tabular-nums">
                                                {scan.score}/10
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
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>
        </div>
    );
}