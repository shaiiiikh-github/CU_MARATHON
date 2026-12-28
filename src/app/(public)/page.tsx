// src/app/(public)/page.tsx
'use client';

import { Fragment, useEffect, useState } from 'react';
import {
  ArrowRight,
  Braces,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  Database,
  FileText,
  FlaskConical,
  GitCompare,
  KeyRound,
  Lock,
  Menu,
  Server,
  ShieldCheck,
  Terminal,
  X,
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

const STATS = [
  {
    value: '05',
    label: 'vulnerability classes caught by deterministic rules — SQLi, XSS, eval, shell, pickle',
  },
  {
    value: '02',
    label: 'languages reviewed line by line — Python and JavaScript',
  },
  {
    value: '03',
    label: 'verification stages before a patch reaches the diff view',
  },
  {
    value: '00',
    label: 'patches shown without being re-scanned by the security rules',
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    icon: Terminal,
    title: 'Deterministic security rules',
    detail:
      'Catches eval/exec on variables, python -c / sh -c with variables, os.system, shell=True, pickle.loads, dynamic innerHTML, and string-built SQL directly with exact rule attribution and no fabricated confidence scores.',
    tag: 'eval / os.system / SQLi / innerHTML',
  },
  {
    step: '02',
    icon: Cpu,
    title: 'GraphCodeBERT classifier',
    detail:
      'Evaluates each non-boilerplate line in a 5-line sliding window to surface additional unsafe patterns and hallucinated sanitizer calls (such as non-existent SQLSanitizer or QueryGuard wrappers).',
    tag: '5-line sliding context window',
  },
  {
    step: '03',
    icon: GitCompare,
    title: 'Rule-gated patch diffs',
    detail:
      'Fix generation queries the configured Ollama model (qwen2.5-coder:1.5b), runs every generated patch back through the security rules, rejects unsafe suggestions with HTTP 422, and shows a line-by-line diff before you apply.',
    tag: 'HTTP 422 gate on unsafe output',
  },
];

const FLOW_NODES = [
  {
    icon: Server,
    title: 'Next.js App Router',
    tag: 'POST /api/scan · POST /api/fix',
  },
  {
    icon: FlaskConical,
    title: 'Flask ML backend',
    tag: 'GraphCodeBERT · Ollama · HTTP 401 gate',
  },
  {
    icon: Database,
    title: 'PostgreSQL',
    tag: 'Prisma tables · isolated per account',
  },
];

const FLOW_LINKS = ['X-ML-Secret proxy', 'per-user records'];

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
    tag: 'PostgreSQL · Prisma',
    text: 'Per-user scan records, line-level findings, saved remediations, and hashed ct_live_* Bearer API keys stay isolated per account.',
  },
  {
    tag: 'application/pdf exports',
    text: 'Single-scan exports (/api/reports/[scanId]/export) and history summaries (/api/history/export) verify scan ownership before streaming PDF bytes.',
  },
];

const FEATURES = [
  {
    icon: Crosshair,
    title: 'Exact rule attribution',
    detail:
      'Every finding maps to a named rule — SQL Injection (string-built query), Command Injection (os.system), DOM XSS (innerHTML). No fabricated confidence scores, no guessing which check fired.',
    wide: true,
    visual: 'rules' as const,
  },
  {
    icon: Braces,
    title: 'Hallucinated sanitizer detection',
    detail:
      'GraphCodeBERT reads each non-boilerplate line in a 5-line sliding window and flags hallucinated sanitizer calls — wrappers like SQLSanitizer or QueryGuard that simply don\u2019t exist.',
    tags: ['SQLSanitizer', 'QueryGuard'],
  },
  {
    icon: KeyRound,
    title: 'Scoped API keys for CI',
    detail:
      'Authenticate CI scripts with scoped Bearer API keys. Keys are stored hashed, and every scan, finding, and remediation stays isolated per account.',
    tags: ['Bearer', 'hashed at rest'],
  },
  {
    icon: GitCompare,
    title: 'Rule-gated patch diffs',
    detail:
      'Fixes come from your configured Ollama model, then run back through the security rules. Unsafe suggestions are rejected with HTTP 422 and never shown as a diff.',
    wide: true,
    visual: 'diff' as const,
  },
  {
    icon: FileText,
    title: 'PDF exports, ownership-verified',
    detail:
      'Single-scan reports (/api/reports/[scanId]/export) and history summaries (/api/history/export) verify scan ownership before streaming PDF bytes.',
    tags: ['application/pdf'],
  },
  {
    icon: Lock,
    title: 'Per-user data isolation',
    detail:
      'PostgreSQL tables keep scan records, line-level findings, saved remediations, and hashed ct_live_* API keys isolated per account.',
    tags: ['per-user rows', 'hashed keys'],
  },
  {
    icon: Server,
    title: 'Runs on your model endpoint',
    detail:
      'The Next.js App Router proxies scan and fix requests to ML_BACKEND_URL — Flask with GraphCodeBERT and Ollama (qwen2.5-coder:1.5b), local or on Hugging Face Spaces.',
    visual: 'model' as const,
  },
];

const FAQS = [
  {
    q: 'Which languages does CodeTrust AI review?',
    a: 'Python and JavaScript, at line level. Deterministic rules cover string-built SQL, os.system and shell=True commands, eval/exec on variables, python -c / sh -c with variables, pickle.loads, and dynamic innerHTML assignments.',
  },
  {
    q: 'How are suggested patches verified before I apply them?',
    a: 'Fix generation queries your configured Ollama model (qwen2.5-coder:1.5b), then runs every generated patch back through the same security rules. Anything unsafe is rejected with HTTP 422 and never reaches the diff view, so you only see patches that survived the re-scan.',
  },
  {
    q: 'Does the classifier invent findings?',
    a: 'No. Hard guarantees come from deterministic rules with exact attribution. The fine-tuned GraphCodeBERT classifier adds coverage over a 5-line sliding window — surfacing unsafe patterns and hallucinated sanitizer calls — and no fabricated confidence scores are shown.',
  },
  {
    q: 'Can I run scans from CI?',
    a: 'Yes. Create scoped API keys and authenticate CI scripts as Bearer requests. Keys are stored hashed, and scans, findings, and saved remediations stay isolated per account.',
  },
  {
    q: 'Where does my scan data live?',
    a: 'In your PostgreSQL database: Prisma tables keep per-user scan records, line-level findings, saved remediations, and hashed ct_live_* API keys isolated per account. The Next.js App Router proxies requests server-side with the shared X-ML-Secret header, and the Flask backend rejects unauthenticated requests with HTTP 401.',
  },
  {
    q: 'Can I export results?',
    a: 'Yes — single-scan PDF reports (/api/reports/[scanId]/export) and history summaries (/api/history/export). Both verify scan ownership before streaming PDF bytes.',
  },
];

const STACK = ['Next.js', 'Flask', 'GraphCodeBERT', 'Ollama', 'PostgreSQL'];

const RULE_CHIPS = ['SQLi', 'XSS', 'eval / exec', 'shell', 'pickle'];

type HeroStage = 'inspect' | 'findings' | 'diff';

export default function LandingPage() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [exampleIdx, setExampleIdx] = useState(0);
  const [stage, setStage] = useState<HeroStage>('findings');
  const [selectedLine, setSelectedLine] = useState<number | null>(5);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('.ct-reveal');
    if (!nodes.length) return;
    const revealNode = (el: HTMLElement) => el.classList.add('ct-reveal-in');
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            revealNode(entry.target as HTMLElement);
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' },
    );
    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < window.innerHeight) {
        revealNode(node);
      } else {
        io.observe(node);
      }
    });
    return () => io.disconnect();
  }, []);

  const activeExample = HERO_EXAMPLES[exampleIdx];

  const handleSelectExample = (idx: number) => {
    setExampleIdx(idx);
    setSelectedLine(HERO_EXAMPLES[idx].annotations[0]?.line ?? null);
  };

  const stages: Array<{ id: HeroStage; label: string }> = [
    { id: 'inspect', label: '1. Source' },
    { id: 'findings', label: '2. Findings' },
    { id: 'diff', label: '3. Patch diff' },
  ];

  const currentStageIdx = stages.findIndex((s) => s.id === stage);

  return (
    <div className="bg-background min-h-screen text-foreground overflow-x-hidden flex flex-col">
      <style>{`
        @keyframes ct-fade-up {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .ct-fade-up { animation: ct-fade-up 0.65s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .ct-fade-up-1 { animation-delay: 0.08s; }
        .ct-fade-up-2 { animation-delay: 0.16s; }
        .ct-fade-up-3 { animation-delay: 0.24s; }
        .ct-fade-up-4 { animation-delay: 0.32s; }
        .ct-reveal {
          opacity: 0;
          transform: translateY(18px);
          transition: opacity 0.6s ease, transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ct-reveal-in { opacity: 1; transform: none; }
        #how-it-works, #features, #security, #faq { scroll-margin-top: 5rem; }
        @media (prefers-reduced-motion: reduce) {
          .ct-fade-up, .ct-reveal { animation: none; opacity: 1; transform: none; transition: none; }
        }
      `}</style>

      {/* Announcement bar */}
      <aside
        aria-label="Announcement"
        className="bg-card-elevated border-b border-card-border"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-10 flex items-center justify-center gap-2.5 text-xs">
          <span className="font-mono font-semibold uppercase tracking-wider text-primary">
            New
          </span>
          <p className="text-secondary truncate">
            GraphCodeBERT classifier now flags hallucinated sanitizer calls
          </p>
          <a
            href="#how-it-works"
            className="hidden sm:inline-flex items-center gap-0.5 text-primary font-medium hover:underline"
          >
            See the pipeline
            <ChevronRight className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </aside>

      <header className="sticky top-0 w-full z-40 bg-card/80 backdrop-blur-md border-b border-card-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <ShieldCheck className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              CodeTrust AI
            </span>
          </Link>

          <nav
            className="hidden md:flex items-center gap-6 text-sm"
            aria-label="Landing"
          >
            <a
              href="#how-it-works"
              className="text-secondary hover:text-foreground transition-colors"
            >
              How it works
            </a>
            <a
              href="#features"
              className="text-secondary hover:text-foreground transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#security"
              className="text-secondary hover:text-foreground transition-colors"
            >
              Architecture
            </a>
            <a
              href="#faq"
              className="text-secondary hover:text-foreground transition-colors"
            >
              FAQ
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
              className="btn-primary px-4 py-1.5 bg-primary text-primary-foreground rounded-full font-medium text-sm hover:opacity-90 transition-opacity"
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
              {[
                { href: '#how-it-works', label: 'How it works' },
                { href: '#features', label: 'Capabilities' },
                { href: '#security', label: 'Architecture' },
                { href: '#faq', label: 'FAQ' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMenuOpen(false)}
                  className="px-3 py-2 rounded-md text-sm text-secondary hover:text-foreground hover:bg-card-elevated"
                >
                  {item.label}
                </a>
              ))}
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
                className="mt-2 px-3 py-2 bg-primary text-primary-foreground rounded-full text-sm font-medium text-center hover:opacity-90"
              >
                Create account
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-hero-grid px-4 sm:px-6 pt-14 sm:pt-20 lg:pt-24 pb-16 sm:pb-20 border-b border-card-border">
          <div
            aria-hidden="true"
            className="ct-hero-glow pointer-events-none absolute inset-x-0 top-0 h-72"
          />
          <div className="relative max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-6 pt-2">
              <div className="ct-fade-up inline-flex items-center gap-2 rounded-full border border-card-border bg-card px-3 py-1.5">
                <span className="ct-pulse w-1.5 h-1.5 rounded-full bg-primary" />
                <span className="font-mono text-[11px] text-secondary">
                  Deterministic rules · GraphCodeBERT · Diff verification
                </span>
              </div>

              <h1 className="ct-fade-up ct-fade-up-1 text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.03em] leading-[1.06] text-foreground">
                Security review for{' '}
                <span className="text-primary">every line</span> of AI-written
                code
              </h1>

              <p className="ct-fade-up ct-fade-up-2 text-base sm:text-lg text-secondary leading-relaxed">
                CodeTrust AI checks Python and JavaScript line by line with hard
                security rules and a fine-tuned GraphCodeBERT classifier,
                attributes exact rule matches, and verifies every generated
                patch before showing a diff.
              </p>

              <div className="ct-fade-up ct-fade-up-3 flex flex-col sm:flex-row gap-3">
                <Link
                  href="/analyze"
                  className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 transition-opacity"
                >
                  Open analyzer
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/signup"
                  className="surface-raised inline-flex items-center justify-center px-5 py-2.5 bg-card border border-card-border text-foreground rounded-full text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                >
                  Create account
                </Link>
              </div>

              <div className="ct-fade-up ct-fade-up-4 pt-2 space-y-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-secondary">
                  Deterministic rule coverage
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {RULE_CHIPS.map((chip) => (
                    <span
                      key={chip}
                      className="font-mono text-xs px-2.5 py-1 rounded-full border border-card-border bg-surface-code text-secondary"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-secondary">
                  Example runs in your browser — no sign-in required · Python ·
                  JavaScript
                </p>
              </div>
            </div>

            {/* Interactive demo widget */}
            <div className="lg:col-span-7 ct-fade-up ct-fade-up-2 surface-raised border border-card-border-strong rounded-xl bg-card overflow-hidden shadow-xl">
              <div className="px-4 py-3 border-b border-card-border bg-card-elevated flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                  </span>
                  <span className="font-mono text-xs text-secondary truncate">
                    {activeExample.filename}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-primary border border-card-border rounded-full px-2.5 py-1 bg-surface-code shrink-0">
                  <span className="ct-pulse w-1.5 h-1.5 rounded-full bg-primary" />
                  live example
                </span>
              </div>

              <div className="px-3 sm:px-4 py-2 border-b border-card-border bg-card flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                  role="group"
                  aria-label="Example snippets"
                >
                  {HERO_EXAMPLES.map((ex, idx) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleSelectExample(idx)}
                      aria-pressed={exampleIdx === idx}
                      className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap transition-colors shrink-0 ${
                        exampleIdx === idx
                          ? 'bg-primary text-primary-foreground font-medium'
                          : 'text-secondary hover:text-foreground bg-background border border-card-border'
                      }`}
                    >
                      {ex.label}
                    </button>
                  ))}
                </div>

                <div className="hidden sm:flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={currentStageIdx <= 0}
                    onClick={() => setStage(stages[currentStageIdx - 1].id)}
                    aria-label="Previous example step"
                    className="p-1 rounded-md border border-card-border text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={currentStageIdx >= stages.length - 1}
                    onClick={() => setStage(stages[currentStageIdx + 1].id)}
                    aria-label="Next example step"
                    className="p-1 rounded-md border border-card-border text-secondary hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                className="px-3 sm:px-4 py-2 border-b border-card-border bg-card-elevated flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Example review step"
              >
                {stages.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={stage === item.id}
                    onClick={() => setStage(item.id)}
                    className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs whitespace-nowrap transition-colors shrink-0 ${
                      stage === item.id
                        ? 'bg-background text-foreground border border-card-border-strong font-medium'
                        : 'text-secondary hover:text-foreground border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="p-3 sm:p-4 bg-background">
                {stage === 'inspect' && (
                  <AnnotatedCodeViewer
                    code={activeExample.originalCode}
                    filename={activeExample.filename}
                    languageLabel={activeExample.languageLabel}
                    annotations={[]}
                    showInlineAnnotation={false}
                    showHeader={false}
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
                    showHeader={false}
                  />
                )}

                {stage === 'diff' && (
                  <DiffViewer
                    originalCode={activeExample.originalCode}
                    fixedCode={activeExample.fixedCode}
                    title={`${activeExample.filename} — suggested remediation diff`}
                    showHeader={false}
                  />
                )}
              </div>

              <div className="px-4 py-2.5 border-t border-card-border bg-card-elevated">
                <p className="font-mono text-[11px] text-secondary">
                  {activeExample.annotations.length} critical findings · every
                  fix re-scanned before the diff
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats band */}
        <section className="bg-card-elevated border-b border-card-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {STATS.map((stat, i) => (
                <div
                  key={stat.value + stat.label}
                  className="ct-reveal rounded-xl border border-card-border bg-card px-5 py-5"
                  style={{ transitionDelay: `${i * 60}ms` }}
                >
                  <p className="font-mono text-3xl font-semibold text-foreground tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-1.5 text-xs text-secondary leading-snug">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="px-4 sm:px-6 py-16 sm:py-20 border-b border-card-border"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="ct-reveal max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                {'// How it works'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                A three-stage verification pipeline
              </h2>
              <p className="text-sm sm:text-base text-secondary leading-relaxed">
                Deterministic rules enforce hard vulnerability guarantees
                alongside model classification and patch checking — so nothing
                ships on a model&apos;s word alone.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PIPELINE_STEPS.map((step, i) => {
                const Icon = step.icon;
                return (
                  <article
                    key={step.title}
                    className="ct-reveal rounded-xl border border-card-border bg-card p-6 flex flex-col gap-4 hover:border-card-border-strong transition-colors"
                    style={{ transitionDelay: `${i * 80}ms` }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="w-10 h-10 rounded-lg bg-surface-code border border-card-border flex items-center justify-center">
                        <Icon className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-2xl font-semibold text-card-border-strong tabular-nums">
                        {step.step}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {step.title}
                      </h3>
                      <p className="text-sm text-secondary leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                    <p className="mt-auto pt-3 border-t border-card-border font-mono text-[11px] text-secondary truncate">
                      {step.tag}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Capabilities bento */}
        <section
          id="features"
          className="bg-card-elevated border-b border-card-border px-4 sm:px-6 py-16 sm:py-20"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="ct-reveal max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                {'// Capabilities'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Built for code you didn&apos;t write yourself
              </h2>
              <p className="text-sm sm:text-base text-secondary leading-relaxed">
                Every stage of the pipeline is auditable — named rules, exact
                line attribution, and patches that only survive a re-scan.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((feature, i) => {
                const Icon = feature.icon;
                return (
                  <article
                    key={feature.title}
                    className={`ct-reveal rounded-xl border border-card-border bg-card p-6 flex flex-col gap-4 hover:border-card-border-strong transition-colors ${
                      feature.wide ? 'md:col-span-2 lg:col-span-2' : ''
                    }`}
                    style={{ transitionDelay: `${(i % 3) * 80}ms` }}
                  >
                    <span className="w-10 h-10 rounded-lg bg-surface-code border border-card-border flex items-center justify-center shrink-0">
                      <Icon className="w-4.5 h-4.5 text-primary" aria-hidden="true" />
                    </span>
                    <div className="space-y-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {feature.title}
                      </h3>
                      <p className="text-sm text-secondary leading-relaxed">
                        {feature.detail}
                      </p>
                    </div>

                    {feature.visual === 'rules' && (
                      <div className="mt-auto space-y-1.5 font-mono text-[11px]">
                        {[
                          'SQL Injection (string-built query)',
                          'Command Injection (os.system)',
                          'DOM XSS (innerHTML)',
                        ].map((rule) => (
                          <div
                            key={rule}
                            className="flex items-center justify-between gap-2 rounded-lg border border-card-border bg-background px-3 py-2"
                          >
                            <span className="truncate text-secondary">{rule}</span>
                            <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-vulnerable bg-vulnerable/10">
                              Critical
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {feature.visual === 'diff' && (
                      <div
                        tabIndex={0}
                        aria-label="Remediation diff preview"
                        className="mt-auto rounded-lg border border-card-border bg-background p-3.5 font-mono text-[11px] leading-relaxed overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        <p className="text-vulnerable whitespace-nowrap">
                          {'- cursor.execute(f"SELECT * FROM users WHERE id = {user_id}")'}
                        </p>
                        <p className="text-safe whitespace-nowrap">
                          {'+ cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))'}
                        </p>
                        <p className="text-secondary pt-2 mt-2 border-t border-card-border">
                          re-scanned by rules → passed → diff shown
                        </p>
                      </div>
                    )}

                    {feature.visual === 'model' && (
                      <div className="mt-auto flex items-center gap-2 rounded-full border border-card-border bg-background px-3 py-1.5 font-mono text-[11px] text-secondary w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-safe" />
                        ollama · qwen2.5-coder:1.5b
                      </div>
                    )}

                    {feature.tags && (
                      <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                        {feature.tags.map((tag) => (
                          <span
                            key={tag}
                            className="font-mono text-[11px] px-2 py-0.5 rounded-full border border-card-border bg-surface-code text-secondary"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section
          id="security"
          className="px-4 sm:px-6 py-16 sm:py-20 border-b border-card-border"
        >
          <div className="max-w-7xl mx-auto space-y-10">
            <div className="ct-reveal max-w-2xl space-y-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                {'// Architecture'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Deployment and data isolation
              </h2>
              <p className="text-sm sm:text-base text-secondary leading-relaxed">
                Scans run through server-side Next.js API routes to your
                configured Flask + GraphCodeBERT + Ollama backend.
              </p>
            </div>

            <div className="ct-reveal rounded-xl border border-card-border bg-card p-4 sm:p-6">
              <div className="flex flex-col lg:flex-row lg:items-stretch gap-3">
                {FLOW_NODES.map((node, i) => {
                  const Icon = node.icon;
                  return (
                    <Fragment key={node.title}>
                      <div className="flex-1 flex items-center gap-3.5 rounded-lg border border-card-border bg-background px-4 py-3.5">
                        <span className="w-9 h-9 rounded-lg bg-surface-code border border-card-border flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-foreground">
                            {node.title}
                          </span>
                          <span className="block font-mono text-[11px] text-secondary truncate">
                            {node.tag}
                          </span>
                        </span>
                      </div>
                      {i < FLOW_NODES.length - 1 && (
                        <div
                          className="flex lg:flex-col items-center justify-center gap-1.5 py-1 lg:py-0 lg:px-1"
                          aria-hidden="true"
                        >
                          <span className="font-mono text-[10px] uppercase tracking-wider text-primary whitespace-nowrap">
                            {FLOW_LINKS[i]}
                          </span>
                          <ChevronRight className="w-4 h-4 text-secondary rotate-90 lg:rotate-0" />
                        </div>
                      )}
                    </Fragment>
                  );
                })}
              </div>
              <p className="mt-4 pt-3 border-t border-card-border font-mono text-[11px] text-secondary">
                Flask rejects unauthenticated requests with HTTP 401 · unsafe
                patches rejected with HTTP 422
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ARCHITECTURE_NOTES.map((note, i) => (
                <div
                  key={note.tag}
                  className="ct-reveal rounded-xl border border-card-border bg-card p-5 flex flex-col justify-between gap-3"
                  style={{ transitionDelay: `${(i % 2) * 80}ms` }}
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

        {/* FAQ */}
        <section
          id="faq"
          className="bg-card-elevated border-b border-card-border px-4 sm:px-6 py-16 sm:py-20"
        >
          <div className="max-w-3xl mx-auto space-y-10">
            <div className="ct-reveal space-y-3 text-center">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                {'// FAQ'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Questions, answered precisely
              </h2>
              <p className="text-sm sm:text-base text-secondary leading-relaxed">
                The same standard we hold the pipeline to.
              </p>
            </div>

            <div className="space-y-3">
              {FAQS.map((item, i) => {
                const open = openFaq === i;
                return (
                  <div
                    key={item.q}
                    className="ct-reveal rounded-xl border border-card-border bg-card overflow-hidden"
                    style={{ transitionDelay: `${(i % 3) * 60}ms` }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : i)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-card-elevated/60 transition-colors"
                    >
                      <span className="text-sm font-medium text-foreground">
                        {item.q}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 text-secondary transition-transform duration-200 ${
                          open ? 'rotate-90' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {open && (
                      <p className="px-5 pb-5 text-sm text-secondary leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="px-4 sm:px-6 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto">
            <div className="ct-reveal relative overflow-hidden rounded-2xl border border-card-border bg-card px-6 py-12 sm:px-12 sm:py-16 text-center">
              <div
                aria-hidden="true"
                className="ct-hero-glow pointer-events-none absolute inset-x-0 top-0 h-56"
              />
              <div className="relative space-y-4 max-w-2xl mx-auto">
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                  Inspect Python and JavaScript before shipping
                </h2>
                <p className="text-sm sm:text-base text-secondary leading-relaxed">
                  Run rule-backed scans in the browser or authenticate CI
                  scripts with scoped API keys.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                  <Link
                    href="/analyze"
                    className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-full text-sm font-medium hover:opacity-90 transition-opacity"
                  >
                    Open analyzer
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex items-center justify-center px-5 py-2.5 bg-background border border-card-border text-foreground rounded-full text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                  >
                    Create account
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="px-4 sm:px-6 py-12 border-t border-card-border bg-card">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold tracking-tight text-foreground">
                  CodeTrust AI
                </span>
              </div>
              <p className="text-sm text-secondary leading-relaxed max-w-xs">
                Line-level security review for AI-written Python and
                JavaScript — deterministic rules, GraphCodeBERT classification,
                and rule-gated patch diffs.
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {STACK.map((item) => (
                  <span
                    key={item}
                    className="font-mono text-[10px] uppercase tracking-wider text-secondary border border-card-border rounded-full px-2 py-0.5 bg-surface-code"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-secondary">
                Product
              </p>
              <div className="flex flex-col gap-2 text-sm">
                <Link href="/analyze" className="text-secondary hover:text-foreground transition-colors">
                  Open analyzer
                </Link>
                <Link href="/signup" className="text-secondary hover:text-foreground transition-colors">
                  Create account
                </Link>
                <Link href="/login" className="text-secondary hover:text-foreground transition-colors">
                  Sign in
                </Link>
              </div>
            </div>

            <div className="md:col-span-2 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-secondary">
                Explore
              </p>
              <div className="flex flex-col gap-2 text-sm">
                <a href="#how-it-works" className="text-secondary hover:text-foreground transition-colors">
                  How it works
                </a>
                <a href="#features" className="text-secondary hover:text-foreground transition-colors">
                  Capabilities
                </a>
                <a href="#security" className="text-secondary hover:text-foreground transition-colors">
                  Architecture
                </a>
                <a href="#faq" className="text-secondary hover:text-foreground transition-colors">
                  FAQ
                </a>
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-secondary">
                Pipeline
              </p>
              <div className="flex flex-col gap-2 text-sm text-secondary leading-relaxed">
                <span>01 · Deterministic security rules</span>
                <span>02 · GraphCodeBERT classifier</span>
                <span>03 · Rule-gated patch diffs</span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-card-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-secondary">
            <p>© 2026 CodeTrust AI</p>
            <p className="font-mono text-[11px]">
              Deterministic rules · Exact attribution · No fabricated
              confidence scores
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
