import { pathToFileURL } from 'node:url';
import { isJsonValue, MAX_OUTPUT_BYTES } from '../core/json.mjs';

// This is process isolation for timeout enforcement, not a security sandbox.
// Adapters must be trusted local code and run with the caller's OS permissions.
process.once('message', async ({ adapterPath, input }) => {
  try {
    const adapter = await import(pathToFileURL(adapterPath).href);
    if (typeof adapter.evaluate !== 'function') throw new Error('Adapter must export an evaluate(input) function.');
    const output = await adapter.evaluate(input);
    if (output === undefined) throw new Error('Adapter returned undefined; return a JSON object.');
    if (output === null || typeof output !== 'object' || Array.isArray(output)) throw new Error('Adapter must return a JSON object.');
    if (!isJsonValue(output)) throw new Error('Adapter results must contain only finite, plain JSON values; accessors, sparse arrays, and unsupported properties are not allowed.');
    const serialized = JSON.stringify(output);
    if (serialized === undefined || Buffer.byteLength(serialized, 'utf8') > MAX_OUTPUT_BYTES) throw new Error('Adapter result is not JSON-serializable or exceeds 100 KB.');
    process.send({ type: 'result', output: JSON.parse(serialized) }, () => process.disconnect());
  } catch (error) {
    process.send({ type: 'error', message: String(error?.message ?? error).slice(0, 2000) }, () => process.disconnect());
  }
});
