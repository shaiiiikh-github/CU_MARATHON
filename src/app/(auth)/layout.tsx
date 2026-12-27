// src/app/(auth)/layout.tsx
'use client';

import { Shield } from 'lucide-react';
import Link from 'next/link';

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-dvh bg-background text-foreground flex flex-col">
            <header className="p-4 sm:p-6">
                <Link href="/" className="inline-flex items-center gap-2">
                    <span className="w-8 h-8 rounded-md bg-primary text-background flex items-center justify-center">
                        <Shield className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                        CodeTrust AI
                    </span>
                </Link>
            </header>

            <main className="flex-1 flex items-center justify-center px-4 py-8">
                <div className="w-full max-w-md">
                    {children}
                </div>
            </main>

            <footer className="p-4 sm:p-6 text-center">
                <p className="text-xs text-secondary">
                    © 2026 CodeTrust AI.
                </p>
            </footer>
        </div>
    );
}