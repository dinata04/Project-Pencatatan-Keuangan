import type { Metadata } from 'next';
import React from 'react';
import { AppProvider } from '@/context/AppContext';
import { ToastContainer } from '@/components/ui/ToastContainer';
import './globals.css';

export const metadata: Metadata = {
  title: 'Celengan Kita — Manajemen Tabungan Keluarga',
  description:
    'Aplikasi manajemen keuangan dan tabungan keluarga: kantong tabungan, portofolio emas, mutasi transaksi, dan laporan bulanan A4.',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('celengan_kita_theme');if(t!=='dark'&&t!=='light'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <AppProvider>
          <ToastContainer />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
