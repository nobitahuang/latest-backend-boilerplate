import { S3Client } from "@aws-sdk/client-s3";
import { env } from "./env.js";

function requireS3Env() {
  if (
    !env.S3_ENDPOINT ||
    !env.S3_ACCESS_KEY_ID ||
    !env.S3_SECRET_ACCESS_KEY ||
    !env.S3_BUCKET
  ) {
    throw new Error(
      "S3 is not configured. Set S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET in your .env file.",
    );
  }
  return {
    endpoint: env.S3_ENDPOINT,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    bucket: env.S3_BUCKET,
  };
}

let _s3: S3Client | undefined;

export function getS3(): S3Client {
  if (!_s3) {
    const { endpoint, accessKeyId, secretAccessKey } = requireS3Env();
    _s3 = new S3Client({
      region: env.S3_REGION,
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
    });
  }
  return _s3;
}

export function getS3Bucket(): string {
  return requireS3Env().bucket;
}

export function getS3PublicUrl(): string | undefined {
  return env.S3_PUBLIC_URL;
}
