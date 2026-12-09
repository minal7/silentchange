export const MAX_OUTPUT_BYTES: 100000;
export const MAX_REPORT_BYTES: number;
export function jsonByteLength(value: unknown, options?: { pretty?: boolean }): number;
export function isJsonValue(value: unknown, options?: {
  maxDepth?: number;
  maxArrayLength?: number;
  maxObjectKeys?: number;
  maxNodes?: number;
  maxTextLength?: number;
}): boolean;
