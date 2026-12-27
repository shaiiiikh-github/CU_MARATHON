// src/components/ThemeToggle.tsx
'use client';

import { useTheme } from 'next-themes';
import { Sun, Moon } from 'lucide-react';
import { useSyncExternalStore } from 'react';

export default function ThemeToggle() {
    const { resolvedTheme, setTheme } = useTheme();
    const isClient = useSyncExternalStore(
        () => () => { },
        () => true,
        () => false
    );

    if (!isClient || !resolvedTheme) return <div className="w-9 h-9" />;

    const isDark = resolvedTheme === 'dark';
    const nextMode = isDark ? 'light' : 'dark';

    return (
        <button
            type="button"
            onClick={() => setTheme(nextMode)}
            aria-label={`Switch to ${nextMode} mode`}
            title={`Switch to ${nextMode} mode`}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-card-border text-secondary hover:text-foreground hover:bg-card transition-colors"
        >
            {isDark ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
            ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
            )}
        </button>
    );
}