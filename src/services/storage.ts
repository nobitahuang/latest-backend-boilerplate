import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getS3, getS3Bucket, getS3PublicUrl } from "../config/s3.js";
import { env } from "../config/env.js";
import type { UploadResult } from "../types/index.js";
import { randomUUID } from "node:crypto";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "image/avif",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export type UploadFolder = "images" | "avatars" | "documents" | "misc";

export async function uploadFile(
  fileBuffer: Buffer,
  contentType: string,
  originalName: string,
  folder: UploadFolder = "images",
): Promise<UploadResult> {
  if (!ALLOWED_MIME_TYPES.includes(contentType)) {
    throw new Error(
      `Unsupported file type: ${contentType}. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}`,
    );
  }

  if (fileBuffer.byteLength > MAX_FILE_SIZE) {
    throw new Error(
      `File too large. Max size: ${MAX_FILE_SIZE / 1024 / 1024}MB`,
    );
  }

  const ext = originalName.split(".").pop() ?? "bin";
  const key = `${env.APP_NAME}/${folder}/${Date.now()}-${randomUUID()}.${ext}`;

  const bucket = getS3Bucket();

  await getS3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: fileBuffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  const publicUrl = getS3PublicUrl();
  const url = publicUrl ? `${publicUrl}/${key}` : `${bucket}/${key}`;

  return {
    key,
    url,
    contentType,
    size: fileBuffer.byteLength,
  };
}

export async function uploadImage(
  fileBuffer: Buffer,
  contentType: string,
  originalName: string,
): Promise<UploadResult> {
  return uploadFile(fileBuffer, contentType, originalName, "images");
}

export async function uploadAvatar(
  fileBuffer: Buffer,
  contentType: string,
  originalName: string,
): Promise<UploadResult> {
  return uploadFile(fileBuffer, contentType, originalName, "avatars");
}

export interface FileInfo {
  key: string;
  contentType: string;
  size: number;
  lastModified: Date | undefined;
}

export async function getFileInfo(key: string): Promise<FileInfo | null> {
  const bucket = getS3Bucket();
  try {
    const head = await getS3().send(
      new HeadObjectCommand({ Bucket: bucket, Key: key }),
    );
    return {
      key,
      contentType: head.ContentType ?? "application/octet-stream",
      size: head.ContentLength ?? 0,
      lastModified: head.LastModified,
    };
  } catch (err: any) {
    if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function getFileStream(
  key: string,
): Promise<{
  stream: ReadableStream;
  contentType: string;
  size: number;
} | null> {
  const bucket = getS3Bucket();
  try {
    const res = await getS3().send(
      new GetObjectCommand({ Bucket: bucket, Key: key }),
    );
    if (!res.Body) return null;
    return {
      stream: res.Body.transformToWebStream(),
      contentType: res.ContentType ?? "application/octet-stream",
      size: res.ContentLength ?? 0,
    };
  } catch (err: any) {
    if (err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw err;
  }
}

export async function deleteFile(key: string): Promise<boolean> {
  const info = await getFileInfo(key);
  if (!info) return false;

  const bucket = getS3Bucket();
  await getS3().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  return true;
}

export function getPublicUrl(key: string): string {
  const publicUrl = getS3PublicUrl();
  return publicUrl ? `${publicUrl}/${key}` : key;
}
