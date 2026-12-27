// src/app/(auth)/login/page.tsx
'use client';

import { Mail, Lock, ArrowRight, Github } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginPage() {

    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            const res = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            if (res?.error) {
                setError("Invalid email or password");
                return;
            }

            router.replace("/dashboard");
        } catch {
            setError("Unable to sign in right now. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <form
            onSubmit={handleLogin}
            className="surface-raised bg-card border border-card-border rounded-lg p-6 sm:p-7 space-y-5"
        >
            <div className="space-y-1 border-b border-card-border pb-4">
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                    Sign in
                </h1>
                <p className="text-sm text-secondary">
                    Sign in to access the analyzer, history, and reports.
                </p>
            </div>

            {error && (
                <p
                    role="alert"
                    className="text-sm text-vulnerable bg-vulnerable/10 border border-vulnerable/30 rounded-md px-3 py-2"
                >
                    {error}
                </p>
            )}

            <div className="space-y-4">
                <div className="space-y-1.5">
                    <label
                        htmlFor="login-email"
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
                            id="login-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@company.com"
                            autoComplete="email"
                            className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label
                            htmlFor="login-password"
                            className="block text-sm font-medium text-foreground"
                        >
                            Password
                        </label>
                        <Link
                            href="/forgot-password"
                            className="text-xs text-primary underline underline-offset-2 hover:opacity-90"
                        >
                            Forgot password?
                        </Link>
                    </div>
                    <div className="relative">
                        <Lock
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                            aria-hidden="true"
                        />
                        <input
                            id="login-password"
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground focus:outline-none focus:border-primary"
                        />
                    </div>
                </div>
            </div>

            <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
            >
                {isLoading ? "Signing in..." : "Sign in"}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="relative">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-card-border" />
                </div>
                <div className="relative flex justify-center">
                    <span className="bg-card px-2 text-xs text-secondary">
                        Or continue with
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => signIn("github", { callbackUrl: "/dashboard" })}
                    className="w-full py-2 px-3 bg-background border border-card-border rounded-md text-sm font-medium text-foreground inline-flex items-center justify-center gap-2 hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                >
                    <Github className="w-4 h-4" aria-hidden="true" />
                    GitHub
                </button>

                <button
                    type="button"
                    onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
                    className="w-full py-2 px-3 bg-background border border-card-border rounded-md text-sm font-medium text-foreground hover:bg-card-elevated hover:border-card-border-strong transition-colors"
                >
                    Google
                </button>
            </div>

            <p className="text-center text-sm text-secondary">
                Don&apos;t have an account?{" "}
                <Link href="/signup" className="text-primary underline underline-offset-2">
                    Create account
                </Link>
            </p>
        </form>
    );
}