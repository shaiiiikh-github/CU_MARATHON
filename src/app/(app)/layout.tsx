'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { motion, AnimatePresence, useMotionValue, useSpring } from 'framer-motion';

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const rawX = useMotionValue(-400);
  const rawY = useMotionValue(-400);
  const glowX = useSpring(rawX, { damping: 30, stiffness: 120 });
  const glowY = useSpring(rawY, { damping: 30, stiffness: 120 });

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduceMotion) {
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      rawX.set(e.clientX - 200);
      rawY.set(e.clientY - 200);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [rawX, rawY]);

  return (
    <div className="flex min-h-screen bg-background text-foreground selection:bg-primary/30 relative overflow-x-hidden">
      <div className="fixed inset-0 pointer-events-none z-0">
        <motion.div
          style={{ x: glowX, y: glowY }}
          className="w-100 h-100 bg-primary/5 blur-[120px] rounded-full absolute opacity-50"
        />
        <div className="absolute inset-0 bg-3d-grid opacity-[0.03] translate-z-0"></div>
      </div>

      <Sidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      <div className="flex-1 flex flex-col min-w-0 relative z-10 md:pl-64">
        <Navbar onMenuClick={() => setIsSidebarOpen(true)} />

        <main className="flex-1 mt-16 p-0 overflow-x-hidden relative">
          <div className="w-full min-h-full">
            {children}
          </div>
        </main>
      </div>

      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-20 md:hidden"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
