# Tohfey — Security fixes applied (Blockers 3, 4, 5)

## What changed

### 3. XSS (stored cross-site scripting)  — FIXED
- New `security.js`: `escapeHtml`, `safeUrl/safeUrlAttr`, `safeColor`, `safeClassToken`.
- `main.js` (storefront): every product / category / badge / URL / order value rendered via
  `innerHTML` is now escaped. Image/video URLs only allow http(s), relative paths and image data URLs.
- `admin.js` (dashboard): products table, categories, media tiles, orders table and status timeline are escaped;
  the inline `onclick="...('${order.id}')"` handlers were removed (listeners were already bound in code).
- CSV export neutralises spreadsheet formula injection (`=`, `+`, `-`, `@`).
- `send-order-email`: every value in both e-mails is HTML-escaped; empty names no longer crash it.

### 4. Forged orders (price / status tampering)  — FIXED
- Customers can no longer INSERT into `orders` (the open `WITH CHECK (true)` policy is removed).
- New Postgres function `create_order(payload)` is the ONLY way to place an order. It:
  looks the product up in `products` and uses the real price, computes the total itself,
  forces `status = 'pending'`, issues the order id, validates name / phone / email / city / date /
  quantity (1–50) / lengths, builds bespoke-request names itself (price 0), and rate-limits
  (5 orders per phone per hour, 20 orders per minute overall).
- Extra table constraints (valid status, quantity, payment method, non-negative amounts, text lengths).
- `order-data.js`: `createOrder()` sends only what the customer chose (never price/total/status/id),
  returns the SERVER's confirmed values, and throws a friendly error on failure — it no longer shows
  "success" when the database did not accept the order. Production builds with no database configured
  refuse to fake an order. The dev-server mirroring (`/api/orders`) is dev-only now, and the storefront
  no longer downloads/caches the order list.

### 5. E-mail webhook  — FIXED
- Old migration called a function that doesn't exist (`extensions.http_post`), had no authentication
  and a hard-coded project URL. Replaced by `20261012000002_fix_order_email_webhook.sql`:
  uses `pg_net`, reads the project URL + shared secret from Supabase Vault, and can never block an order.
- Edge Function now rejects any request without the correct `x-webhook-secret` (constant-time check,
  fails closed if not configured), only accepts POST + valid INSERT events, validates ids and e-mail
  addresses, strips line breaks from subjects, and reports real Resend results.

## Deploy checklist (do these in order)

1. **Database** — Supabase Dashboard → SQL Editor:
   - Existing project: run `supabase/migrations/20261012000001_secure_orders.sql`.
   - Brand-new project: run `supabase_setup.sql` (it already includes the same function).
2. **E-mail secrets in Vault** (SQL Editor, use YOUR values; make the secret with `openssl rand -hex 32`):
   ```sql
   select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
   select vault.create_secret('PASTE-LONG-RANDOM-SECRET', 'order_webhook_secret');
   ```
   then run `supabase/migrations/20261012000002_fix_order_email_webhook.sql`.
3. **Edge Function** (Supabase CLI, same secret as above):
   ```bash
   supabase secrets set RESEND_API_KEY=re_xxx WEBHOOK_SECRET=PASTE-LONG-RANDOM-SECRET \
     BUSINESS_EMAIL=you@yourdomain.com FROM_EMAIL="Tohfey <orders@yourdomain.com>"
   supabase functions deploy send-order-email --no-verify-jwt
   ```
   (`FROM_EMAIL` must be on a domain you verified in Resend.)
4. **Rebuild the site**: `npm install` then `npm run build`, and deploy the new `dist/`.
   (The old `dist/` was removed from this zip because it contained the old vulnerable code.)
5. **Supabase Dashboard → Authentication → Providers/Settings → turn OFF "Allow new users to sign up".**
   Admin permissions are granted to every *authenticated* user, so open sign-up would let anyone become admin.

## Quick tests after deploying
- Place a real test order → success screen shows the right price; owner + customer e-mails arrive.
- Browser console (anon key): `supabase.from('orders').insert({...})` must FAIL with a permission error.
- `supabase.rpc('create_order', {payload:{...,product_id:'<real id>', product_price:1}})` → stored price is the real one.
- `curl -X POST https://YOUR-REF.supabase.co/functions/v1/send-order-email -d '{}'` → `401 Unauthorized`.

## Still open from the earlier review (not part of this change)
1. Admin login still uses hard-coded credentials in `admin.js` (use Supabase Auth only).
2. Hero animation frames are not in `dist/` (switch to `frames_webp`, move into a `public/` folder).
6. "Online payment" still records a label only; no payment gateway yet.
