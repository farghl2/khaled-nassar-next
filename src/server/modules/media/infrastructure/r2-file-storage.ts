import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { R2StorageConfig } from "@/server/platform/config/server-env";
import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import type {
  FileStorage,
  ObjectHead,
  PresignedPut,
  PresignGetInput,
  PresignPutInput,
  PutObjectInput,
} from "../application/ports/file-storage.port";
import type { MediaBucket } from "../domain/media-kind";

function isLocalEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "http:" ||
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "minio"
    );
  } catch {
    return false;
  }
}

function isNotFoundS3Error(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return err.name === "NotFound" || err.name === "NoSuchKey" || err.$metadata?.httpStatusCode === 404;
}

/** S3-compatible FileStorage adapter for Cloudflare R2 (and MinIO in local/integration tests). */
export class R2FileStorage implements FileStorage {
  private client: S3Client | undefined;
  private resolvedConfig: R2StorageConfig | undefined;

  constructor(private readonly getConfig: () => R2StorageConfig) {}

  private ensureClient(): { client: S3Client; config: R2StorageConfig } {
    if (!this.client || !this.resolvedConfig) {
      const config = this.getConfig();
      this.resolvedConfig = config;
      this.client = new S3Client({
        region: "auto",
        endpoint: config.endpoint,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
        forcePathStyle: isLocalEndpoint(config.endpoint),
      });
    }
    return { client: this.client, config: this.resolvedConfig };
  }

  private bucketName(bucket: MediaBucket, config: R2StorageConfig): string {
    return bucket === "private" ? config.privateBucket : config.publicBucket;
  }

  async presignPut(input: PresignPutInput): Promise<PresignedPut> {
    const { client, config } = this.ensureClient();
    const command = new PutObjectCommand({
      Bucket: this.bucketName(input.bucket, config),
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.contentLength,
    });
    const url = await getSignedUrl(client, command, { expiresIn: input.expiresInSeconds });
    return {
      url,
      headers: {
        "Content-Type": input.contentType,
        "Content-Length": String(input.contentLength),
      },
    };
  }

  async presignGet(input: PresignGetInput): Promise<string> {
    const { client, config } = this.ensureClient();
    const command = new GetObjectCommand({
      Bucket: this.bucketName(input.bucket, config),
      Key: input.key,
      ...(input.downloadFileName ? { ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(input.downloadFileName)}` } : {}),
    });
    return getSignedUrl(client, command, { expiresIn: input.expiresInSeconds });
  }

  async head(bucket: MediaBucket, key: string): Promise<ObjectHead | null> {
    const { client, config } = this.ensureClient();
    try {
      const res = await client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName(bucket, config),
          Key: key,
        }),
      );
      return {
        contentLength: res.ContentLength ?? 0,
        contentType: (res.ContentType ?? "application/octet-stream").toLowerCase(),
      };
    } catch (error: unknown) {
      if (isNotFoundS3Error(error)) return null;
      throw new ServiceUnavailableError("SERVICE_UNAVAILABLE", "Media storage is temporarily unavailable");
    }
  }

  async readRange(bucket: MediaBucket, key: string, start: number, end: number): Promise<Uint8Array> {
    const { client, config } = this.ensureClient();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: this.bucketName(bucket, config),
        Key: key,
        Range: `bytes=${start}-${end}`,
      }),
    );
    if (!res.Body) return new Uint8Array();
    return res.Body.transformToByteArray();
  }

  async get(bucket: MediaBucket, key: string): Promise<Uint8Array> {
    const { client, config } = this.ensureClient();
    const res = await client.send(
      new GetObjectCommand({
        Bucket: this.bucketName(bucket, config),
        Key: key,
      }),
    );
    if (!res.Body) return new Uint8Array();
    return res.Body.transformToByteArray();
  }

  async put(input: PutObjectInput): Promise<void> {
    const { client, config } = this.ensureClient();
    await client.send(
      new PutObjectCommand({
        Bucket: this.bucketName(input.bucket, config),
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
      }),
    );
  }

  async delete(bucket: MediaBucket, key: string): Promise<void> {
    const { client, config } = this.ensureClient();
    await client.send(
      new DeleteObjectCommand({
        Bucket: this.bucketName(bucket, config),
        Key: key,
      }),
    );
  }
}
