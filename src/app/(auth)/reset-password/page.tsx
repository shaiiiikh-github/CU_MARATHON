// src/app/(auth)/reset-password/page.tsx
'use client';

import { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2, ChevronLeft, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

function ResetPasswordForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const displayError = error || (!token ? 'Invalid or missing reset token.' : '');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        if (password.length < 8) {
            setError('Password must be at least 8 characters');
            return;
        }

        setLoading(true);

        try {
            const res = await fetch('/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, password }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || 'Something went wrong');
            }

            setSuccess(true);
            setTimeout(() => {
                router.push('/login');
            }, 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Something went wrong');
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="bg-card border border-card-border rounded-md p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto text-center">
                <div className="w-12 h-12 bg-safe/10 border border-safe/30 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6 text-safe" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                    <h1 className="text-xl font-semibold tracking-tight text-foreground">
                        Password reset complete
                    </h1>
                    <p className="text-sm text-secondary">
                        You can now sign in with your new password.
                    </p>
                </div>
                <Link
                    href="/login"
                    className="block w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
                >
                    Go to sign in
                </Link>
            </div>
        );
    }

    return (
        <div className="surface-raised bg-card border border-card-border rounded-lg p-6 sm:p-7 space-y-5 max-w-md w-full mx-auto">
            <div className="space-y-1 border-b border-card-border pb-4">
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                    Set new password
                </h1>
                <p className="text-sm text-secondary">
                    Choose a password for your account.
                </p>
            </div>

            {displayError && (
                <div
                    role="alert"
                    className="flex items-start gap-2 text-sm text-vulnerable bg-vulnerable/10 border border-vulnerable/30 rounded-md px-3 py-2"
                >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{displayError}</span>
                </div>
            )}

            {!token ? (
                <div className="space-y-3 text-sm">
                    <p className="text-secondary">
                        This reset link is missing or expired.
                    </p>
                    <Link
                        href="/forgot-password"
                        className="text-primary underline underline-offset-2"
                    >
                        Request a new reset link
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-4">
                        <div className="space-y-1.5">
                            <label
                                htmlFor="reset-password"
                                className="block text-sm font-medium text-foreground"
                            >
                                New password
                            </label>
                            <div className="relative">
                                <Lock
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                                    aria-hidden="true"
                                />
                                <input
                                    id="reset-password"
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="new-password"
                                    className="w-full pl-9 pr-10 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground focus:outline-none focus:border-primary"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-secondary hover:text-foreground"
                                >
                                    {showPassword ? (
                                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                                    ) : (
                                        <Eye className="w-4 h-4" aria-hidden="true" />
                                    )}
                                </button>
                            </div>
                            <p className="text-xs text-secondary">
                                Use at least 8 characters.
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <label
                                htmlFor="reset-confirm-password"
                                className="block text-sm font-medium text-foreground"
                            >
                                Confirm password
                            </label>
                            <div className="relative">
                                <ShieldCheck
                                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                                    aria-hidden="true"
                                />
                                <input
                                    id="reset-confirm-password"
                                    type={showPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    autoComplete="new-password"
                                    className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground focus:outline-none focus:border-primary"
                                    required
                                />
                            </div>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn-primary w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                Updating...
                            </>
                        ) : (
                            "Reset password"
                        )}
                    </button>

                    <div className="text-center">
                        <Link
                            href="/login"
                            className="text-sm text-secondary hover:text-foreground inline-flex items-center gap-1"
                        >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                            Back to sign in
                        </Link>
                    </div>
                </form>
            )}
        </div>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense
            fallback={
                <div className="flex justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" aria-hidden="true" />
                </div>
            }
        >
            <ResetPasswordForm />
        </Suspense>
    );
}