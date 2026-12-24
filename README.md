# SecureBank

A demo bank with play money, built to be attacked. The landing page sends real attack requests to the site's own server and shows what it answers.

**Live:** https://securebank-web-qvwd.onrender.com (free hosting, so the first visit can take up to a minute)

![The landing page after a forged two-step login token was refused](docs/landing.png)

## What it does

- Accounts with a password, a separate transfer PIN and optional two-step login (TOTP)
- Transfers between accounts, each with a receipt and an audit entry
- Virtual cards that can be created, frozen and revealed for 20 seconds with the PIN
- An admin view of accounts, transfers, cards and the audit log

![The account page in the dark theme](docs/account.png)

## How the money stays right

| Problem | What the code does |
|---|---|
| Two transfers race for the same balance | The balance check and the debit are one conditional MongoDB update |
| The second half of a transfer fails | Debit and credit share one MongoDB transaction |
| A click is repeated or a reply is lost | Every transfer has a request ID with a unique index, so a repeat returns the first receipt |
| Someone steals a password | Two-step login, and the temporary token between the steps opens nothing else |
| Someone finds an unlocked computer | Sending needs the PIN, and changing the PIN needs the password |
| Someone guesses | Logins, PIN changes, card reveals and transfers each have a rate limit |

The code is in [`TransactionService.js`](server/services/TransactionService.js) and [`AuthService.js`](server/services/AuthService.js). The threat list and the known gaps are in [`docs/security.md`](docs/security.md).

## The design

Banknotes are drawn with guilloche: fine line patterns that are hard to copy. Here they carry information. A receipt's pattern is generated from its SHA-256 hash, so a receipt with one dollar changed looks different. The dark theme is the same note under a UV lamp.

The patterns are plain canvas ([`guilloche.js`](client/src/lib/guilloche.js)), the movement is [Motion](https://motion.dev), and both respect the reduced motion setting.

## Run it

Without installing MongoDB, with sample accounts that vanish when it stops:

```bash
npm ci --prefix server && npm ci --prefix client
npm run dev:memory --prefix server     # prints the sample logins
npm run dev --prefix client            # in a second terminal, then open http://localhost:5173
```

With a real database, copy `server/.env.example` to `server/.env`, fill it in and use `npm run dev --prefix server`. Transfers need a replica set, which MongoDB Atlas is. The MongoDB in `docker-compose.yml` is a single server without one, so transfers fail there.

## Test it

```bash
npm test --prefix server     # tokens, transfers, PINs, cards, admin API
npm ci && npm run test:e2e   # whole journeys, both themes, phone and desktop, accessibility
```

More in [`docs/testing.md`](docs/testing.md).

## Built with

React 19, Vite, Motion, Express 5, Mongoose and MongoDB. API reference: [`docs/api.md`](docs/api.md).

## Licence

Copyright (c) 2026 Talha Majid. All rights reserved. The code is public so it can be read. See [LICENSE](LICENSE).
