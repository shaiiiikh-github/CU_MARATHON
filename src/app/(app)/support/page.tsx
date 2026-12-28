// src/app/(app)/support/page.tsx
'use client';

import { useState, useMemo } from 'react';
import { HelpCircle, Search, ChevronRight, Code, Clock, Key } from 'lucide-react';
import Link from 'next/link';

const FAQS = [
  {
    q: 'How does line-level vulnerability detection work?',
    a: 'CodeTrust AI sends your snippet to the Flask ML backend, which runs deterministic Python and JavaScript security rules (covering eval/exec, python -c / sh -c, os.system, shell=True, pickle.loads, dynamic innerHTML, and string-built SQL) alongside a fine-tuned GraphCodeBERT 5-line context classifier.',
  },
  {
    q: 'How do I authenticate external scan requests with an API key?',
    a: 'Create a key in Settings -> API Keys and include it as an Authorization: Bearer <key> header (or x-api-key) when calling POST /api/scan or POST /api/fix.',
  },
  {
    q: 'How does automated patch generation work?',
    a: 'When you request a fix from Analyze or Reports, the backend sends the flagged lines to the configured Ollama model (qwen2.5-coder:1.5b), verifies the generated code against the same deterministic security rules (rejecting unsafe patches with HTTP 422), and saves valid fixes to your scan record.',
  },
  {
    q: 'What is stored in PostgreSQL when I run a scan?',
    a: 'Your submitted code snippet, selected language, line-level findings, scan timestamp, and any saved remediation code are stored in PostgreSQL per user so you can review history, inspect reports, and export PDF summaries.',
  },
];

const QUICK_LINKS = [
  {
    icon: Code,
    label: 'Analyze code',
    desc: 'Scan Python or JavaScript snippets line by line.',
    href: '/analyze',
  },
  {
    icon: Clock,
    label: 'Scan history',
    desc: 'Review past scans and export PDF reports.',
    href: '/history',
  },
  {
    icon: Key,
    label: 'API keys',
    desc: 'Create and revoke bearer keys for API scans.',
    href: '/settings?tab=api',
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
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-[1400px] mx-auto">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-card-border pb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            {'// Support'}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground">
            Support &amp; API reference
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Documentation for line-level scanning, Bearer API keys, and remediation workflows.
          </p>
        </div>

        <div className="relative w-full md:w-80 shrink-0">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search FAQs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search FAQs (keys, rules, Ollama...)"
            className="w-full pl-10 pr-4 py-2 bg-background border border-card-border rounded-full text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors"
          />
        </div>
      </header>

      <div className="divide-y divide-card-border">
        <section
          aria-labelledby="shortcuts-heading"
          className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-4 space-y-1.5">
            <h2
              id="shortcuts-heading"
              className="text-base font-semibold text-foreground"
            >
              Workspace shortcuts
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              Jump straight into the analyzer, past scan results, or Bearer API key management.
            </p>
          </div>

          <ul className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="surface-raised h-full flex items-start gap-3 p-4 rounded-xl border border-card-border bg-card hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                  >
                    <span className="w-9 h-9 rounded-lg bg-surface-code border border-card-border flex items-center justify-center shrink-0">
                      <Icon
                        className="w-4 h-4 text-primary"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="flex items-center justify-between gap-2 text-sm font-medium text-foreground">
                        <span>{item.label}</span>
                        <ChevronRight
                          className="w-3.5 h-3.5 text-secondary shrink-0"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="block text-xs text-secondary leading-relaxed">
                        {item.desc}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="api-ref-heading"
          className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-4 space-y-1.5">
            <h2
              id="api-ref-heading"
              className="text-base font-semibold text-foreground"
            >
              Programmatic scan API
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              Send authenticated JSON requests to <span className="font-mono text-foreground">/api/scan</span> or{' '}
              <span className="font-mono text-foreground">/api/fix</span> using a key generated in Settings.
            </p>
          </div>

          <div className="lg:col-span-8 surface-raised border border-card-border rounded-xl bg-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-card-border bg-card-elevated flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                </span>
                <span className="font-mono text-xs text-foreground truncate">
                  POST /api/scan
                </span>
              </div>
              <span className="font-mono text-[11px] text-secondary shrink-0">
                Bearer API key auth
              </span>
            </div>
            <pre className="p-4 bg-surface-code font-mono text-xs text-foreground overflow-x-auto leading-relaxed">
              <code>{`curl -X POST http://localhost:3000/api/scan \\
  -H "Authorization: Bearer ct_live_..." \\
  -H "Content-Type: application/json" \\
  -d '{"code":"os.system(cmd)","language":"python"}'`}</code>
            </pre>
          </div>
        </section>

        <section
          aria-labelledby="faq-heading"
          className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-4 space-y-1.5">
            <h2
              id="faq-heading"
              className="text-base font-semibold text-foreground flex items-center gap-2"
            >
              <HelpCircle
                className="w-4 h-4 text-primary shrink-0"
                aria-hidden="true"
              />
              Frequently asked questions
            </h2>
            <p className="text-sm text-secondary leading-relaxed">
              Details on deterministic rules, GraphCodeBERT detection, Ollama remediation verification, and PostgreSQL storage.
            </p>
          </div>

          <div className="lg:col-span-8">
            {filteredFaqs.length === 0 ? (
              <div className="border border-card-border rounded-xl bg-card p-6 text-center text-sm text-secondary">
                No matching help articles found for &quot;{searchTerm}&quot;.
              </div>
            ) : (
              <ul className="surface-raised border border-card-border rounded-xl bg-card divide-y divide-card-border overflow-hidden">
                {filteredFaqs.map((faq, i) => (
                  <li key={faq.q}>
                    <button
                      type="button"
                      aria-expanded={expandedFaq === i}
                      onClick={() =>
                        setExpandedFaq(expandedFaq === i ? null : i)
                      }
                      className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-card-elevated transition-colors"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {faq.q}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 text-secondary transition-transform ${
                          expandedFaq === i ? 'rotate-90' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {expandedFaq === i && (
                      <div className="px-5 pb-4">
                        <p className="text-sm text-secondary border-t border-card-border pt-3 leading-relaxed">
                          {faq.a}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
