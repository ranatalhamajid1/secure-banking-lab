# SecureBank – Security Documentation

## Threat Model

| Threat                  | Severity | Mitigation                                                    | Status |
|------------------------|----------|---------------------------------------------------------------|--------|
| NoSQL Injection        | Critical | Login, register, PIN and transfer inputs must be plain strings| ✅ Fixed |
| 2FA Bypass             | Critical | Replaced raw `userId` with signed `tempToken` JWT (5min TTL)  | ✅ Fixed |
| 2FA Bypass (token reuse)| Critical | `protect` accepts only JWTs with `type: 'access'`            | ✅ Fixed |
| 2FA Brute Force        | High     | `loginLimiter` (50 req/15min) applied to `/2fa/verify`        | ✅ Fixed |
| Double-Spend (Race)    | Critical | MongoDB `findOneAndUpdate` with `$gte` inside ACID session    | ✅ Fixed |
| Replay Attack          | High     | `requestId` stored in DB with unique sparse index             | ✅ Fixed |
| DOM XSS (Receipt)      | High     | React renders the receipt; printing uses a print stylesheet    | ✅ Fixed |
| Cookie Sniffing        | Medium   | `secure: process.env.NODE_ENV === 'production'` on all cookies| ✅ Fixed |
| Memory DoS (Cache)     | Medium   | Removed in-memory `Map` idempotency cache; uses MongoDB       | ✅ Fixed |
| Memory DoS (Lock)      | Medium   | Removed in-memory `Set` transfer lock; uses DB atomics        | ✅ Fixed |
| HTTP Parameter Pollution| Low     | `hpp` middleware enabled                                      | ✅ Active |
| Missing Security Headers| Low     | `helmet` middleware enabled                                   | ✅ Active |

## Authentication Architecture

### Token Strategy
- **Access Token**: JWT, 15-minute expiry, `type: 'access'`, the only token `protect` accepts, stored in `httpOnly` cookie
- **Refresh Token**: JWT, 7-day expiry, `type: 'refresh'`, stored in `httpOnly` cookie, validated against DB
- **Temp Token (2FA)**: JWT, 5-minute expiry, `isTemp: true` flag, returned in response body

### Cookie Configuration
```javascript
{
    httpOnly: true,                                    // Not accessible via JavaScript
    secure: process.env.NODE_ENV === 'production',     // HTTPS only in production
    sameSite: 'strict'                                 // CSRF protection
}
```

### Rate Limiting
| Endpoint             | Limit         | Window  |
|---------------------|---------------|---------|
| `/api/auth/login`   | 50 requests   | 15 min  |
| `/api/auth/2fa/verify` | 50 requests | 15 min  |
| `/api/security/set-pin` | 20 requests | 15 min |
| `/api/transactions/transfer` | 20 requests | 15 min |
| All `/api/*`        | 100 requests  | 1 min   |

## Transfer Security

### Concurrency Control
The transfer engine uses MongoDB's atomic `findOneAndUpdate` with an optimistic concurrency guard:

```javascript
const updatedSender = await User.findOneAndUpdate(
    { _id: sender._id, accountBalance: { $gte: numericAmount } },
    { $inc: { accountBalance: -numericAmount } },
    { session, new: true }
);
```

This guarantees:
1. **No negative balances** – the `$gte` check is atomic with the deduction
2. **No race conditions** – MongoDB document-level locking inside a session
3. **No double-spends** – `requestId` unique index prevents duplicate transactions

### Idempotency
- Frontend generates a `requestId` via `useRef` on initial transfer intent
- The same `requestId` persists across retries (button re-clicks)
- Backend stores `requestId` in Transaction schema with a `unique: true, sparse: true` index
- The same `requestId` from the same sender returns the first receipt; with another amount or receiver it is refused (409)
- A `requestId` already used by someone else is refused (429) without showing their receipt

## Known gaps

- Balances are stored as floating point numbers, not whole cents.
- Rate limits live in the server's memory, so they reset when it restarts.
- On Render the visitor's address comes from Cloudflare's `CF-Connecting-IP`. On any other host `trust proxy` assumes one proxy; set `TRUST_PROXY_HOPS` if there are more.
- The receipt hash shows that a receipt was changed. It is not a signature, so it does not prove who issued it.
- Removing a device from the list does not end its session.
