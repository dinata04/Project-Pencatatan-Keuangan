'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
}

export type SelectTone = 'default' | 'mint' | 'rose' | 'gold';

interface SelectProps {
  id?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  tone?: SelectTone;
  ariaLabel?: string;
  className?: string;
}

interface MenuCoords {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

export function Select({
  id,
  value,
  options,
  onChange,
  placeholder = 'Pilih opsi...',
  tone = 'default',
  ariaLabel,
  className = '',
}: SelectProps) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [coords, setCoords] = useState<MenuCoords | null>(null);

  const selectedOption = options.find((opt) => opt.value === value) || null;
  const selectedIndex = options.findIndex((opt) => opt.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 8;
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const spaceBelow = viewportHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const preferredHeight = Math.min(272, options.length * 44 + 14);
    const openUp = spaceBelow < Math.min(preferredHeight, 180) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(272, openUp ? spaceAbove : spaceBelow));

    const width = Math.min(rect.width, viewportWidth - 24);
    const left = Math.max(12, Math.min(rect.left, viewportWidth - width - 12));
    const top = openUp ? Math.max(12, rect.top - gap) : rect.bottom + gap;

    setCoords({ top, left, width, maxHeight, openUp });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleResizeOrScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [open, updatePosition]);

  const handleOpenToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return next;
    });
  };

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      } else {
        setHighlightedIndex((prev) => (prev + 1) % Math.max(1, options.length));
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : options.length - 1);
      } else {
        setHighlightedIndex((prev) => (prev - 1 + options.length) % Math.max(1, options.length));
      }
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = options[highlightedIndex];
      if (target) handleSelect(target.value);
    }
  };

  const toneClass = tone !== 'default' ? `tone-${tone}` : '';

  return (
    <>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${controlId}-listbox`}
        aria-label={ariaLabel}
        className={`custom-select-trigger ${toneClass} ${open ? 'open' : ''} ${className}`.trim()}
        onClick={handleOpenToggle}
        onKeyDown={handleKeyDown}
      >
        <span className={`custom-select-value ${selectedOption ? '' : 'placeholder'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className={`custom-select-chevron ${open ? 'open' : ''}`}>
          <Icon name="chevronDown" className="ico-action" strokeWidth={2.2} />
        </span>
      </button>

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={menuRef}
              id={`${controlId}-listbox`}
              role="listbox"
              className={`custom-select-menu ${toneClass} ${coords.openUp ? 'open-up' : ''}`.trim()}
              style={{
                top: coords.top,
                left: coords.left,
                width: coords.width,
                maxHeight: coords.maxHeight,
              }}
            >
              {options.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`custom-select-option ${isSelected ? 'selected' : ''} ${
                      isHighlighted ? 'highlighted' : ''
                    }`.trim()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                  >
                    <span className="custom-select-option-text">
                      <span className="custom-select-option-label">{opt.label}</span>
                      {opt.sublabel ? (
                        <span className="custom-select-option-sub">{opt.sublabel}</span>
                      ) : null}
                    </span>
                    {isSelected ? (
                      <span className="custom-select-check">
                        <Icon name="check" className="ico-action" strokeWidth={2.4} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body
          )
        : null}
    </>
  );
}
