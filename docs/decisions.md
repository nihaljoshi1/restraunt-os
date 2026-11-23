# Decisions

- Single restaurant, no multi-tenancy. Fictional brand, demo imagery labelled honestly.
- Stack: Next.js (App Router) + Supabase. No separate Express server.
- Payments: Option A. UPI QR shown on bill, staff confirm manually. No gateway.
- Menu English only. Mini game dropped unless time remains.
- Theme: dark premium. Kitchen surface has no brand accent.
- Prices in integer paise. Order items store name and price snapshots.
- Allergens: unknown by default (allergens_confirmed = false). Never show "safe".
- All writes to orders/sessions/calls/payments happen server-side with the service role.
- Kitchen "Accept" moves an order straight to preparing (one tap for cooks).
- Offline kitchen board is read-only, not queued: a queued action could confirm a cancelled order.
- Payments: manual staff confirmation is the real mode. Demo gateway is a labelled simulation, off by default, enforced in the database.
- No PIN, UPI ID or card fields in the demo checkout (the portfolio is public).
- IP rate limits are generous on purpose: guest Wi-Fi puts a whole restaurant behind one IP.
- Allergen confirmation resets on any ingredient or allergen edit.
- Menu items are hidden, never deleted, because orders reference them.
- Billing math lives in one database function, never in the browser.