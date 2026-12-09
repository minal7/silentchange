import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFile, lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

async function fixture() {
  const temporary = await mkdtemp(join(tmpdir(), 'silentchange-package-'));
  const root = join(temporary, 'source');
  // Small, valid release inputs keep this a filesystem regression test; it
  // does not need a build, an existing archive, or a working Git checkout.
  const files = [
    '.gitignore', 'AGENTS.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'LICENSE',
    'README.md', 'SECURITY.md', 'action.yml', 'index.html', 'package.json',
    'package-lock.json', 'tsconfig.json', 'vite.config.mjs',
    'public/favicon.svg', 'public/social-preview.png',
    'docs/media/silentchange-demo.gif', 'docs/media/silentchange-demo.mp4',
    'docs/media/demo-poster.jpg', 'docs/media/social-preview.png',
    'docs/media/silentchange-launch.mp4', 'docs/media/silentchange-launch.gif',
    'docs/media/launch-poster.jpg',
  ];
  for (const path of files) {
    await mkdir(dirname(join(root, path)), { recursive: true });
    await writeFile(join(root, path), `Fixture for ${path}\n`);
  }
  for (const path of ['.github', 'src', 'core', 'cli', 'examples', 'tests', 'scripts']) {
    await mkdir(join(root, path), { recursive: true });
  }
  await copyFile(new URL('../scripts/package-source.mjs', import.meta.url), join(root, 'scripts/package-source.mjs'));
  return { temporary, root, output: join(root, 'public/downloads/silentchange-source.zip') };
}

function pack(root) {
  return spawnSync(process.execPath, ['scripts/package-source.mjs'], { cwd: root, encoding: 'utf8', timeout: 15_000 });
}

test('source packaging refuses a redirected output directory and preserves unrelated archives', async () => {
  const { temporary, root, output } = await fixture();
  try {
    const successful = pack(root);
    assert.equal(successful.status, 0, successful.stderr);
    assert.equal((await readFile(output)).subarray(0, 4).toString('hex'), '504b0304');
    await rm(dirname(output), { recursive: true });
    const outside = join(temporary, 'outside');
    await mkdir(outside);
    const outsideArchive = join(outside, 'silentchange-source.zip');
    await writeFile(outsideArchive, 'preserve this unrelated archive');
    await symlink(outside, dirname(output), 'dir');
    const rejected = pack(root);
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.match(rejected.stderr, /symbolic link in its output path/i);
    assert.equal(await readFile(outsideArchive, 'utf8'), 'preserve this unrelated archive');
    assert.ok((await lstat(dirname(output))).isSymbolicLink());
  } finally { await rm(temporary, { recursive: true, force: true }); }
});

test('source packaging preserves an existing archive symlink instead of replacing it', async () => {
  const { temporary, root, output } = await fixture();
  try {
    await mkdir(dirname(output));
    const original = join(temporary, 'original.zip');
    await writeFile(original, 'original archive');
    await symlink(original, output);
    const rejected = pack(root);
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.match(rejected.stderr, /symbolic link in its output path/i);
    assert.equal(await readFile(original, 'utf8'), 'original archive');
    assert.ok((await lstat(output)).isSymbolicLink());
  } finally { await rm(temporary, { recursive: true, force: true }); }
});
