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
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="hidden lg:block lg:col-span-5 space-y-5 pt-2">
            <div className="space-y-2">
              <h2 className="text-lg font-semibold text-foreground">
                Line-level security verification
              </h2>
              <p className="text-sm text-secondary leading-relaxed">
                Inspect Python and JavaScript with deterministic security rules paired with a trained GraphCodeBERT classifier, then review patch diffs before applying them.
              </p>
            </div>

            <div className="border border-card-border rounded-md bg-surface-code p-3 font-mono text-xs space-y-2">
              <div className="text-secondary border-b border-card-border pb-1.5">
                auth_query.py — line 2
              </div>
              <div className="flex items-stretch bg-vulnerable/10">
                <span className="w-1 bg-vulnerable shrink-0" aria-hidden="true" />
                <span className="px-2 py-1 text-secondary select-none">2</span>
                <code className="py-1 text-foreground break-all">
                  cursor.execute(f&quot;SELECT * FROM users WHERE id={'{uid}'}&quot;)
                </code>
              </div>
              <p className="font-sans text-xs text-vulnerable pl-3">
                VULNERABLE — Rule: SQL Injection (string-built query)
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 w-full max-w-md mx-auto lg:mx-0">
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
