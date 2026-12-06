'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDateID } from '@/lib/format';
import { Icon } from './Icon';
import type { SelectTone } from './Select';

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  tone?: SelectTone;
  clearable?: boolean;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  openUp: boolean;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function parseIsoDate(iso: string): { year: number; month: number; day: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m - 1, day: d };
}

function toIsoDate(year: number, month: number, day: number): string {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal',
  tone = 'default',
  clearable = false,
  ariaLabel,
  title,
  className = '',
}: DatePickerProps) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const parsed = parseIsoDate(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed?.year ?? 2026);
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? 11);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const popoverWidth = 296;
    const popoverHeight = 336;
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

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const current = parseIsoDate(value);
        if (current) {
          setViewYear(current.year);
          setViewMonth(current.month);
        }
      }
      return next;
    });
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    onChange(toIsoDate(viewYear, viewMonth, day));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleToday = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    setViewYear(y);
    setViewMonth(m);
    onChange(toIsoDate(y, m, d));
    setOpen(false);
    triggerRef.current?.focus();
  };

  const today = new Date();
  const todayIso = toIsoDate(today.getFullYear(), today.getMonth(), today.getDate());
  const toneClass = tone !== 'default' ? `tone-${tone}` : '';

  return (
    <>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || title}
        title={title}
        className={`custom-select-trigger custom-date-trigger ${toneClass} ${
          open ? 'open' : ''
        } ${className}`.trim()}
        onClick={handleToggle}
      >
        <span className={`custom-select-value tabular-nums ${value ? '' : 'placeholder'}`}>
          {value ? formatDateID(value) : placeholder}
        </span>
        <span className={`custom-date-icon ${open ? 'open' : ''}`}>
          <Icon name="calendar" className="ico-action" strokeWidth={2} />
        </span>
      </button>

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              role="dialog"
              aria-label="Pilih Tanggal"
              className={`custom-date-popover ${toneClass} ${coords.openUp ? 'open-up' : ''}`.trim()}
              style={{ top: coords.top, left: coords.left }}
            >
              <div className="date-pop-head">
                <button
                  type="button"
                  className="date-pop-nav"
                  onClick={handlePrevMonth}
                  aria-label="Bulan sebelumnya"
                >
                  <Icon name="chevronLeft" className="ico-action" strokeWidth={2.2} />
                </button>
                <div className="date-pop-title">
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </div>
                <button
                  type="button"
                  className="date-pop-nav"
                  onClick={handleNextMonth}
                  aria-label="Bulan berikutnya"
                >
                  <Icon name="chevronRight" className="ico-action" strokeWidth={2.2} />
                </button>
              </div>

              <div className="date-pop-weekdays">
                {DAY_HEADERS.map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>

              <div className="date-pop-grid">
                {calendarDays.map((day, idx) => {
                  if (day === null) {
                    return <span key={`empty-${idx}`} className="date-pop-empty" />;
                  }
                  const iso = toIsoDate(viewYear, viewMonth, day);
                  const isSelected = iso === value;
                  const isToday = iso === todayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={`date-pop-cell tabular-nums ${isSelected ? 'selected' : ''} ${
                        isToday && !isSelected ? 'today' : ''
                      }`.trim()}
                      onClick={() => handleSelectDay(day)}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="date-pop-foot">
                {clearable && value ? (
                  <button
                    type="button"
                    className="date-pop-action muted"
                    onClick={() => {
                      onChange('');
                      setOpen(false);
                    }}
                  >
                    Hapus
                  </button>
                ) : (
                  <span />
                )}
                <button type="button" className="date-pop-action" onClick={handleToday}>
                  Hari Ini
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
