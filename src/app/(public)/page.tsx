'use client';

import { Shield, Zap, Lock, Code, Cpu, Globe, ArrowRight, PlayCircle, Menu, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useState } from 'react';

export default function LandingPage() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    return (
        <div className="bg-background min-h-screen text-foreground selection:bg-primary/30 overflow-x-hidden">
            {/* Navigation */}
            <nav className="fixed top-0 w-full z-50 glass border-b border-card-border px-4 sm:px-6 md:px-8 py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                        <Shield className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-xl font-bold tracking-tight">CodeTrust <span className="gradient-text">AI</span></span>
                </div>

                {/* Desktop Nav */}
                <div className="hidden md:flex items-center gap-8 text-sm font-medium text-secondary">
                    <a href="#features" className="hover:text-foreground transition-colors">Features</a>
                    <a href="#security" className="hover:text-foreground transition-colors">Security</a>
                    <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
                    <Link href="/login" className="px-5 py-2 bg-foreground text-background rounded-full hover:bg-gray-200 transition-colors">
                        Sign In
                    </Link>
                </div>

                {/* Mobile Menu Button - Simplified for landing page */}
                <div className="md:hidden flex items-center gap-4">
                    <button
                        type="button"
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        aria-expanded={isMenuOpen}
                        className="p-2 hover:bg-card/50 rounded-lg text-secondary hover:text-foreground transition-colors"
                    >
                        {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* Mobile Navigation Overlay */}
                <AnimatePresence>
                    {isMenuOpen && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="absolute top-full left-0 w-full glass border-b border-card-border overflow-hidden md:hidden"
                        >
                            <div className="flex flex-col p-6 gap-4">
                                <a
                                    href="#features"
                                    onClick={() => setIsMenuOpen(false)}
                                    className="text-lg font-bold text-secondary hover:text-primary transition-colors"
                                >
                                    Features
                                </a>
                                <a
                                    href="#security"
                                    onClick={() => setIsMenuOpen(false)}
                                    className="text-lg font-bold text-secondary hover:text-primary transition-colors"
                                >
                                    Security
                                </a>
                                <a
                                    href="#pricing"
                                    onClick={() => setIsMenuOpen(false)}
                                    className="text-lg font-bold text-secondary hover:text-primary transition-colors"
                                >
                                    Pricing
                                </a>
                                <Link
                                    href="/login"
                                    onClick={() => setIsMenuOpen(false)}
                                    className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold text-center"
                                >
                                    Sign In
                                </Link>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </nav>

            <main>
            {/* Hero Section */}
            <section className="relative pt-28 md:pt-32 pb-16 md:pb-20 px-4 sm:px-6 md:px-8 overflow-hidden">
                {/* Background Gradients */}
                <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-[600px] h-[600px] bg-primary/20 blur-[120px] rounded-full"></div>
                <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-purple-500/10 blur-[120px] rounded-full"></div>

                <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center gap-10 md:gap-16">
                    <div className="flex-1 text-center md:text-left space-y-6 md:space-y-8">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-bold text-primary uppercase tracking-widest"
                        >
                            <Zap className="w-3 h-3" /> Now in Private Beta
                        </motion.div>
                        <motion.h1
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="text-4xl sm:text-5xl md:text-7xl font-extrabold leading-[1.1]"
                        >
                            Trust & Verify <br />
                            <span className="gradient-text">AI-Generated Code</span>
                        </motion.h1>
                        <motion.p
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="text-base md:text-lg text-secondary max-w-xl leading-relaxed"
                        >
                            Stop guessing if your LLM-generated code is safe.
                            CodeTrust AI uses deep neural analysis to detect vulnerabilities,
                            hallucinations, and logic flaws before they hit production.
                        </motion.p>
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                            className="flex flex-col sm:flex-row items-center gap-4"
                        >
                            <Link
                                href="/signup"
                                className="w-full sm:w-auto px-8 py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-xl shadow-primary/20"
                            >
                                Get Started Free <ArrowRight className="w-5 h-5" />
                            </Link>
                            <Link
                                href="/analyze"
                                className="w-full sm:w-auto px-8 py-4 glass border border-card-border hover:bg-card text-foreground rounded-xl font-bold flex items-center justify-center gap-2 transition-all"
                            >
                                <PlayCircle className="w-5 h-5" /> Open Analyzer
                            </Link>
                        </motion.div>
                    </div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.4 }}
                        className="flex-1 relative"
                    >
                        {/* 3D Visual Simulation */}
                        <div className="relative aspect-square w-full max-w-[300px] sm:max-w-[420px] lg:max-w-[500px] mx-auto">
                            <div className="absolute inset-0 bg-blue-500/10 rounded-full blur-3xl animate-pulse"></div>
                            <div className="absolute inset-0 border border-card-border rounded-full animate-[spin_20s_linear_infinite]"></div>
                            <div className="absolute inset-6 sm:inset-10 border border-primary/30 rounded-full animate-[spin_15s_linear_infinite_reverse]"></div>

                            <div className="absolute inset-0 flex items-center justify-center">
                                <div className="relative glass p-5 sm:p-8 rounded-3xl border border-primary/40 shadow-2xl shadow-primary/20 bg-background/50 backdrop-blur-xl">
                                    <Shield className="w-20 h-20 sm:w-32 sm:h-32 text-primary drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
                                    <div className="absolute -top-3 -right-3 sm:-top-4 sm:-right-4 w-9 h-9 sm:w-12 sm:h-12 bg-safe rounded-xl flex items-center justify-center shadow-lg border border-white/10">
                                        <Lock className="w-4 h-4 sm:w-6 sm:h-6 text-background" />
                                    </div>
                                    <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:-bottom-6 sm:-left-6 px-3 sm:px-4 py-1.5 sm:py-2 glass rounded-lg border border-card-border text-[10px] font-mono whitespace-nowrap">
                                        Vulnerability Scan: 100% Secure
                                    </div>
                                </div>
                            </div>

                            {/* Floating Elements */}
                            {[0, 60, 120, 180, 240, 300].map((deg, i) => (
                                <div
                                    key={i}
                                    className="hidden sm:block absolute top-1/2 left-1/2 w-3 md:w-4 h-3 md:h-4 rounded-full bg-primary/40"
                                    style={{
                                        transform: `rotate(${deg}deg) translate(clamp(140px, 24vw, 220px))`,
                                    }}
                                ></div>
                            ))}
                        </div>
                    </motion.div>
                </div>
            </section>

            {/* Features Grid */}
            <section id="features" className="py-16 md:py-20 px-4 sm:px-6 md:px-8 bg-card/5">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-10 md:mb-16 space-y-4">
                        <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold">Enterprise-Grade AI Security</h2>
                        <p className="text-secondary max-w-2xl mx-auto">Built for high-velocity engineering teams integrating LLMs into their core workflows.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                        {[
                            { icon: Cpu, title: 'AI-Aware Detection', text: 'Trained on millions of LLM-generated code patterns to catch subtle logic flaws standard linters miss.' },
                            { icon: Globe, title: 'Hallucination Discovery', text: 'Identify fake libraries, non-existent API calls, and insecure default configurations in AI code.' },
                            { icon: Code, title: 'Real-time Risk Scoring', text: 'Get instant feedback on your code quality with our 0-10 risk meter and OWASP mapping.' },
                        ].map((feature, i) => (
                            <motion.div
                                key={i}
                                whileHover={{ y: -5 }}
                                className="glass p-6 sm:p-8 rounded-2xl border border-card-border hover:border-primary/50 transition-all"
                            >
                                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
                                    <feature.icon className="w-6 h-6 text-primary" />
                                </div>
                                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                                <p className="text-secondary leading-relaxed">{feature.text}</p>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Architecture Section */}
            <section id="security" className="py-16 md:py-24 px-4 sm:px-6 md:px-8 relative bg-card/5 overflow-hidden">
                <div className="max-w-6xl mx-auto">
                    <div className="flex flex-col md:flex-row items-center gap-10 md:gap-16">
                        <div className="flex-1 space-y-6 md:space-y-8">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-safe/10 border border-safe/20 text-xs font-bold text-safe uppercase tracking-widest">
                                <Lock className="w-3 h-3" /> Local-First Pipeline
                            </div>
                            <h2 className="text-3xl sm:text-4xl md:text-6xl font-extrabold leading-tight">
                                Your Code, <br />
                                <span className="gradient-text">Audited Locally</span>
                            </h2>
                            <p className="text-base sm:text-lg text-secondary leading-relaxed">
                                Run line-level GraphCodeBERT detection and local Ollama patch generation
                                with per-user scan histories stored in your configured PostgreSQL database.
                            </p>
                            <ul className="space-y-4">
                                {[
                                    'Line-Level Vulnerability & Hallucination Classification',
                                    'Authenticated Scan & Remediation API Keys',
                                    'Local Ollama Patch Generation (qwen2.5-coder)',
                                    'Exportable PDF Forensic Audit Reports'
                                ].map((item, i) => (
                                    <li key={i} className="flex items-center gap-3 text-sm font-medium">
                                        <div className="w-5 h-5 rounded-full bg-safe/20 flex items-center justify-center flex-shrink-0">
                                            <Shield className="w-3 h-3 text-safe" />
                                        </div>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="w-full flex-1 relative">
                            <div className="glass p-5 sm:p-8 rounded-3xl border border-card-border shadow-2xl relative z-10">
                                <div className="space-y-4 sm:space-y-6">
                                    <div className="flex items-center justify-between gap-3 p-3.5 sm:p-4 bg-background/50 rounded-2xl border border-card-border">
                                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                                                <Shield className="w-5 h-5 text-primary" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold truncate">GraphCodeBERT Scanner</p>
                                                <p className="text-[10px] text-secondary truncate">5-line sliding window classifier</p>
                                            </div>
                                        </div>
                                        <div className="px-3 py-1 bg-safe/20 text-safe text-[10px] font-bold rounded-full shrink-0">READY</div>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 p-3.5 sm:p-4 bg-background/50 rounded-2xl border border-card-border">
                                        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
                                                <Lock className="w-5 h-5 text-blue-500" />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold truncate">Session & Bearer Auth</p>
                                                <p className="text-[10px] text-secondary truncate">SHA-256 hashed API keys</p>
                                            </div>
                                        </div>
                                        <div className="px-3 py-1 bg-safe/20 text-safe text-[10px] font-bold rounded-full shrink-0">ACTIVE</div>
                                    </div>
                                </div>
                            </div>
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-primary/20 blur-[80px] rounded-full -z-10"></div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Pricing Section */}
            <section id="pricing" className="py-16 md:py-24 px-4 sm:px-6 md:px-8">
                <div className="max-w-6xl mx-auto">
                    <div className="text-center mb-12 md:mb-16 space-y-4">
                        <h2 className="text-3xl sm:text-4xl md:text-6xl font-extrabold leading-tight">
                            Simple, Transparent <br />
                            <span className="gradient-text">Pricing for Everyone</span>
                        </h2>
                        <p className="text-base sm:text-lg text-secondary max-w-2xl mx-auto">Scale your security as your team grows.</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                        {[
                            {
                                name: 'Developer',
                                price: '$0',
                                desc: 'Perfect for individual builders.',
                                features: ['100 scans per month', 'Standard analysis', 'Community support', 'VS Code extension'],
                                highlight: false
                            },
                            {
                                name: 'Startup',
                                price: '$49',
                                desc: 'For growing engineering teams.',
                                features: ['Unlimited scans', 'Advanced neural analysis', 'Priority support', 'Team dashboard', 'Chrome extension'],
                                highlight: true
                            },
                            {
                                name: 'Enterprise',
                                price: 'Custom',
                                desc: 'Security at scale for corp.',
                                features: ['On-prem deployment', 'SAML/SSO', 'Custom AI training', 'Dedicated manager', 'API access'],
                                highlight: false
                            }
                        ].map((plan, i) => (
                            <motion.div
                                key={i}
                                whileHover={{ y: -10 }}
                                className={`relative glass p-6 sm:p-8 rounded-3xl border ${plan.highlight ? 'border-primary shadow-2xl shadow-primary/20' : 'border-card-border'} flex flex-col`}
                            >
                                {plan.highlight && (
                                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 bg-blue-600 text-white text-[10px] font-bold rounded-full">
                                        MOST POPULAR
                                    </div>
                                )}
                                <div className="mb-8">
                                    <h3 className="text-xl font-bold mb-2">{plan.name}</h3>
                                    <div className="flex items-baseline gap-1">
                                        <span className="text-4xl font-extrabold">{plan.price}</span>
                                        {plan.price !== 'Custom' && <span className="text-secondary text-sm">/mo</span>}
                                    </div>
                                    <p className="text-secondary text-sm mt-4">{plan.desc}</p>
                                </div>
                                <div className="space-y-4 mb-8 flex-1">
                                    {plan.features.map((feature, j) => (
                                        <div key={j} className="flex items-center gap-3 text-sm">
                                            <Shield className="w-4 h-4 text-primary" />
                                            <span>{feature}</span>
                                        </div>
                                    ))}
                                </div>
                                <Link
                                    href="/signup"
                                    className={`w-full py-4 rounded-xl font-bold transition-all text-center ${plan.highlight ? 'bg-blue-600 text-white hover:bg-blue-500 shadow-xl' : 'glass border border-card-border hover:bg-card'}`}
                                >
                                    Get Started
                                </Link>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>
            </main>

            {/* Footer */}
            <footer className="py-12 px-4 sm:px-6 md:px-8 border-t border-card-border">
                <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-2 grayscale hover:grayscale-0 transition-all">
                        <Shield className="w-6 h-6 text-primary" />
                        <span className="font-bold">CodeTrust AI</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-4 md:gap-8 text-sm text-secondary">
                        <a href="#features" className="hover:text-foreground">Features</a>
                        <a href="#security" className="hover:text-foreground">Architecture</a>
                        <Link href="/login" className="hover:text-foreground">Sign In</Link>
                        <Link href="/signup" className="hover:text-foreground">Get Started</Link>
                    </div>
                    <p className="text-xs text-secondary">© 2026 CodeTrust AI. All rights reserved.</p>
                </div>
            </footer>
        </div>
    );
}
