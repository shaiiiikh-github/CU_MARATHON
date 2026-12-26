// src/app/(public)/page.tsx
'use client';

import { Shield, ArrowRight, PlayCircle, Menu, X, Cpu, Globe, Code, Lock } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const features = [
    {
        icon: Cpu,
        title: 'Line-level detection',
        text: 'Rule-based checks and a machine learning classifier flag issues at the line where they appear.',
    },
    {
        icon: Globe,
        title: 'Hallucination warnings',
        text: 'Calls to functions, libraries or configuration values that do not appear to exist are flagged for review.',
    },
    {
        icon: Code,
        title: 'Suggested fixes',
        text: 'A patch is generated for each scan. Nothing is written to your editor until you choose to apply it.',
    },
];

const architectureItems = [
    'Deterministic Python and JavaScript rules paired with GraphCodeBERT classification',
    'Server-side scan proxy protected with shared-secret authentication',
    'Ollama patch generation validated against security rules before saving',
    'Per-user scan history, API keys, and PDF report export in PostgreSQL',
];

export default function LandingPage() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <div className="bg-background min-h-screen text-foreground overflow-x-hidden">
            <nav className="fixed top-0 w-full z-50 bg-background border-b border-card-border px-4 sm:px-6 md:px-8 h-16 flex items-center justify-between gap-3">
                <Link href="/" className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-md bg-primary text-background flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                        CodeTrust AI
                    </span>
                </Link>

                <div className="hidden md:flex items-center gap-6 text-sm text-secondary">
                    <a href="#features" className="hover:text-foreground">
                        Features
                    </a>
                    <a href="#security" className="hover:text-foreground">
                        Security
                    </a>
                    <Link
                        href="/login"
                        className="px-3 py-1.5 bg-primary text-background rounded-md font-medium hover:opacity-90 transition-opacity"
                    >
                        Sign in
                    </Link>
                </div>

                <button
                    type="button"
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                    aria-expanded={isMenuOpen}
                    className="p-2 rounded-md text-secondary hover:text-foreground hover:bg-card md:hidden"
                >
                    {isMenuOpen ? (
                        <X className="w-5 h-5" aria-hidden="true" />
                    ) : (
                        <Menu className="w-5 h-5" aria-hidden="true" />
                    )}
                </button>

                {isMenuOpen && (
                    <div className="absolute top-full left-0 w-full bg-background border-b border-card-border md:hidden">
                        <div className="flex flex-col p-4 gap-1">
                            <a
                                href="#features"
                                onClick={() => setIsMenuOpen(false)}
                                className="px-2 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card"
                            >
                                Features
                            </a>
                            <a
                                href="#security"
                                onClick={() => setIsMenuOpen(false)}
                                className="px-2 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card"
                            >
                                Security
                            </a>
                            <Link
                                href="/login"
                                onClick={() => setIsMenuOpen(false)}
                                className="mt-2 px-3 py-2 bg-primary text-background rounded-md text-sm font-medium text-center hover:opacity-90 transition-opacity"
                            >
                                Sign in
                            </Link>
                        </div>
                    </div>
                )}
            </nav>

            <main className="pt-16">
                <section className="px-4 sm:px-6 md:px-8 py-16 md:py-24">
                    <div className="max-w-2xl">
                        <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold leading-tight text-foreground">
                            Trust and verify AI-generated code
                        </h1>
                        <p className="mt-4 text-base text-secondary">
                            CodeTrust AI scans Python and JavaScript for security vulnerabilities and hallucinated APIs, and suggests fixes you can review before you ship.
                        </p>
                        <div className="mt-8 flex flex-col sm:flex-row gap-3">
                            <Link
                                href="/signup"
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-background rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
                            >
                                Create account
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </Link>
                            <Link
                                href="/analyze"
                                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-card border border-card-border text-foreground rounded-md text-sm font-medium hover:border-card-border-strong transition-colors"
                            >
                                <PlayCircle className="w-4 h-4 text-secondary" aria-hidden="true" />
                                Open analyzer
                            </Link>
                        </div>
                    </div>
                </section>

                <section id="features" className="px-4 sm:px-6 md:px-8 py-16 border-t border-card-border">
                    <div className="max-w-4xl">
                        <h2 className="text-xl sm:text-2xl font-semibold text-foreground">
                            What it checks
                        </h2>
                        <p className="mt-2 text-sm text-secondary">
                            Built for teams using language models in their day-to-day work.
                        </p>

                        <ul className="mt-8 divide-y divide-card-border border-y border-card-border">
                            {features.map((feature) => (
                                <li key={feature.title} className="py-6 flex gap-4">
                                    <feature.icon
                                        className="w-4 h-4 mt-1 text-secondary shrink-0"
                                        aria-hidden="true"
                                    />
                                    <div>
                                        <h3 className="text-sm font-medium text-foreground">
                                            {feature.title}
                                        </h3>
                                        <p className="mt-1 text-sm text-secondary">
                                            {feature.text}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="security" className="px-4 sm:px-6 md:px-8 py-16 border-t border-card-border">
                    <div className="max-w-4xl">
                        <h2 className="text-xl sm:text-2xl font-semibold text-foreground">
                            How analysis and remediation run
                        </h2>
                        <p className="mt-2 text-sm text-secondary">
                            Scans are sent from Next.js to the configured Flask analysis backend (self-hosted locally or hosted on Hugging Face Spaces using shared-secret authentication). Scan records and saved fixes are stored per user in PostgreSQL.
                        </p>

                        <ul className="mt-8 space-y-2">
                            {architectureItems.map((item) => (
                                <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                                    <Lock className="w-4 h-4 mt-0.5 text-secondary shrink-0" aria-hidden="true" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>
            </main>

            <footer className="px-4 sm:px-6 md:px-8 py-8 border-t border-card-border">
                <div className="max-w-4xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-secondary" aria-hidden="true" />
                        <span className="text-sm font-medium text-foreground">CodeTrust AI</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-sm text-secondary">
                        <a href="#features" className="hover:text-foreground">
                            Features
                        </a>
                        <a href="#security" className="hover:text-foreground">
                            Security
                        </a>
                        <Link href="/login" className="hover:text-foreground">
                            Sign in
                        </Link>
                        <Link href="/signup" className="hover:text-foreground">
                            Create account
                        </Link>
                    </div>
                    <p className="text-xs text-secondary">
                        © 2026 CodeTrust AI.
                    </p>
                </div>
            </footer>
        </div>
    );
}