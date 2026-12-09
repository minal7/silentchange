import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { canonicalJson, validateInput } from '../core/index.mjs';
import { isRecord } from '../core/policy.mjs';
import { isJsonValue, jsonByteLength, MAX_OUTPUT_BYTES, MAX_REPORT_BYTES } from '../core/json.mjs';

/** Read outputs previously observed by another tool; no adapter code is executed. */
export async function readSnapshot(path) {
  const absolute = resolve(path);
  const info = await stat(absolute);
  if (!info.isFile()) throw new Error('Snapshot path must be a regular file.');
  if (info.size > MAX_REPORT_BYTES) throw new Error('Snapshot exceeds the 5 MB size limit.');
  const data = await readFile(absolute);
  if (data.byteLength > MAX_REPORT_BYTES) throw new Error('Snapshot exceeds the 5 MB size limit.');
  let snapshot;
  try { snapshot = JSON.parse(data.toString('utf8')); } catch { throw new Error('Snapshot file is not valid JSON.'); }
  if (!isRecord(snapshot) || !isJsonValue(snapshot, { maxDepth: 16 }) || snapshot.schemaVersion !== 1
    || Object.keys(snapshot).some(key => !['schemaVersion', 'observations'].includes(key))
    || !Array.isArray(snapshot.observations) || !snapshot.observations.length || snapshot.observations.length > 1000) {
    throw new Error('Snapshot must contain schemaVersion: 1 and 1–1000 observations.');
  }
  const outputs = new Map();
  for (const [index, observation] of snapshot.observations.entries()) {
    if (!isRecord(observation) || Object.keys(observation).some(key => !['input', 'output'].includes(key))
      || !Object.hasOwn(observation, 'input') || !Object.hasOwn(observation, 'output')) {
      throw new Error(`Snapshot observation ${index + 1} must contain only input and output.`);
    }
    try { validateInput(observation.input); } catch (error) { throw new Error(`Snapshot observation ${index + 1}: ${error.message}`); }
    if (!isRecord(observation.output) || !isJsonValue(observation.output) || jsonByteLength(observation.output) > MAX_OUTPUT_BYTES) {
      throw new Error(`Snapshot observation ${index + 1} output must be a plain JSON object of at most 100 KB.`);
    }
    const key = canonicalJson(observation.input);
    if (outputs.has(key)) throw new Error(`Snapshot observation ${index + 1} duplicates an input. Record one full output per unique input.`);
    outputs.set(key, structuredClone(observation.output));
  }
  return {
    count: outputs.size,
    sha256: createHash('sha256').update(data).digest('hex'),
    evaluate(input) {
      const key = canonicalJson(input);
      if (!outputs.has(key)) throw new Error('Snapshot has no observation for this exact input. Capture the missing scenario; expected values are never substituted.');
      return structuredClone(outputs.get(key));
    },
  };
}
