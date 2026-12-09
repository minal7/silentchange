import { useMemo, useRef, useState } from 'react';
import { Bot, Check, Clipboard, Download, Info, Store, Terminal } from 'lucide-react';
import { currencyMinorUnits, validateCurrency } from '../../core/index.mjs';
import { STORE_PRESETS, createStoreContract, normalizeStoreSetup, type StoreMode, type StorePreset } from '../../core/store-presets.mjs';
import { STORE_PLATFORMS, storeSetupConfig, storeSetupPrompt, type StorePlatform } from '../store-setup.mjs';
import integrationPrompt from '../../docs/prompts/integrate-silentchange.md?raw';
import { downloadFile } from '../lib';
import { PolicyFields, parsePolicyDraft, policyToDraft, type PolicyDraft } from './ContractsView';

export default function StoreSetupView({ onNotify }: { onNotify: (message: string) => void }) {
  const [preset, setPreset] = useState<StorePreset>('retail');
  const [currency, setCurrency] = useState('USD');
  const [storeName, setStoreName] = useState('My store');
  const [platform, setPlatform] = useState<StorePlatform>('custom');
  const [mode, setMode] = useState<StoreMode>('snapshot');
  const [draft, setDraft] = useState<PolicyDraft>(() => policyToDraft(normalizeStoreSetup().policy));
  const [copiedText, setCopiedText] = useState('');
  const [showPrompt, setShowPrompt] = useState(false);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const currencyCheck = validateCurrency(currency);
  const parsed = useMemo(() => currencyCheck.valid ? parsePolicyDraft(draft, currency) : null, [draft, currency]);
  const selected = STORE_PRESETS.find(item => item.id === preset)!;
  const platformInfo = STORE_PLATFORMS.find(item => item.id === platform)!;
  const setup = useMemo(() => {
    try {
      if (!currencyCheck.valid || !parsed?.policy) return { config: null, contract: null, prompt: '', error: currencyCheck.valid ? 'Review the highlighted policy values.' : 'Enter a supported three-letter currency code, such as USD, EUR, JPY, or KWD.' };
      const config = storeSetupConfig({ schemaVersion: 1, storeName, preset, currency, mode, policy: parsed.policy });
      return { config, contract: createStoreContract(config), prompt: storeSetupPrompt(config, platform, integrationPrompt), error: null };
    } catch (error) {
      return { config: null, contract: null, prompt: '', error: error instanceof Error ? error.message : 'Review your store settings.' };
    }
  }, [storeName, preset, currency, mode, platform, parsed]);

  function changePreset(next: StorePreset) {
    setPreset(next);
    setDraft(policyToDraft(normalizeStoreSetup({ preset: next, currency: currencyCheck.valid ? currency : 'USD' }).policy, currencyCheck.valid ? currency : 'USD'));
  }
  function changeCurrency(next: string) {
    const code = next.toUpperCase();
    setCurrency(code);
    if (validateCurrency(code).valid) setDraft(policyToDraft(normalizeStoreSetup({ preset, currency: code }).policy, code));
  }
  async function copyPrompt() {
    if (!setup.prompt) return;
    const text = setup.prompt;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      onNotify('Store setup prompt copied. Paste it into your coding agent.');
    } catch {
      setShowPrompt(true);
      onNotify('Select and copy the prompt below, or download it as a file.');
      requestAnimationFrame(() => { promptField.current?.focus(); promptField.current?.select(); });
    }
  }
  const command = 'node cli/silentchange.mjs init .silentchange --config silentchange-store.json\nnode cli/silentchange.mjs run .silentchange --format html --out starter-review.html';

  return <>
    <div className="guide-article-title">
      <span className="guide-feature-icon"><Store size={25} /></span>
      <div><h2>Start with your store.</h2><p>Pick a useful example. Give your agent the setup.</p></div>
    </div>
    <div className="store-setup-form">
      <div className="store-setup-fields">
        <div className="workspace-field">
          <label htmlFor="setup-store-name">Store or project name</label>
          <input id="setup-store-name" value={storeName} maxLength={100} autoComplete="off" onChange={event => setStoreName(event.target.value)} aria-invalid={!storeName.trim()} />
        </div>
        <div className="workspace-field">
          <label htmlFor="setup-platform">Your platform</label>
          <select id="setup-platform" value={platform} onChange={event => setPlatform(event.target.value as StorePlatform)}>
            {STORE_PLATFORMS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </div>
        <div className="workspace-field">
          <label htmlFor="setup-preset">What do you sell?</label>
          <select id="setup-preset" value={preset} onChange={event => changePreset(event.target.value as StorePreset)}>
            {STORE_PRESETS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <div className="workspace-field">
          <label htmlFor="setup-currency">Currency</label>
          <input id="setup-currency" value={currency} maxLength={3} autoComplete="off" spellCheck={false} aria-describedby="setup-currency-help" aria-invalid={!currencyCheck.valid} onChange={event => changeCurrency(event.target.value)} list="setup-currencies" />
          <datalist id="setup-currencies">{['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY', 'KWD', 'INR', 'TRY'].map(code => <option key={code} value={code} />)}</datalist>
          <small id="setup-currency-help">{currencyCheck.valid ? `${currency} uses ${currencyMinorUnits(currency)} decimal places. Amounts are stored as integers.` : 'Use a three-letter currency code.'}</small>
        </div>
      </div>
      <fieldset className="store-mode-options">
        <legend>How will you supply results?</legend>
        <label className={mode === 'snapshot' ? 'selected' : ''}>
          <input type="radio" name="store-mode" value="snapshot" checked={mode === 'snapshot'} onChange={() => setMode('snapshot')} />
          <span><strong>JSON snapshots</strong><small>Compare exported observations. No JavaScript adapter needed.</small></span>
        </label>
        <label className={mode === 'adapter' ? 'selected' : ''}>
          <input type="radio" name="store-mode" value="adapter" checked={mode === 'adapter'} onChange={() => setMode('adapter')} />
          <span><strong>Local adapters</strong><small>Run two trusted versions of your application logic.</small></span>
        </label>
      </fieldset>
      <p className="store-platform-note"><Info size={16} /><span>{platformInfo.guidance}</span></p>
      {(preset === 'retail' || preset === 'digital') && <details className="store-policy-options">
        <summary>Customize the example policy</summary>
        <p>Use the promises your customers should receive. Changing the store type or currency restores the template defaults for review.</p>
        <PolicyFields prefix="setup" currency={currencyCheck.valid ? currency : 'USD'} draft={draft} errors={parsed?.errors ?? {}} onChange={(key, value) => setDraft(previous => ({ ...previous, [key]: value }) as PolicyDraft)} sections={preset === 'digital' ? ['returns', 'discounts'] : undefined} />
      </details>}
    </div>
    {setup.error && <p className="workspace-form-error" role="alert">{setup.error}</p>}
    <section className="store-setup-result" aria-label="Your store setup">
      <div className="store-result-heading"><Bot size={22} /><div><h3>Your agent can take it from here.</h3><p>{selected.description}</p></div></div>
      <div className="store-result-summary"><span>{selected.boundary}</span><strong>{setup.contract ? `${setup.contract.scenarios.length} example checks · ${currency}` : 'Review settings above'}</strong></div>
      <div className="agent-setup-actions">
        <button className="button primary" disabled={!setup.prompt} onClick={() => void copyPrompt()}>{copiedText && copiedText === setup.prompt ? <Check size={17} /> : <Clipboard size={17} />}{copiedText && copiedText === setup.prompt ? 'Prompt copied' : 'Copy store setup prompt'}</button>
        <button className="button secondary" disabled={!setup.prompt} onClick={() => downloadFile('silentchange-store-prompt.md', setup.prompt, 'text/markdown')}><Download size={16} />Download prompt</button>
      </div>
      <p className="agent-setup-caption">Paste this into your coding agent with your project open. It includes your settings, independent expectations, and passing and failing controls.</p>
      <button className="agent-prompt-toggle" disabled={!setup.prompt} aria-expanded={showPrompt} aria-controls="store-prompt-text" onClick={() => setShowPrompt(value => !value)}>{showPrompt ? 'Hide the full prompt' : 'Read the full prompt'}</button>
      {showPrompt && <textarea ref={promptField} id="store-prompt-text" className="agent-prompt-text" aria-label="Full store setup prompt" readOnly value={setup.prompt} spellCheck={false} />}
    </section>
    <section className="agent-manual-setup">
      <div><Terminal size={20} /><h3>Or start from the terminal</h3></div>
      <p>Download the settings beside your extracted SilentChange source folder’s <code>package.json</code>, then run these commands from that folder with Node.js 22.12 or later.</p>
      <button className="button secondary" disabled={!setup.config} onClick={() => setup.config && downloadFile('silentchange-store.json', `${JSON.stringify(setup.config, null, 2)}\n`)}><Download size={16} />Download store settings</button>
      <pre><code>{command}</code></pre>
      <p>The starter deliberately exits 1 with a seeded finding. Its README explains the passing control. Reuse <code>run .silentchange</code> after connecting real code or observations.</p>
      <a className="text-link" href="https://github.com/minal7/silentchange/blob/main/docs/STORES.md" target="_blank" rel="noreferrer">Read the store integration guide</a>
    </section>
    <p className="agent-scope">These templates are synthetic starting points. They cover declared scenarios and fields, and do not automatically connect to or test a live store.</p>
  </>;
}
