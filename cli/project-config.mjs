import { lstat, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isJsonValue } from '../core/json.mjs';
import { isRecord } from '../core/policy.mjs';
import { normalizeStoreSetup } from '../core/store-presets.mjs';
import { parseJsonBytes } from './json-file.mjs';

async function readConfiguration(path, label) {
  const info = await stat(path);
  if (!info.isFile() || info.size > 64_000) throw new Error(`${label} must be a regular JSON file of at most 64 KB.`);
  const text = await readFile(path);
  if (text.byteLength > 64_000) throw new Error(`${label} exceeds 64 KB.`);
  const value = parseJsonBytes(text, label);
  if (!isRecord(value) || !isJsonValue(value)) throw new Error(`${label} must be a plain JSON object.`);
  return value;
}

export async function readStoreSetup(path, overrides = {}) {
  return normalizeStoreSetup({ ...(path ? await readConfiguration(resolve(path), 'Store setup') : {}), ...overrides });
}

export async function readProjectConfiguration(directory) {
  const target = resolve(directory);
  const configPath = join(target, 'silentchange.json');
  let saved = true;
  // A dangling link or a file that disappears during its read is a broken
  // saved configuration, not authorization to run a different set of inputs.
  try { await lstat(configPath); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    saved = false;
  }
  // Existing v0.2 starter folders keep working without migration only when
  // there is no saved configuration entry.
  const config = saved ? await readConfiguration(configPath, 'Project configuration')
    : { schemaVersion: 1, baseline: 'baseline.mjs', candidate: 'candidate.mjs', contract: 'contract.json', timeout: 5000 };
  if (config.schemaVersion !== 1) throw new Error('Project configuration schemaVersion must be 1.');
  for (const key of Object.keys(config)) if (!['schemaVersion', 'baseline', 'candidate', 'contract', 'timeout'].includes(key)) throw new Error(`Unknown project configuration field: ${key}.`);
  for (const field of ['baseline', 'candidate', 'contract']) {
    if (typeof config[field] !== 'string' || !config[field].trim() || /[\u0000-\u001f\u007f]/.test(config[field])) throw new Error(`Project configuration ${field} must be a nonempty file path without control characters.`);
  }
  if (config.timeout !== undefined && (!Number.isInteger(config.timeout) || config.timeout < 50 || config.timeout > 60_000)) throw new Error('Project configuration timeout must be an integer from 50 to 60000 milliseconds.');
  return {
    ...config,
    baseline: resolve(target, config.baseline), candidate: resolve(target, config.candidate), contract: resolve(target, config.contract),
    timeout: config.timeout ?? 5000, configPath: saved ? configPath : null,
  };
}
