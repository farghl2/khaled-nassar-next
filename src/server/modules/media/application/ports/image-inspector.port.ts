export interface ImageInspectionResult {
  mimeType: string;
  width: number;
  height: number;
  dominantColor: string;
}

/** Inspects uploaded image bytes and strips EXIF/GPS location metadata while preserving orientation. */
export interface ImageInspector {
  inspect(bytes: Uint8Array): Promise<ImageInspectionResult | null>;
  stripLocation(bytes: Uint8Array): Promise<Uint8Array>;
}
