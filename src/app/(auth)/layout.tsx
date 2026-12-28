// src/app/(auth)/layout.tsx
'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

const CODE_LINES = [
  'def get_user(uid):',
  '    cursor.execute(f"SELECT * FROM users WHERE id = {uid}")',
  '    row = cursor.fetchone()',
  '    return row',
];
const VULNERABLE_LINE = 2;

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col overflow-x-hidden">
      <header className="w-full bg-card/80 backdrop-blur-md border-b border-card-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <ShieldCheck className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              CodeTrust AI
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-sm text-secondary hover:text-foreground transition-colors"
            >
              Back to site
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative flex-1 flex items-center justify-center px-4 py-10 sm:py-14 bg-hero-grid overflow-hidden">
        <div
          aria-hidden="true"
          className="ct-hero-glow pointer-events-none absolute inset-x-0 top-0 h-64"
        />

        <div className="relative w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Showcase panel (desktop) */}
          <div className="hidden lg:block lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
                {'// Line-level security verification'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Every line of AI-written code, checked before it ships
              </h2>
              <p className="text-sm text-secondary leading-relaxed max-w-md">
                Inspect Python and JavaScript with deterministic security rules
                paired with a trained GraphCodeBERT classifier, then review
                patch diffs verified before you apply them.
              </p>
            </div>

            <div className="surface-raised border border-card-border-strong rounded-xl bg-card overflow-hidden shadow-xl">
              <div className="px-4 py-2.5 border-b border-card-border bg-card-elevated flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f57]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#febc2e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#28c840]" />
                  </span>
                  <span className="font-mono text-xs text-secondary truncate">
                    auth_query.py
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-primary border border-card-border rounded-full px-2.5 py-1 bg-surface-code shrink-0">
                  <span className="ct-pulse w-1.5 h-1.5 rounded-full bg-primary" />
                  live example
                </span>
              </div>

              <div className="p-3 sm:p-4 bg-surface-code overflow-x-auto">
                <div className="font-mono text-xs leading-relaxed space-y-0.5 min-w-max">
                  {CODE_LINES.map((line, i) => {
                    const lineNo = i + 1;
                    const isVulnerable = lineNo === VULNERABLE_LINE;
                    return (
                      <div
                        key={lineNo}
                        className={`flex items-stretch ${isVulnerable ? 'bg-vulnerable/10 rounded-r' : ''}`}
                      >
                        <span
                          className={`w-7 pr-3 text-right select-none shrink-0 ${isVulnerable ? 'text-vulnerable' : 'text-secondary'}`}
                        >
                          {lineNo}
                        </span>
                        {isVulnerable && (
                          <span className="w-1 bg-vulnerable shrink-0" aria-hidden="true" />
                        )}
                        <pre className="py-1 pr-3 whitespace-pre text-foreground">
                          <code>{line}</code>
                        </pre>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-4 py-3.5 border-t border-card-border bg-card">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="rounded bg-vulnerable/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-vulnerable">
                    Critical
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    SQL Injection
                  </span>
                  <span className="ml-auto font-mono text-[11px] text-secondary">
                    line {VULNERABLE_LINE}
                  </span>
                </div>
                <p className="mt-1.5 font-mono text-[11px] text-secondary">
                  SQL Injection (string-built query)
                </p>
                <p className="mt-1 text-xs text-secondary leading-relaxed">
                  Interpolating uid directly into an f-string query lets
                  untrusted input alter the query structure. Use parameterized
                  bindings.
                </p>
              </div>
            </div>

            <p className="flex items-center gap-2 font-mono text-[11px] text-secondary">
              <span className="ct-pulse w-1.5 h-1.5 rounded-full bg-primary" />
              Deterministic rules · GraphCodeBERT · Diff verification
            </p>
          </div>

          {/* Auth form (rendered by each page) */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
            {children}
          </div>
        </div>
      </main>

      <footer className="px-4 sm:px-6 py-4 border-t border-card-border bg-card">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-secondary">
          <p>© 2026 CodeTrust AI</p>
          <p className="hidden sm:block font-mono text-[11px]">
            Deterministic rules · Exact attribution · No fabricated confidence
            scores
          </p>
        </div>
      </footer>
    </div>
  );
}
