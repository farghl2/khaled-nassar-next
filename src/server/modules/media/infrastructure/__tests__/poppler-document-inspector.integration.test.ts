import { describe, expect, it } from "vitest";
import { PopplerDocumentInspector } from "../poppler-document-inspector";

function buildMinimalOnePagePdf(): Uint8Array {
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >>\nendobj\n",
  ];

  let body = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(body.length);
    body += obj;
  }

  const xrefStart = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    body += `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}

describe("PopplerDocumentInspector (integration)", () => {
  const inspector = new PopplerDocumentInspector();

  it("rejects non-PDF input immediately", async () => {
    const result = await inspector.inspect(new TextEncoder().encode("not a pdf"));
    expect(result).toEqual({ isPdf: false, pages: 0, previewPng: null });
  });

  it("extracts page count and PNG first-page preview from a valid PDF", async () => {
    const pdf = buildMinimalOnePagePdf();
    const result = await inspector.inspect(pdf);

    expect(result.isPdf).toBe(true);
    expect(result.pages).toBe(1);
    expect(result.previewPng).not.toBeNull();
    // PNG magic header: 89 50 4E 47
    expect(Array.from(result.previewPng!.subarray(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47]);
  });
});
