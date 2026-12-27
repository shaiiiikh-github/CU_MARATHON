// src/app/(auth)/forgot-password/page.tsx
'use client';

import { Mail, ArrowRight, ChevronLeft, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const res = await fetch("/api/auth/forgot-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email }),
            });

            if (!res.ok) {
                let message = "Unable to send reset link.";
                try {
                    const data = await res.json();
                    if (data?.message) message = data.message;
                } catch {
                    // Use fallback when response is not JSON.
                }
                setError(message);
                return;
            }

            setIsSubmitted(true);
        } catch {
            setError("Network error while requesting password reset.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="surface-raised bg-card border border-card-border rounded-lg p-6 sm:p-7 space-y-5 w-full">
            {!isSubmitted ? (
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-1 border-b border-card-border pb-4">
                        <h1 className="text-xl font-semibold tracking-tight text-foreground">
                            Reset password
                        </h1>
                        <p className="text-sm text-secondary">
                            Enter your email and we&apos;ll send you a link to reset your password.
                        </p>
                    </div>

                    {error && (
                        <div
                            role="alert"
                            className="flex items-start gap-2 text-sm text-vulnerable bg-vulnerable/10 border border-vulnerable/30 rounded-md px-3 py-2"
                        >
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label
                            htmlFor="forgot-email"
                            className="block text-sm font-medium text-foreground"
                        >
                            Email
                        </label>
                        <div className="relative">
                            <Mail
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                                aria-hidden="true"
                            />
                            <input
                                id="forgot-email"
                                type="email"
                                placeholder="name@company.com"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !email}
                        className="btn-primary w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                Sending...
                            </>
                        ) : (
                            <>
                                Send reset link
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                            </>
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
            ) : (
                <div className="text-center space-y-5">
                    <div className="w-12 h-12 bg-safe/10 border border-safe/30 rounded-full flex items-center justify-center mx-auto">
                        <ShieldCheck className="w-6 h-6 text-safe" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                        <h1 className="text-lg font-semibold text-foreground">
                            Check your email
                        </h1>
                        <p className="text-sm text-secondary break-words">
                            If an account exists for{" "}
                            <span className="font-medium text-foreground">{email}</span>, a reset link has been sent.
                        </p>
                    </div>
                    <div className="space-y-3">
                        <Link
                            href="/login"
                            className="block w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity text-center"
                        >
                            Return to sign in
                        </Link>
                        <button
                            type="button"
                            onClick={() => setIsSubmitted(false)}
                            className="text-sm text-secondary hover:text-foreground"
                        >
                            Didn&apos;t receive the email? Try again
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}       