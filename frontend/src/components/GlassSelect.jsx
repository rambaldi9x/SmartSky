import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function GlassSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Chọn...',
  className = '',
  triggerClassName = '',
  ariaLabel
}) {
  const [open, setOpen] = useState(false);
  const [menuStyle, setMenuStyle] = useState(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 136);
    const spaceBelow = window.innerHeight - rect.bottom;
    const estHeight = Math.min(248, Math.max(48, options.length * 36 + 10));
    const openUp = spaceBelow < estHeight && rect.top > estHeight;
    const left = Math.min(rect.left, Math.max(8, window.innerWidth - menuWidth - 8));

    setMenuStyle({
      position: 'fixed',
      left: `${Math.round(left)}px`,
      width: `${Math.round(menuWidth)}px`,
      top: openUp ? 'auto' : `${Math.round(rect.bottom + 6)}px`,
      bottom: openUp ? `${Math.round(window.innerHeight - rect.top + 6)}px` : 'auto',
      zIndex: 9999
    });
  }, [options.length]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocMouseDown = (e) => {
      if (
        btnRef.current &&
        !btnRef.current.contains(e.target) &&
        (!menuRef.current || !menuRef.current.contains(e.target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => String(o.value) === String(value));

  return (
    <div className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((p) => !p)}
        className={`input-glass w-full flex items-center justify-between gap-2 text-left cursor-pointer ${triggerClassName}`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <span className={`text-[10px] text-slate-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}>
          ▼
        </span>
      </button>

      {open &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={menuStyle}
            className="max-h-60 overflow-y-auto rounded-xl bg-white/98 backdrop-blur-xl border border-indigo-100 shadow-2xl py-1"
          >
            {options.map((opt) => {
              const isSelected = String(opt.value) === String(value);
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs transition flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <span className="text-[10px] flex-shrink-0">✓</span>}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
