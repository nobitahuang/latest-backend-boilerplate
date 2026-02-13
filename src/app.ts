import { Hono } from "hono";
import { cors } from "hono/cors";
import { apiReference } from "@scalar/hono-api-reference";
import { logger } from "./middleware/logger.js";
import { errorHandler } from "./middleware/error-handler.js";
import { auth } from "./config/auth.js";
import { uploads } from "./routes/uploads.js";
import { me } from "./routes/me.js";
import { ok, fail } from "./types/index.js";
import openApiSpec from "./openapi.json" with { type: "json" };

const app = new Hono();

// Global middleware
app.use("*", cors());
app.use("*", logger);

// Error handler
app.onError(errorHandler);

// Health check
app.get("/health", (c) => {
  return ok(c, { status: "ok" });
});

// OpenAPI spec
app.get("/openapi.json", (c) => c.json(openApiSpec));

// API documentation
app.get(
  "/docs",
  apiReference({
    url: "/openapi.json",
    pageTitle: "Universal Backend API",
  }),
);

// Better Auth handler — handles all /api/auth/* routes
app.on(["POST", "GET"], "/api/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

// Routes
app.route("/uploads", uploads);
app.route("/me", me);

// 404 fallback
app.notFound((c) => {
  return fail(c, "Not Found", 404);
});

export { app };
