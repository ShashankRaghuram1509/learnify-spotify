import type { CourseCard, Role } from './types';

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

/** "2:30 pm" today, "Mon 2:30 pm" this week, otherwise the date. */
export function shortTime(value: string | null | undefined, now = new Date()): string {
  if (!value) return '';
  const d = new Date(value);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  const days = (now.getTime() - d.getTime()) / 86_400_000;
  if (days >= 0 && days < 6) return `${d.toLocaleDateString('en-IN', { weekday: 'short' })} ${time}`;
  return date(value);
}

/** "Today", "Yesterday" or the date, for headings between messages. */
export function dayLabel(value: string, now = new Date()): string {
  const d = new Date(value);
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return d.toDateString() === yesterday.toDateString() ? 'Yesterday' : date(value);
}

/** "₹4,00,000 – ₹6,00,000 a year". */
export function salary(min: number | null, max: number | null): string | null {
  if (min == null && max == null) return null;
  if (min != null && max != null && Number(min) !== Number(max)) return `${money(min)} – ${money(max)} a year`;
  return `${min != null && max == null ? 'From ' : ''}${money(min ?? max)} a year`;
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
    return { text: ms < 3_600_000 ? 'Due within the hour' : `Due in ${hours} hour${hours === 1 ? '' : 's'}`, overdue: false };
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

/** What people call the roles. */
export const roleLabels: Record<Role, string> = { student: 'Student', teacher: 'Instructor', admin: 'Admin' };
