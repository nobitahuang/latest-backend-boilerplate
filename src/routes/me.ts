import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { eq } from "drizzle-orm";
import { authGuard } from "../middleware/auth-guard.js";
import { auth } from "../config/auth.js";
import { db } from "../config/db.js";
import { profiles } from "../db/schema/index.js";
import { uploadFile } from "../services/storage.js";
import { parseFileFromBody } from "../utils/parse-upload.js";
import { ok, fail } from "../types/index.js";
import type { AppEnv } from "../types/index.js";

const me = new Hono<AppEnv>();

me.use(authGuard);

// ─── Helper: get or create profile ──────────────────────────
async function getOrCreateProfile(userId: string) {
  const existing = await db.query.profiles.findFirst({
    where: eq(profiles.userId, userId),
  });
  if (existing) return existing;

  const [created] = await db.insert(profiles).values({ userId }).returning();
  return created;
}

// ─── GET /me — current user + profile ───────────────────────
me.get("/", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });

  if (!session) {
    return fail(c, "User not found", 404);
  }

  const profile = await getOrCreateProfile(session.user.id);

  return ok(c, {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    image: session.user.image,
    emailVerified: session.user.emailVerified,
    createdAt: session.user.createdAt,
    profile: {
      bio: profile.bio,
      avatarUrl: profile.avatarUrl,
    },
  });
});

// ─── PATCH /me — update auth user fields (name, image) ──────
me.patch("/", async (c) => {
  const body = await c.req.json<{ name?: string; image?: string }>();

  if (!body.name && !body.image) {
    return fail(c, "Nothing to update");
  }

  const updated = await auth.api.updateUser({
    headers: c.req.raw.headers,
    body: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.image !== undefined && { image: body.image }),
    },
  });

  return ok(c, updated);
});

// ─── PATCH /me/profile — update app-specific profile ────────
me.patch("/profile", async (c) => {
  const { userId } = c.get("user");
  const body = await c.req.json<{ bio?: string; avatarUrl?: string }>();

  if (body.bio === undefined && body.avatarUrl === undefined) {
    return fail(c, "Nothing to update");
  }

  // Ensure profile exists
  await getOrCreateProfile(userId);

  const [updated] = await db
    .update(profiles)
    .set({
      ...(body.bio !== undefined && { bio: body.bio }),
      ...(body.avatarUrl !== undefined && { avatarUrl: body.avatarUrl }),
      updatedAt: new Date(),
    })
    .where(eq(profiles.userId, userId))
    .returning();

  return ok(c, {
    bio: updated.bio,
    avatarUrl: updated.avatarUrl,
    updatedAt: updated.updatedAt,
  });
});

// ─── POST /me/change-password ───────────────────────────────
me.post("/change-password", async (c) => {
  const body = await c.req.json<{
    currentPassword: string;
    newPassword: string;
  }>();

  if (!body.currentPassword || !body.newPassword) {
    return fail(c, "currentPassword and newPassword are required");
  }

  try {
    await auth.api.changePassword({
      headers: c.req.raw.headers,
      body: {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
      },
    });
    return ok(c, { message: "Password changed" });
  } catch (err: any) {
    return fail(c, err.message ?? "Failed to change password");
  }
});

// ─── POST /me/avatar — upload avatar for current user ───────
me.post(
  "/avatar",
  bodyLimit({
    maxSize: 5 * 1024 * 1024,
    onError: (c) => fail(c, "File too large. Max size: 5MB", 413),
  }),
  async (c) => {
    const { userId } = c.get("user");
    const parsed = await parseFileFromBody(c);

    if (!parsed) {
      return fail(c, "Missing 'file' field in multipart form data");
    }

    const result = await uploadFile(
      parsed.buffer,
      parsed.contentType,
      parsed.name,
      "avatars",
    );

    // Update profile with new avatar URL
    await getOrCreateProfile(userId);
    await db
      .update(profiles)
      .set({ avatarUrl: result.url, updatedAt: new Date() })
      .where(eq(profiles.userId, userId));

    return ok(c, result, 201);
  },
);

// ─── DELETE /me — delete account and profile ────────────────
me.delete("/", async (c) => {
  const { userId } = c.get("user");

  // Delete app-specific profile first
  await db.delete(profiles).where(eq(profiles.userId, userId));

  // Delete Better Auth user (cascades sessions & accounts)
  await auth.api.deleteUser({
    headers: c.req.raw.headers,
    body: {},
  });

  return ok(c, { message: "Account deleted" });
});

export { me };
