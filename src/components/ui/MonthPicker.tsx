'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatMonthYearID } from '@/lib/format';
import { Icon } from './Icon';
import type { SelectTone } from './Select';

interface MonthPickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  tone?: SelectTone;
  ariaLabel?: string;
  className?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  openUp: boolean;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function parseMonth(value: string): { year: number; month: number } {
  if (value && /^\d{4}-\d{2}$/.test(value)) {
    const [y, m] = value.split('-').map(Number);
    if (y && m) return { year: y, month: m - 1 };
  }
  return { year: 2026, month: 11 };
}

export function MonthPicker({
  id,
  value,
  onChange,
  tone = 'default',
  ariaLabel,
  className = '',
}: MonthPickerProps) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseMonth(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const popoverWidth = 264;
    const popoverHeight = 256;
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceBelow = viewportHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUp = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

    const left = Math.max(12, Math.min(rect.left, viewportWidth - popoverWidth - 12));
    const top = openUp ? Math.max(12, rect.top - gap) : rect.bottom + gap;

    setCoords({ top, left, openUp });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, updatePosition]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setViewYear(parseMonth(value).year);
      }
      return next;
    });
  };

  const handleSelectMonth = (monthIndex: number) => {
    const mm = String(monthIndex + 1).padStart(2, '0');
    onChange(`${viewYear}-${mm}`);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const toneClass = tone !== 'default' ? `tone-${tone}` : '';

  return (
    <>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || 'Pilih Bulan dan Tahun'}
        className={`custom-select-trigger custom-date-trigger ${toneClass} ${
          open ? 'open' : ''
        } ${className}`.trim()}
        onClick={handleToggle}
      >
        <span className="custom-select-value">{formatMonthYearID(value)}</span>
        <span className={`custom-date-icon ${open ? 'open' : ''}`}>
          <Icon name="calendar" className="ico-action" strokeWidth={2} />
        </span>
      </button>

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              role="dialog"
              aria-label="Pilih Bulan dan Tahun"
              className={`custom-date-popover month-popover ${toneClass} ${
                coords.openUp ? 'open-up' : ''
              }`.trim()}
              style={{ top: coords.top, left: coords.left }}
            >
              <div className="date-pop-head">
                <button
                  type="button"
                  className="date-pop-nav"
                  onClick={() => setViewYear((y) => y - 1)}
                  aria-label="Tahun sebelumnya"
                >
                  <Icon name="chevronLeft" className="ico-action" strokeWidth={2.2} />
                </button>
                <div className="date-pop-title tabular-nums">{viewYear}</div>
                <button
                  type="button"
                  className="date-pop-nav"
                  onClick={() => setViewYear((y) => y + 1)}
                  aria-label="Tahun berikutnya"
                >
                  <Icon name="chevronRight" className="ico-action" strokeWidth={2.2} />
                </button>
              </div>

              <div className="month-pop-grid">
                {SHORT_MONTHS.map((label, idx) => {
                  const mm = String(idx + 1).padStart(2, '0');
                  const isSelected = value === `${viewYear}-${mm}`;
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`month-pop-cell ${isSelected ? 'selected' : ''}`.trim()}
                      onClick={() => handleSelectMonth(idx)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
