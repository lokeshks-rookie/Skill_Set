import dotenv from 'dotenv';
dotenv.config();

import path from 'node:path';
import express, { type RequestHandler } from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import nodeRoutes from './routes/nodeRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import searchRoutes from './routes/searchRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:3000';

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Auth middleware hook — single-user personal tool today; plug auth middleware here later
const authMiddleware: RequestHandler = (_req, _res, next) => next();

// ─── Routes ───────────────────────────────────────────────────────────────────

app.use('/api/nodes', authMiddleware, nodeRoutes);
app.use('/api/upload', authMiddleware, uploadRoutes);
app.use('/api/search', authMiddleware, searchRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── Error Handler ────────────────────────────────────────────────────────────

app.use(errorHandler);

// ─── Start ────────────────────────────────────────────────────────────────────

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[Server] Running on http://localhost:${PORT}`);
    console.log(`[Server] CORS origin: ${CLIENT_ORIGIN}`);
  });
}

start().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
