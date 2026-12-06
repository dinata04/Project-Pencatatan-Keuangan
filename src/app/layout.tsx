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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <AppProvider>
          <ToastContainer />
          {children}
        </AppProvider>
      </body>
    </html>
  );
}