export const BOLD_MARKER = "**";
export const STRIKETHROUGH_MARKER = "~~";

export interface MarkerToggleResult {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export function toggleMarker(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  marker: string
): MarkerToggleResult {
  const markerLength = marker.length;

  const outsideBefore = value.slice(selectionStart - markerLength, selectionStart);
  const outsideAfter = value.slice(selectionEnd, selectionEnd + markerLength);
  const wrappedOutside = outsideBefore === marker && outsideAfter === marker;

  const insideStart = value.slice(selectionStart, selectionStart + markerLength);
  const insideEnd = value.slice(selectionEnd - markerLength, selectionEnd);
  const wrappedInside =
    !wrappedOutside &&
    selectionEnd - selectionStart >= markerLength * 2 &&
    insideStart === marker &&
    insideEnd === marker;

  if (wrappedOutside) {
    const newValue =
      value.slice(0, selectionStart - markerLength) +
      value.slice(selectionStart, selectionEnd) +
      value.slice(selectionEnd + markerLength);
    return {
      value: newValue,
      selectionStart: selectionStart - markerLength,
      selectionEnd: selectionEnd - markerLength,
    };
  }

  if (wrappedInside) {
    const newValue =
      value.slice(0, selectionStart) +
      value.slice(selectionStart + markerLength, selectionEnd - markerLength) +
      value.slice(selectionEnd);
    return {
      value: newValue,
      selectionStart,
      selectionEnd: selectionEnd - markerLength * 2,
    };
  }

  const newValue =
    value.slice(0, selectionStart) +
    marker +
    value.slice(selectionStart, selectionEnd) +
    marker +
    value.slice(selectionEnd);
  return {
    value: newValue,
    selectionStart: selectionStart + markerLength,
    selectionEnd: selectionEnd + markerLength,
  };
}
