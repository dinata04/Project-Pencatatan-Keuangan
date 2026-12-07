'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';

export default function LoginPage() {
  const { currentUser, hydrated, login, theme, toggleTheme } = useApp();
  const router = useRouter();
  const isDark = theme === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    router.prefetch('/dashboard');
    // Pre-warm login API route & Supabase TLS keep-alive socket while user types credentials
    void fetch('/api/v1/auth/login', { method: 'GET', cache: 'no-store' }).catch(() => {});
  }, [router]);

  useEffect(() => {
    if (hydrated && currentUser) {
      router.replace('/dashboard');
    }
  }, [hydrated, currentUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Email atau kata sandi tidak sesuai.');
      return;
    }
    setError('');
    setEmail('');
    setPassword('');
    router.replace('/dashboard');
  };

  if (!hydrated || currentUser) {
    return null;
  }

  return (
    <div id="login-screen" className="no-print">
      <button
        type="button"
        className="theme-toggle-btn login-theme-toggle"
        onClick={toggleTheme}
        title={isDark ? 'Mode Terang' : 'Mode Gelap'}
        aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
      >
        <Icon name={isDark ? 'sun' : 'moon'} className="ico-btn" strokeWidth={2.1} />
      </button>

      <div className="login-card animate-view">
        <div className="login-brand">
          <div className="brand-logo-box">
            <Icon name="brand" className="ico-brand" strokeWidth={2.1} />
          </div>
          <h1>Celengan Kita</h1>
        </div>

        {error ? (
          <div className="alert-error" role="alert">
            <Icon name="alert" className="ico-btn" strokeWidth={2.2} />
            <span>{error}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="login-email" className="form-label">
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@keluarga.id"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password" className="form-label">
              Kata Sandi
            </label>
            <div className="input-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
                className="input-field has-right-btn"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="input-right-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Tampilkan atau sembunyikan kata sandi"
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} className="ico-btn" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-primary btn-full"
            style={{ marginTop: '6px', opacity: submitting ? 0.7 : 1 }}
          >
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
