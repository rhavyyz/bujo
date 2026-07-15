import { describe, expect, it } from "vitest";
import { extractFileId } from "./google-drive";

const FAKE_ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890";

describe("extractFileId", () => {
  it("extracts the ID from a /file/d/ID/view share link", () => {
    expect(extractFileId(`https://drive.google.com/file/d/${FAKE_ID}/view?usp=sharing`)).toBe(FAKE_ID);
  });

  it("extracts the ID from an ?id= query param link", () => {
    expect(extractFileId(`https://drive.google.com/open?id=${FAKE_ID}`)).toBe(FAKE_ID);
  });

  it("extracts the ID from a /d/ID form link", () => {
    expect(extractFileId(`https://drive.google.com/d/${FAKE_ID}`)).toBe(FAKE_ID);
  });

  it("accepts a bare file ID with no URL around it", () => {
    expect(extractFileId(FAKE_ID)).toBe(FAKE_ID);
  });

  it("trims surrounding whitespace before matching", () => {
    expect(extractFileId(`  ${FAKE_ID}  `)).toBe(FAKE_ID);
  });

  it("throws on empty input", () => {
    expect(() => extractFileId("")).toThrow("That doesn't look like a valid Drive link or file ID.");
  });

  it("throws on input that isn't a Drive link or ID", () => {
    expect(() => extractFileId("not a url")).toThrow("That doesn't look like a valid Drive link or file ID.");
  });
});
