/**
 * Extracts plain text from an uploaded resume (PDF or DOCX) or pasted text.
 * Only the text is kept — the original file is never stored.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_RESUME_CHARS = 20000;
const MIN_RESUME_CHARS = 200;

export class ResumeParseError extends Error {}

type Kind = "pdf" | "docx";

/** Decide the format from magic bytes (not the client-supplied MIME type or name). */
function sniff(bytes: Uint8Array): Kind | null {
  // %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "pdf";
  // PK\x03\x04 — a zip container; DOCX is a zip (mammoth rejects non-DOCX zips)
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return "docx";
  return null;
}

/** Normalise whitespace while keeping line structure (the rule matcher works per line). */
export function cleanResumeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/[ ]{2,}/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_RESUME_CHARS);
}

function ensureEnoughText(text: string): string {
  if (text.length < MIN_RESUME_CHARS) {
    throw new ResumeParseError(
      "We couldn't read enough text from that file (it may be a scanned image). Please paste your resume text instead."
    );
  }
  return text;
}

export async function parseResumeFile(bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength === 0) throw new ResumeParseError("That file is empty.");
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new ResumeParseError("That file is over 5 MB.");

  const kind = sniff(bytes);
  if (!kind) throw new ResumeParseError("Please upload a PDF or Word (.docx) file, or paste your resume text.");

  let raw: string;
  try {
    if (kind === "pdf") {
      const { extractText, getDocumentProxy } = await import("unpdf");
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: true });
      raw = text;
    } else {
      const mammoth = (await import("mammoth")).default;
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      raw = value;
    }
  } catch {
    throw new ResumeParseError("We couldn't read that file. Try another format, or paste your resume text.");
  }

  return ensureEnoughText(cleanResumeText(raw));
}

export function parseResumePaste(text: string): string {
  return ensureEnoughText(cleanResumeText(text));
}
