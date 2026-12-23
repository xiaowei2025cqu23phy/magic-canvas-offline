import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const file = new URL('sw.js', root);
const marker = /\/\/ precache:start[\s\S]+?\/\/ precache:end/;

export async function workerSource() {
  const source = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
  if (!marker.test(source)) throw new Error('sw.js 缺少缓存清单标记');
  const files = ['index.html', 'manifest.webmanifest'];
  for (const dir of ['src', 'assets', 'mediapipe']) {
    const entries = await readdir(new URL(dir + '/', root), {
      recursive: true,
      withFileTypes: true,
    });
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const url = pathToFileURL(entry.parentPath + '/' + entry.name);
      files.push(url.href.slice(root.href.length));
    }
  }
  files.sort();
  const hash = createHash('sha256').update(source.replace(marker, ''));
  for (const name of files) {
    hash.update(name);
    // Checkouts can differ in line endings. Never normalize model/binary bytes.
    const bytes = await readFile(new URL(name, root));
    const text = /\.(?:js|css|html|webmanifest|svg|json|ts)$/.test(name);
    hash.update(text ? bytes.toString('utf8').replaceAll('\r\n', '\n') : bytes);
  }
  const revision = hash.digest('hex').slice(0, 16);
  const manifest = [
    '// precache:start',
    "const REVISION = '" + revision + "';",
    'const ASSETS = [',
    ...files.map((name) => "  '" + name + "',"),
    '];',
    '// precache:end',
  ].join('\n');
  return { source, expected: source.replace(marker, manifest), revision, files };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { expected, revision, files } = await workerSource();
  await writeFile(file, expected);
  console.info('离线清单已同步 · %d 个文件 · %s', files.length, revision);
}
