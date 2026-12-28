// src/components/Navbar.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import { clearAllAnalyzeStates } from '@/lib/analyze-storage';
import {
  Search,
  User,
  Menu,
  X,
  Settings,
  Key,
  HelpCircle,
  LogOut,
  ChevronDown,
  ShieldCheck,
  LayoutDashboard,
  Code,
  Clock,
  FileText,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import Link from 'next/link';
import Image from 'next/image';

const PRIMARY_NAV = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
  { icon: Code, label: 'Analyze', href: '/analyze' },
  { icon: Clock, label: 'History', href: '/history' },
  { icon: FileText, label: 'Reports', href: '/reports' },
];

const MOBILE_SECONDARY_NAV = [
  { icon: Settings, label: 'Settings', href: '/settings' },
  { icon: HelpCircle, label: 'Support', href: '/support' },
];

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [showProfile, setShowProfile] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const profileRef = useRef<HTMLDivElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleGlobalSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (
        desktopSearchRef.current &&
        desktopSearchRef.current.offsetParent !== null
      ) {
        event.preventDefault();
        desktopSearchRef.current.focus();
      }
    };

    document.addEventListener('keydown', handleGlobalSlash);
    return () => document.removeEventListener('keydown', handleGlobalSlash);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setShowSearchBar(false);
    setIsMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('codetrust:history-search'));
    }
    router.push(
      trimmed ? `/history?q=${encodeURIComponent(trimmed)}` : '/history',
    );
  };

  useEffect(() => {
    if (!showProfile && !isMobileMenuOpen && !showSearchBar) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setShowProfile(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowProfile(false);
        setIsMobileMenuOpen(false);
        setShowSearchBar(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showProfile, isMobileMenuOpen, showSearchBar]);

  const handleLogout = async () => {
    setShowProfile(false);
    setIsMobileMenuOpen(false);
    clearAllAnalyzeStates();
    await signOut({ callbackUrl: '/login' });
  };

  const isRouteActive = (href: string) =>
    pathname === href || pathname?.startsWith(`${href}/`);

  return (
    <header className="fixed top-0 inset-x-0 bg-card/80 backdrop-blur-md border-b border-card-border z-30">
      <div className="h-16 max-w-[1400px] mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-4 lg:gap-6 min-w-0">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-foreground">
              CodeTrust AI
            </span>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Primary"
          >
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm transition-colors border ${
                    active
                      ? 'surface-raised bg-card-elevated border-card-border-strong text-foreground font-medium'
                      : 'border-transparent text-secondary hover:text-foreground hover:bg-card-elevated/60'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      active ? 'text-primary' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 ml-auto">
          <form onSubmit={handleSearch} className="hidden lg:block w-56 xl:w-64">
            <div className="relative">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-secondary"
                aria-hidden="true"
              />
              <input
                ref={desktopSearchRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search scans"
                placeholder="Search scans..."
                className="w-full pl-9 pr-8 py-1.5 bg-background border border-card-border rounded-full text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors"
              />
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-card border border-card-border font-mono text-[10px] leading-none text-secondary"
              >
                /
              </kbd>
            </div>
          </form>

          <button
            type="button"
            onClick={() => {
              setIsMobileMenuOpen(false);
              setShowSearchBar((prev) => !prev);
            }}
            aria-label={showSearchBar ? 'Close search' : 'Search scans'}
            aria-expanded={showSearchBar}
            className="p-2 rounded-full border border-card-border bg-background text-secondary hover:text-foreground hover:border-card-border-strong lg:hidden transition-colors"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>

          <ThemeToggle />

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                setShowProfile((prev) => !prev);
              }}
              aria-expanded={showProfile}
              aria-haspopup="menu"
              className="flex items-center gap-2 px-2 sm:px-2.5 py-1 rounded-full border border-card-border bg-background hover:bg-card-elevated hover:border-card-border-strong max-w-[50vw] text-left transition-colors"
            >
              <span className="sr-only">Account menu</span>
              <span className="w-6 h-6 rounded-full bg-card-elevated border border-card-border flex items-center justify-center shrink-0 overflow-hidden">
                {session?.user?.image ? (
                  <Image
                    src={session.user.image}
                    alt={
                      session?.user?.name
                        ? `${session.user.name} avatar`
                        : 'User avatar'
                    }
                    width={24}
                    height={24}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                )}
              </span>

              <span className="hidden xl:block min-w-0">
                <span className="block text-xs font-medium text-foreground truncate max-w-[120px]">
                  {session?.user?.name || 'Account'}
                </span>
              </span>

              <ChevronDown
                className="w-3.5 h-3.5 text-secondary hidden sm:block shrink-0"
                aria-hidden="true"
              />
            </button>

            {showProfile && (
              <div
                role="menu"
                className="surface-overlay absolute right-0 mt-2 w-[min(15rem,calc(100vw-1.5rem))] bg-card border border-card-border-strong rounded-xl overflow-hidden"
              >
                <div className="px-3.5 py-2.5 border-b border-card-border bg-card-elevated">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-secondary">
                    Signed in as
                  </p>
                  <p className="text-xs font-medium text-foreground break-all mt-0.5">
                    {session?.user?.email || session?.user?.name || 'Account'}
                  </p>
                </div>

                <div className="py-1">
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-foreground hover:bg-card-elevated transition-colors"
                  >
                    <Settings
                      className="w-3.5 h-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Settings</span>
                  </Link>
                  <Link
                    href="/settings?tab=api"
                    role="menuitem"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-foreground hover:bg-card-elevated transition-colors"
                  >
                    <Key
                      className="w-3.5 h-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>API Keys</span>
                  </Link>
                  <Link
                    href="/support"
                    role="menuitem"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-foreground hover:bg-card-elevated transition-colors"
                  >
                    <HelpCircle
                      className="w-3.5 h-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Support &amp; Docs</span>
                  </Link>
                </div>

                <div className="py-1 border-t border-card-border">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-vulnerable hover:bg-vulnerable/10 text-left transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowSearchBar(false);
              setIsMobileMenuOpen((prev) => !prev);
            }}
            aria-label={
              isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'
            }
            aria-expanded={isMobileMenuOpen}
            className="p-2 rounded-lg text-secondary hover:text-foreground hover:bg-card-elevated md:hidden"
          >
            {isMobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {showSearchBar && (
        <form
          onSubmit={handleSearch}
          className="lg:hidden px-4 py-2.5 border-t border-card-border bg-card"
        >
          <div className="relative max-w-md mx-auto">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
              aria-hidden="true"
            />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search scans"
              placeholder="Search scan history..."
              className="w-full pl-9 pr-3.5 py-2 bg-background border border-card-border rounded-full text-sm text-foreground placeholder:text-secondary/70 focus:outline-none focus:border-card-border-strong focus:ring-2 focus:ring-primary/25 transition-colors"
            />
          </div>
        </form>
      )}

      {isMobileMenuOpen && (
        <div className="border-t border-card-border bg-card md:hidden">
          <nav
            className="p-4 flex flex-col gap-1"
            aria-label="Mobile navigation"
          >
            {[...PRIMARY_NAV, ...MOBILE_SECONDARY_NAV].map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-sm transition-colors border ${
                    active
                      ? 'bg-card-elevated border-card-border-strong text-foreground font-medium'
                      : 'border-transparent text-secondary hover:text-foreground hover:bg-card-elevated/60'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-primary' : ''
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
