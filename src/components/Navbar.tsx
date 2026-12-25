'use client';

import { useState, useEffect, useRef } from 'react';
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { clearAllAnalyzeStates } from "@/lib/analyze-storage";
import {
  Search, User, Menu, Settings,
  LogOut, ChevronDown
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import { motion, AnimatePresence } from 'framer-motion';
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

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setShowMobileSearch(false);
    router.push(trimmed ? `/history?q=${encodeURIComponent(trimmed)}` : '/history');
  };

  useEffect(() => {
    if (!showProfile) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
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
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <header className="fixed top-0 left-0 md:left-64 right-0 h-16 glass border-b border-card-border z-20 backdrop-blur-xl">
      <div className="h-full px-3 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="p-2 hover:bg-card/50 rounded-xl md:hidden"
        >
          <Menu className="w-5 h-5 text-secondary" />
        </button>

        <form onSubmit={handleSearch} className="flex-1 max-w-xl hidden md:block">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search scans"
              placeholder="Search scan history..."
              className="w-full pl-10 pr-4 py-2 bg-card/50 border border-card-border rounded-xl text-sm"
            />
          </div>
        </form>

        <div className="flex items-center gap-1.5 sm:gap-3 md:gap-4 ml-auto">
          <button
            type="button"
            onClick={() => setShowMobileSearch((prev) => !prev)}
            aria-label={showMobileSearch ? 'Close search' : 'Search scans'}
            aria-expanded={showMobileSearch}
            className="p-2 hover:bg-card/50 rounded-xl md:hidden text-secondary hover:text-foreground transition-colors"
          >
            <Search className="w-5 h-5" />
          </button>
          <ThemeToggle />

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowProfile((prev) => !prev)}
              aria-expanded={showProfile}
              aria-haspopup="menu"
              className="flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl cursor-pointer border border-card-border max-w-[60vw] text-left"
            >
              <span className="sr-only">Account menu</span>
              <div className="w-8 h-8 rounded-full bg-linear-to-br from-blue-500 to-purple-600 flex items-center justify-center shrink-0 overflow-hidden">
                {session?.user?.image ? (
                  <Image
                    src={session.user.image}
                    alt={session?.user?.name ? `${session.user.name} avatar` : 'User avatar'}
                    width={32}
                    height={32}
                    className="w-full h-full rounded-full"
                  />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>

              <div className="hidden lg:block">
                <p className="text-xs font-bold">
                  {session?.user?.name || "User"}
                </p>
                <p className="text-[10px] text-secondary">
                  {session?.user?.email}
                </p>
              </div>

              <ChevronDown className="w-3 h-3 text-secondary hidden sm:block" />
            </button>

            <AnimatePresence>
              {showProfile && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="absolute right-0 mt-3 w-[min(14rem,calc(100vw-1.5rem))] bg-card rounded-2xl border border-card-border shadow-xl"
                >
                  <div className="p-4 border-b border-card-border">
                    <p className="text-[10px] text-secondary uppercase">
                      Signed in as
                    </p>
                    <p className="text-xs font-bold break-all">
                      {session?.user?.email}
                    </p>
                  </div>

                  <div className="p-2">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setShowProfile(false)}
                      className="flex items-center gap-3 px-3 py-2 rounded hover:bg-card/50"
                    >
                      <Settings className="w-4 h-4" />
                      <span className="text-xs font-bold">Settings</span>
                    </Link>
                  </div>

                  <div className="p-2 border-t border-card-border">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded hover:bg-red-500/10 text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span className="text-xs font-bold">
                        Logout
                      </span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showMobileSearch && (
          <motion.form
            onSubmit={handleSearch}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="md:hidden px-3 py-2.5 glass border-b border-card-border bg-background/95 backdrop-blur-xl"
          >
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search scans"
                placeholder="Search scan history..."
                className="w-full pl-10 pr-4 py-2 bg-card/50 border border-card-border rounded-xl text-sm focus:outline-none focus:border-primary/50"
              />
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </header>
  );
}
