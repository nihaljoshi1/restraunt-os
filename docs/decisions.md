# Decisions

- Single restaurant, no multi-tenancy. Fictional brand, demo imagery labelled honestly.
- Stack: Next.js (App Router) + Supabase. No separate Express server.
- Payments: Option A. UPI QR shown on bill, staff confirm manually. No gateway.
- Menu English only. Mini game dropped unless time remains.
- Theme: dark premium. Kitchen surface has no brand accent.
- Prices in integer paise. Order items store name and price snapshots.
- Allergens: unknown by default (allergens_confirmed = false). Never show "safe".
- All writes to orders/sessions/calls/payments happen server-side with the service role.