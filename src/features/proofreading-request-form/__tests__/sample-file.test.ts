import { describe, expect, it } from "vitest";
import { checkSample, SAMPLE_ACCEPT, sampleContentType, withFileName } from "../lib/sample-file";

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MB = 1024 * 1024;

describe("sample file check", () => {
  it("accepts PDF and Word by the browser's type", () => {
    expect(checkSample({ name: "book.pdf", type: "application/pdf", size: MB })).toEqual({ ok: true, contentType: "application/pdf" });
    expect(checkSample({ name: "book.docx", type: WORD, size: MB })).toEqual({ ok: true, contentType: WORD });
  });

  it("falls back to the file name when the browser gives no type, as some systems do for Word", () => {
    expect(sampleContentType({ name: "Chapter 1.DOCX", type: "" })).toBe(WORD);
    expect(sampleContentType({ name: "old.doc", type: "application/octet-stream" })).toBe("application/msword");
  });

  it("refuses anything else before uploading, and files over 10 MB", () => {
    expect(checkSample({ name: "notes.txt", type: "text/plain", size: 5 })).toEqual({ ok: false, problem: "type" });
    expect(checkSample({ name: "cover.png", type: "image/png", size: 5 })).toEqual({ ok: false, problem: "type" });
    expect(checkSample({ name: "pdf", type: "", size: 5 })).toEqual({ ok: false, problem: "type" });
    expect(checkSample({ name: "book.pdf", type: "application/pdf", size: 10 * MB + 1 })).toEqual({ ok: false, problem: "size" });
  });

  it("tells the picker to offer only these extensions and types", () => {
    expect(SAMPLE_ACCEPT.split(",")).toEqual([".pdf", ".doc", ".docx", "application/pdf", "application/msword", WORD]);
  });

  it("names the file in the message", () => {
    expect(withFileName("«{name}» مو ملف PDF ولا Word", "notes.txt")).toBe("«notes.txt» مو ملف PDF ولا Word");
  });
});
