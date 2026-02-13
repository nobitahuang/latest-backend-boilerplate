# Mobile App Migration: Supabase Auth → Better Auth

Step-by-step guide to update your React Native / Expo app.

---

## 1. Swap dependencies

**Remove:**

```bash
npm uninstall @supabase/supabase-js react-native-url-polyfill
```

**Install:**

```bash
npm install better-auth
npx expo install @better-auth/expo expo-secure-store
```

---

## 2. Replace the auth client

**Before (Supabase):**

```typescript
// lib/supabase.ts
import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: SecureStoreAdapter, autoRefreshToken: true, persistSession: true },
});
```

**After (Better Auth):**

```typescript
// lib/auth-client.ts
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";

export const authClient = createAuthClient({
  baseURL: "http://localhost:3000", // ← your API URL
  plugins: [
    expoClient({
      scheme: "myapp",        // ← your app's URL scheme
      storagePrefix: "myapp",
      storage: SecureStore,
    }),
  ],
});
```

---

## 3. Update app.json

Add a URL scheme for OAuth redirects:

```json
{
  "expo": {
    "scheme": "myapp"
  }
}
```

---

## 4. Replace auth calls

### Signup

```diff
- const { data, error } = await supabase.auth.signUp({
-   email: "user@example.com",
-   password: "password123",
- });
+ const { data, error } = await authClient.signUp.email({
+   name: "John Doe",
+   email: "user@example.com",
+   password: "password123",
+ });
```

### Login (email/password)

```diff
- const { data, error } = await supabase.auth.signInWithPassword({
-   email: "user@example.com",
-   password: "password123",
- });
+ const { data, error } = await authClient.signIn.email({
+   email: "user@example.com",
+   password: "password123",
+ });
```

### Google Sign-In

```diff
- // Old: native Google SDK → Supabase signInWithIdToken
- await GoogleSignin.hasPlayServices();
- const response = await GoogleSignin.signIn();
- const { data, error } = await supabase.auth.signInWithIdToken({
-   provider: "google",
-   token: response.data.idToken,
- });
+ // New: Better Auth handles the full OAuth flow
+ const { data, error } = await authClient.signIn.social({
+   provider: "google",
+ });
```

> You can **remove** `@react-native-google-signin/google-signin`.
> Better Auth handles Google OAuth entirely server-side via browser redirect.

### Logout

```diff
- await supabase.auth.signOut();
+ await authClient.signOut();
```

### Get session / check auth state

```diff
- const { data: { session } } = await supabase.auth.getSession();
- const isLoggedIn = !!session;
+ // In a React component:
+ const { data: session } = authClient.useSession();
+ const isLoggedIn = !!session;
```

### Listen to auth state changes

```diff
- supabase.auth.onAuthStateChange((event, session) => {
-   if (event === "SIGNED_OUT") navigateToLogin();
- });
+ // Better Auth Expo client handles this via useSession() hook.
+ // The hook re-renders when session changes.
+ const { data: session } = authClient.useSession();
+ useEffect(() => {
+   if (!session) navigateToLogin();
+ }, [session]);
```

---

## 5. Update API calls

### Before (Supabase token in header)

```typescript
const { data: { session } } = await supabase.auth.getSession();

const res = await fetch(`${API_URL}/me`, {
  headers: {
    Authorization: `Bearer ${session?.access_token}`,
  },
});
```

### After (session cookie, automatic)

```typescript
const res = await fetch(`${API_URL}/me`, {
  credentials: "include", // sends session cookie automatically
});
```

> **No more manual token management.** Better Auth uses session cookies.
> The Expo client stores them in SecureStore and attaches them automatically.

---

## 6. Remove unused code

Delete these files/imports from your mobile app:

- `lib/supabase.ts` (or wherever your Supabase client was)
- `react-native-url-polyfill/auto` import
- Any `GoogleSignin.configure()` calls
- Any manual `Authorization: Bearer` header logic
- Any token refresh logic

---

## 7. Summary of changes

| What | Supabase | Better Auth |
|------|----------|-------------|
| **Package** | `@supabase/supabase-js` | `better-auth/react` + `@better-auth/expo` |
| **Signup** | `supabase.auth.signUp()` | `authClient.signUp.email()` |
| **Login** | `supabase.auth.signInWithPassword()` | `authClient.signIn.email()` |
| **Google** | Native SDK + `signInWithIdToken()` | `authClient.signIn.social({ provider: "google" })` |
| **Logout** | `supabase.auth.signOut()` | `authClient.signOut()` |
| **Session** | `supabase.auth.getSession()` | `authClient.useSession()` (React hook) |
| **API auth** | `Authorization: Bearer <token>` | `credentials: "include"` (cookie) |
| **Token refresh** | Supabase client auto-refreshes | Not needed (server-side sessions) |
| **Google SDK** | `@react-native-google-signin/google-signin` | Not needed (server-side OAuth) |

---

## 8. Server-side requirements

Make sure your backend has:

1. `BETTER_AUTH_SECRET` set in `.env`
2. `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` set in `.env` (for Google sign-in)
3. Better Auth tables created: `npx @better-auth/cli migrate`
4. OAuth callback registered in Google Cloud Console: `https://your-api.com/api/auth/callback/google`
