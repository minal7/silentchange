export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type Category = 'shipping' | 'returns' | 'discounts' | 'custom';
export type Severity = 'high' | 'medium' | 'low';
export type ResultStatus = 'pass' | 'regression' | 'baseline-drift' | 'fixed' | 'error';

export interface Policy {
  freeShippingThresholdCents: number;
  shippingFeeCents: number;
  shippingThresholdInclusive: boolean;
  freeShippingBasis: 'subtotal' | 'discounted';
  returnWindowDays: number;
  returnWindowInclusive: boolean;
  restockingFeeBps: number;
  couponDiscountBps: number;
  maxCouponDiscountCents: number;
  allowCouponStacking: boolean;
}

export type StoreInput =
  | { kind: 'cart'; subtotalCents: number; couponCount?: number; context?: Record<string, JsonValue> }
  | { kind: 'return'; orderTotalCents: number; daysSinceDelivery: number; context?: Record<string, JsonValue> }
  | { kind: 'custom'; data: Record<string, JsonValue> };

export interface Rule {
  id: string;
  title: string;
  description: string;
  category: Category;
  severity: Severity;
}

export interface Scenario {
  id: string;
  ruleId: string;
  name: string;
  description: string;
  input: StoreInput;
  expected: Record<string, JsonValue>;
  displayKey: string;
}

export interface Contract {
  id: string;
  name: string;
  version: number;
  description: string;
  /** ISO 4217 currency; omitted historical contracts use USD. Monetary fields contain integer minor units. */
  currency?: string;
  policy: Policy;
  rules: Rule[];
  scenarios: Scenario[];
}

export interface Fixture {
  id: string;
  name: string;
  description: string;
  request: string;
  baselineLabel: string;
  candidateLabel: string;
  baselinePolicy: Policy;
  candidatePolicy: Policy;
  accent: 'danger' | 'success' | 'warning';
  sourcePath: string;
}

export interface PolicyChange {
  field: keyof Policy;
  before: string | number | boolean;
  after: string | number | boolean;
  sourcePath: string;
  beforeCode: string;
  afterCode: string;
}

export interface Mismatch {
  field: string;
  expected: JsonValue;
  actual: JsonValue | undefined;
}

export interface ScenarioResult {
  id: string;
  ruleId: string;
  name: string;
  description: string;
  category: Category;
  severity: Severity;
  input: StoreInput;
  expected: Record<string, JsonValue>;
  displayKey: string;
  baseline: Record<string, JsonValue> | null;
  candidate: Record<string, JsonValue> | null;
  status: ResultStatus;
  baselinePassed: boolean;
  candidatePassed: boolean;
  changed: boolean;
  evidence: {
    baselineMismatches: Mismatch[];
    candidateMismatches: Mismatch[];
    policyChanges: PolicyChange[];
  };
  errors?: { baseline?: string; candidate?: string };
}

export interface Summary {
  total: number;
  passed: number;
  regressions: number;
  baselineDrift: number;
  fixed: number;
  errors: number;
  changed: number;
  rulesAffected: number;
}

export interface ComparisonReport {
  schemaVersion: 1;
  engineVersion: string;
  id: string;
  createdAt: string;
  title: string;
  fixtureId: string | null;
  provenance: {
    kind: 'controlled-fixture' | 'local-adapter' | 'json-snapshot';
    description: string;
    request?: string;
    [key: string]: JsonValue | undefined;
  };
  contract: Contract;
  contractHash: string;
  baseline: { label: string; policy: Policy | null };
  candidate: { label: string; policy: Policy | null };
  results: ScenarioResult[];
  summary: Summary;
  durationMs: number;
}

export interface ValidationResult { valid: boolean; errors: string[] }

export interface Adapter {
  label: string;
  policy?: Policy;
  evaluate: (input: StoreInput) => Record<string, JsonValue> | Promise<Record<string, JsonValue>>;
}
