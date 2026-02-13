import type { ErrorHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { fail } from "../types/index.js";

export const errorHandler: ErrorHandler = (err, c) => {
  const status =
    "status" in err && typeof err.status === "number" ? err.status : 500;

  console.error(`[ERROR] ${c.req.method} ${c.req.path}:`, err.message);

  if (status === 500) {
    console.error(err.stack);
  }

  const message =
    status === 500 && process.env.NODE_ENV === "production"
      ? "Internal Server Error"
      : err.message;

  return fail(c, message, status as ContentfulStatusCode);
};
