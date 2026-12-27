// src/app/(auth)/signup/page.tsx
'use client';

import { Mail, Lock, ArrowRight, User, Github } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { signIn } from "next-auth/react";

export default function SignupPage() {

    const router = useRouter();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setError("");

        try {
            const res = await fetch("/api/auth/signup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password }),
            });

            let data: { error?: string } = {};
            try {
                data = await res.json();
            } catch {
                // Keep empty object when error response is non-JSON.
            }

            if (!res.ok) {
                setError(data.error || "Signup failed");
                return;
            }

            const loginRes = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            if (loginRes?.error) {
                setError("Account created but login failed");
                return;
            }

            router.replace("/dashboard");
        } catch {
            setError("Unable to create account right now. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <form
            onSubmit={handleSignup}
            className="surface-raised bg-card border border-card-border rounded-lg p-6 sm:p-7 space-y-5"
        >
            <div className="space-y-1 border-b border-card-border pb-4">
                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                    Create account
                </h1>
                <p className="text-sm text-secondary">
                    Create an account to save scan history and manage API keys.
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
                        htmlFor="signup-name"
                        className="block text-sm font-medium text-foreground"
                    >
                        Full name
                    </label>
                    <div className="relative">
                        <User
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                            aria-hidden="true"
                        />
                        <input
                            id="signup-name"
                            type="text"
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Alex Rivera"
                            autoComplete="name"
                            className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
                        />
                    </div>
                </div>

                <div className="space-y-1.5">
                    <label
                        htmlFor="signup-email"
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
                            id="signup-email"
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
                    <label
                        htmlFor="signup-password"
                        className="block text-sm font-medium text-foreground"
                    >
                        Password
                    </label>
                    <div className="relative">
                        <Lock
                            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
                            aria-hidden="true"
                        />
                        <input
                            id="signup-password"
                            type="password"
                            required
                            minLength={8}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="At least 8 characters"
                            autoComplete="new-password"
                            className="w-full pl-9 pr-3 py-2 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
                        />
                    </div>
                    <p className="text-xs text-secondary">
                        Use at least 8 characters.
                    </p>
                </div>
            </div>

            <button
                type="submit"
                disabled={isLoading}
                className="btn-primary w-full py-2 px-3 bg-primary text-primary-foreground rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
            >
                {isLoading ? "Creating account..." : "Create account"}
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
                Already have an account?{" "}
                <Link href="/login" className="text-primary underline underline-offset-2">
                    Sign in
                </Link>
            </p>
        </form>
    );
}