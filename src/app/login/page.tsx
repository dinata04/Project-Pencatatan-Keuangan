'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { Icon } from '@/components/ui/Icon';
import { BrandLogo } from '@/components/ui/BrandLogo';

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
    void fetch('/api/v1/auth/login', { method: 'GET', cache: 'no-store' }).catch(() => { });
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

  if (currentUser) {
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

      {/* Left Showcase Panel (Desktop Split-Screen — Deep Forest Green) */}
      <section className="login-showcase" aria-hidden="true">
        <span className="login-orb login-orb-1" />
        <span className="login-orb login-orb-2" />

        <div className="login-showcase-brand login-stagger-1">
          <div className="login-showcase-logo">
            <BrandLogo size={42} />
          </div>
          <div>
            <div className="login-showcase-brand-name">CELENGAN KITA</div>
            <div className="login-showcase-brand-sub">Bersama Mengelola Masa Depan</div>
          </div>
        </div>

        <div className="login-showcase-center">
          <div className="login-illustration-wrap login-stagger-2">
            <svg
              width="290"
              height="190"
              viewBox="0 0 290 190"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="login-hero-svg"
            >
              {/* Soft ground shadow */}
              <ellipse cx="145" cy="166" rx="112" ry="14" fill="#0B291B" opacity="0.65" />

              {/* Subtle twinkling sparkles */}
              <circle cx="52" cy="48" r="2.5" fill="#6EE7B7" className="login-sparkle login-sparkle-1" />
              <circle cx="242" cy="64" r="2" fill="#FDE68A" className="login-sparkle login-sparkle-2" />
              <circle cx="188" cy="34" r="2.2" fill="#A7F3D0" className="login-sparkle login-sparkle-3" />

              {/* Floating Rp Coin above roof */}
              <g className="login-coin-float">
                <circle cx="122" cy="30" r="14" fill="#FBBF24" stroke="#F59E0B" strokeWidth="2.5" />
                <text
                  x="122"
                  y="34"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#78350F"
                >
                  Rp
                </text>
              </g>

              {/* House Body */}
              <rect x="66" y="96" width="112" height="70" rx="8" fill="#F6F7F2" />
              {/* House Roof */}
              <path
                d="M52 102L122 44L192 102H52Z"
                fill="#1F7347"
                stroke="#6EE7B7"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {/* Door */}
              <path
                d="M108 166V128C108 120.268 114.268 114 122 114C129.732 114 136 120.268 136 128V166H108Z"
                fill="#113D29"
              />
              <circle cx="129" cy="142" r="2.5" fill="#FBBF24" />
              {/* Windows */}
              <rect x="78" y="114" width="20" height="20" rx="4" fill="#E7F5EC" stroke="#1F7347" strokeWidth="2" />
              <rect x="146" y="114" width="20" height="20" rx="4" fill="#E7F5EC" stroke="#1F7347" strokeWidth="2" />
              {/* Coin Stack */}
              <ellipse cx="218" cy="158" rx="18" ry="6" fill="#D97706" />
              <rect x="200" y="148" width="36" height="10" fill="#F59E0B" />
              <ellipse cx="218" cy="148" rx="18" ry="6" fill="#FBBF24" />
              <rect x="200" y="138" width="36" height="10" fill="#F59E0B" />
              <ellipse cx="218" cy="138" rx="18" ry="6" fill="#FDE68A" />
              {/* Gently swaying sprout */}
              <g className="login-sprout-sway">
                <path d="M218 136V116" stroke="#6EE7B7" strokeWidth="3" strokeLinecap="round" />
                <path d="M218 122C210 122 204 116 205 109C212 109 218 114 218 122Z" fill="#6EE7B7" />
                <path d="M218 118C226 118 232 112 231 105C224 105 218 110 218 118Z" fill="#34D399" />
              </g>
            </svg>
          </div>

          <div className="login-stagger-3">
            <h2 className="login-showcase-title">
              Kelola Keuangan Keluarga dengan Tenang &amp; Transparan
            </h2>
            <p className="login-showcase-desc">
              Pantau tabungan bersama, portofolio emas, arus kas bulanan, dan laporan keuangan
              keluarga dalam satu aplikasi yang rapi.
            </p>
          </div>

          <div className="login-feature-pills login-stagger-4">
            <span className="login-feature-pill">
              <Icon name="check" className="ico-action" strokeWidth={2.4} />
              Pantau Arus Kas Bersama
            </span>
            <span className="login-feature-pill">
              <Icon name="check" className="ico-action" strokeWidth={2.4} />
              Target Tabungan &amp; Emas
            </span>
            <span className="login-feature-pill">
              <Icon name="check" className="ico-action" strokeWidth={2.4} />
              Catatan Harian Real-Time
            </span>
          </div>
        </div>

        <div className="login-showcase-foot login-stagger-4">
          © 2026 Celengan Kita — Aplikasi Manajemen Keuangan Keluarga
        </div>
      </section>

      {/* Right Panel (Login Form Card) */}
      <section className="login-panel-right">
        <div className="login-card animate-view">
          <div className="login-brand">
            <div className="brand-logo-box" style={{ width: '54px', height: '54px', borderRadius: '16px' }}>
              <BrandLogo size={40} />
            </div>
            <h1>Celengan Kita</h1>
          </div>

          <div className="login-card-head">
            <h2 className="login-card-title"> <center>Selamat Datang</center></h2>
            <p className="login-card-sub"><center>
              Pantau kondisi keuangan keluarga hari ini
            </center>
            </p>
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
              <div className="input-wrap">
                <span className="input-left-ico">
                  <Icon name="mail" className="ico-btn" />
                </span>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@keluarga.id"
                  className="input-field has-left-ico"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Kata Sandi
              </label>
              <div className="input-wrap">
                <span className="input-left-ico">
                  <Icon name="lock" className="ico-btn" />
                </span>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  className="input-field has-left-ico has-right-btn"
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
              style={{ marginTop: '8px', opacity: submitting ? 0.7 : 1 }}
            >
              <span>{submitting ? 'Memproses...' : 'Masuk ke Celengan Kita'}</span>
              {!submitting ? <Icon name="arrowRight" className="ico-btn" strokeWidth={2.2} /> : null}
            </button>
          </form>
        </div>
      </section >
    </div >
  );
}
