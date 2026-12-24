# Testing

| What | Tool | Command |
|---|---|---|
| Login tokens, transfers, PINs, cards, admin API | node:test, in-memory database | `npm test` in `server` |
| Balance races, repeated requests and rollback on real MongoDB | node:test | `TEST_MONGO_URI=... npm test` in `server` |
| Whole journeys, both themes, phone and desktop | Playwright | `npm run test:e2e` |
| WCAG 2.1 A and AA rules, contrast included | axe-core, inside the Playwright run | `npm run test:e2e` |
| Load | Artillery | `npm run test:load:smoke` |

Playwright starts the API and the site by itself. `TEST_MONGO_URI` must point at a
replica set and a database whose name contains `test`, because that database is emptied.

CI runs the server tests against a MongoDB 7 replica set, then lint, build and the browser tests.
A failure in any of them fails the run.
