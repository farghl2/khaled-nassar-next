export interface DocumentInspectionResult {
  isPdf: boolean;
  pages: number;
  previewPng: Uint8Array | null;
}

/** Inspects PDF documents for validity, page count, and a first-page PNG preview. */
export interface DocumentInspector {
  inspect(input: Uint8Array): Promise<DocumentInspectionResult>;
}
