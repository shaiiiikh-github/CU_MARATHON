// src/app/(auth)/reset-password/page.tsx
'use client';

import { Suspense, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

const RESET_ENDPOINT = '/api/auth/reset-password';

const MIN_PASSWORD_LENGTH = 8;

const INPUT_CLS =
  'w-full rounded-lg border border-card-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isDone, setIsDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!token) {
      setError('Missing reset token — request a new link from forgot password.');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError('Passwords don\u2019t match.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(RESET_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          message?: string;
          error?: string;
        } | null;
        throw new Error(
          data?.message ||
            data?.error ||
            'That reset link is invalid or expired — request a new one.',
        );
      }
      setIsDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'That reset link is invalid or expired — request a new one.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  if (isDone) {
    return (
      <div className="w-full bg-card border border-card-border rounded-xl p-6 sm:p-8 shadow-xl text-left">
        <div className="space-y-4 text-center py-4">
          <span className="mx-auto w-12 h-12 rounded-full bg-safe/10 border border-safe/30 flex items-center justify-center">
            <CheckCircle2
              className="w-5 h-5 text-safe"
              aria-hidden="true"
            />
          </span>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Password updated
            </h1>
            <p className="text-sm text-secondary leading-relaxed">
              Sign in with your new password to keep scanning.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 btn-primary bg-primary text-primary-foreground rounded-full px-5 py-2.5 text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Continue to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-card border border-card-border rounded-xl p-6 sm:p-8 space-y-6 shadow-xl text-left">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          {'// New password'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Choose a new password
        </h1>
        <p className="text-sm text-secondary">
          Set a new password for your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!token && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-vulnerable/30 bg-vulnerable/10 px-3.5 py-2.5 text-sm text-vulnerable"
          >
            <AlertCircle
              className="w-4 h-4 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <p>
              Missing or incomplete reset token.{' '}
              <Link href="/forgot-password" className="underline font-medium">
                Request a new reset link
              </Link>
              .
            </p>
          </div>
        )}
        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="text-xs font-medium text-secondary"
          >
            New password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`${INPUT_CLS} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-foreground transition-colors"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirm"
            className="text-xs font-medium text-secondary"
          >
            Confirm password
          </label>
          <div className="relative">
            <input
              id="confirm"
              type={showConfirm ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
              className={`${INPUT_CLS} pr-11`}
              aria-invalid={confirm.length > 0 && password !== confirm}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-foreground transition-colors"
            >
              {showConfirm ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {confirm.length > 0 && password !== confirm ? (
            <p className="text-[11px] text-vulnerable">Passwords don&rsquo;t match.</p>
          ) : (
            <p className="text-[11px] text-secondary">
              Use at least {MIN_PASSWORD_LENGTH} characters.
            </p>
          )}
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
          disabled={isLoading || !token}
          className="btn-primary w-full inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-full px-5 py-2.5 text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Updating…
            </>
          ) : (
            'Update password'
          )}
        </button>
      </form>

      <p className="text-center text-xs text-secondary">
        Link not working?{' '}
        <Link
          href="/forgot-password"
          className="font-medium text-primary hover:underline"
        >
          Request a new one
        </Link>
      </p>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full bg-card border border-card-border rounded-xl p-6 sm:p-8 flex justify-center shadow-xl">
          <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
