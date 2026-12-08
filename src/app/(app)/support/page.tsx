'use client';

import { useState, useMemo } from 'react';
import { HelpCircle, Search, ChevronRight, LifeBuoy, Code, Clock, Key, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

const FAQS = [
  {
    q: 'How does line-level vulnerability detection work?',
    a: 'CodeTrust AI sends your snippet to the Flask ML backend, which runs a fine-tuned GraphCodeBERT sequence classifier over a 5-line sliding context window and flags unsafe or hallucinated guard patterns.',
  },
  {
    q: 'How do I authenticate external scan requests with an API key?',
    a: 'Create a key in Settings -> API Keys and include it as an Authorization: Bearer <key> header (or x-api-key) when calling POST /api/scan or POST /api/fix.',
  },
  {
    q: 'How does automated patch generation work?',
    a: 'When you request a fix from Analyze or Reports, the backend passes the flagged lines to the configured local Ollama model (qwen2.5-coder:1.5b) and saves the returned remediation to your scan record.',
  },
  {
    q: 'What is stored in PostgreSQL when I run a scan?',
    a: 'Your submitted code snippet, line-level vulnerability findings, scan timestamp, and any generated remediation code are saved in PostgreSQL so you can review history, inspect reports, and export PDF summaries.',
  },
];

export default function SupportPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  const filteredFaqs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return FAQS;
    return FAQS.filter(
      (faq) => faq.q.toLowerCase().includes(q) || faq.a.toLowerCase().includes(q)
    );
  }, [searchTerm]);

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-5xl mx-auto relative min-h-screen">
      <div className="text-center space-y-5 sm:space-y-6 py-4 sm:py-8 md:py-12 relative z-10">
        <div className="inline-flex py-2 px-4 glass rounded-full border border-primary/20 bg-primary/5 mb-2 sm:mb-4">
          <span className="text-[10px] font-black text-primary uppercase tracking-widest flex items-center gap-2">
            <LifeBuoy className="w-3.5 h-3.5" /> Documentation & Help
          </span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-6xl font-black italic tracking-tighter">
          How can we <span className="gradient-text">Assist?</span>
        </h1>
        <p className="text-secondary text-sm md:text-base max-w-2xl mx-auto font-medium">
          Search answers about scanning, API keys, and remediation workflows.
        </p>

        <div className="max-w-2xl mx-auto relative mt-6 sm:mt-8 group">
          <Search className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary group-focus-within:text-primary transition-colors" />
          <input
            type="text"
            aria-label="Search FAQs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search scanning, API keys, Ollama..."
            className="w-full pl-11 sm:pl-14 md:pl-16 pr-4 md:pr-6 py-3.5 sm:py-4 md:py-5 bg-card/30 glass border border-card-border rounded-2xl sm:rounded-3xl text-sm font-bold focus:outline-none focus:border-primary/50 focus:bg-card transition-all placeholder:text-secondary/50 shadow-2xl"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
        {[
          {
            icon: Code,
            label: 'Analyze Code',
            desc: 'Scan Python or JavaScript snippets line-by-line.',
            href: '/analyze',
            color: 'text-primary',
          },
          {
            icon: Clock,
            label: 'Scan History',
            desc: 'Review past audits and export PDF forensic reports.',
            href: '/history',
            color: 'text-safe',
          },
          {
            icon: Key,
            label: 'API Keys',
            desc: 'Generate and revoke bearer keys for API scans.',
            href: '/settings?tab=api',
            color: 'text-hallucinated',
          },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="glass p-6 md:p-8 rounded-3xl border border-card-border hover:border-primary/30 transition-all group block"
          >
            <item.icon className={`w-8 h-8 ${item.color} mb-6 group-hover:scale-110 transition-transform`} />
            <h3 className="text-lg font-black italic mb-2 tracking-tight">{item.label}</h3>
            <p className="text-xs text-secondary leading-relaxed mb-6 font-medium">{item.desc}</p>
            <div className="flex items-center gap-2 text-[10px] font-black text-primary uppercase tracking-widest group-hover:gap-3 transition-all">
              Open <ArrowRight className="w-3 h-3" />
            </div>
          </Link>
        ))}
      </div>

      <div className="space-y-6 pt-6 relative z-10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-card border border-card-border flex items-center justify-center">
            <HelpCircle className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-2xl font-black italic">
            Frequent <span className="gradient-text">Questions</span>
          </h2>
        </div>

        <div className="space-y-4">
          {filteredFaqs.length === 0 ? (
            <div className="glass rounded-2xl border border-card-border p-8 text-center text-secondary text-sm">
              No matching help articles found for &quot;{searchTerm}&quot;.
            </div>
          ) : (
            filteredFaqs.map((faq, i) => (
              <div key={faq.q} className="glass rounded-2xl border border-card-border overflow-hidden">
                <button
                  type="button"
                  aria-expanded={expandedFaq === i}
                  onClick={() => setExpandedFaq(expandedFaq === i ? null : i)}
                  className="w-full flex items-center justify-between gap-3 p-4 sm:p-5 text-left hover:bg-card/30 transition-colors group"
                >
                  <span className="text-sm font-bold leading-snug group-hover:text-primary transition-colors">
                    {faq.q}
                  </span>
                  <ChevronRight
                    className={`w-5 h-5 shrink-0 text-secondary transition-transform duration-300 ${
                      expandedFaq === i ? 'rotate-90 text-primary' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {expandedFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="px-4 sm:px-5 pb-4 sm:pb-5"
                    >
                      <p className="text-xs text-secondary leading-relaxed pt-2 border-t border-card-border/50">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
