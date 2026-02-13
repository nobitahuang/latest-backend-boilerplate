# Storage Service

S3-compatible file storage with support for AWS S3, DigitalOcean Spaces, Cloudflare R2, and MinIO.

---

## Architecture

```
src/config/env.ts         → S3 env vars (S3_ENDPOINT, S3_BUCKET, APP_NAME, etc.)
src/config/s3.ts          → Lazy-initialized S3Client singleton
src/services/storage.ts   → All file operations (upload, get, delete)
src/utils/parse-upload.ts → Reusable multipart file parser
src/routes/uploads.ts     → General upload HTTP routes (POST /uploads/:folder)
src/routes/me.ts          → POST /me/avatar (authenticated avatar upload)
src/types/index.ts        → UploadResult type
```

---

## Environment Variables

| Variable               | Required | Default | Description                                               |
| ---------------------- | -------- | ------- | --------------------------------------------------------- |
| `APP_NAME`             | No       | `app`   | Storage path prefix. All files stored under `{APP_NAME}/` |
| `S3_ENDPOINT`          | Yes\*    | —       | S3-compatible endpoint URL                                |
| `S3_REGION`            | No       | `auto`  | Region identifier                                         |
| `S3_ACCESS_KEY_ID`     | Yes\*    | —       | Access key                                                |
| `S3_SECRET_ACCESS_KEY` | Yes\*    | —       | Secret key                                                |
| `S3_BUCKET`            | Yes\*    | —       | Bucket / Space name                                       |
| `S3_PUBLIC_URL`        | No       | —       | CDN or public URL prefix for generating file URLs         |
| `S3_FORCE_PATH_STYLE`  | No       | `true`  | Set to `false` for DigitalOcean Spaces                    |

\*Required only when using upload/storage features. The S3 client is lazy-initialized on first use.

### Provider Examples

```env
# DigitalOcean Spaces
S3_ENDPOINT=https://sgp1.digitaloceanspaces.com
S3_REGION=sgp1
S3_ACCESS_KEY_ID=your-spaces-key
S3_SECRET_ACCESS_KEY=your-spaces-secret
S3_BUCKET=your-space-name
S3_PUBLIC_URL=https://your-space-name.sgp1.digitaloceanspaces.com
S3_FORCE_PATH_STYLE=false

# AWS S3
S3_ENDPOINT=https://s3.us-east-1.amazonaws.com
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=AKIA...
S3_SECRET_ACCESS_KEY=...
S3_BUCKET=my-bucket
S3_PUBLIC_URL=https://my-bucket.s3.amazonaws.com
S3_FORCE_PATH_STYLE=true

# Cloudflare R2
S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_BUCKET=my-bucket
S3_PUBLIC_URL=https://pub-xxx.r2.dev
S3_FORCE_PATH_STYLE=true

# MinIO (local dev)
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=minioadmin
S3_SECRET_ACCESS_KEY=minioadmin
S3_BUCKET=dev
S3_FORCE_PATH_STYLE=true
```

---

## Storage Path Pattern

All files are stored with this key structure:

```
{APP_NAME}/{folder}/{timestamp}-{uuid}.{ext}
```

Example with `APP_NAME=ssstreak`:

```
ssstreak/images/1739347200000-a1b2c3d4.jpg
ssstreak/avatars/1739347200000-e5f6g7h8.png
ssstreak/documents/1739347200000-i9j0k1l2.pdf
```

This allows multiple apps to share a single bucket with isolated paths.

---

## Functions

All functions are in `src/services/storage.ts`.

### `uploadFile(buffer, contentType, originalName, folder?)`

Upload a file to storage.

```typescript
import { uploadFile } from "../services/storage.js";

const result = await uploadFile(buffer, "image/png", "photo.png", "avatars");
// → { key: "ssstreak/avatars/1739...-uuid.png", url: "https://cdn.../ssstreak/avatars/...", contentType: "image/png", size: 102400 }
```

**Parameters:**

| Param          | Type           | Default    | Description                            |
| -------------- | -------------- | ---------- | -------------------------------------- |
| `buffer`       | `Buffer`       | —          | File contents                          |
| `contentType`  | `string`       | —          | MIME type                              |
| `originalName` | `string`       | —          | Original filename (used for extension) |
| `folder`       | `UploadFolder` | `"images"` | Target folder                          |

**Returns:** `Promise<UploadResult>` — `{ key, url, contentType, size }`

**Validation:**

- Allowed MIME types: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`, `image/avif`
- Max file size: 10 MB
- Throws `Error` on validation failure

**Folder type:**

```typescript
type UploadFolder = "images" | "avatars" | "documents" | "misc";
```

---

### `uploadImage(buffer, contentType, originalName)`

Convenience wrapper — uploads to the `images` folder.

```typescript
import { uploadImage } from "../services/storage.js";

const result = await uploadImage(buffer, "image/jpeg", "pic.jpg");
// key → ssstreak/images/...
```

---

### `uploadAvatar(buffer, contentType, originalName)`

Convenience wrapper — uploads to the `avatars` folder.

```typescript
import { uploadAvatar } from "../services/storage.js";

const result = await uploadAvatar(buffer, "image/png", "me.png");
// key → ssstreak/avatars/...
```

---

### `getFileInfo(key)`

Get file metadata without downloading the file body.

```typescript
import { getFileInfo } from "../services/storage.js";

const info = await getFileInfo("ssstreak/images/1739...-uuid.jpg");
// → { key, contentType: "image/jpeg", size: 102400, lastModified: Date }
// → null if not found
```

**Returns:** `Promise<FileInfo | null>`

```typescript
interface FileInfo {
  key: string;
  contentType: string;
  size: number;
  lastModified: Date | undefined;
}
```

---

### `getFileStream(key)`

Get a readable stream of the file contents. Use this for proxying downloads or processing files.

```typescript
import { getFileStream } from "../services/storage.js";

const file = await getFileStream("ssstreak/images/1739...-uuid.jpg");
if (file) {
  // file.stream    → ReadableStream
  // file.contentType → "image/jpeg"
  // file.size       → 102400
}
// → null if not found
```

**Returns:** `Promise<{ stream: ReadableStream, contentType: string, size: number } | null>`

---

### `deleteFile(key)`

Delete a file from storage. Checks existence first.

```typescript
import { deleteFile } from "../services/storage.js";

const deleted = await deleteFile("ssstreak/images/1739...-uuid.jpg");
// → true if deleted, false if not found
```

**Returns:** `Promise<boolean>`

---

### `getPublicUrl(key)`

Build the public/CDN URL for a storage key.

```typescript
import { getPublicUrl } from "../services/storage.js";

const url = getPublicUrl("ssstreak/images/1739...-uuid.jpg");
// → "https://your-cdn.com/ssstreak/images/1739...-uuid.jpg"
```

Uses `S3_PUBLIC_URL` env var as the base. Falls back to the raw key if not set.

**Returns:** `string`

---

## Utilities

### `parseFileFromBody(c, field?)`

Reusable multipart file parser in `src/utils/parse-upload.ts`. Extracts a file from a Hono request body.

```typescript
import { parseFileFromBody } from "../utils/parse-upload.js";

const parsed = await parseFileFromBody(c);
// → { buffer: Buffer, contentType: "image/png", name: "photo.png" }
// → null if field is missing or not a File

// Custom field name (default is "file")
const parsed = await parseFileFromBody(c, "avatar");
```

**Returns:** `Promise<ParsedFile | null>`

```typescript
interface ParsedFile {
  buffer: Buffer;
  contentType: string;
  name: string;
}
```

---

## HTTP Routes

### `POST /uploads/:folder`

Defined in `src/routes/uploads.ts`. General-purpose upload to any folder. **No auth required.**

**Folder values:** `images`, `avatars`, `documents`, `misc`

```bash
# Upload to images folder
curl -X POST http://localhost:3000/uploads/images \
  -F "file=@photo.jpg"

# Upload to avatars folder
curl -X POST http://localhost:3000/uploads/avatars \
  -F "file=@avatar.png"

# Upload to documents folder
curl -X POST http://localhost:3000/uploads/documents \
  -F "file=@doc.pdf"
```

**Response (201):**

```json
{
  "success": true,
  "data": {
    "key": "ssstreak/images/1739347200000-uuid.jpg",
    "url": "https://cdn.example.com/ssstreak/images/1739347200000-uuid.jpg",
    "contentType": "image/jpeg",
    "size": 102400
  }
}
```

**Errors:**

| Status | Error                                       |
| ------ | ------------------------------------------- |
| 400    | Missing `file` field in multipart form data |
| 413    | File too large (max 10 MB)                  |

---

### `POST /me/avatar`

Defined in `src/routes/me.ts`. **Requires authentication.** Uploads an image to the `avatars` folder and automatically updates the user's profile `avatarUrl` in the database.

```bash
curl -X POST http://localhost:3000/me/avatar \
  -H "Authorization: Bearer <token>" \
  -F "file=@avatar.png"
```

**What it does:**

1. Parses the uploaded file from multipart form data
2. Uploads to `{APP_NAME}/avatars/{timestamp}-{uuid}.{ext}`
3. Updates `profiles.avatarUrl` with the new URL
4. Returns the `UploadResult`

**Response (201):**

```json
{
  "success": true,
  "data": {
    "key": "ssstreak/avatars/1739347200000-uuid.png",
    "url": "https://cdn.example.com/ssstreak/avatars/1739347200000-uuid.png",
    "contentType": "image/png",
    "size": 51200
  }
}
```

**Errors:**

| Status | Error                                                     |
| ------ | --------------------------------------------------------- |
| 400    | Missing `file` field in multipart form data               |
| 401    | Unauthorized (missing or invalid Bearer token)            |
| 413    | File too large (max 5 MB — stricter than general uploads) |

---

## S3 Client Configuration

Defined in `src/config/s3.ts`. The S3 client is lazy-initialized — it's only created when first accessed via `getS3()`. This means the server can start without S3 configured as long as no upload/storage functions are called.

**Exported helpers:**

| Function           | Returns               | Description                  |
| ------------------ | --------------------- | ---------------------------- |
| `getS3()`          | `S3Client`            | Singleton S3 client instance |
| `getS3Bucket()`    | `string`              | Bucket name from env         |
| `getS3PublicUrl()` | `string \| undefined` | Public URL prefix from env   |

---

## Extending

### Adding a new folder type

1. Add the folder name to `UploadFolder` in `src/services/storage.ts`:

```typescript
export type UploadFolder =
  | "images"
  | "avatars"
  | "documents"
  | "misc"
  | "receipts";
```

2. Update the route pattern in `src/routes/uploads.ts` to include the new folder:

```typescript
uploads.post("/:folder{images|avatars|documents|misc|receipts}", fileSizeLimit, async (c) => {
```

3. Optionally add a convenience wrapper in `src/services/storage.ts`:

```typescript
export async function uploadReceipt(
  fileBuffer: Buffer,
  contentType: string,
  originalName: string,
): Promise<UploadResult> {
  return uploadFile(fileBuffer, contentType, originalName, "receipts");
}
```

### Adding new allowed MIME types

Edit the `ALLOWED_MIME_TYPES` array in `src/services/storage.ts`:

```typescript
const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  // ... existing types
  "application/pdf", // add new types here
];
```

### Changing max file size

Edit `MAX_FILE_SIZE` in `src/services/storage.ts`:

```typescript
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
```

Also update the `bodyLimit` in `src/routes/uploads.ts` to match.
