// Original 24-unit line icons. Only constant paths are inserted into the DOM.
const paths = {
  pointer: 'M4.4 3.5 20 11.3 12.5 13l-3.1 7.2L4.4 3.5ZM13 13l6 7',
  hand: 'M7.4 12V5.2a1.5 1.5 0 0 1 3 0v5.3-7a1.5 1.5 0 0 1 3 0v7-5.8a1.5 1.5 0 0 1 3 0v6.5-4.4a1.5 1.5 0 0 1 3 0v7.4c0 4.5-2.7 7.3-7 7.3-2.5 0-4.2-.9-6.1-3.4L2.5 13a1.7 1.7 0 0 1 2.5-2.2l2.4 2.4V12Z',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-13.1-3a3.2 3.2 0 1 1 5.2 2.6c-1.4 1-2.1 1.5-2.1 2.4m0 3h.01',
  gallery:
    'M8 3h12q1.5 0 1.5 1.5v11Q21.5 17 20 17H8q-1.5 0-1.5-1.5v-11Q6.5 3 8 3Zm-5.5 4v12.5q0 1.5 1.5 1.5h13M7 15l4-4 3 2.5 4-5 3.5 3.7M11 7.5h.1',
  download: 'M12 3v12m-5-5 5 5 5-5M3.5 15.5v3q0 2 2 2h13q2 0 2-2v-3',
  folder: 'M3 17V5q0-1 1-1h5l2 2h8q1 0 1 1v1M3 18l2-7h17l-2 8H4q-1 0-1-1Z',
  save: 'M6 21V5q0-2 2-2h8q2 0 2 2v16l-6-4-6 4Zm6-14v6m-3-3h6',
  undo: 'M9 5 3.5 10.5 9 16m-5.5-5.5h10c4.5 0 7 2.7 7 6.5v1.5',
  redo: 'm15 5 5.5 5.5L15 16m5.5-5.5h-10c-4.5 0-7 2.7-7 6.5v1.5',
  trash:
    'M3 6.5h18M9 6V4q0-1 1-1h4q1 0 1 1v2M5.5 7l1 12q.15 2 2 2h7q1.85 0 2-2l1-12M10 10.5v6.7m4-6.7v6.7',
  pause: 'M8 5v14M16 5v14',
  play: 'm7 4 12 8-12 8V4Z',
  replay: 'M4 9a8.7 8.7 0 1 1 .8 7.2M4 4v5h5m1.5-.5 5 3.5-5 3.5v-7Z',
  sound: 'M3 9h4l5-5v16l-5-5H3V9Zm13-1a5.8 5.8 0 0 1 0 8m3-11a10.1 10.1 0 0 1 0 14',
  muted: 'M3 9h4l5-5v16l-5-5H3V9Zm13.5.5 5 5m0-5-5 5',
  expand: 'M4 9V5q0-1 1-1h4m6 0h4q1 0 1 1v4m0 6v4q0 1-1 1h-4m-6 0H5q-1 0-1-1v-4',
  shrink: 'M9 4v5H4m16 0h-5V4M9 20v-5H4m11 5v-5h5',
  mirror: 'M12 2v2m0 4v2m0 4v2m0 4v2M8 5 2 16l6 3V5Zm8 0 6 11-6 3V5Z',
  tune: 'M4 6h9m4 0h3M4 18h9m4 0h3M4 12h3m4 0h9M17 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm0 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-6-6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  shuffle:
    'M3 6h2c6.5 0 7.5 12 14 12h2m-3-3 3 3-3 3M3 18h2c2.3 0 4-1.5 5.2-3.5M14 9c1.35-2 2.8-3 5-3h2m-3-3 3 3-3 3',
  close: 'm6 6 12 12M18 6 6 18',
  plus: 'M5 12h14M12 5v14',
  camera: 'M5 6h10q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2Zm12 4 5-3v10l-5-3',
  bones:
    'M7 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm10-3a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm1 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm-13 2a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm7-8a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm-4-6 2.5 2.5m3-.1 2.5-4.7M13.5 13.5l3 3m-6-3-4 5',
  activity: 'M2 12h5l3-8 4 16 3-8h5',
  mouse: 'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0V9Zm7-3v4',
};

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

export function setIcon(element, name) {
  const old = element.querySelector('svg.icon');
  if (old) old.replaceWith(icon(name));
  else element.prepend(icon(name));
}

export function mountIcons() {
  for (const element of document.querySelectorAll('[data-icon]'))
    setIcon(element, element.dataset.icon);
}
