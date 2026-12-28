// src/app/(auth)/forgot-password/page.tsx
'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';

// Point this at your existing route — the submit handler below is the only
// place that needs to change if your forgot-password flow already works.
const FORGOT_ENDPOINT = '/api/auth/forgot-password';

const INPUT_CLS =
  'w-full rounded-lg border border-card-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const response = await fetch(FORGOT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          message?: string;
          error?: string;
        } | null;
        throw new Error(
          data?.message || data?.error || 'Could not send a reset link — try again.',
        );
      }
      setIsSent(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not send a reset link — try again.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full bg-card border border-card-border rounded-xl p-6 sm:p-8 space-y-6 shadow-xl text-left">
      {isSent ? (
        <div className="space-y-4 text-center py-4">
          <span className="mx-auto w-12 h-12 rounded-full bg-safe/10 border border-safe/30 flex items-center justify-center">
            <CheckCircle2
              className="w-5 h-5 text-safe"
              aria-hidden="true"
            />
          </span>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Check your inbox
            </h1>
            <p className="text-sm text-secondary leading-relaxed">
              If an account exists for that email, a reset link is on its way.
              The link expires, so use it soon.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 bg-background border border-card-border text-foreground rounded-full px-5 py-2.5 text-sm font-medium hover:bg-card-elevated hover:border-card-border-strong transition-colors"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
              {'// Reset password'}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Reset your password
            </h1>
            <p className="text-sm text-secondary">
              Enter the email tied to your account and we&rsquo;ll send a reset
              link.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-xs font-medium text-secondary"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className={INPUT_CLS}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-vulnerable/30 bg-vulnerable/10 px-3.5 py-2.5 text-sm text-vulnerable"
              >
                <AlertCircle
                  className="w-4 h-4 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-full px-5 py-2.5 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  Sending link…
                </>
              ) : (
                'Send reset link'
              )}
            </button>
          </form>

          <p className="text-center text-xs text-secondary">
            Remembered it after all?{' '}
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              Back to sign in
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
