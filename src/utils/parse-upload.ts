import type { Context } from "hono";

export interface ParsedFile {
  buffer: Buffer;
  contentType: string;
  name: string;
}

export async function parseFileFromBody(
  c: Context,
  field: string = "file",
): Promise<ParsedFile | null> {
  const body = await c.req.parseBody();
  const file = body[field];

  if (!file || !(file instanceof File)) {
    return null;
  }

  const arrayBuffer = await file.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType: file.type,
    name: file.name,
  };
}
