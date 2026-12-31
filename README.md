# Fumble

Verified paid conversation in Hindi, Tamil and Hinglish. The folder is still called `baatpesu`, the first working name.

## Run the test version

    npm install
    npm run build
    npm start            # http://localhost:3100

No database setup: without `DATABASE_URL` it uses an embedded Postgres in `data/`.
On the sign-in page, use the one-tap buttons to enter as a man, a host or the operator.
To play both sides, open the man and the host in two different browsers.

    npm test             # money and safety rules
    npm run typecheck
    sh tests/run-e2e.sh  # real browser journeys (needs Chrome and a build)

## Where things are

- `shared/pricing.ts` prices, host pay, report deadlines
- `shared/i18n.ts` every phrase in English, Hindi and Tamil
- `server/ledger.ts` append-only double-entry ledger
- `server/domain.ts` requests, sessions, charging, safety, timers
- `server/providers.ts` payments, SMS and KYC: sandbox now, real adapters go here
- `server/staging.ts` test accounts. Live mode will not start on a database that has them
- `app/(site)/` public website: home, how-it-works, pricing, safety, for-women, questions, legal. Shared header and footer in `layout.tsx`, animated scenes in `components/Scenes.tsx`, words in `shared/web.ts`

## Charging rules

- Tokens are held on request, and returned on decline, cancel or 10 minutes without an answer.
- The clock starts when both people have joined. No start within 2 minutes: no charge.
- The host never replies: no charge.
- The host ends early, blocks or drops out: charged by the minute, and she is paid for those minutes.
- The man ends after she has replied: full price.
- Dispute refund: he gets his tokens back, she keeps her pay, the platform carries the cost.

## Before going live

1. Written gateway approval, then a payments adapter (order, signed webhook, refund, daily report).
2. SMS adapter and a licensed KYC adapter (ID result, bank name match).
3. A TURN server. Voice is direct browser-to-browser WebRTC; the relay keeps IP addresses, and so rough location, private.
4. Lawyer review of `app/(site)/legal`, the wallet question, GST timing and TDS on payouts (TDS is not deducted yet).
5. Native Hindi and Tamil readers check `shared/i18n.ts` and the word lists in `server/moderation.ts`.
6. HTTPS, managed Postgres in an Indian region, backups, encrypted storage for `data/files`, and `MASTER_KEY` kept somewhere safe. Losing it makes messages unreadable.
7. Run one app process. Live connections are in memory; add Redis behind `server/hub.ts` before running more.

## Landing page videos

`public/clips` holds short loops recorded from the real app, one per clip and language. After changing how the app looks, run `npm run build`, then `sh scripts/record-clips.sh hi`, `en` and `ta`, one at a time (needs Chrome and ffmpeg). They show test profiles, and the page says so. Replace them with recordings of consenting real hosts only.
