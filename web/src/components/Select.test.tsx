import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Select, type SelectOption } from './Select';

const OPTS: SelectOption[] = [
  { value: 'cash', label: 'เงินสด' },
  { value: 'transfer', label: 'เงินโอน' },
  { value: 'other', label: 'อื่นๆ', disabled: true },
];

/** wrapper แบบ controlled เพื่อทดสอบการเปลี่ยนค่า */
function Harness({ initial = '' }: { initial?: string }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <Select value={v} onChange={setV} options={OPTS} placeholder="— เลือก —" ariaLabel="ช่องทาง" />
      <span data-testid="val">{v || 'ว่าง'}</span>
    </>
  );
}

const trigger = () => screen.getByRole('button', { name: 'ช่องทาง' });

describe('Select', () => {
  it('แสดง placeholder เมื่อยังไม่ได้เลือก และเมนูถูกซ่อนไว้', () => {
    render(<Harness />);
    expect(trigger()).toHaveTextContent('— เลือก —');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('คลิกเปิดเมนู แล้วเลือกตัวเลือกจะอัปเดตค่าและปิดเมนู', () => {
    render(<Harness />);
    fireEvent.click(trigger());
    const list = screen.getByRole('listbox');
    fireEvent.click(within(list).getByText('เงินโอน'));
    expect(screen.getByTestId('val')).toHaveTextContent('transfer');
    expect(trigger()).toHaveTextContent('เงินโอน');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('ตัวเลือกที่ disabled คลิกแล้วไม่เปลี่ยนค่า', () => {
    render(<Harness />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByText('อื่นๆ'));
    expect(screen.getByTestId('val')).toHaveTextContent('ว่าง');
    // เมนูยังเปิดอยู่เพราะเลือกไม่สำเร็จ
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('รองรับคีย์บอร์ด: ลูกศรลง + Enter เพื่อเลือก', () => {
    render(<Harness />);
    const btn = trigger();
    fireEvent.keyDown(btn, { key: 'ArrowDown' }); // เปิด
    fireEvent.keyDown(btn, { key: 'ArrowDown' }); // cash -> transfer
    fireEvent.keyDown(btn, { key: 'Enter' });
    expect(screen.getByTestId('val')).toHaveTextContent('transfer');
  });

  it('Escape ปิดเมนูโดยไม่เปลี่ยนค่า', () => {
    render(<Harness initial="cash" />);
    const btn = trigger();
    fireEvent.keyDown(btn, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(btn, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByTestId('val')).toHaveTextContent('cash');
  });

  it('คลิกนอกเมนูทำให้ปิด', () => {
    render(<Harness />);
    fireEvent.click(trigger());
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('ตัวเลือกที่ถูกเลือกมี aria-selected', () => {
    render(<Harness initial="cash" />);
    fireEvent.click(trigger());
    const opt = screen.getByRole('option', { name: /เงินสด/ });
    expect(opt).toHaveAttribute('aria-selected', 'true');
  });
});
