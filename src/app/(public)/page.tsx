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
    step: '01',
    tag: 'eval / os.system / SQLi / innerHTML',
    icon: Terminal,
    title: 'Deterministic security rules',
    detail:
      'Catches eval/exec on variables, python -c / sh -c with variables, os.system, shell=True, pickle.loads, dynamic innerHTML, and string-built SQL directly with exact rule attribution and no fabricated confidence scores.',
  },
  {
    step: '02',
    tag: '5-line sliding context window',
    icon: Cpu,
    title: 'GraphCodeBERT classifier',
    detail:
      'Evaluates each non-boilerplate line in a 5-line sliding window to surface additional unsafe patterns and hallucinated sanitizer calls (such as non-existent SQLSanitizer or QueryGuard wrappers).',
  },
  {
    step: '03',
    tag: 'HTTP 422 gate on unsafe output',
    icon: GitCompare,
    title: 'Rule-gated patch diffs',
    detail:
      'Fix generation queries the configured Ollama model (qwen2.5-coder:1.5b), runs every generated patch back through the security rules, rejects unsafe suggestions with HTTP 422, and shows a line-by-line diff before you apply.',
  },
];

const ARCHITECTURE_NOTES = [
  {
    tag: 'POST /api/scan · POST /api/fix',
    text: 'Next.js App Router proxies scan and remediation requests server-side to ML_BACKEND_URL using the shared X-ML-Secret header.',
  },
  {
    tag: 'Flask · HTTP 401 gate',
    text: 'ML backend (local or Hugging Face Spaces) enforces deterministic rules alongside GraphCodeBERT and rejects unauthenticated requests.',
  },
  {
    tag: 'PostgreSQL · ct_live_*',
    text: 'Per-user scan records, line-level findings, saved remediations, and hashed Bearer API keys stay isolated per account.',
  },
  {
    tag: 'application/pdf exports',
    text: 'Single-scan exports (/api/reports/[scanId]/export) and history summaries (/api/history/export) verify scan ownership before streaming PDF bytes.',
  },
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
              className="btn-primary px-3.5 py-1.5 bg-primary text-primary-foreground rounded-md font-medium hover:opacity-90 transition-opacity"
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
        <section className="bg-hero-grid px-4 sm:px-6 py-12 sm:py-16 lg:py-20 border-b border-card-border">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-5 pt-2">
              <p className="font-mono text-xs text-primary">
                Deterministic rules · GraphCodeBERT · Diff verification
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] leading-[1.12] text-foreground">
                Line-level security review for AI-written code
              </h1>
              <p className="text-base text-secondary leading-relaxed">
                CodeTrust AI checks Python and JavaScript line by line with hard security rules and a fine-tuned GraphCodeBERT classifier, attributes exact rule matches, and verifies generated patches before showing a diff.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href="/analyze"
                  className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  Open analyzer
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/signup"
                  className="surface-raised inline-flex items-center justify-center px-4 py-2.5 bg-card border border-card-border text-foreground rounded-md text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                >
                  Create account
                </Link>
              </div>

              <dl className="pt-5 border-t border-card-border grid grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-secondary">Supported languages</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground">
                    Python · JavaScript
                  </dd>
                </div>
                <div>
                  <dt className="text-secondary">Rule coverage</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground">
                    SQLi · XSS · eval · shell · pickle
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 surface-raised border border-card-border-strong rounded-lg bg-card overflow-hidden">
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
                className="px-3 sm:px-4 py-2 border-b border-card-border bg-card flex items-center justify-between gap-2"
              >
                <div
                  role="tablist"
                  aria-label="Example review step"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                >
                  {stages.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={stage === item.id}
                      onClick={() => setStage(item.id)}
                      className={`px-2.5 py-1 rounded text-xs whitespace-nowrap transition-colors shrink-0 ${
                        stage === item.id
                          ? 'bg-primary text-primary-foreground font-medium'
                          : 'bg-background border border-card-border text-secondary hover:text-foreground'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="hidden sm:flex items-center gap-1 shrink-0">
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
                  <AnnotatedCodeViewer
                    code={activeExample.originalCode}
                    filename={activeExample.filename}
                    languageLabel={activeExample.languageLabel}
                    annotations={activeExample.annotations}
                    selectedLine={selectedLine}
                    onSelectLine={(line) => setSelectedLine(line)}
                    showInlineAnnotation={true}
                  />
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
          className="px-4 sm:px-6 py-14 sm:py-18 border-b border-card-border"
        >
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Three-stage verification pipeline
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Deterministic rules enforce hard vulnerability guarantees alongside model classification and patch checking.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PIPELINE_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <article
                    key={step.title}
                    className="surface-raised border border-card-border rounded-lg bg-card p-5 flex flex-col justify-between gap-4 hover:border-card-border-strong transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="w-8 h-8 rounded-md bg-surface-code border border-card-border flex items-center justify-center">
                          <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-xs text-secondary tabular-nums">
                          {step.step}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <p className="text-sm text-secondary leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                    <p className="pt-3 border-t border-card-border font-mono text-[11px] text-secondary truncate">
                      {step.tag}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section
          id="security"
          className="px-4 sm:px-6 py-14 sm:py-18 border-b border-card-border"
        >
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <h2 className="text-xl font-semibold tracking-tight text-foreground">
                  Deployment and data isolation
                </h2>
                <p className="text-sm text-secondary leading-relaxed">
                  Scans run through server-side Next.js API routes to your configured Flask + GraphCodeBERT + Ollama backend.
                </p>
              </div>
              <Link
                href="/analyze"
                className="text-xs font-medium text-primary underline underline-offset-2 shrink-0"
              >
                Launch workspace analyzer
              </Link>
            </div>

            <div className="surface-raised grid grid-cols-1 md:grid-cols-2 gap-px bg-card-border border border-card-border rounded-lg overflow-hidden">
              {ARCHITECTURE_NOTES.map((note) => (
                <div
                  key={note.tag}
                  className="bg-card p-5 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="flex items-start gap-3">
                    <Lock className="w-4 h-4 text-primary mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-sm text-foreground leading-relaxed">
                      {note.text}
                    </p>
                  </div>
                  <p className="pl-7 font-mono text-[11px] text-secondary">
                    {note.tag}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 sm:px-6 py-12">
          <div className="max-w-6xl mx-auto surface-raised border border-card-border rounded-lg bg-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Inspect Python and JavaScript before shipping
              </h2>
              <p className="text-sm text-secondary">
                Run rule-backed scans in the browser or authenticate CI scripts with scoped API keys.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
              <Link
                href="/analyze"
                className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
              >
                Open analyzer
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center px-4 py-2 bg-background border border-card-border text-foreground rounded-md text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
              >
                Create account
              </Link>
            </div>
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
