# Mobile App ↔ API Integration Guide

> **Auth system: Better Auth** (self-hosted, no external auth service)

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    React Native App                      │
│                                                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ Better Auth   │  │ API Client   │  │ Expo         │  │
│  │ Expo Client   │  │ (fetch)      │  │ SecureStore  │  │
│  └──────┬───────┘  └──────┬───────┘  └──────────────┘  │
└─────────┼─────────────────┼──────────────────────────────┘
          │                 │
          │ All auth calls  │ Guarded API calls
          │ go to your API  │ (session cookie auto-attached)
          ▼                 ▼
┌──────────────────────────────────────┐
│  Your Hono API                        │
│  /api/auth/*  → Better Auth handler   │
│  /me, /uploads → your routes          │
└──────────────────────────────────────┘
```

**Key difference from Supabase:** There is no external auth service.
Better Auth runs inside your API. All auth endpoints are at `/api/auth/*`.
The Expo client talks directly to your server.

## Auth Flows (Detailed)

---

### Flow A: Email/Password Signup

```
 React Native App                         Your Hono API (Better Auth)
       │                                        │
  ①    │─── authClient.signUp.email() ─────────▶│
       │    { name, email, password }            │
       │                                        │── hashes password
       │                                        │── creates user in DB
       │                                        │── creates session in DB
  ②    │◀── { user, session } ─────────────────│
       │                                        │
       │    Session cookie stored via SecureStore │
       │    All future requests are authenticated │
```

**Code:**

```typescript
const { data, error } = await authClient.signUp.email({
  name: "John Doe",
  email: "user@example.com",
  password: "securepassword",
});

if (error) throw error;
// User is now signed up and signed in
```

---

### Flow B: Email/Password Login

```
 React Native App                         Your Hono API (Better Auth)
       │                                        │
  ①    │─── authClient.signIn.email() ─────────▶│
       │    { email, password }                  │
       │                                        │── verifies password
       │                                        │── creates session
  ②    │◀── { user, session } ─────────────────│
       │                                        │
  ③    │─── GET /me ───────────────────────────▶│
       │    (session cookie auto-attached)       │── authGuard verifies
  ④    │◀── { success, data: { ... } } ────────│
```

**Code:**

```typescript
const { data, error } = await authClient.signIn.email({
  email: "user@example.com",
  password: "securepassword",
});

if (error) throw error;

// Fetch profile — session cookie is sent automatically
const profile = await api("/me");
```

---

### Flow C: Google Sign-In (recommended for mobile)

```
 React Native App                         Your Hono API (Better Auth)
       │                                        │
  ①    │─── authClient.signIn.social() ────────▶│
       │    { provider: "google" }               │
       │                                        │── redirects to Google
       │                                        │   OAuth consent screen
       │                                        │
  ②    │◀── Google OAuth flow (via browser) ───│
       │    User signs in with Google            │
       │                                        │
  ③    │─── callback with auth code ───────────▶│
       │                                        │── exchanges code for tokens
       │                                        │── creates/finds user
       │                                        │── creates session
  ④    │◀── { user, session } ─────────────────│
       │                                        │
       │    Session stored via SecureStore        │
       │    User is now authenticated             │
```

**Code:**

```typescript
const { data, error } = await authClient.signIn.social({
  provider: "google",
});

if (error) throw error;
// User is now signed in with Google
// Better Auth created/linked the user automatically
```

> **Note:** The `@better-auth/expo` plugin handles the OAuth redirect
> flow natively using your app's URL scheme. No manual token exchange needed.

---

### Flow D: Logout

```
 React Native App                         Your Hono API (Better Auth)
       │                                        │
  ①    │─── authClient.signOut() ──────────────▶│
       │                                        │── deletes session from DB
  ②    │◀── success ──────────────────────────│
       │                                        │
       │    Session cookie cleared               │
       │    Any API call returns 401             │
  ③    │─── navigate to login screen             │
```

**Code:**

```typescript
await authClient.signOut();
navigation.reset({ index: 0, routes: [{ name: "Login" }] });
```

---

### Flow E: Session Management (automatic)

Better Auth uses **server-side sessions** stored in your database.
Unlike JWT-based auth, sessions don't expire on a timer — they persist
until explicitly signed out or until the configured session lifetime ends.

The `@better-auth/expo` client plugin handles session persistence
via `expo-secure-store` automatically. No manual token refresh needed.

---

## Better Auth Client Setup (React Native / Expo)

### Install dependencies

```bash
npx expo install @better-auth/expo expo-secure-store
npm install better-auth
```

### Initialize the client

```typescript
// lib/auth-client.ts
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";

export const authClient = createAuthClient({
  baseURL: "http://localhost:3000", // your API URL
  plugins: [
    expoClient({
      scheme: "myapp", // your app's URL scheme
      storagePrefix: "myapp",
      storage: SecureStore,
    }),
  ],
});
```

### Configure Google Sign-In

In your Expo app config (`app.json` or `app.config.ts`), add the URL scheme:

```json
{
  "expo": {
    "scheme": "myapp"
  }
}
```

On the server side, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.
The OAuth callback URL is: `http://localhost:3000/api/auth/callback/google`
(register this in Google Cloud Console).

---

## API Client Helper

```typescript
// lib/api.ts
const API_URL = "http://localhost:3000"; // or your production URL

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    credentials: "include", // sends session cookie
  });

  const json = await res.json();

  if (!json.success) {
    throw new Error(json.error ?? "API error");
  }

  return json.data as T;
}
```

### Usage examples

```typescript
// Get current user profile
const user = await api("/me");

// Upload an image
async function uploadImage(uri: string) {
  const formData = new FormData();
  formData.append("file", {
    uri,
    type: "image/jpeg",
    name: "photo.jpg",
  } as any);

  const res = await fetch(`${API_URL}/uploads/image`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  return res.json();
}
```

## API Reference

### Public endpoints (no auth needed)

| Method | Path      | Body | Response                                    |
| ------ | --------- | ---- | ------------------------------------------- |
| `GET`  | `/health` | —    | `{ success: true, data: { status: "ok" } }` |

### Auth endpoints (handled by Better Auth)

| Method | Path                           | Description             |
| ------ | ------------------------------ | ----------------------- |
| `POST` | `/api/auth/sign-up/email`      | Email/password signup   |
| `POST` | `/api/auth/sign-in/email`      | Email/password login    |
| `POST` | `/api/auth/sign-in/social`     | Social provider sign-in |
| `GET`  | `/api/auth/callback/:provider` | OAuth callback          |
| `POST` | `/api/auth/sign-out`           | Sign out                |
| `GET`  | `/api/auth/get-session`        | Get current session     |

> You don't call these directly — the `authClient` handles them.

### Guarded endpoints (session required)

| Method | Path             | Body                                    | Response                                                   |
| ------ | ---------------- | --------------------------------------- | ---------------------------------------------------------- |
| `GET`  | `/me`            | —                                       | `{ success: true, data: { id, email, name, ... } }`        |
| `POST` | `/uploads/image` | `multipart/form-data` with `file` field | `{ success: true, data: { key, url, contentType, size } }` |

### Error responses

```json
{
  "success": false,
  "error": "Human-readable error message"
}
```

| Status | Meaning                         |
| ------ | ------------------------------- |
| `400`  | Bad request (validation failed) |
| `401`  | Unauthorized (no session)       |
| `404`  | Resource not found              |
| `413`  | File too large (max 10MB)       |
| `500`  | Server error                    |

## Session Lifecycle

```
App Launch
    │
    ▼
authClient.useSession()
    │
    ├── session exists → user is authenticated, make API calls
    │
    └── no session → show login screen
            │
            ▼
        User signs in (email/password or Google)
            │
            ▼
        Better Auth creates session in your DB
            │
            ▼
        Expo client stores session cookie in SecureStore
            │
            ▼
        All API calls include session cookie automatically
```

## Recommended Libraries (React Native)

| Purpose        | Package                                   |
| -------------- | ----------------------------------------- |
| Auth client    | `better-auth/react` + `@better-auth/expo` |
| Secure storage | `expo-secure-store`                       |
| Image picker   | `expo-image-picker`                       |
| HTTP client    | Built-in `fetch`                          |
