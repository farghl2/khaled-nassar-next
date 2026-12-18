import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import type { MediaBucket } from "../../../domain/media-kind";
import type {
  FileStorage,
  ObjectHead,
  PresignedPut,
  PresignGetInput,
  PresignPutInput,
  PutObjectInput,
} from "../../ports/file-storage.port";

interface StoredObject {
  body: Uint8Array;
  contentType: string;
}

export class InMemoryFileStorage implements FileStorage {
  objects = new Map<string, StoredObject>();
  failWith: Error | null = null;
  lastPresignPut: PresignPutInput | null = null;

  private objectKey(bucket: MediaBucket, key: string): string {
    return `${bucket}:${key}`;
  }

  async presignPut(input: PresignPutInput): Promise<PresignedPut> {
    if (this.failWith) throw this.failWith;
    this.lastPresignPut = input;
    return {
      url: `https://storage.test/${input.bucket}/${input.key}?expires=${input.expiresInSeconds}`,
      headers: {
        "Content-Type": input.contentType,
        "Content-Length": String(input.contentLength),
      },
    };
  }

  async presignGet(input: PresignGetInput): Promise<string> {
    if (this.failWith) throw this.failWith;
    const name = input.downloadFileName ? `&download=${encodeURIComponent(input.downloadFileName)}` : "";
    return `https://storage.test/${input.bucket}/${input.key}?get=1&expires=${input.expiresInSeconds}${name}`;
  }

  async head(bucket: MediaBucket, key: string): Promise<ObjectHead | null> {
    if (this.failWith) {
      if (this.failWith instanceof ServiceUnavailableError) throw this.failWith;
      throw this.failWith;
    }
    const obj = this.objects.get(this.objectKey(bucket, key));
    if (!obj) return null;
    return { contentLength: obj.body.byteLength, contentType: obj.contentType.toLowerCase() };
  }

  async readRange(bucket: MediaBucket, key: string, start: number, end: number): Promise<Uint8Array> {
    if (this.failWith) throw this.failWith;
    const obj = this.objects.get(this.objectKey(bucket, key));
    if (!obj) throw new Error(`Object not found: ${bucket}/${key}`);
    return obj.body.slice(start, end + 1);
  }

  async get(bucket: MediaBucket, key: string): Promise<Uint8Array> {
    if (this.failWith) throw this.failWith;
    const obj = this.objects.get(this.objectKey(bucket, key));
    if (!obj) throw new Error(`Object not found: ${bucket}/${key}`);
    return obj.body;
  }

  async put(input: PutObjectInput): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.objects.set(this.objectKey(input.bucket, input.key), {
      body: input.body,
      contentType: input.contentType,
    });
  }

  async delete(bucket: MediaBucket, key: string): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.objects.delete(this.objectKey(bucket, key));
  }
}
