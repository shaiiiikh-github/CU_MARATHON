// src/app/(app)/layout.tsx
'use client';

import Navbar from '@/components/Navbar';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground relative overflow-x-hidden">
      <Navbar />

      <main className="flex-1 mt-16 p-0 overflow-x-hidden relative">
        <div
          aria-hidden="true"
          className="ct-hero-glow pointer-events-none absolute inset-x-0 top-0 h-56"
        />
        <div className="relative w-full min-h-full">{children}</div>
      </main>
    </div>
  );
}
