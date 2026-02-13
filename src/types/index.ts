import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

// ─── Hono environment ───────────────────────────────────────
export type AuthUser = { userId: string; email: string };

export type AppEnv = {
  Variables: {
    user: AuthUser;
  };
};

// ─── Upload result ──────────────────────────────────────────
export interface UploadResult {
  key: string;
  url: string;
  contentType: string;
  size: number;
}

// ─── Universal API response ─────────────────────────────────
export type ApiResponse<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string };

// ─── Response helpers ───────────────────────────────────────
export function ok<T>(c: Context, data: T, status: ContentfulStatusCode = 200) {
  return c.json<ApiResponse<T>>({ success: true, data }, status);
}

export function fail(
  c: Context,
  error: string,
  status: ContentfulStatusCode = 400,
  code?: string,
) {
  return c.json<ApiResponse>(
    { success: false, error, ...(code && { code }) },
    status,
  );
}
