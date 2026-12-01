import type { AudioProcessingResult, AudioProcessor } from "../../ports/audio-processor.port";
import type { DocumentInspectionResult, DocumentInspector } from "../../ports/document-inspector.port";
import type { ImageInspectionResult, ImageInspector } from "../../ports/image-inspector.port";

export class FakeImageInspector implements ImageInspector {
  result: ImageInspectionResult | null = {
    mimeType: "image/jpeg",
    width: 1600,
    height: 900,
    dominantColor: "#0e6b5c",
  };
  strippedBytes: Uint8Array | null = null;
  failWith: Error | null = null;
  stripCalled = false;

  async inspect(): Promise<ImageInspectionResult | null> {
    if (this.failWith) throw this.failWith;
    return this.result;
  }

  async stripLocation(bytes: Uint8Array): Promise<Uint8Array> {
    if (this.failWith) throw this.failWith;
    this.stripCalled = true;
    return this.strippedBytes ?? bytes;
  }
}

export class FakeAudioProcessor implements AudioProcessor {
  reads: "whole-file" | "head" = "whole-file";
  result: AudioProcessingResult = {
    transcoded: { bytes: new Uint8Array([0x49, 0x44, 0x33, 0x03]), contentType: "audio/mpeg" },
    durationSeconds: 12.5,
    peaks: [0.1, 0.5, 0.9, 0.3],
  };
  failWith: Error | null = null;
  received: { byteLength: number; totalBytes: number; mimeType: string } | null = null;

  async process(input: { bytes: Uint8Array; totalBytes: number; mimeType: string }): Promise<AudioProcessingResult> {
    if (this.failWith) throw this.failWith;
    this.received = { byteLength: input.bytes.byteLength, totalBytes: input.totalBytes, mimeType: input.mimeType };
    return this.result;
  }
}

export class FakeDocumentInspector implements DocumentInspector {
  result: DocumentInspectionResult = {
    isPdf: true,
    pages: 4,
    previewPng: new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
  };
  failWith: Error | null = null;
  inspectCalled = false;

  async inspect(): Promise<DocumentInspectionResult> {
    if (this.failWith) throw this.failWith;
    this.inspectCalled = true;
    return this.result;
  }
}
