export const BRUSHES = [
  { name: '星光', id: 'stardust' },
  { name: '花语', id: 'bloom' },
  { name: '霓虹', id: 'neon' },
  { name: '丝带', id: 'silk' },
  { name: '星链', id: 'orbit' },
];

export const THEMES = [
  { name: '极光星云', colors: ['#50efff', '#508aff', '#a176ff', '#e885ff', '#ffbaeb'] },
  { name: '冰霜凤凰', colors: ['#adfff8', '#3dffff', '#28caff', '#4d75ff', '#adaeff'] },
  { name: '蔷薇月影', colors: ['#ffaece', '#ff608a', '#ff479d', '#e65eff', '#ffcef6'] },
  { name: '琥珀流光', colors: ['#fff8bb', '#ffcf56', '#ff9642', '#ff5536', '#ffe29b'] },
  { name: '翡翠梦境', colors: ['#d4ff94', '#60fb9b', '#26e5b8', '#20bad7', '#b0faff'] },
  { name: '暮色鸢尾', colors: ['#ffbd8d', '#ff8eab', '#eb7ee9', '#946cff', '#abcaff'] },
];

export const DEFAULTS = Object.freeze({
  brush: 0,
  theme: 0,
  size: 32,
  density: 70,
  symmetry: 1,
});

export function validStyle(style) {
  return (
    style &&
    Number.isInteger(style.brush) &&
    Boolean(BRUSHES[style.brush]) &&
    Number.isInteger(style.theme) &&
    Boolean(THEMES[style.theme]) &&
    Number.isFinite(style.size) &&
    style.size >= 6 &&
    style.size <= 80 &&
    Number.isFinite(style.density) &&
    style.density >= 10 &&
    style.density <= 100 &&
    [1, 2, 6].includes(style.symmetry)
  );
}

export function randomTheme(current, random = Math.random) {
  // Pick from the other N-1 colors directly, even for a constant random source.
  const next = Math.floor(random() * (THEMES.length - 1));
  return next >= current ? next + 1 : next;
}
