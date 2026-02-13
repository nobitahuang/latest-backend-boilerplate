import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { uploadFile, type UploadFolder } from "../services/storage.js";
import { parseFileFromBody } from "../utils/parse-upload.js";
import { ok, fail } from "../types/index.js";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const uploads = new Hono();

const fileSizeLimit = bodyLimit({
  maxSize: MAX_FILE_SIZE,
  onError: (c) => {
    return fail(
      c,
      `File too large. Max size: ${MAX_FILE_SIZE / 1024 / 1024}MB`,
      413,
    );
  },
});

uploads.post(
  "/:folder{images|avatars|documents|misc}",
  fileSizeLimit,
  async (c) => {
    const folder = c.req.param("folder") as UploadFolder;
    const parsed = await parseFileFromBody(c);

    if (!parsed) {
      return fail(c, "Missing 'file' field in multipart form data");
    }

    const result = await uploadFile(
      parsed.buffer,
      parsed.contentType,
      parsed.name,
      folder,
    );
    return ok(c, result, 201);
  },
);

export { uploads };
