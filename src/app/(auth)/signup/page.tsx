// src/app/(auth)/signup/page.tsx
'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Github,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

const SIGNUP_ENDPOINT = '/api/auth/signup';
const REDIRECT_TO = '/analyze';

const MIN_PASSWORD_LENGTH = 8;

const INPUT_CLS =
  'w-full rounded-lg border border-card-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors';

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        `Password needs at least ${MIN_PASSWORD_LENGTH} characters.`,
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(SIGNUP_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(data?.error || 'Could not create that account — try again.');
        setIsLoading(false);
        return;
      }

      const signInResult = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });
      if (!signInResult || signInResult.error) {
        setError('Account created, but automatic sign-in failed. Please sign in.');
        setIsLoading(false);
        return;
      }

      router.replace(REDIRECT_TO);
      router.refresh();
    } catch {
      setError('Could not create that account — try again.');
      setIsLoading(false);
    }
  }

  return (
    <div className="w-full bg-card border border-card-border rounded-xl p-6 sm:p-8 space-y-6 shadow-xl text-left">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
          {'// Create account'}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Create your account
        </h1>
        <p className="text-sm text-secondary">
          Run line-level scans and keep findings and API keys isolated to your
          account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="name" className="text-xs font-medium text-secondary">
            Name
          </label>
          <input
            id="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ada Lovelace"
            className={INPUT_CLS}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs font-medium text-secondary">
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

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="text-xs font-medium text-secondary"
          >
            Password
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
          <p className="text-[11px] text-secondary">
            Use at least {MIN_PASSWORD_LENGTH} characters.
          </p>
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
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t border-card-border" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-card px-2.5 text-xs text-secondary">
            Or continue with
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => signIn('github', { callbackUrl: REDIRECT_TO })}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-card-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
        >
          <Github className="w-4 h-4" aria-hidden="true" />
          GitHub
        </button>
        <button
          type="button"
          onClick={() => signIn('google', { callbackUrl: REDIRECT_TO })}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-card-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M21.35 11.1h-9.17v2.98h5.24c-.23 1.47-1.69 4.3-5.24 4.3-3.15 0-5.73-2.6-5.73-5.8s2.58-5.8 5.73-5.8c1.8 0 3 .77 3.69 1.43l2.51-2.42C16.77 4.29 14.68 3.4 12.18 3.4 7.1 3.4 3 7.5 3 12.58s4.1 9.18 9.18 9.18c5.3 0 8.82-3.72 8.82-8.96 0-.6-.06-1.1-.15-1.7z" />
          </svg>
          Google
        </button>
      </div>

      <p className="text-center text-xs text-secondary">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
