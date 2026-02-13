# API Documentation

Base URL: `http://localhost:3000`

---

## Response Format

Every endpoint returns a consistent JSON envelope:

### Success

```json
{
  "success": true,
  "data": { ... }
}
```

### Error

```json
{
  "success": false,
  "error": "Human-readable error message",
  "code": "OPTIONAL_MACHINE_CODE"
}
```

The `code` field is optional and only present for specific error types.

---

## Public Endpoints

### `GET /health`

Health check.

**Response:**

```json
{ "success": true, "data": { "status": "ok" } }
```

---

## Authentication (Better Auth)

All auth endpoints are handled by Better Auth at `/api/auth/*`.

### `POST /api/auth/sign-up/email`

Create a new account with email and password.

**Body:**

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "token": "session-token",
  "user": {
    "id": "...",
    "name": "John Doe",
    "email": "john@example.com",
    "emailVerified": false,
    "image": null,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

### `POST /api/auth/sign-in/email`

Sign in with email and password.

**Body:**

```json
{
  "email": "john@example.com",
  "password": "password123"
}
```

### `POST /api/auth/sign-in/social`

Initiate social OAuth sign-in (e.g. Google).

**Body:**

```json
{
  "provider": "google",
  "callbackURL": "/dashboard"
}
```

### `GET /api/auth/get-session`

Get the current session. Requires authentication.

**Headers:** `Authorization: Bearer <token>` or session cookie.

### `POST /api/auth/sign-out`

Sign out and invalidate the current session.

---

## Current User (`/me`)

All `/me` endpoints require authentication via `Authorization: Bearer <token>` header or session cookie.

### `GET /me`

Get the current user's auth info and app profile. A profile row is auto-created on first access.

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "user-id",
    "email": "john@example.com",
    "name": "John Doe",
    "image": null,
    "emailVerified": false,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "profile": {
      "bio": null,
      "avatarUrl": null
    }
  }
}
```

### `PATCH /me`

Update auth user fields (name, image). These are stored in Better Auth's `user` table.

**Body:** (all fields optional, at least one required)

```json
{
  "name": "Jane Doe",
  "image": "https://example.com/avatar.jpg"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "id": "user-id",
    "name": "Jane Doe",
    "email": "john@example.com",
    "image": "https://example.com/avatar.jpg",
    "emailVerified": false,
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

### `PATCH /me/profile`

Update app-specific profile fields (bio, avatarUrl). These are stored in the `profiles` table.

**Body:** (all fields optional, at least one required)

```json
{
  "bio": "Hello world",
  "avatarUrl": "https://example.com/photo.jpg"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "bio": "Hello world",
    "avatarUrl": "https://example.com/photo.jpg",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

### `POST /me/change-password`

Change the current user's password. Only works for email/password accounts.

**Body:**

```json
{
  "currentPassword": "old-password",
  "newPassword": "new-password"
}
```

**Response:**

```json
{ "success": true, "data": { "message": "Password changed" } }
```

**Errors:**

| Status | Error |
|--------|-------|
| 400 | `currentPassword and newPassword are required` |
| 400 | `Incorrect password` (from Better Auth) |

### `DELETE /me`

Delete the current user's account. Removes the app profile, then deletes the Better Auth user (which cascades sessions and linked accounts).

**Response:**

```json
{ "success": true, "data": { "message": "Account deleted" } }
```

---

## File Uploads (`/uploads`)

### `POST /uploads/image`

Upload an image file. Max size: 10 MB.

**Content-Type:** `multipart/form-data`

**Form field:** `file` — the image file.

**Response (201):**

```json
{
  "success": true,
  "data": {
    "key": "uploads/abc123.jpg",
    "url": "https://cdn.example.com/uploads/abc123.jpg",
    "contentType": "image/jpeg",
    "size": 102400
  }
}
```

**Errors:**

| Status | Error |
|--------|-------|
| 400 | `Missing 'file' field in multipart form data` |
| 413 | `File too large. Max size: 10MB` |

---

## Error Responses

All errors follow the same shape:

```json
{
  "success": false,
  "error": "Human-readable message",
  "code": "OPTIONAL_CODE"
}
```

### Common HTTP Status Codes

| Status | Meaning |
|--------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad request / validation error |
| 401 | Unauthorized — missing or invalid auth |
| 403 | Forbidden |
| 404 | Not found |
| 413 | Payload too large |
| 500 | Internal server error |

---

## Authentication for Mobile Apps

The Expo client stores the session token in SecureStore and sends it as a Bearer token. For API calls outside of `authClient`, attach the token manually:

```typescript
// Option A: Use authClient.$fetch (auto-attaches token)
const res = await authClient.$fetch("/me");

// Option B: Manual fetch with Bearer token
const token = await SecureStore.getItemAsync("ssstreak_bearer_token");
const res = await fetch("http://localhost:3000/me", {
  headers: { Authorization: `Bearer ${token}` },
});
```

See [MOBILE_INTEGRATION.md](./MOBILE_INTEGRATION.md) and [MOBILE_MIGRATION.md](./MOBILE_MIGRATION.md) for full mobile setup guides.
