# Restart notes

## Live URL
https://restraunt-os-ten.vercel.app/

## Run it
- `npm run dev`, then open http://localhost:3000
- Testing on a phone: open the app through the PC's LAN address
  (ipconfig, the real adapter) and keep that address in `allowedDevOrigins`
  in next.config.ts. Restart dev after changing config.
- Before any commit: `npm run lint` and `npm run build`

## Environment variables (.env.local, never committed)
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
SUPABASE_SECRET_KEY, QR_SIGNING_SECRET, NEXT_PUBLIC_SITE_URL (currently unused)

## Database
Migrations applied in order: 0001_init, 0002_place_order, 0003_cancel_order,
0004_staff_transition, 0005_waiter_calls, 0006_billing, 0007_demo_gateway,
0008_rate_limits, 0009_owner_menu. Seed: supabase/seed.sql.
settings.payment_mode: 'demo' on dev, must be 'manual' for a real restaurant.
Supabase free projects pause after a week idle: restore from the dashboard.

## Routes
Customer: /t/[token], /menu, /order, /orders, /bill, /pay/[token]
Staff: /staff/login, /kitchen, /waiter
Owner: /admin/menu, /admin/menu/categories, /admin/tables, /admin/qr-sheet (PDF)
Dev only: /dev/components, /dev/qr. API: /api/waiter-call

## Accounts
Kitchen, waiter and owner users live in Supabase Auth with a row in
`profiles`. Credentials are in my password manager.

## Next steps
1. Deploy rehearsal (Vercel + Supabase production), set payment_mode, check cookies.
2. 4B menu photos (Supabase Storage, direct upload).
3. 4C staff accounts, settings page, analytics dashboard.
4. Phase 5 public website, Phase 6 load test, demo video, case study.