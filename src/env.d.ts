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
  /** API key for reviews, scoring and translation (Claude, or the AI_BASE_URL provider's token). Unset = rule-based mocks. */
  ANTHROPIC_API_KEY?: string;
  /** Optional: another Anthropic-compatible endpoint: https://openrouter.ai/api (Bearer auth, AI_MODEL like anthropic/claude-haiku-5.5), https://api-inference.modelscope.cn (testing) or Cloudflare AI Gateway. */
  AI_BASE_URL?: string;
  /** Optional: model ID for that endpoint, e.g. a ModelScope model. Unset = claude-opus-5-5. Non-Claude models skip thinking, fallbacks and enforced JSON. */
  AI_MODEL?: string;
  /** Optional: OpenRouter key for the cheap route (GLM): Gợi ý, Kiểm tra, Viết bài plan, Sửa câu, translator, word lookups. Tried after Gemini and before the main route; grading never uses it. Unset = those calls skip it. */
  AI_HINT_API_KEY?: string;
  /** Optional: model for that route. Unset = z-ai/glm-5.3-flash. */
  AI_HINT_MODEL?: string;
  /** Optional: comma-separated OpenRouter provider slugs the cheap route may use, no fallback to others. Unset = wafer/us,cohere/nvfp4. */
  AI_HINT_PROVIDERS?: string;
  /** Optional: OpenAI-compatible base URL for that route. Unset = https://openrouter.ai/api/v1. */
  AI_HINT_BASE_URL?: string;
  /** Google AI Studio key(s), comma-separated: when set, every AI call tries Gemini's free tier first (src/lib/ai/providers/gemini.ts). Each Google Cloud project has its own allowance, so use one key per project. With ANTHROPIC_API_KEY set too, a call Gemini can't answer in time goes to that provider. */
  GEMINI_API_KEYS?: string;
  /** Same as GEMINI_API_KEYS, for a single key. */
  GEMINI_API_KEY?: string;
  /** Optional: Gemini model ids to rotate through, comma-separated, in order. Unset = the list in src/lib/ai/providers/gemini.ts. */
  GEMINI_MODELS?: string;
  /** Optional secret: OpenRouter key for admin-only grading on Muse Spark 1.3 Contributor (src/lib/ai/providers/muse.ts). Unset = admins grade like everyone else. */
  OPENROUTER_MUSE_KEY?: string;
  /** Vilao (OpenAI-compatible gateway), admin-only grading trial: key, optional base URL and model (defaults in providers/vilao.ts). */
  VILAO_API_KEY?: string;
  VILAO_BASE_URL?: string;
  VILAO_MODEL?: string;
  /** Several Vilao models, comma-separated, tried in order (the first is the main one). Overrides VILAO_MODEL. */
  VILAO_MODELS?: string;
  /** Optional: model for the last step of Task 2 grading (Haiku). Unset = Haiku 5.5 (anthropic/claude-haiku-5.5 on OpenRouter with the Muse key; with ANTHROPIC_API_KEY only, claude-haiku-5-5). */
  AI_GRADE_MODEL?: string;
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
  /** Optional: full URL of Model Studio's decision-model endpoint (…/compatible-mode/v1/systemone). Unset = derived from a Model Studio AI_BASE_URL. */
  DECISION_URL?: string;
}
