package com.learnify.payment.web;

import com.learnify.payment.domain.Payment;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Currency;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.web.util.HtmlUtils;
import tools.jackson.databind.json.JsonMapper;

/**
 * The hosted checkout page the app opens in a browser. Values are HTML-escaped in markup and passed to the script
 * as JSON with &lt; &gt; &amp; escaped, so no stored text can break out of its context.
 */
final class CheckoutPage {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private CheckoutPage() {
    }

    static String render(Payment payment, String providerName, String keyId, String nonce) {
        String amount = formatAmount(payment.getAmount(), payment.getCurrency());
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("paymentId", payment.getId().toString());
        config.put("provider", providerName);
        config.put("status", payment.getStatus());
        config.put("keyId", keyId);
        config.put("orderId", payment.getProviderOrderId());
        config.put("amountMinor", payment.getAmount().movePointRight(2).longValue());
        config.put("currency", payment.getCurrency());
        config.put("description", payment.description());
        config.put("userName", payment.getUserName());
        config.put("userEmail", payment.getUserEmail());
        config.put("returnUrl", payment.getReturnUrl());
        String configJson = JSON.writeValueAsString(config)
                .replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026");

        boolean simulated = "simulated".equals(providerName);
        String payLabel = simulated ? "Pay " + amount + " (simulated)" : "Pay " + amount;
        String note = simulated
                ? "Test mode: no money moves. The payment completes as soon as you press Pay."
                : "Payments are processed securely by Razorpay.";

        return TEMPLATE
                .replace("{{NONCE}}", nonce)
                .replace("{{DESCRIPTION}}", HtmlUtils.htmlEscape(payment.description()))
                .replace("{{AMOUNT}}", HtmlUtils.htmlEscape(amount))
                .replace("{{PAY_LABEL}}", HtmlUtils.htmlEscape(payLabel))
                .replace("{{NOTE}}", HtmlUtils.htmlEscape(note))
                .replace("{{RAZORPAY_SCRIPT}}", simulated ? ""
                        : "<script nonce=\"" + nonce + "\" src=\"https://checkout.razorpay.com/v1/checkout.js\"></script>")
                .replace("{{CONFIG}}", configJson);
    }

    static String formatAmount(BigDecimal amount, String currency) {
        NumberFormat format = NumberFormat.getCurrencyInstance(new Locale("en", "IN"));
        format.setCurrency(Currency.getInstance(currency));
        return format.format(amount);
    }

    private static final String TEMPLATE = """
            <!DOCTYPE html>
            <html lang="en">
            <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <meta name="referrer" content="no-referrer">
            <title>Learnify checkout</title>
            <style>
              :root { color-scheme: light; }
              * { box-sizing: border-box; }
              body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
                     font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                     background: #EEF2FF; color: #1E294B; padding: 24px; }
              .card { width: 100%; max-width: 420px; background: #fff; border-radius: 20px; padding: 28px;
                      box-shadow: 0 12px 40px rgba(30, 41, 75, 0.12); }
              .brand { font-weight: 800; letter-spacing: 0.08em; color: #2563EB; font-size: 14px; }
              h1 { font-size: 22px; margin: 18px 0 6px; line-height: 1.3; }
              .amount { font-size: 34px; font-weight: 800; margin: 10px 0 18px; }
              .note { color: #555F73; font-size: 14px; line-height: 1.5; margin: 0 0 22px; }
              button { width: 100%; border: 0; border-radius: 12px; padding: 15px; font-size: 16px; font-weight: 700;
                       cursor: pointer; margin-top: 10px; }
              .pay { background: #2563EB; color: #fff; }
              .pay:disabled { background: #93B4F5; cursor: wait; }
              .cancel { background: #F1F5F9; color: #1E294B; }
              .message { margin-top: 16px; font-size: 15px; line-height: 1.5; }
              .error { color: #B91C1C; }
              .success { color: #15803D; font-weight: 600; }
              a.back { display: block; text-align: center; margin-top: 14px; color: #2563EB; font-weight: 600; }
            </style>
            {{RAZORPAY_SCRIPT}}
            </head>
            <body>
            <main class="card">
              <div class="brand">LEARNIFY</div>
              <h1>{{DESCRIPTION}}</h1>
              <div class="amount">{{AMOUNT}}</div>
              <p class="note">{{NOTE}}</p>
              <div id="actions">
                <button class="pay" id="pay" type="button">{{PAY_LABEL}}</button>
                <button class="cancel" id="cancel" type="button">Cancel</button>
              </div>
              <div class="message" id="message" role="status" aria-live="polite"></div>
            </main>
            <script type="application/json" id="config">{{CONFIG}}</script>
            <script nonce="{{NONCE}}">
            (function () {
              var cfg = JSON.parse(document.getElementById('config').textContent);
              var payButton = document.getElementById('pay');
              var cancelButton = document.getElementById('cancel');
              var actions = document.getElementById('actions');
              var message = document.getElementById('message');
              var base = '/api/payments/checkout/' + encodeURIComponent(cfg.paymentId);

              function show(text, kind) { message.className = 'message ' + (kind || ''); message.textContent = text; }
              function finish(result, text) {
                actions.style.display = 'none';
                show(text, 'success');
                if (result && result.redirectUrl) {
                  var link = document.createElement('a');
                  link.className = 'back'; link.href = result.redirectUrl; link.textContent = 'Return to Learnify';
                  message.appendChild(link);
                  setTimeout(function () { window.location.href = result.redirectUrl; }, 600);
                }
              }
              function post(path, body) {
                return fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                                            body: JSON.stringify(body || {}) })
                  .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); });
              }
              function complete(body) {
                payButton.disabled = true;
                show('Confirming your payment...');
                post('/complete', body)
                  .then(function (result) { finish(result, 'Payment received. Thank you!'); })
                  .catch(function (err) {
                    payButton.disabled = false;
                    show((err && err.detail) || 'We could not confirm the payment. Please try again.', 'error');
                  });
              }
              function openRazorpay() {
                if (typeof Razorpay === 'undefined') { show('Could not load the payment form. Check your connection.', 'error'); return; }
                var checkout = new Razorpay({
                  key: cfg.keyId, order_id: cfg.orderId, amount: cfg.amountMinor, currency: cfg.currency,
                  name: 'Learnify', description: cfg.description,
                  prefill: { name: cfg.userName || '', email: cfg.userEmail || '' },
                  theme: { color: '#2563EB' },
                  handler: function (r) {
                    complete({ razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id,
                               razorpaySignature: r.razorpay_signature });
                  },
                  modal: { ondismiss: function () { payButton.disabled = false; } }
                });
                checkout.on('payment.failed', function (r) {
                  show((r && r.error && r.error.description) || 'The payment failed. You can try again.', 'error');
                });
                payButton.disabled = true;
                checkout.open();
              }

              if (cfg.status === 'completed') { finish({ redirectUrl: cfg.returnUrl }, 'This payment is already complete.'); return; }
              if (cfg.status !== 'created') { actions.style.display = 'none'; show('This payment was cancelled. Start a new one from the app.', 'error'); return; }

              payButton.addEventListener('click', function () {
                if (cfg.provider === 'razorpay') { openRazorpay(); } else { complete({}); }
              });
              cancelButton.addEventListener('click', function () {
                post('/cancel').then(function (result) {
                  actions.style.display = 'none';
                  show('Payment cancelled.');
                  if (result.redirectUrl) { window.location.href = result.redirectUrl; }
                }).catch(function () { show('Could not cancel. Close this page to go back.', 'error'); });
              });
              if (cfg.provider === 'razorpay') { openRazorpay(); }
            })();
            </script>
            </body>
            </html>
            """;
}
