// src/app/(public)/page.tsx
'use client';

import { useState } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  Menu,
  X,
  Lock,
  ChevronRight,
  ChevronLeft,
  Terminal,
  GitCompare,
  Cpu,
} from 'lucide-react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import AnnotatedCodeViewer, {
  type CodeAnnotation,
} from '@/components/AnnotatedCodeViewer';
import DiffViewer from '@/components/DiffViewer';

interface HeroExample {
  id: string;
  label: string;
  filename: string;
  languageLabel: string;
  originalCode: string;
  fixedCode: string;
  annotations: CodeAnnotation[];
}

const HERO_EXAMPLES: HeroExample[] = [
  {
    id: 'python-sqli',
    label: 'Python API endpoint',
    filename: 'user_service.py',
    languageLabel: 'Python',
    originalCode: [
      'import sqlite3',
      'import os',
      '',
      'def load_user_report(user_id, export_dir):',
      '    cursor.execute(f"SELECT * FROM users WHERE id = {user_id}")',
      '    row = cursor.fetchone()',
      '    os.system("tar -czf report.tgz " + export_dir)',
      '    return row',
    ].join('\n'),
    fixedCode: [
      'import sqlite3',
      'import subprocess',
      '',
      'def load_user_report(user_id, export_dir):',
      '    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))',
      '    row = cursor.fetchone()',
      '    subprocess.run(["tar", "-czf", "report.tgz", export_dir], shell=False, check=True)',
      '    return row',
    ].join('\n'),
    annotations: [
      {
        id: 'ex-py-1',
        line: 5,
        severity: 'CRITICAL',
        title: 'SQL Injection',
        ruleName: 'SQL Injection (string-built query)',
        description:
          'Interpolating user_id directly into an f-string SQL query lets untrusted input alter the query structure. Use parameterized bindings.',
      },
      {
        id: 'ex-py-2',
        line: 7,
        severity: 'CRITICAL',
        title: 'OS Command Injection',
        ruleName: 'Command Injection (os.system)',
        description:
          'Concatenating export_dir into os.system invokes a shell interpreter. Pass an argument array to subprocess.run with shell=False.',
      },
    ],
  },
  {
    id: 'js-dom-eval',
    label: 'JavaScript handler',
    filename: 'preview_widget.js',
    languageLabel: 'JavaScript',
    originalCode: [
      'function renderWidget(container, payload) {',
      '    const parsed = eval("(" + payload.expr + ")");',
      '    container.innerHTML = payload.commentHtml;',
      '    return parsed;',
      '}',
    ].join('\n'),
    fixedCode: [
      'function renderWidget(container, payload) {',
      '    const parsed = JSON.parse(payload.expr);',
      '    container.textContent = payload.commentHtml;',
      '    return parsed;',
      '}',
    ].join('\n'),
    annotations: [
      {
        id: 'ex-js-1',
        line: 2,
        severity: 'CRITICAL',
        title: 'Arbitrary Code Execution',
        ruleName: 'Code Injection (eval/exec)',
        description:
          'Evaluating dynamic expressions with eval executes arbitrary JavaScript in the caller context. Parse structured data with JSON.parse.',
      },
      {
        id: 'ex-js-2',
        line: 3,
        severity: 'CRITICAL',
        title: 'DOM Cross-Site Scripting',
        ruleName: 'DOM XSS (innerHTML)',
        description:
          'Assigning unescaped input directly to innerHTML injects executable HTML or event handlers. Assign plain text via textContent.',
      },
    ],
  },
];

const PIPELINE_STEPS = [
  {
    icon: Terminal,
    title: 'Deterministic security rules',
    detail:
      'Catches eval/exec on variables, python -c / sh -c with variables, os.system, shell=True, pickle.loads, dynamic innerHTML, and string-built SQL directly with exact rule attribution and no fabricated confidence scores.',
  },
  {
    icon: Cpu,
    title: 'GraphCodeBERT 5-line classifier',
    detail:
      'Evaluates each non-boilerplate line in a 5-line sliding window to surface additional unsafe patterns and hallucinated sanitizer calls (such as non-existent SQLSanitizer or QueryGuard wrappers).',
  },
  {
    icon: GitCompare,
    title: 'Rule-gated patch diffs',
    detail:
      'Fix generation queries the configured Ollama model (qwen2.5-coder:1.5b), runs every generated patch back through the security rules, rejects unsafe suggestions with HTTP 422, and shows a line-by-line diff before you apply.',
  },
];

const ARCHITECTURE_NOTES = [
  'Next.js App Router proxies /api/scan and /api/fix server-side to ML_BACKEND_URL using the shared X-ML-Secret header.',
  'Flask backend (local or hosted on Hugging Face Spaces) runs deterministic rules plus GraphCodeBERT and rejects unauthenticated requests with HTTP 401.',
  'PostgreSQL stores per-user scan records, line-level findings, remediated snippets, and hashed Bearer API keys (ct_live_*).',
  'Single-scan PDF exports (/api/reports/[scanId]/export) and full-history PDF exports (/api/history/export) are scoped to the authenticated owner.',
];

type HeroStage = 'inspect' | 'findings' | 'diff';

export default function LandingPage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [exampleIdx, setExampleIdx] = useState(0);
  const [stage, setStage] = useState<HeroStage>('findings');
  const [selectedLine, setSelectedLine] = useState<number | null>(5);

  const activeExample = HERO_EXAMPLES[exampleIdx];

  const handleSelectExample = (idx: number) => {
    setExampleIdx(idx);
    setSelectedLine(HERO_EXAMPLES[idx].annotations[0]?.line ?? null);
  };

  const stages: Array<{ id: HeroStage; label: string }> = [
    { id: 'inspect', label: '1. Source snippet' },
    { id: 'findings', label: '2. Annotated findings' },
    { id: 'diff', label: '3. Patch diff' },
  ];

  const currentStageIdx = stages.findIndex((s) => s.id === stage);

  return (
    <div className="bg-background min-h-screen text-foreground overflow-x-hidden flex flex-col">
      <header className="sticky top-0 w-full z-40 bg-card border-b border-card-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              CodeTrust AI
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm" aria-label="Landing">
            <a
              href="#how-it-works"
              className="text-secondary hover:text-foreground transition-colors"
            >
              How it works
            </a>
            <a
              href="#security"
              className="text-secondary hover:text-foreground transition-colors"
            >
              Architecture
            </a>
            <ThemeToggle />
            <Link
              href="/login"
              className="text-secondary hover:text-foreground transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded-md font-medium hover:opacity-90 transition-opacity"
            >
              Create account
            </Link>
          </nav>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMenuOpen}
              className="p-2 rounded-md text-secondary hover:text-foreground hover:bg-card-elevated"
            >
              {isMenuOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {isMenuOpen && (
          <div className="border-t border-card-border bg-card md:hidden">
            <div className="flex flex-col p-4 gap-1">
              <a
                href="#how-it-works"
                onClick={() => setIsMenuOpen(false)}
                className="px-3 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card-elevated"
              >
                How it works
              </a>
              <a
                href="#security"
                onClick={() => setIsMenuOpen(false)}
                className="px-3 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card-elevated"
              >
                Architecture
              </a>
              <Link
                href="/login"
                onClick={() => setIsMenuOpen(false)}
                className="px-3 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card-elevated"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                onClick={() => setIsMenuOpen(false)}
                className="mt-2 px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium text-center hover:opacity-90"
              >
                Create account
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <section className="px-4 sm:px-6 py-10 sm:py-14 lg:py-16 border-b border-card-border">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5 space-y-5 pt-1">
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.15] text-foreground">
                Line-level code review for AI-written Python and JavaScript
              </h1>
              <p className="text-base text-secondary leading-relaxed">
                CodeTrust AI checks each line with deterministic security rules and a fine-tuned GraphCodeBERT classifier, attributes exact rule matches, and verifies generated patches before showing a diff.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href="/analyze"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  Open analyzer
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center px-4 py-2.5 bg-card border border-card-border text-foreground rounded-md text-sm font-medium hover:border-card-border-strong transition-colors"
                >
                  Create account
                </Link>
              </div>

              <dl className="pt-4 border-t border-card-border grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-secondary">Supported languages</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    Python and JavaScript
                  </dd>
                </div>
                <div>
                  <dt className="text-secondary">Rule classes covered</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    SQLi, XSS, eval/exec, shell, pickle
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 border border-card-border rounded-md bg-card overflow-hidden">
              <div className="px-4 py-2.5 border-b border-card-border bg-card-elevated flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-foreground">
                  Example — no sign-in required
                </span>

                <div className="flex items-center gap-1" role="group" aria-label="Example snippets">
                  {HERO_EXAMPLES.map((ex, idx) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleSelectExample(idx)}
                      aria-pressed={exampleIdx === idx}
                      className={`px-2.5 py-1 rounded text-xs transition-colors ${
                        exampleIdx === idx
                          ? 'bg-background text-foreground border border-card-border-strong font-medium'
                          : 'text-secondary hover:text-foreground border border-transparent'
                      }`}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="px-4 py-2 border-b border-card-border bg-card flex flex-wrap items-center justify-between gap-2"
                role="tablist"
                aria-label="Example review step"
              >
                <div className="flex flex-wrap gap-1.5">
                  {stages.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={stage === item.id}
                      onClick={() => setStage(item.id)}
                      className={`px-2.5 py-1 rounded text-xs transition-colors ${
                        stage === item.id
                          ? 'bg-primary text-primary-foreground font-medium'
                          : 'bg-background border border-card-border text-secondary hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={currentStageIdx <= 0}
                    onClick={() => setStage(stages[currentStageIdx - 1].id)}
                    aria-label="Previous example step"
                    className="p-1 rounded border border-card-border text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={currentStageIdx >= stages.length - 1}
                    onClick={() => setStage(stages[currentStageIdx + 1].id)}
                    aria-label="Next example step"
                    className="p-1 rounded border border-card-border text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-3 sm:p-4 bg-background">
                {stage === 'inspect' && (
                  <AnnotatedCodeViewer
                    code={activeExample.originalCode}
                    filename={activeExample.filename}
                    languageLabel={activeExample.languageLabel}
                    annotations={[]}
                    showInlineAnnotation={false}
                  />
                )}

                {stage === 'findings' && (
                  <div className="space-y-2.5">
                    <p className="text-xs text-secondary">
                      Select a highlighted line number in the margin rail to inspect its rule annotation.
                    </p>
                    <AnnotatedCodeViewer
                      code={activeExample.originalCode}
                      filename={activeExample.filename}
                      languageLabel={activeExample.languageLabel}
                      annotations={activeExample.annotations}
                      selectedLine={selectedLine}
                      onSelectLine={(line) => setSelectedLine(line)}
                      showInlineAnnotation={true}
                    />
                  </div>
                )}

                {stage === 'diff' && (
                  <DiffViewer
                    originalCode={activeExample.originalCode}
                    fixedCode={activeExample.fixedCode}
                    title={`${activeExample.filename} — suggested remediation diff`}
                  />
                )}
              </div>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="px-4 sm:px-6 py-12 sm:py-16 border-b border-card-border"
        >
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                How analysis works
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Deterministic rules enforce hard vulnerability guarantees alongside model classification and patch checking.
              </p>
            </div>

            <div className="lg:col-span-8 border border-card-border rounded-md bg-card divide-y divide-card-border">
              {PIPELINE_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="p-4 sm:p-5 flex gap-3.5">
                    <span className="w-8 h-8 rounded-md bg-background border border-card-border flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                    </span>
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <p className="text-sm text-secondary leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="security" className="px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                Deployment and data isolation
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Scans run through server-side Next.js API routes to your configured Flask + GraphCodeBERT + Ollama backend.
              </p>
            </div>

            <ul className="lg:col-span-8 border border-card-border rounded-md bg-card divide-y divide-card-border">
              {ARCHITECTURE_NOTES.map((note) => (
                <li key={note} className="p-4 flex items-start gap-3 text-sm text-foreground">
                  <Lock className="w-4 h-4 text-secondary mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="px-4 sm:px-6 py-6 border-t border-card-border bg-card">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">
              CodeTrust AI
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-secondary">
            <a href="#how-it-works" className="hover:text-foreground">
              How it works
            </a>
            <a href="#security" className="hover:text-foreground">
              Architecture
            </a>
            <Link href="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Create account
            </Link>
          </div>
          <p className="text-xs text-secondary">© 2026 CodeTrust AI</p>
        </div>
      </footer>
    </div>
  );
}
