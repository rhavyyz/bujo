import { describe, expect, it } from "vitest";
import { BOLD_MARKER, STRIKETHROUGH_MARKER, toggleMarker } from "./text-markers";

describe("toggleMarker", () => {
  it("wraps a selection that isn't touching any marker", () => {
    const result = toggleMarker("hello world", 0, 5, BOLD_MARKER);
    expect(result.value).toBe("**hello** world");
    expect(result.selectionStart).toBe(2);
    expect(result.selectionEnd).toBe(7);
  });

  it("unwraps when the markers sit just outside the selection", () => {
    const result = toggleMarker("**hello** world", 2, 7, BOLD_MARKER);
    expect(result.value).toBe("hello world");
    expect(result.selectionStart).toBe(0);
    expect(result.selectionEnd).toBe(5);
  });

  it("unwraps when the selection's own edges are the markers", () => {
    const result = toggleMarker("**hello** world", 0, 9, BOLD_MARKER);
    expect(result.value).toBe("hello world");
    expect(result.selectionStart).toBe(0);
    expect(result.selectionEnd).toBe(5);
  });

  it("wraps and unwraps with the strikethrough marker", () => {
    const wrapped = toggleMarker("todo item", 0, 9, STRIKETHROUGH_MARKER);
    expect(wrapped.value).toBe("~~todo item~~");
    expect(wrapped.selectionStart).toBe(2);
    expect(wrapped.selectionEnd).toBe(11);

    const unwrapped = toggleMarker(wrapped.value, wrapped.selectionStart, wrapped.selectionEnd, STRIKETHROUGH_MARKER);
    expect(unwrapped.value).toBe("todo item");
    expect(unwrapped.selectionStart).toBe(0);
    expect(unwrapped.selectionEnd).toBe(9);
  });

  it("wraps a selection at the very start of the string", () => {
    const result = toggleMarker("hello", 0, 5, BOLD_MARKER);
    expect(result.value).toBe("**hello**");
    expect(result.selectionStart).toBe(2);
    expect(result.selectionEnd).toBe(7);
  });

  it("wraps a partial overlap with an existing marker as a fresh pair, not a special case", () => {
    // Selecting "bol" (indices 2-5) out of "**bold**": the "outside" check
    // fails (chars at 5-7 are "d*", not "**"), and the "inside" check fails
    // (selection is only 3 chars, shorter than markerLength * 2), so this
    // wraps a fresh pair around just "bol" rather than treating it specially.
    const result = toggleMarker("**bold**", 2, 5, BOLD_MARKER);
    expect(result.value).toBe("****bol**d**");
    expect(result.selectionStart).toBe(4);
    expect(result.selectionEnd).toBe(7);
  });
});
