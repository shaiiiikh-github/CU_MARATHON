// src/components/Sidebar.tsx
'use client';

import { LayoutDashboard, Code, Clock, FileText, Settings, HelpCircle, Shield, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const navItems = [
    { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
    { icon: Code, label: 'Analyze Code', href: '/analyze' },
    { icon: Clock, label: 'Scan History', href: '/history' },
    { icon: FileText, label: 'Reports', href: '/reports' },
];

const preferenceItems = [
    { icon: Settings, label: 'Settings', href: '/settings' },
    { icon: HelpCircle, label: 'Support', href: '/support' },
];

interface SidebarProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
}

export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
    const pathname = usePathname();

    return (
        <aside
            className={`fixed left-0 top-0 h-dvh w-[85vw] max-w-64 bg-background border-r border-card-border flex flex-col z-30 transition-transform duration-200 md:translate-x-0 ${
                isOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
        >
            <div className="h-16 px-4 border-b border-card-border flex items-center justify-between shrink-0">
                <Link href="/" className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-md bg-primary text-background flex items-center justify-center shrink-0">
                        <Shield className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                        CodeTrust AI
                    </span>
                </Link>
                <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close navigation menu"
                    className="p-1.5 rounded-md text-secondary hover:text-foreground hover:bg-card md:hidden"
                >
                    <X className="w-4 h-4" aria-hidden="true" />
                </button>
            </div>

            <nav className="flex-1 p-3 overflow-y-auto" aria-label="Primary">
                <p className="px-2 pt-1 pb-2 text-xs font-medium text-secondary">
                    Main menu
                </p>
                <ul className="space-y-0.5">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href;
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={() => setIsOpen(false)}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors ${
                                        isActive
                                            ? 'bg-primary/10 text-primary font-medium'
                                            : 'text-secondary hover:text-foreground hover:bg-card'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>{item.label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>

            <div className="p-3 border-t border-card-border">
                <p className="px-2 pt-1 pb-2 text-xs font-medium text-secondary">
                    Preferences
                </p>
                <ul className="space-y-0.5">
                    {preferenceItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href;
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={() => setIsOpen(false)}
                                    aria-current={isActive ? 'page' : undefined}
                                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors ${
                                        isActive
                                            ? 'bg-primary/10 text-primary font-medium'
                                            : 'text-secondary hover:text-foreground hover:bg-card'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span>{item.label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </aside>
    );
}