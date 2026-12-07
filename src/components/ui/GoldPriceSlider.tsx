'use client';

import React, { useCallback, useRef, useState } from 'react';
import { formatRp } from '@/lib/format';
import { Icon } from '@/components/ui/Icon';
import type { GoldBrand } from '@/types/finance';

interface GoldPriceSliderProps {
  prices: Record<GoldBrand, number> | Record<string, number>;
  variant: 'dashboard' | 'gold';
}

export function GoldPriceSlider({ prices, variant }: GoldPriceSliderProps) {
  const entries = Object.entries(prices) as Array<[string, number]>;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const handleScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || entries.length <= 1) return;

    // If scrolled to the very end, highlight the last slide
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
      setActiveIdx(entries.length - 1);
      return;
    }

    const slides = track.children;
    let closestIdx = 0;
    let minDist = Infinity;

    for (let i = 0; i < slides.length; i += 1) {
      const el = slides[i] as HTMLElement;
      const dist = Math.abs(el.offsetLeft - track.scrollLeft);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }

    setActiveIdx(closestIdx);
  }, [entries.length]);

  const scrollToSlide = useCallback((idx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const target = track.children[idx] as HTMLElement | undefined;
    if (!target) return;
    setActiveIdx(idx);
    track.scrollTo({
      left: target.offsetLeft,
      behavior: 'smooth',
    });
  }, []);

  return (
    <div className={`gold-carousel-wrap ${variant === 'dashboard' ? 'is-dashboard' : 'is-gold'}`}>
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className={
          variant === 'dashboard'
            ? 'gold-dash-prices gold-carousel-track'
            : 'grid-tickers gold-carousel-track'
        }
      >
        {variant === 'dashboard'
          ? entries.map(([brand, price]) => (
              <div key={brand} className="gold-price-pill gold-carousel-slide">
                <div className="gold-price-brand">{brand}</div>
                <div className="gold-price-val-wrap">
                  <div className="tabular-nums gold-price-val">{formatRp(price)}</div>
                  <div className="gold-price-unit">per gram</div>
                </div>
              </div>
            ))
          : entries.map(([brand, price]) => (
              <div key={brand} className="ticker-card gold-carousel-slide">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--gold-600)' }}>
                    {brand}
                  </div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontSize: '17px',
                      fontWeight: 800,
                      color: 'var(--text-jet)',
                      marginTop: '2px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatRp(price)}
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>
                      /gr
                    </span>
                  </div>
                </div>
                <div className="icon-box theme-gold">
                  <Icon name="gold" className="ico-card" />
                </div>
              </div>
            ))}
      </div>

      {entries.length > 1 ? (
        <div className="gold-carousel-dots" role="tablist" aria-label="Navigasi harga emas">
          {entries.map(([brand], idx) => (
            <button
              key={brand}
              type="button"
              role="tab"
              aria-selected={activeIdx === idx}
              aria-label={`Lihat harga ${brand}`}
              className={`gold-carousel-dot${activeIdx === idx ? ' active' : ''}`}
              onClick={() => scrollToSlide(idx)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
