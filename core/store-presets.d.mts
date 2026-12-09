import type { Contract, Policy } from './types.js';
export type StorePreset = 'retail' | 'digital' | 'subscription' | 'custom';
export type StoreMode = 'adapter' | 'snapshot';
export interface StoreSetupInput {
  schemaVersion?: 1;
  storeName?: string;
  preset?: StorePreset;
  currency?: string;
  mode?: StoreMode;
  policy?: Partial<Policy>;
}
export interface StoreSetup extends Required<Omit<StoreSetupInput, 'policy'>> { policy: Policy }
export const STORE_PRESETS: ReadonlyArray<{ id: StorePreset; name: string; description: string; boundary: string }>;
export function normalizeStoreSetup(value?: unknown): StoreSetup;
export function createStoreContract(value?: StoreSetupInput): Contract;
