import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  value: string;
  label: ReactNode;
  /** ข้อความรองแสดงใต้ label ในเมนู (ไม่บังคับ) */
  hint?: ReactNode;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

/** เลื่อน index ไปยังตัวเลือกถัดไปที่เลือกได้ (ข้าม disabled) */
function step(opts: SelectOption[], from: number, dir: 1 | -1): number {
  const n = opts.length;
  if (n === 0) return -1;
  let i = from;
  for (let k = 0; k < n; k++) {
    i = (i + dir + n) % n;
    if (!opts[i].disabled) return i;
  }
  return from;
}

interface MenuBox {
  left: number;
  width: number;
  top: number;
  bottom: number;
  below: boolean;
}

/**
 * Dropdown แบบกำหนดสไตล์เองทั้งหมด (แทน <select> เนทีฟที่จัดสไตล์รายการไม่ได้)
 * — คีย์บอร์ดใช้ได้ (ลูกศร/Enter/Esc/Home/End), ปิดเมื่อคลิกนอก, เมนูลอยด้วย portal กันโดน overflow ตัด
 */
export function Select({
  value,
  onChange,
  options,
  placeholder = '— เลือก —',
  disabled,
  className,
  ariaLabel,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [box, setBox] = useState<MenuBox | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? null;

  const place = () => {
    const el = btnRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const below = spaceBelow > 280 || spaceBelow >= r.top;
    setBox({ left: r.left, width: r.width, top: r.top, bottom: r.bottom, below });
  };

  // เปิดเมนู: คำนวณตำแหน่ง + ตั้ง active ที่ค่าเดิม + ผูก listener เลื่อน/ปรับขนาด
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const idx = options.findIndex((o) => o.value === value);
    setActive(idx >= 0 ? idx : step(options, -1, 1));
    const onMove = () => place();
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ปิดเมื่อคลิกนอกปุ่ม/เมนู
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // เลื่อนตัวเลือกที่ไฮไลต์ให้อยู่ในมุมมอง
  useEffect(() => {
    if (!open || active < 0) return;
    const node = menuRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`);
    node?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const choose = (i: number) => {
    const o = options[i];
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        btnRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setActive((a) => step(options, a, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => step(options, a, -1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(step(options, -1, 1));
        break;
      case 'End':
        e.preventDefault();
        setActive(step(options, options.length, -1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
    }
  };

  const menuStyle: CSSProperties | undefined = box
    ? {
        position: 'fixed',
        left: box.left,
        width: box.width,
        maxHeight: 280,
        ...(box.below ? { top: box.bottom + 6 } : { bottom: window.innerHeight - box.top + 6 }),
      }
    : undefined;

  return (
    <>
      <button
        type="button"
        ref={btnRef}
        className={'select-trigger' + (open ? ' open' : '') + (className ? ' ' + className : '')}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={onKey}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className={'select-value' + (selected ? '' : ' placeholder')}>
          {selected ? selected.label : placeholder}
        </span>
        <svg className="select-caret" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open &&
        box &&
        createPortal(
          <div
            ref={menuRef}
            className={'select-menu' + (box.below ? ' below' : ' above')}
            role="listbox"
            style={menuStyle}
          >
            {options.map((o, i) => (
              <div
                key={o.value + i}
                data-i={i}
                role="option"
                aria-selected={o.value === value}
                className={
                  'select-option' +
                  (o.value === value ? ' selected' : '') +
                  (i === active ? ' active' : '') +
                  (o.disabled ? ' disabled' : '')
                }
                onMouseEnter={() => !o.disabled && setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <span className="select-option-text">
                  {o.label}
                  {o.hint != null && <small className="select-option-hint">{o.hint}</small>}
                </span>
                <svg className="select-check" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
