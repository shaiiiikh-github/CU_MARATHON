// src/components/Sidebar.tsx
'use client';

import {
  LayoutDashboard,
  Code,
  Clock,
  FileText,
  Settings,
  HelpCircle,
  ShieldCheck,
  X,
} from 'lucide-react';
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
      aria-label="Workspace sidebar"
      className={`fixed left-0 top-0 h-dvh w-[85vw] max-w-60 bg-card border-r border-card-border flex flex-col z-30 transition-transform duration-150 md:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-14 px-4 border-b border-card-border flex items-center justify-between shrink-0">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight text-foreground">
            CodeTrust AI
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close navigation menu"
          className="p-1.5 rounded-md text-secondary hover:text-foreground hover:bg-card-elevated md:hidden"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 p-3 overflow-y-auto" aria-label="Primary">
        <p className="px-2.5 pt-1 pb-2 text-xs font-medium text-secondary">
          Workspace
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
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors border-l-2 ${
                    isActive
                      ? 'border-primary bg-primary/10 text-foreground font-medium'
                      : 'border-transparent text-secondary hover:text-foreground hover:bg-card-elevated/70'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-primary' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-3 border-t border-card-border">
        <p className="px-2.5 pt-1 pb-2 text-xs font-medium text-secondary">
          Account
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
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors border-l-2 ${
                    isActive
                      ? 'border-primary bg-primary/10 text-foreground font-medium'
                      : 'border-transparent text-secondary hover:text-foreground hover:bg-card-elevated/70'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-primary' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 px-2.5 pt-2.5 border-t border-card-border text-[11px] font-mono text-secondary">
          Python &amp; JavaScript
        </p>
      </div>
    </aside>
  );
}
