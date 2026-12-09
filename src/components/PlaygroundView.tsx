import { useMemo, useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  FlaskConical,
  Info,
  Loader2,
  Package,
  Play,
  RotateCcw,
  ShoppingBag,
  Undo2,
} from 'lucide-react';
import type { Contract, Fixture, Policy, StoreInput } from '../../core/types';
import { DEFAULT_POLICY, FIXTURES, evaluateStore } from '../../core/index.mjs';
import { humanKey, money, readableValue } from '../lib';
import {
  PolicyFields,
  parseDecimalUnits,
  parsePolicyDraft,
  policiesEqual,
  policyToDraft,
  type PolicyDraft,
} from './ContractsView';
import './workspace-views.css';

type StoreOutput = Record<string, string | number | boolean>;
type PlaygroundInput = Extract<StoreInput, { kind: 'cart' | 'return' }>;

function OutputPanel({
  variant,
  output,
  reference,
  input,
  emptyReason,
}: {
  variant: 'baseline' | 'candidate';
  output: StoreOutput | null;
  reference: StoreOutput | null;
  input: PlaygroundInput | null;
  emptyReason: string | null;
}) {
  const candidate = variant === 'candidate';
  const differs = (key: string) =>
    candidate && output && reference && output[key] !== reference[key];
  const line = (
    key: string,
    label: string,
    format?: (value: string | number | boolean) => string
  ) => (
    <div
      className={`workspace-receipt-line ${differs(key) ? 'changed' : ''}`}
      key={key}
    >
      <dt>
        {label}
        {differs(key) && (
          <span
            className="workspace-changed-dot"
            aria-label="Different from original"
          />
        )}
      </dt>
      <dd>
        {output
          ? format
            ? format(output[key])
            : readableValue(key, output[key])
          : '—'}
      </dd>
    </div>
  );
  return (
    <article
      className={`workspace-store-panel ${candidate ? 'candidate' : 'baseline'}`}
      aria-label={
        candidate ? 'Candidate storefront result' : 'Original storefront result'
      }
    >
      <header>
        <span
          className={`workspace-side-dot ${candidate ? 'candidate' : ''}`}
        />
        <strong>{candidate ? 'Candidate' : 'Original'}</strong>
        <span>{candidate ? 'Your changes' : 'Shipped baseline'}</span>
      </header>
      <div className="workspace-store-body">
        <div className="workspace-store-brand">
          <Package size={20} strokeWidth={1.5} />
          <span>COMMON GROUND</span>
        </div>
        <div className="workspace-store-title">
          <h3>
            {input?.kind === 'return' ? 'Return summary' : 'Order summary'}
          </h3>
          <p>Sample storefront · USD</p>
        </div>
        {emptyReason || !output || !input ? (
          <div className="workspace-output-empty">
            <Info size={24} />
            <p>{emptyReason ?? 'Enter valid values to see the result.'}</p>
          </div>
        ) : (
          <>
            <div className="workspace-order-item">
              <span className="workspace-item-icon">
                {input.kind === 'cart' ? (
                  <ShoppingBag size={24} strokeWidth={1.3} />
                ) : (
                  <Undo2 size={24} strokeWidth={1.3} />
                )}
              </span>
              <div>
                <strong>
                  {input.kind === 'cart' ? 'Your basket' : 'Original order'}
                </strong>
                <span>
                  {input.kind === 'cart'
                    ? `${input.couponCount ?? 0} ${(input.couponCount ?? 0) === 1 ? 'coupon' : 'coupons'} entered`
                    : `${input.daysSinceDelivery} ${input.daysSinceDelivery === 1 ? 'day' : 'days'} after delivery`}
                </span>
              </div>
              <strong>
                {money(
                  input.kind === 'cart'
                    ? input.subtotalCents
                    : input.orderTotalCents
                )}
              </strong>
            </div>
            <dl className="workspace-receipt">
              {input.kind === 'cart' ? (
                <>
                  {line('subtotalCents', 'Subtotal')}
                  {line('discountCents', 'Discount', (value) =>
                    Number(value) === 0 ? money(0) : `−${money(Number(value))}`
                  )}
                  {line('shippingCents', 'Shipping', (value) =>
                    Number(value) === 0 ? 'Free' : money(Number(value))
                  )}
                  {line('couponsApplied', 'Coupons applied')}
                  <div className="workspace-receipt-total">
                    <dt>Total</dt>
                    <dd className={differs('totalCents') ? 'changed' : ''}>
                      {money(Number(output.totalCents))}
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  {line('eligible', 'Return eligibility', (value) =>
                    value ? 'Eligible' : 'Not eligible'
                  )}
                  {line('restockingFeeCents', 'Restocking fee')}
                  <div className="workspace-receipt-total">
                    <dt>Refund</dt>
                    <dd className={differs('refundCents') ? 'changed' : ''}>
                      {money(Number(output.refundCents))}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </>
        )}
        <footer>
          <span className="workspace-receipt-rule" />
          Computed from the actual policy
        </footer>
      </div>
    </article>
  );
}

export default function PlaygroundView({
  contract,
  onCompare,
  onNotify,
}: {
  contract: Contract;
  onCompare: (policy: Policy) => Promise<void>;
  onNotify: (message: string) => void;
}) {
  const fixtures = FIXTURES as Fixture[];
  const [fixtureId, setFixtureId] = useState(fixtures[0].id);
  const [draft, setDraft] = useState<PolicyDraft>(() =>
    policyToDraft(fixtures[0].candidatePolicy)
  );
  const [mode, setMode] = useState<'cart' | 'return'>('cart');
  const [subtotal, setSubtotal] = useState('250.00');
  const [coupons, setCoupons] = useState('1');
  const [orderTotal, setOrderTotal] = useState('200.00');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const parsed = useMemo(() => parsePolicyDraft(draft), [draft]);
  const selectedFixture =
    fixtures.find((fixture) => fixture.id === fixtureId) ?? fixtures[0];
  const customized =
    JSON.stringify(draft) !==
    JSON.stringify(policyToDraft(selectedFixture.candidatePolicy));
  const [input, inputErrors] = useMemo((): [
    PlaygroundInput | null,
    Record<string, string>,
  ] => {
    const errors: Record<string, string> = {};
    let cents = 0;
    try {
      cents = parseDecimalUnits(
        mode === 'cart' ? subtotal : orderTotal,
        100000000,
        mode === 'cart' ? 'the basket amount' : 'the order amount'
      );
    } catch (error) {
      errors.amount =
        error instanceof Error ? error.message : 'Enter a valid amount.';
    }
    const integerValue = (mode === 'cart' ? coupons : days).trim();
    const max = mode === 'cart' ? 20 : 100000;
    if (
      !/^\d+$/.test(integerValue) ||
      !Number.isSafeInteger(Number(integerValue)) ||
      Number(integerValue) > max
    )
      errors.count = `Enter a whole number from 0 to ${max.toLocaleString('en-US')}.`;
    if (Object.keys(errors).length) return [null, errors];
    return [
      mode === 'cart'
        ? {
            kind: 'cart',
            subtotalCents: cents,
            couponCount: Number(integerValue),
          }
        : {
            kind: 'return',
            orderTotalCents: cents,
            daysSinceDelivery: Number(integerValue),
          },
      errors,
    ];
  }, [mode, subtotal, coupons, orderTotal, days]);
  const outputs = useMemo(() => {
    if (!input) return { baseline: null, candidate: null, error: null };
    try {
      return {
        baseline: evaluateStore(DEFAULT_POLICY, input) as StoreOutput,
        candidate: parsed.policy
          ? (evaluateStore(parsed.policy, input) as StoreOutput)
          : null,
        error: null,
      };
    } catch (error) {
      return {
        baseline: null,
        candidate: null,
        error:
          error instanceof Error
            ? error.message
            : 'The policy could not be evaluated.',
      };
    }
  }, [input, parsed.policy]);
  const differences =
    outputs.baseline && outputs.candidate
      ? Object.keys(outputs.baseline).filter(
          (key) => outputs.baseline![key] !== outputs.candidate![key]
        )
      : [];
  const validOutput = Boolean(outputs.baseline && outputs.candidate);
  const baselineEmptyReason = outputs.error
    ? 'This policy could not be evaluated. Review the error below.'
    : !input
      ? 'Correct the highlighted basket or return inputs to see the result.'
      : null;
  const candidateEmptyReason =
    baselineEmptyReason ??
    (!parsed.policy
      ? 'Correct the highlighted candidate policy fields to see this result.'
      : null);
  const contractDiffers = !policiesEqual(
    contract.policy,
    DEFAULT_POLICY as Policy
  );
  const changeTabWithKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const nextMode =
      event.key === 'Home'
        ? 'cart'
        : event.key === 'End'
          ? 'return'
          : mode === 'cart'
            ? 'return'
            : 'cart';
    setMode(nextMode);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`#${nextMode}-tab`)
      ?.focus();
  };
  const chooseFixture = (id: string) => {
    const fixture = fixtures.find((item) => item.id === id);
    if (!fixture) return;
    setFixtureId(id);
    setDraft(policyToDraft(fixture.candidatePolicy));
    setRunError(null);
  };
  const run = async () => {
    if (!parsed.policy || busy) return;
    setBusy(true);
    setRunError(null);
    try {
      await onCompare({ ...parsed.policy });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'The comparison could not finish. Your changes are still here.';
      setRunError(message);
      onNotify(message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className="workspace-page playground-page"
      aria-labelledby="playground-heading"
    >
      <header className="workspace-page-heading">
        <div>
          <h1 id="playground-heading">See the difference for yourself.</h1>
          <p>
            Change a policy. Try a basket or a return. Watch the business
            behavior change.
          </p>
        </div>
        <span className="workspace-controlled-label">
          <FlaskConical size={16} />
          Controlled playground
        </span>
      </header>
      <div className="workspace-play-toolbar">
        <div className="workspace-field">
          <label htmlFor="playground-fixture">Start with a sample change</label>
          <select
            id="playground-fixture"
            value={fixtureId}
            onChange={(event) => chooseFixture(event.target.value)}
          >
            {fixtures.map((fixture) => (
              <option key={fixture.id} value={fixture.id}>
                {fixture.name}
              </option>
            ))}
          </select>
        </div>
        <p>
          {customized
            ? 'You’re exploring a custom candidate. Your saved contract stays unchanged.'
            : selectedFixture.description}
        </p>
        <button
          className="button secondary"
          onClick={() => chooseFixture(fixtureId)}
          disabled={!customized}
        >
          <RotateCcw size={15} />
          Reset candidate
        </button>
      </div>
      <div className="workspace-play-layout">
        <div className="workspace-play-stage">
          <div
            className="workspace-mode-switch"
            role="tablist"
            aria-label="Storefront scenario"
            onKeyDown={changeTabWithKeyboard}
          >
            <button
              id="cart-tab"
              type="button"
              role="tab"
              aria-selected={mode === 'cart'}
              aria-controls="storefront-panel"
              tabIndex={mode === 'cart' ? 0 : -1}
              className={mode === 'cart' ? 'selected' : ''}
              onClick={() => setMode('cart')}
            >
              <ShoppingBag size={16} />
              Checkout
            </button>
            <button
              id="return-tab"
              type="button"
              role="tab"
              aria-selected={mode === 'return'}
              aria-controls="storefront-panel"
              tabIndex={mode === 'return' ? 0 : -1}
              className={mode === 'return' ? 'selected' : ''}
              onClick={() => setMode('return')}
            >
              <Undo2 size={16} />
              Returns
            </button>
          </div>
          <div
            id="storefront-panel"
            role="tabpanel"
            aria-labelledby={mode === 'cart' ? 'cart-tab' : 'return-tab'}
          >
            <div className="workspace-simulation-inputs">
              <div className="workspace-field">
                <label htmlFor="playground-amount">
                  {mode === 'cart' ? 'Basket subtotal' : 'Original order total'}
                </label>
                <div className="workspace-input-wrap has-prefix">
                  <span aria-hidden="true">$</span>
                  <input
                    id="playground-amount"
                    type="text"
                    inputMode="decimal"
                    value={mode === 'cart' ? subtotal : orderTotal}
                    onChange={(event) =>
                      mode === 'cart'
                        ? setSubtotal(event.target.value)
                        : setOrderTotal(event.target.value)
                    }
                    maxLength={20}
                    aria-invalid={Boolean(inputErrors.amount)}
                    aria-describedby={
                      inputErrors.amount ? 'playground-amount-error' : undefined
                    }
                  />
                </div>
                {inputErrors.amount && (
                  <p
                    className="workspace-field-error"
                    id="playground-amount-error"
                  >
                    {inputErrors.amount}
                  </p>
                )}
              </div>
              <div className="workspace-field">
                <label htmlFor="playground-count">
                  {mode === 'cart' ? 'Coupons entered' : 'Days since delivery'}
                </label>
                <input
                  id="playground-count"
                  type="text"
                  inputMode="numeric"
                  value={mode === 'cart' ? coupons : days}
                  onChange={(event) =>
                    mode === 'cart'
                      ? setCoupons(event.target.value)
                      : setDays(event.target.value)
                  }
                  maxLength={8}
                  aria-invalid={Boolean(inputErrors.count)}
                  aria-describedby={
                    inputErrors.count ? 'playground-count-error' : undefined
                  }
                />
                {inputErrors.count && (
                  <p
                    className="workspace-field-error"
                    id="playground-count-error"
                  >
                    {inputErrors.count}
                  </p>
                )}
              </div>
            </div>
            <div className="workspace-quick-inputs">
              <span>Try a boundary</span>
              {mode === 'cart' ? (
                <>
                  <button
                    onClick={() => {
                      setSubtotal('249.99');
                      setCoupons('0');
                    }}
                  >
                    $249.99
                  </button>
                  <button
                    onClick={() => {
                      setSubtotal('250.00');
                      setCoupons('0');
                    }}
                  >
                    $250.00
                  </button>
                  <button
                    onClick={() => {
                      setSubtotal('100.00');
                      setCoupons('2');
                    }}
                  >
                    Two coupons
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => setDays('0')}>Delivery day</button>
                  <button onClick={() => setDays('30')}>Day 30</button>
                  <button onClick={() => setDays('31')}>Day 31</button>
                </>
              )}
            </div>
            <div className="workspace-store-comparison">
              <OutputPanel
                variant="baseline"
                output={outputs.baseline}
                reference={outputs.baseline}
                input={input}
                emptyReason={baselineEmptyReason}
              />
              <span className="workspace-store-arrow" aria-hidden="true">
                <ArrowRight size={18} />
              </span>
              <OutputPanel
                variant="candidate"
                output={outputs.candidate}
                reference={outputs.baseline}
                input={input}
                emptyReason={candidateEmptyReason}
              />
            </div>
            <div
              className={`workspace-live-findings ${validOutput && differences.length ? 'has-changes' : ''}`}
              aria-live="polite"
              aria-atomic="true"
            >
              <div>
                <span className="workspace-live-icon">
                  {validOutput && !differences.length ? (
                    <Check size={18} />
                  ) : (
                    <ArrowRight size={18} />
                  )}
                </span>
                <div>
                  <h3>
                    {!validOutput
                      ? 'Waiting for valid inputs'
                      : differences.length
                        ? `${differences.length} ${differences.length === 1 ? 'output changes' : 'outputs change'} for this input`
                        : 'Same behavior for this input'}
                  </h3>
                  <p>
                    {!validOutput
                      ? 'Complete the inputs and policy fields to compare both implementations.'
                      : differences.length
                        ? 'These are live output differences. Run the contract to classify them against your expectations.'
                        : 'Try another input, or run all contract scenarios to check more boundaries.'}
                  </p>
                </div>
              </div>
              {validOutput && differences.length > 0 && (
                <dl>
                  {differences.map((key) => (
                    <div key={key}>
                      <dt>{humanKey(key)}</dt>
                      <dd>
                        <span>
                          {readableValue(key, outputs.baseline![key])}
                        </span>
                        <ChevronRight size={14} />
                        <strong>
                          {readableValue(key, outputs.candidate![key])}
                        </strong>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
            {outputs.error && (
              <p className="workspace-form-error" role="alert">
                {outputs.error}
              </p>
            )}
            <div className="workspace-play-note">
              <Info size={17} />
              <p>
                The original uses the shipped baseline policy. Full comparisons
                use your saved contract,{' '}
                <strong>version {contract.version}</strong>.{' '}
                {contractDiffers &&
                  'Because your contract has changed, the original may show baseline drift.'}
              </p>
            </div>
          </div>
        </div>
        <aside className="workspace-candidate-editor">
          <div className="workspace-section-heading">
            <div>
              <h2>Candidate policy</h2>
              <p>Change the implementation you’re testing.</p>
            </div>
          </div>
          <PolicyFields
            prefix="candidate"
            compact
            draft={draft}
            errors={parsed.errors}
            onChange={(key, value) => {
              setDraft(
                (previous) => ({ ...previous, [key]: value }) as PolicyDraft
              );
              setRunError(null);
            }}
          />
          <div className="workspace-candidate-action">
            <button
              className="button primary"
              onClick={run}
              disabled={!parsed.policy || busy}
            >
              {busy ? (
                <Loader2 size={16} className="workspace-spinning" />
              ) : (
                <Play size={15} />
              )}{' '}
              {busy ? 'Running comparison…' : 'Run full contract'}
            </button>
            <p>
              {contract.scenarios.length} scenarios · contract v
              {contract.version}
            </p>
            {runError && (
              <p className="workspace-field-error" role="alert">
                {runError}
              </p>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
