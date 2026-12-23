import { THEMES, validStyle } from './styles.js';

export const EXAMPLES = ['星海蝶梦', '月落星环', '琉璃花火'];

export function blank(width, height) {
  return { version: 1, width, height, marks: [] };
}

export function example(width, height, index, theme) {
  return {
    ...blank(width, height),
    marks: [{ kind: 'example', index, theme, width, height }],
  };
}

// Store a similarity transform per mark. Editing after a resize expands the paper
// without stretching old art, duplicating large point arrays, or resampling pixels.
export function fitSheet(sheet, width, height) {
  if (width === sheet.width && height === sheet.height) return sheet;
  const ratio = Math.min(width / sheet.width, height / sheet.height);
  const dx = (width - sheet.width * ratio) / 2;
  const dy = (height - sheet.height * ratio) / 2;
  return {
    ...blank(width, height),
    marks: sheet.marks.map((mark) => ({
      ...mark,
      x: (mark.x ?? 0) * ratio + dx,
      y: (mark.y ?? 0) * ratio + dy,
      scale: (mark.scale ?? 1) * ratio,
    })),
  };
}

function hasArea(value) {
  return (
    Number.isFinite(value?.width) &&
    Number.isFinite(value.height) &&
    value.width > 0 &&
    value.height > 0
  );
}

function validMark(mark) {
  if (
    !hasArea(mark) ||
    !Number.isFinite(mark.x ?? 0) ||
    !Number.isFinite(mark.y ?? 0) ||
    !Number.isFinite(mark.scale ?? 1) ||
    (mark.scale ?? 1) <= 0
  )
    return false;
  if (mark.kind === 'example') {
    return (
      Number.isInteger(mark.index) &&
      Boolean(EXAMPLES[mark.index]) &&
      Number.isInteger(mark.theme) &&
      Boolean(THEMES[mark.theme])
    );
  }
  return (
    mark.kind === 'stroke' &&
    validStyle(mark.style) &&
    Number.isInteger(mark.seed) &&
    Array.isArray(mark.points) &&
    mark.points.length > 0 &&
    mark.points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 4 &&
        p.every(Number.isFinite) &&
        p[0] >= 0 &&
        p[0] <= mark.width &&
        p[1] >= 0 &&
        p[1] <= mark.height &&
        p[2] >= 0 &&
        p[2] <= 1 &&
        [0, 1, 2].includes(p[3]),
    )
  );
}

export function validSheet(sheet) {
  return (
    sheet?.version === 1 &&
    hasArea(sheet) &&
    Array.isArray(sheet.marks) &&
    sheet.marks.every(validMark)
  );
}
