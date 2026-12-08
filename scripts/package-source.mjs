#!/usr/bin/env node
/** Build a reproducible source ZIP using only Node.js built-ins. */
import { lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'public/downloads/silentchange-source.zip');

// New top-level files and directories must be deliberately added here. In
// particular, no workspace metadata or generated output is copied wholesale.
const files = [
  '.gitignore',
  'CONTRIBUTING.md',
  'LICENSE',
  'README.md',
  'action.yml',
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.mjs',
  'public/favicon.svg',
];
const trees = {
  '.github': ['.yml', '.yaml', '.md'],
  src: ['.ts', '.tsx', '.mts', '.mjs', '.js', '.jsx', '.css', '.svg'],
  core: ['.mjs', '.mts', '.ts', '.json'],
  cli: ['.mjs'],
  examples: ['.mjs', '.json', '.md'],
  tests: ['.mjs', '.js', '.ts'],
  scripts: ['.mjs'],
  docs: ['.md', '.png', '.svg', '.webp', '.jpg', '.jpeg'],
};
const excludedNames = new Set([
  'node_modules', 'dist', 'build', 'coverage', 'reports', 'downloads',
  'secrets', 'credentials', 'env', 'private',
]);
const excludedFile = /^(?:secrets?|credentials?|env)(?:[.-]|$)|\.(?:pem|key|p12|pfx|keystore)$/i;
const maxFileBytes = 10 * 1024 * 1024;
const maxTotalBytes = 100 * 1024 * 1024;

async function sourceStat(relative) {
  let path = root;
  let stat;
  for (const segment of relative.split('/')) {
    path = join(path, segment);
    stat = await lstat(path);
    if (stat.isSymbolicLink()) throw new Error(`Source archive refuses symlink: ${relative}`);
  }
  return stat;
}

async function collect(directory, extensions) {
  if (!(await sourceStat(directory)).isDirectory()) throw new Error(`Expected a source directory: ${directory}`);
  for (const entry of await readdir(join(root, directory), { withFileTypes: true })) {
    if (entry.name.startsWith('.') || excludedNames.has(entry.name.toLowerCase()) || excludedFile.test(entry.name)) continue;
    const relative = `${directory}/${entry.name}`;
    if (entry.isSymbolicLink()) throw new Error(`Source archive refuses symlink: ${relative}`);
    if (entry.isDirectory()) await collect(relative, extensions);
    else if (entry.isFile() && extensions.includes(extname(entry.name))) files.push(relative);
  }
}

// CRC-32 and the standard ZIP records keep this script portable without Python,
// a system zip command, or a packaging dependency. ZIP64 is intentionally omitted.
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function createArchive() {
  for (const path of ['CHANGELOG.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'SUPPORT.md']) {
    try { await sourceStat(path); files.push(path); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  for (const [directory, extensions] of Object.entries(trees)) await collect(directory, extensions);
  files.sort();
  if (files.length > 0xffff) throw new Error('Source archive exceeds ZIP entry limit.');

  const localRecords = [];
  const centralRecords = [];
  let offset = 0;
  let totalBytes = 0;
  for (const relative of files) {
    const path = join(root, relative);
    const stat = await sourceStat(relative);
    if (!stat.isFile()) throw new Error(`Expected a regular source file: ${relative}`);
    if (stat.size > maxFileBytes) throw new Error(`Source file exceeds 10 MiB: ${relative}`);
    const data = await readFile(path);
    totalBytes += data.length;
    if (totalBytes > maxTotalBytes) throw new Error('Source archive exceeds 100 MiB of input.');

    const name = Buffer.from(`silentchange/${relative}`, 'utf8');
    if (name.length > 0xffff) throw new Error(`Source path is too long: ${relative}`);
    const compressed = deflateRawSync(data, { level: 9 });
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // ZIP 2.0
    local.writeUInt16LE(0x0800, 6); // UTF-8 filenames
    local.writeUInt16LE(8, 8); // DEFLATE
    local.writeUInt16LE(33, 12); // Fixed 1980-01-01, 00:00:00
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4); // Unix file attributes
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(33, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    const executable = relative === 'cli/silentchange.mjs' || relative === 'scripts/package-source.mjs';
    central.writeUInt32LE(((executable ? 0o100755 : 0o100644) << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    localRecords.push(local, name, compressed);
    centralRecords.push(central, name);
    offset += local.length + name.length + compressed.length;
  }

  const central = Buffer.concat(centralRecords);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localRecords, central, end]);
}

let temporary;
try {
  const archive = await createArchive();
  await mkdir(dirname(output), { recursive: true });
  temporary = `${output}.${process.pid}.tmp`;
  await writeFile(temporary, archive, { flag: 'wx', mode: 0o644 });
  await rename(temporary, output);
  temporary = undefined;
  console.log(`Packaged ${files.length} files (${(archive.length / 1024).toFixed(1)} KiB): public/downloads/silentchange-source.zip`);
} catch (error) {
  if (temporary) await rm(temporary, { force: true }).catch(() => {});
  console.error(`Source packaging failed: ${error.message}`);
  process.exitCode = 1;
}
