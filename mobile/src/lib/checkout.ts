import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { api } from './api';
import type { Order, Payment } from './types';

/** Payment results already on screen, so a redirect that both the router and the browser see opens one screen. */
const shownResults = new Set<string>();

export function markPaymentResultShown(paymentId: string) {
  shownResults.add(paymentId);
}

export type CheckoutOutcome = 'redirected' | 'shown' | 'dismissed';

/**
 * Creates an order and opens the hosted checkout page (Razorpay in production, a simulated page in
 * development). The page sends the user back to /payment-result, which confirms the payment with the API.
 *
 * On the web the whole page navigates away and comes back. In the apps the checkout opens in an
 * in-app browser session that closes itself on return.
 */
export async function checkout(order: { courseId?: string; planName?: string }): Promise<CheckoutOutcome> {
  const returnUrl = Linking.createURL('payment-result');
  const created = await api.post<Order>('/api/payments/orders', { ...order, returnUrl });
  if (Platform.OS === 'web') {
    window.location.assign(created.checkoutUrl);
    return 'redirected';
  }
  const result = await WebBrowser.openAuthSessionAsync(created.checkoutUrl, returnUrl);
  let status: string | undefined;
  if (result.type === 'success') {
    const value = Linking.parse(result.url).queryParams?.status;
    status = typeof value === 'string' ? value : undefined;
  } else {
    // Closed without returning: it may still have gone through just before.
    const payment = await api.get<Payment>(`/api/payments/${created.paymentId}`).catch(() => null);
    if (payment?.status !== 'completed') {
      return 'dismissed';
    }
    status = 'success';
  }
  // On Android the return link also reaches the router; give it a moment to open the screen first.
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (!shownResults.has(created.paymentId)) {
    router.push({ pathname: '/payment-result', params: { paymentId: created.paymentId, status: status ?? '' } });
  }
  return 'shown';
}
