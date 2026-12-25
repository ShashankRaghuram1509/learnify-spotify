import type { PaymentStatus } from '@/lib/types';

import type { Tone } from './ui';

export const paymentStatus: Record<PaymentStatus, { label: string; tone: Tone }> = {
  created: { label: 'Pending', tone: 'neutral' },
  completed: { label: 'Paid', tone: 'success' },
  failed: { label: 'Cancelled', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'warning' },
};
