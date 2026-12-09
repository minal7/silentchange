import type { StoreSetupInput } from '../core/store-presets.mjs';
export type StorePlatform = 'custom' | 'shopify' | 'woocommerce' | 'other';
export const STORE_PLATFORMS: ReadonlyArray<{ id: StorePlatform; label: string; guidance: string }>;
export function storeSetupConfig(value: StoreSetupInput): StoreSetupInput;
export function storeSetupPrompt(value: StoreSetupInput, platformId: StorePlatform, instructions: string): string;
