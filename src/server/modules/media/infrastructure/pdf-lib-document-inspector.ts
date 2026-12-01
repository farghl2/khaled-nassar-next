import { PDFDocument } from "pdf-lib";
import type { DocumentInspectionResult, DocumentInspector } from "../application/ports/document-inspector.port";

/**
 * PDFs without poppler (Vercel): counts pages in JavaScript. The first-page preview image needs a
 * renderer and comes with the worker; document cards show an icon until then.
 */
export class PdfLibDocumentInspector implements DocumentInspector {
  async inspect(input: Uint8Array): Promise<DocumentInspectionResult> {
    try {
      const document = await PDFDocument.load(input, { ignoreEncryption: true, updateMetadata: false });
      return { isPdf: true, pages: document.getPageCount(), previewPng: null };
    } catch {
      return { isPdf: false, pages: 0, previewPng: null };
    }
  }
}
