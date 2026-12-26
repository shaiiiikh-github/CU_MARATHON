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
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <header>
        <h1 className="text-lg font-semibold text-foreground">
          Support
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Answers about scanning, API keys, and remediation workflows.
        </p>
      </header>

      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
          aria-hidden="true"
        />
        <input
          type="text"
          aria-label="Search FAQs"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search scanning, API keys, Ollama"
          className="w-full pl-9 pr-3 py-2 bg-background border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
        />
      </div>

      <section aria-labelledby="shortcuts-heading">
        <h2
          id="shortcuts-heading"
          className="text-sm font-medium text-foreground"
        >
          Shortcuts
        </h2>
        <ul className="mt-3 border border-card-border rounded-md divide-y divide-card-border">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-card transition-colors"
                >
                  <Icon
                    className="w-4 h-4 text-secondary shrink-0"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">
                      {item.label}
                    </span>
                    <span className="block text-xs text-secondary">
                      {item.desc}
                    </span>
                  </span>
                  <ChevronRight
                    className="w-4 h-4 text-secondary shrink-0"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="faq-heading">
        <div className="flex items-center gap-2">
          <HelpCircle
            className="w-4 h-4 text-secondary"
            aria-hidden="true"
          />
          <h2
            id="faq-heading"
            className="text-sm font-medium text-foreground"
          >
            Frequently asked questions
          </h2>
        </div>

        <div className="mt-3">
          {filteredFaqs.length === 0 ? (
            <div className="border border-card-border rounded-md p-6 text-center text-sm text-secondary">
              No matching help articles found for &quot;{searchTerm}&quot;.
            </div>
          ) : (
            <ul className="border border-card-border rounded-md divide-y divide-card-border">
              {filteredFaqs.map((faq, i) => (
                <li key={faq.q}>
                  <button
                    type="button"
                    aria-expanded={expandedFaq === i}
                    onClick={() =>
                      setExpandedFaq(expandedFaq === i ? null : i)
                    }
                    className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-card transition-colors"
                  >
                    <span className="text-sm text-foreground">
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
                    <div className="px-4 pb-3">
                      <p className="text-sm text-secondary border-t border-card-border pt-3">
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
  );
}
