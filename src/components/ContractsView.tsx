import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileCheck2,
  Info,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import type { Category, Contract, Policy } from '../../core/types';
import {
  createContract,
  validateContract,
  validatePolicy,
  currencyMinorUnits,
} from '../../core/index.mjs';
import { downloadFile, humanKey, readableValue } from '../lib';
import { parseDecimalUnits } from '../amount-input.mjs';
export { parseDecimalUnits } from '../amount-input.mjs';
import { CategoryIcon } from './UI';
import './workspace-views.css';

export type PolicyDraft = {
  freeShippingThresholdCents: string;
  shippingFeeCents: string;
  shippingThresholdInclusive: boolean;
  freeShippingBasis: 'subtotal' | 'discounted';
  returnWindowDays: string;
  returnWindowInclusive: boolean;
  restockingFeeBps: string;
  couponDiscountBps: string;
  maxCouponDiscountCents: string;
  allowCouponStacking: boolean;
};
export type PolicyErrors = Partial<Record<keyof Policy, string>>;

export function policiesEqual(first: Policy, second: Policy): boolean {
  return (Object.keys(first) as Array<keyof Policy>).every(
    (key) => first[key] === second[key]
  );
}

export function policyToDraft(policy: Policy, currency = 'USD'): PolicyDraft {
  const digits = currencyMinorUnits(currency);
  const scale = 10 ** digits;
  return {
    ...policy,
    freeShippingThresholdCents: (
      policy.freeShippingThresholdCents / scale
    ).toFixed(digits),
    shippingFeeCents: (policy.shippingFeeCents / scale).toFixed(digits),
    returnWindowDays: String(policy.returnWindowDays),
    restockingFeeBps: (policy.restockingFeeBps / 100).toFixed(2),
    couponDiscountBps: (policy.couponDiscountBps / 100).toFixed(2),
    maxCouponDiscountCents: (policy.maxCouponDiscountCents / scale).toFixed(digits),
  };
}

export function parsePolicyDraft(draft: PolicyDraft, currency = 'USD'): {
  policy: Policy | null;
  errors: PolicyErrors;
} {
  const errors: PolicyErrors = {};
  const converted: Partial<Policy> = {
    shippingThresholdInclusive: draft.shippingThresholdInclusive,
    freeShippingBasis: draft.freeShippingBasis,
    returnWindowInclusive: draft.returnWindowInclusive,
    allowCouponStacking: draft.allowCouponStacking,
  };
  const decimalFields: Array<{
    key: keyof Pick<
      Policy,
      | 'freeShippingThresholdCents'
      | 'shippingFeeCents'
      | 'maxCouponDiscountCents'
      | 'restockingFeeBps'
      | 'couponDiscountBps'
    >;
    max: number;
    label: string;
  }> = [
    {
      key: 'freeShippingThresholdCents',
      max: 100000000,
      label: 'the shipping threshold',
    },
    { key: 'shippingFeeCents', max: 100000000, label: 'the shipping fee' },
    {
      key: 'maxCouponDiscountCents',
      max: 100000000,
      label: 'the discount cap',
    },
    { key: 'restockingFeeBps', max: 10000, label: 'the restocking percentage' },
    { key: 'couponDiscountBps', max: 10000, label: 'the coupon percentage' },
  ];
  for (const field of decimalFields) {
    try {
      converted[field.key] = parseDecimalUnits(
        draft[field.key],
        field.max,
        field.label,
        field.key.endsWith('Bps') ? 2 : currencyMinorUnits(currency)
      );
    } catch (error) {
      errors[field.key] =
        error instanceof Error ? error.message : 'Enter a valid value.';
    }
  }
  const days = draft.returnWindowDays.trim();
  if (
    !/^\d+$/.test(days) ||
    !Number.isSafeInteger(Number(days)) ||
    Number(days) > 3650
  ) {
    errors.returnWindowDays = 'Enter a whole number of days from 0 to 3,650.';
  } else converted.returnWindowDays = Number(days);
  if (Object.keys(errors).length) return { policy: null, errors };
  const result = validatePolicy(converted);
  if (!result.valid)
    return {
      policy: null,
      errors: { freeShippingBasis: result.errors.join(' ') },
    };
  return { policy: converted as Policy, errors };
}

export function PolicyFields({
  draft,
  errors,
  onChange,
  prefix,
  compact = false,
  currency = 'USD',
  sections = ['shipping', 'returns', 'discounts'],
}: {
  draft: PolicyDraft;
  errors: PolicyErrors;
  onChange: (key: keyof PolicyDraft, value: string | boolean) => void;
  prefix: string;
  compact?: boolean;
  currency?: string;
  sections?: Category[];
}) {
  const amount = (
    key: keyof PolicyDraft,
    label: string,
    unit: 'money' | '%' | 'days'
  ) => {
    const id = `${prefix}-${key}`;
    return (
      <div className="workspace-field" key={key}>
        <label htmlFor={id}>{label}</label>
        <div
          className={`workspace-input-wrap ${unit === 'money' ? 'has-prefix currency-prefix' : 'has-suffix'}`}
        >
          {unit === 'money' && <span aria-hidden="true">{currency}</span>}
          <input
            id={id}
            type="text"
            inputMode={unit === 'days' ? 'numeric' : 'decimal'}
            value={String(draft[key])}
            onChange={(event) => onChange(key, event.target.value)}
            aria-label={`${label} ${unit === 'money' ? `in ${currency}` : unit === '%' ? 'as a percentage' : 'in days'}`}
            aria-invalid={Boolean(errors[key])}
            aria-describedby={errors[key] ? `${id}-error` : undefined}
            autoComplete="off"
            maxLength={20}
          />
          {unit !== 'money' && <span aria-hidden="true">{unit}</span>}
        </div>
        {errors[key] && (
          <p id={`${id}-error`} className="workspace-field-error">
            {errors[key]}
          </p>
        )}
      </div>
    );
  };
  const toggle = (
    key:
      | 'shippingThresholdInclusive'
      | 'returnWindowInclusive'
      | 'allowCouponStacking',
    label: string,
    help: string
  ) => (
    <label className="workspace-toggle" htmlFor={`${prefix}-${key}`}>
      <span>
        <strong>{label}</strong>
        <small id={`${prefix}-${key}-help`}>{help}</small>
      </span>
      <input
        id={`${prefix}-${key}`}
        type="checkbox"
        role="switch"
        checked={draft[key]}
        aria-label={label}
        aria-describedby={`${prefix}-${key}-help`}
        onChange={(event) => onChange(key, event.target.checked)}
      />
      <span className="workspace-switch-track" aria-hidden="true" />
    </label>
  );
  return (
    <div className={`workspace-policy-fields ${compact ? 'compact' : ''}`}>
      {sections.includes('shipping') && <fieldset>
        <legend>
          <CategoryIcon category="shipping" />
          <span>Shipping</span>
        </legend>
        <div className="workspace-field-grid">
          {amount('freeShippingThresholdCents', 'Free-shipping threshold', 'money')}
          {amount('shippingFeeCents', 'Standard shipping fee', 'money')}
        </div>
        <div className="workspace-field">
          <label htmlFor={`${prefix}-freeShippingBasis`}>
            Calculate eligibility using
          </label>
          <select
            id={`${prefix}-freeShippingBasis`}
            value={draft.freeShippingBasis}
            onChange={(event) =>
              onChange('freeShippingBasis', event.target.value)
            }
            aria-invalid={Boolean(errors.freeShippingBasis)}
            aria-describedby={
              errors.freeShippingBasis
                ? `${prefix}-freeShippingBasis-error`
                : undefined
            }
          >
            <option value="subtotal">Subtotal before discounts</option>
            <option value="discounted">Subtotal after discounts</option>
          </select>
          {errors.freeShippingBasis && (
            <p
              id={`${prefix}-freeShippingBasis-error`}
              className="workspace-field-error"
            >
              {errors.freeShippingBasis}
            </p>
          )}
        </div>
        {toggle(
          'shippingThresholdInclusive',
          'Include the threshold',
          draft.shippingThresholdInclusive
            ? 'An order exactly at the threshold qualifies.'
            : 'An order must be above the threshold to qualify.'
        )}
      </fieldset>}
      {sections.includes('returns') && <fieldset>
        <legend>
          <CategoryIcon category="returns" />
          <span>Returns</span>
        </legend>
        <div className="workspace-field-grid">
          {amount('returnWindowDays', 'Return window', 'days')}
          {amount('restockingFeeBps', 'Restocking fee', '%')}
        </div>
        {toggle(
          'returnWindowInclusive',
          'Include the final day',
          draft.returnWindowInclusive
            ? 'A return on the last day is eligible.'
            : 'A return on the final day is too late.'
        )}
      </fieldset>}
      {sections.includes('discounts') && <fieldset>
        <legend>
          <CategoryIcon category="discounts" />
          <span>Discounts</span>
        </legend>
        <div className="workspace-field-grid">
          {amount('couponDiscountBps', 'Discount per coupon', '%')}
          {amount('maxCouponDiscountCents', 'Maximum discount', 'money')}
        </div>
        {toggle(
          'allowCouponStacking',
          'Allow coupon stacking',
          draft.allowCouponStacking
            ? 'Combine coupons up to the maximum discount.'
            : 'Only one coupon can apply to an order.'
        )}
      </fieldset>}
    </div>
  );
}

export default function ContractsView({
  contract,
  onSave,
  onNotify,
}: {
  contract: Contract;
  onSave: (contract: Contract) => void;
  onNotify: (message: string) => void;
}) {
  const [draft, setDraft] = useState<PolicyDraft>(() =>
    policyToDraft(contract.policy, contract.currency)
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  useEffect(() => {
    setDraft(policyToDraft(contract.policy, contract.currency));
    setSaveError(null);
  }, [contract]);
  const parsed = useMemo(() => parsePolicyDraft(draft, contract.currency), [draft, contract.currency]);
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(policyToDraft(contract.policy, contract.currency));
  const changed =
    parsed.policy !== null && !policiesEqual(parsed.policy, contract.policy);
  const preview = useMemo(() => {
    if (!parsed.policy) return null;
    try {
      return createContract(parsed.policy, {
        id: contract.id,
        name: contract.name,
        version: contract.version + 1,
        currency: contract.currency,
      }) as Contract;
    } catch {
      return null;
    }
  }, [parsed.policy, contract]);
  const shownContract = changed && preview ? preview : contract;
  const onChange = (key: keyof PolicyDraft, value: string | boolean) => {
    setDraft((previous) => ({ ...previous, [key]: value }) as PolicyDraft);
    setSaveError(null);
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!preview || !changed) return;
    const validation = validateContract(preview);
    if (!validation.valid) {
      setSaveError(validation.errors.join(' '));
      return;
    }
    try {
      onSave(preview);
      onNotify(
        `Contract v${preview.version} saved. Previous comparisons keep their original rules.`
      );
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'The contract could not be saved. Your edits are still here.'
      );
    }
  };
  return (
    <section
      className="workspace-page contracts-page"
      aria-labelledby="contracts-heading"
    >
      <header className="workspace-page-heading">
        <div>
          <h1 id="contracts-heading">The rules worth keeping.</h1>
          <p>
            Make your business promises explicit. Every comparison checks
            against these rules.
          </p>
        </div>
        <button
          className="button secondary"
          onClick={() => {
            downloadFile(
              `silentchange-contract-v${contract.version}.json`,
              JSON.stringify(contract, null, 2)
            );
            onNotify(`Contract v${contract.version} exported.`);
          }}
        >
          <Download size={16} />
          Export contract
        </button>
      </header>
      <div className="workspace-contract-meta">
        <span className="workspace-contract-mark">
          <FileCheck2 size={18} />
          {contract.name}
        </span>
        <span className="workspace-version">Version {contract.version}</span>
        <span>
          {contract.rules.length} rules · {contract.scenarios.length} scenarios
        </span>
      </div>
      <div className="workspace-contract-layout">
        <form className="workspace-policy-editor" onSubmit={save} noValidate>
          <div className="workspace-section-heading">
            <div>
              <h2>Policy settings</h2>
              <p>Use the terms your customers should actually receive.</p>
            </div>
            {dirty && (
              <span className="workspace-draft-label">Unsaved edits</span>
            )}
          </div>
          <PolicyFields
            prefix="contract"
            draft={draft}
            errors={parsed.errors}
            onChange={onChange}
            currency={contract.currency}
          />
          {saveError && (
            <p className="workspace-form-error" role="alert">
              {saveError}
            </p>
          )}
          <div className="workspace-save-bar">
            <span>
              {!parsed.policy
                ? 'Resolve the highlighted fields before saving.'
                : changed
                  ? `Save as version ${contract.version + 1}`
                  : dirty
                    ? 'These values match your saved policy.'
                    : 'Your saved rules are up to date.'}
            </span>
            <div>
              <button
                className="button secondary"
                type="button"
                disabled={!dirty}
                onClick={() => {
                  setDraft(policyToDraft(contract.policy, contract.currency));
                  setSaveError(null);
                }}
              >
                <RotateCcw size={15} />
                Reset edits
              </button>
              <button
                className="button primary"
                type="submit"
                disabled={!changed || !preview}
              >
                <Save size={15} />
                Save contract
              </button>
            </div>
          </div>
        </form>
        <aside className="workspace-contract-aside">
          <div className="workspace-aside-icon">
            <ShieldCheck size={24} strokeWidth={1.6} />
          </div>
          <h2>A promise, preserved.</h2>
          <p>
            Changing a policy creates a new contract version. Existing
            comparisons retain the exact rules they were checked against.
          </p>
          <div className="workspace-aside-step">
            <span>1</span>
            <div>
              <strong>Set your expectations</strong>
              <p>
                Define the intended shipping, return, and discount behavior.
              </p>
            </div>
          </div>
          <div className="workspace-aside-step">
            <span>2</span>
            <div>
              <strong>Review the scenarios</strong>
              <p>Check the example inputs and expected outputs below.</p>
            </div>
          </div>
          <div className="workspace-aside-step">
            <span>3</span>
            <div>
              <strong>Save, then compare</strong>
              <p>Run a new comparison against your updated contract.</p>
            </div>
          </div>
          <div className="workspace-inline-note">
            <Info size={17} />
            <p>
              A new contract may disagree with the original implementation.
              SilentChange calls that <strong>baseline drift</strong>, so it is
              not mistaken for a new regression.
            </p>
          </div>
        </aside>
      </div>
      <section
        className="workspace-rule-section"
        aria-labelledby="rule-preview-heading"
      >
        <div className="workspace-section-heading">
          <div>
            <h2 id="rule-preview-heading">Rules &amp; scenarios</h2>
            <p>
              {changed && preview
                ? 'Preview the expectations that will be saved in your new contract.'
                : 'The explicit examples that turn your policy into checkable behavior.'}
            </p>
          </div>
          <span className="workspace-preview-label">
            {!parsed.policy
              ? 'Fix fields to update preview'
              : changed
                ? 'Draft preview'
                : `Saved contract · v${contract.version}`}
          </span>
        </div>
        <div className="workspace-rule-list">
          {shownContract.rules.map((rule) => {
            const scenarios = shownContract.scenarios.filter(
              (scenario) => scenario.ruleId === rule.id
            );
            return (
              <details className="workspace-rule" key={rule.id}>
                <summary>
                  <span className={`workspace-rule-icon ${rule.category}`}>
                    <CategoryIcon category={rule.category} />
                  </span>
                  <span className="workspace-rule-summary">
                    <strong>{rule.title}</strong>
                    <span>{rule.description}</span>
                  </span>
                  <span className="workspace-rule-count">
                    {scenarios.length}{' '}
                    {scenarios.length === 1 ? 'check' : 'checks'}
                  </span>
                  <ChevronDown size={17} className="workspace-rule-chevron" />
                </summary>
                <div className="workspace-scenario-list">
                  {scenarios.map((scenario) => (
                    <article key={scenario.id} className="workspace-scenario">
                      <div>
                        <h3>
                          <Check size={14} />
                          {scenario.name}
                        </h3>
                        <p>{scenario.description}</p>
                        <code>
                          {Object.entries(scenario.input)
                            .filter(([key]) => key !== 'kind')
                            .map(
                              ([key, value]) =>
                                `${humanKey(key)}: ${readableValue(key, value, shownContract.currency)}`
                            )
                            .join(' · ')}
                        </code>
                      </div>
                      <dl>
                        {Object.entries(scenario.expected).map(
                          ([key, value]) => (
                            <div key={key}>
                              <dt>{humanKey(key)}</dt>
                              <dd>{readableValue(key, value, shownContract.currency)}</dd>
                            </div>
                          )
                        )}
                      </dl>
                    </article>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
        <p className="workspace-coverage-note">
          These scenarios cover the stated examples and boundaries. A passing
          comparison does not prove every possible application behavior.
        </p>
      </section>
    </section>
  );
}
