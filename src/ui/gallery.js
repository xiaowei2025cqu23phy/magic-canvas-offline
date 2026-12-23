import { EXAMPLES, example, validSheet } from '../engine/sheet.js';
import { thumbnail } from '../engine/render.js';
import { downloadProject, readProject } from '../files.js';
import { icon } from './icons.js';

const byId = (id) => document.getElementById(id);
const dateFormat = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function button(label, action) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.onclick = action;
  return element;
}

function card(name, preview, open) {
  const control = button('', open);
  control.className = 'art-card';
  const image = document.createElement('img');
  image.alt = '';
  image.src = preview;
  const label = document.createElement('span');
  label.textContent = name;
  control.append(image, label);
  return control;
}

export function galleryUI({ studio, library, showDialog, notify }) {
  const dialog = byId('gallery-dialog');
  const collection = byId('collection');
  const message = byId('gallery-message');
  const name = byId('art-name');
  const submit = byId('save-copy');
  const moreArt = byId('more-art');
  const chooseFile = byId('project-file');
  const download = byId('download-project');
  let saving = false;
  let request = 0;
  let selection = 0;
  dialog.addEventListener('close', () => {
    request++;
    selection++;
  });

  function load(sheet) {
    if (!validSheet(sheet)) {
      message.textContent = '无法读取这幅作品，当前画布已保留。';
      return;
    }
    studio.replace(sheet);
    dialog.close();
    notify('已打开作品，可撤销');
  }

  function askRemove(item, entry) {
    const prompt = document.createElement('div');
    prompt.className = 'confirm-remove';
    const warning = document.createElement('p');
    warning.textContent = '删除这份收藏？';
    const cancel = button('取消', () => {
      prompt.remove();
      for (const child of item.children) child.inert = false;
      item.lastElementChild.focus();
    });
    const confirm = button('删除', async () => {
      confirm.disabled = true;
      try {
        await library.remove(entry.id);
        await refresh();
        dialog.querySelector('[data-close]').focus();
        message.textContent = '已从作品库删除，画布不受影响。';
      } catch {
        confirm.disabled = false;
        message.textContent = '删除失败，请检查浏览器存储设置。';
      }
    });
    confirm.className = 'danger';
    prompt.append(warning, cancel, confirm);
    for (const child of item.children) child.inert = true;
    item.append(prompt);
    cancel.focus();
  }

  // Discard a delayed read if another artwork was selected or the dialog was closed.
  async function selectArt(read, failure) {
    const current = ++selection;
    message.textContent = '正在读取作品…';
    try {
      const sheet = await read();
      if (dialog.open && current === selection) load(sheet);
    } catch (error) {
      if (!dialog.open || current !== selection) return;
      message.textContent =
        error instanceof RangeError ? '工程过大或笔迹过于复杂，当前画布已保留。' : failure;
    }
  }

  byId('open-project').onclick = () => chooseFile.click();
  chooseFile.onchange = () => {
    const file = chooseFile.files[0];
    if (!file) return;
    chooseFile.value = '';
    selectArt(() => readProject(file), '请打开有效的 .magic.json 工程文件，当前画布已保留。');
  };
  download.onclick = () => {
    try {
      downloadProject(studio.sheet);
      message.textContent = '工程已生成，可在其他设备的作品库中打开。';
    } catch {
      message.textContent = '工程过大或无法生成，请保存到作品库或导出 PNG。';
    }
  };

  async function refresh(before) {
    const current = ++request;
    const placeholder = document.createElement('p');
    placeholder.textContent = '正在读取作品…';
    moreArt.hidden = true;
    if (!before) collection.replaceChildren();
    collection.append(placeholder);
    try {
      const { items, more } = await library.list(before);
      if (current !== request) return;
      placeholder.remove();
      if (!items.length) {
        if (before) return;
        placeholder.textContent = '保存第一幅作品，就可以随时回来继续画。';
        collection.append(placeholder);
        return;
      }
      const cards = items.map((entry) => {
        const item = document.createElement('div');
        item.className = 'art-item';
        const remove = button('', () => askRemove(item, entry));
        remove.className = 'square danger';
        remove.setAttribute('aria-label', '删除 ' + entry.name);
        remove.append(icon('trash'));
        item.append(
          card(entry.name, entry.preview, () =>
            selectArt(() => library.get(entry.id), '无法读取作品，请重新打开作品库。'),
          ),
          remove,
        );
        return item;
      });
      collection.append(...cards);
      if (before) cards[0].firstElementChild.focus();
      moreArt.hidden = !more;
      moreArt.onclick = () => refresh(items.at(-1).id);
    } catch {
      placeholder.textContent = '作品库不可用，仍可下载工程或导出 PNG。';
    }
  }

  async function save(customName = '') {
    studio.finish();
    if (saving) return;
    if (!studio.hasArt) return notify('先画一笔，再保存到作品库');
    saving = true;
    submit.disabled = true;
    let status;
    try {
      const sheet = studio.sheet;
      const title = customName.trim() || '星图 · ' + dateFormat.format(new Date());
      await library.save(sheet, thumbnail(sheet), title);
      status = '已保存到作品库';
      if (dialog.open) {
        name.value = '';
        await refresh();
      }
    } catch {
      status = '未能保存，请下载工程或导出 PNG';
    } finally {
      saving = false;
      submit.disabled = false;
    }
    if (dialog.open) message.textContent = status;
    else notify(status);
  }

  byId('save-form').onsubmit = (event) => {
    event.preventDefault();
    save(name.value);
  };
  byId('gallery').onclick = () => {
    showDialog(dialog);
    submit.disabled = saving || !studio.hasArt;
    download.disabled = !studio.hasArt;
    message.textContent = '';
    refresh();
    const examples = byId('examples');
    if (!examples.children.length) {
      EXAMPLES.forEach((label, index) => {
        const theme = [0, 1, 5][index];
        const preview = thumbnail(example(1190, 744, index, theme));
        examples.append(
          card(label, preview, () => load(example(studio.width, studio.height, index, theme))),
        );
      });
    }
  };
  return () => save();
}
