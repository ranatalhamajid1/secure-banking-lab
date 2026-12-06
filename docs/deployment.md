# SecureBank – Deployment Guide

## Environment Separation

| Environment | Database          | Frontend      | Backend             | Purpose           |
|------------|-------------------|---------------|---------------------|-------------------|
| Development| Docker (local)    | Vite dev      | Nodemon             | Local development |
| Staging    | MongoDB Atlas     | Vercel Preview| Railway/Render      | Pre-release QA    |
| Production | MongoDB Atlas     | Render        | Render              | Live users        |

## Local Development (Docker)

```bash
# Start everything with one command
docker compose up -d

# Services available:
# Frontend:      http://localhost:80
# Backend API:   http://localhost:5000
# Mongo Express: http://localhost:8081
# MongoDB:       localhost:27017
```

## Local Development (Manual)

```bash
# Terminal 1 – Backend
cd server
npm install
npm run dev

# Terminal 2 – Frontend
cd client
npm install
npm run dev
```

## Production Deployment

### Render Blueprint

The root `render.yaml` configures one Node web service that builds the Vite client and serves it from Express, so the UI and `/api` share the same origin. To deploy:

1. Push this repository to GitHub and open **New + → Blueprint** in Render; select the repository and apply `render.yaml`.
2. Provide `MONGO_URI` when prompted. Use a MongoDB Atlas connection string and allow Render's outbound IPs (or configure Atlas network access appropriately).
3. Keep the generated `JWT_SECRET` and `ENCRYPTION_KEY` values private and stable. Changing `ENCRYPTION_KEY` makes previously encrypted card data unreadable.
4. Wait for the `/health` check to pass, then open the service's `onrender.com` URL.

The free web service uses ephemeral storage and may spin down while idle. Profile uploads can be lost when the service restarts or redeploys; use durable object storage or a paid Render disk before relying on uploads. This demo is not a certified banking service; do not use real customer or financial data.

### Infrastructure Architecture

```mermaid
graph LR
    U[Users] -->|HTTPS| R[Render - Frontend and API]
    R -->|TLS| MA[MongoDB Atlas]
    GH[GitHub] -->|Auto deploy from main| R
```

### Environment Variables

**Backend (Production)**
```env
PORT=5000
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/banking-lab
JWT_SECRET=<strong-random-256bit-secret>
NODE_ENV=production
ENCRYPTION_KEY=<strong-random-256bit-hex>
```

### Rollback Strategy

1. **Automatic**: GitHub Actions deploys from `main` branch only
2. **Manual**: Revert commit on `main` → triggers automatic redeploy
3. **Database**: MongoDB Atlas provides point-in-time recovery (PITR)
4. **Frontend**: Vercel maintains deployment history with instant rollback

### Secrets Management

| Secret          | Storage                | Rotation    |
|----------------|------------------------|-------------|
| JWT_SECRET     | Platform env vars      | Quarterly   |
| MONGO_URI      | Platform env vars      | On breach   |
| ENCRYPTION_KEY | Platform env vars      | Quarterly   |
| API Keys       | GitHub Secrets (CI)    | On breach   |

> **Never** commit `.env` files. Use platform-native secret management.
