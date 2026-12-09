import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DEFAULT_CONTRACT, validateContract } from '../core/index.mjs';

export async function readContract(path) {
  if (!path) return structuredClone(DEFAULT_CONTRACT);
  const info = await stat(resolve(path));
  if (!info.isFile()) throw new Error('Contract path must be a regular file.');
  if (info.size > 2_000_000) throw new Error('Contract exceeds the 2 MB size limit.');
  const data = await readFile(resolve(path));
  if (data.byteLength > 2_000_000) throw new Error('Contract exceeds the 2 MB size limit.');
  let contract;
  try { contract = JSON.parse(data.toString('utf8')); } catch { throw new Error('Contract file is not valid JSON.'); }
  const validation = validateContract(contract);
  if (!validation.valid) throw new Error(`Invalid contract: ${validation.errors.join('; ')}`);
  return contract;
}
