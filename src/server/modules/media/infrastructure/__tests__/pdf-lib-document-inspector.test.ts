import { PDFDocument } from "pdf-lib";
import { PdfLibDocumentInspector } from "../pdf-lib-document-inspector";

async function pdf(pages: number): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  for (let i = 0; i < pages; i++) document.addPage();
  return document.save();
}

describe("PdfLibDocumentInspector (PDFs on Vercel, without poppler)", () => {
  const inspector = new PdfLibDocumentInspector();

  it("counts the pages; the first-page preview waits for the worker", async () => {
    expect(await inspector.inspect(await pdf(3))).toEqual({ isPdf: true, pages: 3, previewPng: null });
  });

  it("says a broken file isn't a PDF", async () => {
    const result = await inspector.inspect(new TextEncoder().encode("%PDF-1.7 this is not really a pdf"));
    expect(result.isPdf).toBe(false);
  });
});
