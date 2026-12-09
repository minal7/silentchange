import { useRef, useState } from 'react';
import { Bot, Check, Clipboard, Download, Terminal } from 'lucide-react';
import demoPrompt from '../../docs/prompts/try-silentchange.md?raw';
import integrationPrompt from '../../docs/prompts/integrate-silentchange.md?raw';
import { downloadFile } from '../lib';

const tasks = {
  integrate: {
    label: 'Connect my repository',
    title: 'Protect one real business rule.',
    description: 'Your agent connects two versions of your code, writes an independent contract, proves the checks, and adds CI evidence.',
    prompt: integrationPrompt,
    filename: 'silentchange-integration-prompt.md',
  },
  demo: {
    label: 'Try the starter',
    title: 'Get a working comparison first.',
    description: 'Your agent runs a deliberately failing example and a passing control, saves both reports, and opens the local workspace.',
    prompt: demoPrompt,
    filename: 'silentchange-starter-prompt.md',
  },
} as const;

export default function AgentSetupView({ onNotify }: { onNotify: (message: string) => void }) {
  const [task, setTask] = useState<keyof typeof tasks>('integrate');
  const [copiedPrompt, setCopiedPrompt] = useState('');
  const [showPrompt, setShowPrompt] = useState(false);
  const promptField = useRef<HTMLTextAreaElement>(null);
  const selected = tasks[task];
  const copied = copiedPrompt === selected.prompt.trim();

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(selected.prompt.trim());
      setCopiedPrompt(selected.prompt.trim());
      onNotify('Setup prompt copied. Paste it into your coding agent.');
    } catch {
      setShowPrompt(true);
      onNotify('Select and copy the prompt below, or download it as a file.');
      requestAnimationFrame(() => {
        promptField.current?.focus();
        promptField.current?.select();
      });
    }
  }

  return (
    <>
      <div className="guide-article-title">
        <span className="guide-feature-icon"><Bot size={25} /></span>
        <div>
          <h2>A useful first check, with your agent.</h2>
          <p>Works with Codex, Claude Code, Cursor, or your preferred coding agent.</p>
        </div>
      </div>
      <div className="agent-task-switch" role="group" aria-label="Choose an agent setup task">
        {(Object.keys(tasks) as Array<keyof typeof tasks>).map((key) => (
          <button key={key} aria-pressed={task === key} onClick={() => { setTask(key); }}>
            {tasks[key].label}
          </button>
        ))}
      </div>
      <section className="agent-setup-panel" aria-label="Agent setup prompt">
        <div className="agent-setup-copy">
          <h3>{selected.title}</h3>
          <p>{selected.description}</p>
        </div>
        <div className="agent-setup-actions">
          <button className="button primary" onClick={() => void copyPrompt()}>
            {copied ? <Check size={17} /> : <Clipboard size={17} />}
            {copied ? 'Prompt copied' : 'Copy setup prompt'}
          </button>
          <button className="button secondary" onClick={() => downloadFile(selected.filename, selected.prompt, 'text/markdown')}>
            <Download size={16} /> Download prompt
          </button>
        </div>
        <p className="agent-setup-caption">Paste the prompt into your agent with this project open. No model API key or SilentChange account is needed.</p>
        <button className="agent-prompt-toggle" aria-expanded={showPrompt} aria-controls="agent-prompt-text" onClick={() => setShowPrompt((value) => !value)}>
          {showPrompt ? 'Hide the full prompt' : 'Read the full prompt'}
        </button>
        {showPrompt && <textarea ref={promptField} id="agent-prompt-text" aria-label="Full agent setup prompt" className="agent-prompt-text" readOnly value={selected.prompt.trim()} spellCheck={false} />}
      </section>
      <div className="agent-outcomes" aria-label="What a complete setup gives you">
        <div><Check size={17} /><span>Independent expectations</span></div>
        <div><Check size={17} /><span>Passing and failing controls</span></div>
        <div><Check size={17} /><span>Evidence you can open</span></div>
      </div>
      <section className="agent-manual-setup">
        <div><Terminal size={20} /><h3>Prefer the terminal?</h3></div>
        <p>From the SilentChange source folder, create a small starter and check its setup. The CLI has no runtime package dependencies.</p>
        <pre><code>{'node cli/silentchange.mjs init\nnode cli/silentchange.mjs doctor'}</code></pre>
        <p>The physical-goods starter checks shipping, returns, and discounts, and includes one deliberate regression. Connect your own adapters or JSON observations before treating it as application coverage.</p>
        <a className="text-link" href="https://github.com/minal7/silentchange/blob/main/docs/AGENT_SETUP.md" target="_blank" rel="noreferrer">Read the complete setup guide</a>
      </section>
      <p className="agent-scope">Start with shipping, discounts, refunds, renewals, or another observable promise. Your agent should preserve a stable baseline and derive expected values from the business promise. A green result covers the declared scenarios and fields.</p>
    </>
  );
}
