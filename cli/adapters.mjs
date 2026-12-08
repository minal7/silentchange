import { fork } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const workerPath = fileURLToPath(new URL('./adapter-worker.mjs', import.meta.url));

export async function resolveAdapter(filePath) {
  const absolute = resolve(filePath);
  const info = await stat(absolute).catch(() => null);
  if (!info?.isFile()) throw new Error(`Adapter does not exist or is not a file: ${filePath}`);
  return absolute;
}

/** Every scenario uses a fresh child process. This is NOT an untrusted-code sandbox. */
export function createLocalEvaluator(adapterPath, timeoutMs = 5000) {
  return (input) => new Promise((resolveResult, reject) => {
    const detached = process.platform !== 'win32';
    const child = fork(workerPath, [], { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], serialization: 'json', detached });
    let settled = false;
    let outputBytes = 0;
    const settle = (error, output) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.removeAllListeners('message');
      // On POSIX, stop the worker's process group so ordinary subprocesses do
      // not survive a scenario timeout. This remains trusted-code execution.
      if (detached && child.pid) {
        try { process.kill(-child.pid, 'SIGKILL'); }
        catch (failure) { if (failure.code !== 'ESRCH' && !child.killed) child.kill('SIGKILL'); }
      } else if (!child.killed) child.kill('SIGKILL');
      if (error) reject(error); else resolveResult(output);
    };
    const timer = setTimeout(() => settle(new Error(`Adapter exceeded the ${timeoutMs} ms scenario timeout.`)), timeoutMs);
    for (const stream of [child.stdout, child.stderr]) {
      stream?.on('data', (data) => {
        outputBytes += data.length;
        if (outputBytes > 256_000) settle(new Error('Adapter exceeded the 256 KB console-output limit.'));
      });
    }
    child.on('message', (message) => {
      if (message?.type === 'result') settle(null, message.output);
      else if (message?.type === 'error') settle(new Error(`Adapter error: ${message.message}`));
      else settle(new Error('Adapter worker returned an invalid message.'));
    });
    child.on('error', (error) => settle(error));
    child.on('exit', (code, signal) => {
      if (!settled) settle(new Error(`Adapter exited before returning a result (${signal ?? `exit ${code}`}).`));
    });
    child.send({ adapterPath, input }, (error) => { if (error) settle(error); });
  });
}
