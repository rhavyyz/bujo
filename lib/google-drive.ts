const FILE_ID_PATTERNS = [/\/file\/d\/([-\w]{10,})/, /[?&]id=([-\w]{10,})/, /\/d\/([-\w]{10,})/];
const BARE_ID_PATTERN = /^[-\w]{10,}$/;

export function extractFileId(input: string): string {
  const trimmed = input.trim();
  for (const pattern of FILE_ID_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  if (BARE_ID_PATTERN.test(trimmed)) return trimmed;
  throw new Error("That doesn't look like a valid Drive link or file ID.");
}
