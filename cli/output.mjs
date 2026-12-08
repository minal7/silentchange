import { lstat, realpath, mkdir, writeFile, link, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

async function existingStat(path, follow = false) {
  try { return await (follow ? stat(path) : lstat(path)); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

export async function validateOutputTarget(path, { force = false, protectedPaths = [] } = {}) {
  const target = resolve(path);
  const info = await existingStat(target);
  if (info?.isSymbolicLink()) throw new Error('The output path must not be a symbolic link.');
  if (info && !info.isFile()) throw new Error('The output path must be a regular file.');
  for (const input of protectedPaths) {
    const inputPath = await realpath(resolve(input));
    const inputInfo = await existingStat(inputPath, true);
    if (target === inputPath || (info && inputInfo && info.dev === inputInfo.dev && info.ino === inputInfo.ino)) {
      throw new Error('The output path would replace a comparison input. Choose a separate report file.');
    }
  }
  if (info && !force) throw new Error(`Output already exists: ${target}. Choose another file or use --force.`);
  return target;
}

/** Publish a complete file atomically; failures preserve any existing report. */
export async function writeReport(path, contents, options = {}) {
  const target = await validateOutputTarget(path, options);
  await mkdir(dirname(target), { recursive: true });
  const temporary = join(dirname(target), `.silentchange-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, contents, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
    if (options.force) await rename(temporary, target);
    else {
      try { await link(temporary, target); }
      catch (error) {
        if (error.code === 'EEXIST') throw new Error(`Output already exists: ${target}. Choose another file or use --force.`);
        throw error;
      }
    }
  } finally { await rm(temporary, { force: true }); }
  return target;
}
