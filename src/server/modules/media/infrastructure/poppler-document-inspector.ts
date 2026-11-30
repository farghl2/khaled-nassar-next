import { execFile as execFileCb } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { DocumentInspectionResult, DocumentInspector } from "../application/ports/document-inspector.port";

const execFile = promisify(execFileCb);

function hasPdfHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 5) return false;
  return String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
}

function parsePages(pdfInfoStdout: string): number {
  const match = /^Pages:\s+(\d+)/m.exec(pdfInfoStdout);
  return match?.[1] ? Number.parseInt(match[1], 10) : 0;
}

/** Poppler-based DocumentInspector: verifies %PDF- header, extracts page count and first-page PNG preview. */
export class PopplerDocumentInspector implements DocumentInspector {
  constructor(
    private readonly pdfinfoBin = "pdfinfo",
    private readonly pdftoppmBin = "pdftoppm",
  ) {}

  async inspect(input: Uint8Array): Promise<DocumentInspectionResult> {
    if (!hasPdfHeader(input)) {
      return { isPdf: false, pages: 0, previewPng: null };
    }

    const dir = await mkdtemp(path.join(os.tmpdir(), "media-doc-"));
    const inputPath = path.join(dir, "input.pdf");
    const previewPrefix = path.join(dir, "preview");

    try {
      await writeFile(inputPath, input);

      let infoStdout: string;
      try {
        const result = await execFile(this.pdfinfoBin, [inputPath]);
        infoStdout = result.stdout;
      } catch {
        return { isPdf: false, pages: 0, previewPng: null };
      }

      const pages = parsePages(infoStdout);
      if (pages <= 0) {
        return { isPdf: false, pages: 0, previewPng: null };
      }

      let previewPng: Uint8Array | null = null;
      try {
        await execFile(this.pdftoppmBin, ["-png", "-f", "1", "-singlefile", inputPath, previewPrefix]);
        const pngBuf = await readFile(`${previewPrefix}.png`);
        previewPng = new Uint8Array(pngBuf.buffer, pngBuf.byteOffset, pngBuf.byteLength);
      } catch {
        previewPng = null;
      }

      return { isPdf: true, pages, previewPng };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
