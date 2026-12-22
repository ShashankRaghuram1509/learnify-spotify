import type { CourseCard } from './types';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const inrPrecise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

export function money(amount: number | null | undefined, currency = 'INR', precise = false): string {
  const value = Number(amount ?? 0);
  if (currency !== 'INR') {
    return `${currency} ${value.toFixed(2)}`;
  }
  return (precise ? inrPrecise : inr).format(value);
}

export function priceLabel(course: Pick<CourseCard, 'premium' | 'price'>): string {
  return course.premium && Number(course.price) > 0 ? money(course.price) : 'Free';
}

export function isPaid(course: Pick<CourseCard, 'premium' | 'price'>): boolean {
  return course.premium && Number(course.price) > 0;
}

export function date(value: string | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function dateTime(value: string | null | undefined): string {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function duration(minutes: number | null | undefined): string {
  const total = Math.max(0, Math.round(minutes ?? 0));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** "Due in 3 days", "Due today", "Overdue by 2 days". */
export function dueLabel(due: string | null | undefined, now = Date.now()): { text: string; overdue: boolean } | null {
  if (!due) return null;
  const ms = new Date(due).getTime() - now;
  const days = Math.round(Math.abs(ms) / 86_400_000);
  const hours = Math.round(Math.abs(ms) / 3_600_000);
  if (ms < 0) {
    return { text: days >= 1 ? `Overdue by ${days} day${days === 1 ? '' : 's'}` : 'Overdue', overdue: true };
  }
  if (hours < 24) {
    return { text: hours <= 1 ? 'Due within the hour' : `Due in ${hours} hours`, overdue: false };
  }
  return { text: `Due in ${days} day${days === 1 ? '' : 's'}`, overdue: false };
}

/** mm:ss or h:mm:ss for countdowns. */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/** "1 lesson", "3 lessons". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0] || 'there';
}

export function rating(value: number | null | undefined): string {
  return value == null ? 'New' : value.toFixed(1);
}

/** Parses "2027-01-31 18:30" (local time) or an ISO string; returns ISO or null. */
export function parseLocalDateTime(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (match) {
    const [, y, mo, d, h = '23', mi = '59'] = match;
    const value = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** ISO → "2027-01-31 18:30" in local time, for editing. */
export function toLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
