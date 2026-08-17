// Kept separate from auth.ts so middleware (edge runtime) can import it
// without pulling in better-sqlite3.
export const SESSION_COOKIE = "rocket_session";
