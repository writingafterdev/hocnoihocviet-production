// Bindings and secrets this app reads from Cloudflare (see wrangler.jsonc and the Worker's Variables and Secrets).
// Minimal D1 types, so we don't pull in @cloudflare/workers-types (it clashes with the DOM lib).
interface D1Result<T = unknown> {
  results: T[];
  success: boolean;
  meta: { changes?: number } & Record<string, unknown>;
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(column?: string): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run(): Promise<D1Result>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

interface CloudflareEnv {
  DB: D1Database;
  /** R2 bucket with the private documents (the macros PDF). */
  DOCS: R2Bucket;
  BETTER_AUTH_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  /** Optional: comma-separated emails allowed to sign up. Unset = anyone with a Google account. */
  ALLOWED_EMAILS?: string;
  /** Local testing only (.dev.vars): enables email + password sign-in. Never set in production. */
  DEV_PASSWORD_LOGIN?: string;
  /** Google AI Studio key(s), comma-separated: the small jobs of free accounts, and the second try of a paid account's (src/lib/ai/ask.ts). Each Google Cloud project has its own allowance, so use one key per project. */
  GEMINI_API_KEYS?: string;
  /** Same as GEMINI_API_KEYS, for a single key. */
  GEMINI_API_KEY?: string;
  /** Optional: Gemini model ids to rotate through, comma-separated, in order. Unset = the list in src/lib/ai/providers/gemini.ts. */
  GEMINI_MODELS?: string;
  /** Vilao (OpenAI-compatible gateway, DeepSeek): all grading, the small jobs of paid accounts, and the second try of free ones. Key, optional base URL and model (defaults in providers/vilao.ts). */
  VILAO_API_KEY?: string;
  VILAO_BASE_URL?: string;
  VILAO_MODEL?: string;
  /** Several Vilao models, comma-separated, tried in order (the first is the main one). Overrides VILAO_MODEL. */
  VILAO_MODELS?: string;
  /** SePay (Pro payments): the key SePay sends with its webhook (`Authorization: Apikey <key>`). Unset = checkout answers 503 and the pricing page says payments are not open. */
  SEPAY_WEBHOOK_KEY?: string;
  /** Comma-separated emails that can open /admin. Unset = nobody. */
  ADMIN_EMAILS?: string;
  /** Secret shared with the chat worker (hocnoihocviet-chat): signs the room tickets and the pushes. Unset in production = Trò chiện falls back to refreshing every few seconds. */
  CHAT_SECRET?: string;
  /** Optional: public wss:// address of the chat worker, when it has its own domain. */
  CHAT_URL?: string;
  /** Service binding to the chat worker, used to push new messages to open rooms. */
  CHAT?: Fetcher;
  /** Optional, unused in production: Alibaba Model Studio's decision model (src/lib/ai/decision.ts), which groups phrases in Từ vựng. The key, and either its full URL (…/compatible-mode/v1/systemone) or a Model Studio base URL. */
  ANTHROPIC_API_KEY?: string;
  DECISION_URL?: string;
  AI_BASE_URL?: string;
}
