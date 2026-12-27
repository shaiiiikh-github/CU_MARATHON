// src/components/Navbar.tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { clearAllAnalyzeStates } from '@/lib/analyze-storage';
import {
  Search,
  User,
  Menu,
  Settings,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import Link from 'next/link';
import Image from 'next/image';

interface NavbarProps {
  onMenuClick: () => void;
}

export default function Navbar({ onMenuClick }: NavbarProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [showProfile, setShowProfile] = useState(false);
  const [showMobileSearch, setShowMobileSearch] = useState(false);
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
      if (desktopSearchRef.current && desktopSearchRef.current.offsetParent !== null) {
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
    setShowMobileSearch(false);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('codetrust:history-search'));
    }
    router.push(trimmed ? `/history?q=${encodeURIComponent(trimmed)}` : '/history');
  };

  useEffect(() => {
    if (!showProfile) return;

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
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showProfile]);

  const handleLogout = async () => {
    setShowProfile(false);
    clearAllAnalyzeStates();
    await signOut({ callbackUrl: '/login' });
  };

  return (
    <header className="fixed top-0 left-0 md:left-60 right-0 h-14 bg-card border-b border-card-border z-20">
      <div className="h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="p-2 rounded-md text-secondary hover:text-foreground hover:bg-card-elevated md:hidden"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <form onSubmit={handleSearch} className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
              aria-hidden="true"
            />
            <input
              ref={desktopSearchRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search scans"
              placeholder="Search scans by snippet, rule ID, or language"
              className="w-full pl-9 pr-9 py-1.5 bg-surface-code border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:bg-background focus:outline-none focus:border-primary transition-colors"
            />
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-card border border-card-border font-mono text-[10px] leading-none text-secondary"
            >
              /
            </kbd>
          </div>
        </form>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={() => setShowMobileSearch((prev) => !prev)}
            aria-label={showMobileSearch ? 'Close search' : 'Search scans'}
            aria-expanded={showMobileSearch}
            className="p-2 rounded-md text-secondary hover:text-foreground hover:bg-card-elevated md:hidden"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>

          <ThemeToggle />

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowProfile((prev) => !prev)}
              aria-expanded={showProfile}
              aria-haspopup="menu"
              className="flex items-center gap-2 px-2 py-1 rounded-md border border-card-border bg-background hover:border-card-border-strong max-w-[60vw] text-left transition-colors"
            >
              <span className="sr-only">Account menu</span>
              <span className="w-6 h-6 rounded bg-card-elevated border border-card-border flex items-center justify-center shrink-0 overflow-hidden">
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

              <span className="hidden lg:block min-w-0">
                <span className="block text-xs font-medium text-foreground truncate">
                  {session?.user?.name || 'User'}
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
                className="surface-overlay absolute right-0 mt-1.5 w-[min(15rem,calc(100vw-1.5rem))] bg-card border border-card-border-strong rounded-md overflow-hidden"
              >
                <div className="px-3 py-2.5 border-b border-card-border">
                  <p className="text-xs text-secondary">Signed in as</p>
                  <p className="text-xs font-medium text-foreground break-all mt-0.5">
                    {session?.user?.email}
                  </p>
                </div>

                <div className="py-1">
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setShowProfile(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-xs text-foreground hover:bg-card-elevated"
                  >
                    <Settings
                      className="w-3.5 h-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Settings</span>
                  </Link>
                </div>

                <div className="py-1 border-t border-card-border">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-foreground hover:bg-card-elevated text-left"
                  >
                    <LogOut
                      className="w-3.5 h-3.5 text-secondary"
                      aria-hidden="true"
                    />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showMobileSearch && (
        <form
          onSubmit={handleSearch}
          className="md:hidden px-3 py-2 border-b border-card-border bg-card"
        >
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary"
              aria-hidden="true"
            />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search scans"
              placeholder="Search scan history"
              className="w-full pl-9 pr-3 py-1.5 bg-background border border-card-border rounded-md text-sm text-foreground placeholder:text-secondary focus:outline-none focus:border-primary"
            />
          </div>
        </form>
      )}
    </header>
  );
}
