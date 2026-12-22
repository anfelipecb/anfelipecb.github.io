// Vercel routes by file, so /api/health needs its own entry point.
import { createHandler } from '../src/handler.js';

export const GET = createHandler({ env: process.env });
