// src/app/(auth)/layout.tsx
'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground flex flex-col">
      <header className="px-4 sm:px-6 h-14 border-b border-card-border bg-card flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            CodeTrust AI
          </span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="hidden lg:block lg:col-span-6 space-y-5">
            <div className="space-y-2.5">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">
                Line-level security verification
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Inspect Python and JavaScript with deterministic security rules paired with a trained GraphCodeBERT classifier, then review patch diffs before applying them.
              </p>
            </div>

            <div className="surface-raised border border-card-border rounded-lg bg-card overflow-hidden">
              <div className="px-3.5 py-2 border-b border-card-border bg-card-elevated flex items-center justify-between text-xs font-mono">
                <span className="text-foreground">auth_query.py</span>
                <span className="text-secondary">line 2</span>
              </div>
              <div className="p-3 bg-surface-code font-mono text-xs space-y-2.5 overflow-x-auto">
                <div className="flex items-stretch bg-vulnerable/10 rounded-r">
                  <span className="w-1 bg-vulnerable shrink-0" aria-hidden="true" />
                  <span className="px-2.5 py-1.5 text-secondary select-none shrink-0">2</span>
                  <pre className="py-1.5 pr-3 text-foreground whitespace-pre">
                    <code>cursor.execute(f&quot;SELECT * FROM users WHERE id = {'{uid}'}&quot;)</code>
                  </pre>
                </div>
                <p className="font-sans text-xs text-vulnerable pl-3">
                  CRITICAL — Rule: SQL Injection (string-built query)
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto lg:mr-0">
            {children}
          </div>
        </div>
      </main>

      <footer className="px-4 sm:px-6 py-4 border-t border-card-border text-center">
        <p className="text-xs text-secondary">© 2026 CodeTrust AI</p>
      </footer>
    </div>
  );
}
