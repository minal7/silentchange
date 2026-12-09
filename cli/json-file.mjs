/** Decode JSON without silently replacing malformed UTF-8 in observed evidence.
 * A single leading UTF-8 BOM is accepted, as emitted by some text editors.
 * Callers retain the original bytes for size checks and source hashes.
 */
export function parseJsonBytes(bytes, label) {
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error(`${label} must contain valid UTF-8 JSON; malformed bytes were not replaced.`); }
  try { return JSON.parse(text); }
  catch { throw new Error(`${label} is not valid JSON.`); }
}
