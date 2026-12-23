import { clamp } from '../engine/light.js';

const shortcuts = [
  ['移动光标', '↑ ↓ ← →'],
  ['加速移动', 'Shift 方向键'],
  ['落笔 / 抬笔', 'Enter'],
  ['撤销', 'Ctrl Z'],
  ['重做', 'Ctrl Shift Z'],
  ['清空画布', 'Delete'],
  ['保存到作品库', 'Ctrl S'],
  ['回放笔迹', 'R'],
  ['导出 PNG', 'E'],
  ['选画笔 / 下一支', '1–5 B'],
  ['随机主题', 'T'],
  ['切换对称', 'M'],
  ['手势 / 触控', 'G'],
  ['暂停 / 继续', 'Space P'],
  ['专注模式', 'F'],
  ['帮助与快捷键', '?'],
  ['关闭面板 / 退出专注', 'Esc'],
];

function showShortcuts(list) {
  for (const [name, keys] of shortcuts) {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = name;
    for (const key of keys.split(' ')) {
      const kbd = document.createElement('kbd');
      kbd.textContent = key;
      definition.append(kbd);
    }
    row.append(term, definition);
    list.append(row);
  }
}

const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function setupKeyboard(studio, actions) {
  const canvas = studio.canvas;
  function startCursor() {
    canvas.classList.remove('pointer-focus');
    studio.cursor ??= { x: studio.width / 2, y: studio.height / 2 };
    return studio.cursor;
  }
  function draw(event) {
    if (studio.paused) return;
    const cursor = startCursor();
    if (event.key === 'Enter') {
      if (studio.active.has('key')) studio.end('key');
      else studio.begin('key', cursor.x, cursor.y);
      return;
    }
    const [dx, dy] = arrows[event.key];
    const step = event.shiftKey ? 32 : 8;
    cursor.x = clamp(cursor.x + dx * step, 0, studio.width);
    cursor.y = clamp(cursor.y + dy * step, 0, studio.height);
    studio.move('key', cursor.x, cursor.y);
  }

  showShortcuts(document.getElementById('shortcuts'));
  canvas.addEventListener('focus', () => {
    if (canvas.matches(':focus-visible:not(.pointer-focus)')) startCursor();
  });
  canvas.addEventListener('blur', () => {
    canvas.classList.remove('pointer-focus');
    studio.cursor = null;
    studio.end('key');
  });
  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.defaultPrevented || event.altKey) return;
    const key = event.key.toLowerCase();
    const dialog = document.querySelector('dialog[open]');
    if (dialog) {
      if (dialog.id === 'help-dialog' && key === '?') {
        event.preventDefault();
        if (!event.repeat) dialog.close();
      }
      return;
    }
    const target = event.target;
    const modified = event.metaKey || event.ctrlKey;
    if (!modified && target === canvas && (Object.hasOwn(arrows, event.key) || key === 'enter')) {
      event.preventDefault();
      if (!event.repeat || key !== 'enter') draw(event);
      return;
    }
    if (target.isContentEditable || target.matches('textarea,select,input:not([type=range])'))
      return;
    if (key === ' ' && target.matches('button,input')) return;
    const command = modified
      ? { z: event.shiftKey ? 'redo' : 'undo', y: 'redo', s: 'save', e: 'export' }[key]
      : {
          delete: 'clear',
          ' ': 'pause',
          p: 'pause',
          e: 'export',
          b: 'brush',
          t: 'shuffle',
          m: 'mirror',
          g: 'camera',
          r: 'replay',
          f: 'focus',
          '?': 'help',
          escape: 'escape',
        }[key];
    const brush = !modified && /^[1-5]$/.test(key);
    if (!command && !brush) return;
    event.preventDefault();
    if (event.repeat) return;
    if (brush) actions.brush(Number(key) - 1);
    else actions[command]();
  });
}
