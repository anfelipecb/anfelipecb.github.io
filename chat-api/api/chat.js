// Vercel function: deploy chat-api/ as its own Vercel project (root directory
// `chat-api`), set GROQ_API_KEY in the project's environment variables, and
// point `ask_me.endpoint` in _config.yml at https://<project>.vercel.app/api/chat
import { createHandler } from '../src/handler.js';

const handle = createHandler({ env: process.env });

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
