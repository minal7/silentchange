import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DEFAULT_CONTRACT, validateContract } from '../core/index.mjs';
import { parseJsonBytes } from './json-file.mjs';

export async function readContract(path) {
  if (!path) return structuredClone(DEFAULT_CONTRACT);
  const info = await stat(resolve(path));
  if (!info.isFile()) throw new Error('Contract path must be a regular file.');
  if (info.size > 2_000_000) throw new Error('Contract exceeds the 2 MB size limit.');
  const data = await readFile(resolve(path));
  if (data.byteLength > 2_000_000) throw new Error('Contract exceeds the 2 MB size limit.');
  const contract = parseJsonBytes(data, 'Contract file');
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(`Invalid contract: ${validation.errors.join('; ')}`);
  return contract;
}
