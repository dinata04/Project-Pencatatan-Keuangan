'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { MobileNav } from './MobileNav';
import { DesktopFab } from './DesktopFab';
import { TransactionModal } from '@/components/modals/TransactionModal';
import { MoreMenuModal } from '@/components/modals/MoreMenuModal';
import { ResetDemoModal } from '@/components/modals/ResetDemoModal';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { currentUser, hydrated } = useApp();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (hydrated && !currentUser) {
      router.replace('/login');
    }
  }, [hydrated, currentUser, router]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [pathname]);

  if (!hydrated || !currentUser) {
    return null;
  }

  return (
    <div id="app-shell">
      <Sidebar />

      <main id="main-content">
        <TopHeader />
        <div key={pathname} className="animate-view">
          {children}
        </div>
      </main>

      <MobileNav />
      <DesktopFab />

      <TransactionModal />
      <MoreMenuModal />
      <ResetDemoModal />
    </div>
  );
}