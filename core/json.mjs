export const MAX_OUTPUT_BYTES = 100000;
export const MAX_REPORT_BYTES = 5 * 1024 * 1024;

/** JSON transport limits count UTF-8 bytes, including keys and punctuation. */
export function jsonByteLength(value, { pretty = false } = {}) {
  return new TextEncoder().encode(JSON.stringify(value, null, pretty ? 2 : undefined)).byteLength;
}

/** Validate JSON data without invoking getters or accepting values JSON would silently drop.
 * This is data validation, not a sandbox for proxies or code that created the object.
 * Text limits count UTF-16 code units across string values and property names.
 */
export function isJsonValue(root, {
  maxDepth = 12, maxArrayLength = 1000, maxObjectKeys = 100,
  maxNodes = 200000, maxTextLength = 5 * 1024 * 1024,
} = {}) {
  let nodes = 0;
  let textLength = 0;
  const ancestors = new Set();
  function visit(value, depth) {
    if (++nodes > maxNodes || depth > maxDepth) return false;
    if (value === null || typeof value === 'boolean') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if (typeof value === 'string') {
      textLength += value.length;
      return textLength <= maxTextLength;
    }
    if (typeof value !== 'object' || ancestors.has(value)) return false;
    const array = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== null && prototype !== (array ? Array.prototype : Object.prototype)) return false;
    const keys = Reflect.ownKeys(value);
    ancestors.add(value);
    if (array) {
      const length = Object.getOwnPropertyDescriptor(value, 'length')?.value;
      if (!Number.isSafeInteger(length) || length < 0 || length > maxArrayLength || keys.length !== length + 1) return false;
      for (let index = 0; index < length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value') || !visit(descriptor.value, depth + 1)) return false;
      }
    } else {
      if (keys.length > maxObjectKeys) return false;
      for (const key of keys) {
        if (typeof key !== 'string' || ['__proto__', 'prototype', 'constructor'].includes(key)) return false;
        textLength += key.length;
        if (textLength > maxTextLength) return false;
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value') || !visit(descriptor.value, depth + 1)) return false;
      }
    }
    ancestors.delete(value);
    return true;
  }
  try { return visit(root, 0); } catch { return false; }
}
