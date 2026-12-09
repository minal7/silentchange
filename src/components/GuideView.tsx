import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clipboard,
  Code2,
  Download,
  FileJson,
  Fingerprint,
  FolderLock,
  GitCompareArrows,
  ShieldCheck,
  Terminal,
  Upload,
  GitPullRequest,
  Bot,
  Store,
} from 'lucide-react';
import { DEFAULT_CONTRACT } from '../../core/index.mjs';
import { downloadFile } from '../lib';
import AgentSetupView from './AgentSetupView';
import StoreSetupView from './StoreSetupView';

function Code({
  content,
  label,
  onCopy,
}: {
  content: string;
  label: string;
  onCopy: (content: string) => Promise<void>;
}) {
  return (
    <div className="guide-code">
      <div>
        <span>
          <Terminal size={14} />
          {label}
        </span>
        <button
          className="icon-button"
          aria-label={`Copy ${label}`}
          onClick={() => {
            void onCopy(content);
          }}
        >
          <Clipboard size={15} />
        </button>
      </div>
      <pre>
        <code>{content}</code>
      </pre>
    </div>
  );
}

export default function GuideView({
  onImport,
  onNew,
  onNotify,
}: {
  onImport: () => void;
  onNew: () => void;
  onNotify: (message: string) => void;
}) {
  const [section, setSection] = useState('stores');
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Copied to clipboard.');
    } catch {
      onNotify(
        'Clipboard access is unavailable. Select and copy the command below.'
      );
    }
  }
  const exampleCommand =
    'node cli/silentchange.mjs --fixture checkout-redesign --format html --out review.html';
  const adapterCommand =
    'npm run compare -- \\\n  --baseline examples/baseline.mjs \\\n  --candidate examples/candidate.mjs \\\n  --contract examples/contract.json \\\n  --out local-evidence.json';
  const adapterCode =
    'export function evaluate(input) {\n  // Call the business logic in this version of your app.\n  return checkoutPolicy(input);\n}';
  const actionExample = `name: Business rules\non: [pull_request, workflow_dispatch]\npermissions:\n  contents: read\njobs:\n  compare:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1\n        with:\n          persist-credentials: false\n      - name: Compare business behavior\n        id: compare\n        uses: ./tools/silentchange\n        with:\n          baseline: checks/baseline.mjs\n          candidate: checks/candidate.mjs\n          contract: checks/contract.json\n      - name: Keep the evidence\n        if: always() && steps.compare.outputs.report-path != ''\n        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9\n        with:\n          name: silentchange-evidence\n          path: \${{ steps.compare.outputs.artifact-path }}`;
  return (
    <>
      <section className="page-heading guide-heading">
        <div>
          <h1>Make your first check count.</h1>
          <p>
            Set up with your agent. Keep the business promise in view.
          </p>
        </div>
        <a
          className="button secondary"
          href={`${import.meta.env.BASE_URL}downloads/silentchange-source.zip`}
          download
        >
          <Download size={16} />
          Download source
        </a>
      </section>
      <div className="guide-layout">
        <nav className="guide-nav" aria-label="Guide sections">
          {[
            { id: 'stores', label: 'Store setup', icon: Store },
            { id: 'setup', label: 'Agent setup', icon: Bot },
            { id: 'start', label: 'Start here', icon: BookOpen },
            { id: 'code', label: 'Use your own code', icon: Code2 },
            { id: 'github', label: 'GitHub Actions', icon: GitPullRequest },
            { id: 'trust', label: 'Evidence & trust', icon: ShieldCheck },
          ].map((item) => (
            <button
              key={item.id}
              className={section === item.id ? 'active' : ''}
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => setSection(item.id)}
            >
              <item.icon size={17} />
              {item.label}
              <ArrowRight size={14} />
            </button>
          ))}
          <div className="guide-aside-note">
            <span>Small surface. Clear evidence.</span>
            <p>
              SilentChange v0.3 checks retail, digital, subscription, and custom
              store rules with explicit evidence.
            </p>
          </div>
        </nav>
        <article className="guide-article">
          {section === 'stores' && <StoreSetupView onNotify={onNotify} />}
          {section === 'setup' && <AgentSetupView onNotify={onNotify} />}
          {section === 'start' && (
            <>
              <div className="guide-article-title">
                <span className="guide-feature-icon">
                  <GitCompareArrows size={25} />
                </span>
                <div>
                  <h2>Three steps to a useful answer.</h2>
                  <p>Did the update keep the behavior you approved?</p>
                </div>
              </div>
              <div className="guide-step">
                <span>01</span>
                <div>
                  <h3>Write down the business promise.</h3>
                  <p>
                    A contract is an independent set of rules and test cases.
                    “Free shipping at $250” becomes checks just below, at, and
                    above the threshold. Review the expected results before
                    using them as your reference.
                  </p>
                </div>
              </div>
              <div className="guide-step">
                <span>02</span>
                <div>
                  <h3>Give both versions the same inputs.</h3>
                  <p>
                    SilentChange executes the original and updated policies
                    against the same approved scenarios. A changed output is
                    classified by whether each version satisfies the contract.
                  </p>
                </div>
              </div>
              <div className="guide-step">
                <span>03</span>
                <div>
                  <h3>Review the evidence, then decide.</h3>
                  <p>
                    Open any finding to see its input, expected fields, and both
                    actual outputs. Saved reports retain their contract version,
                    so editing today’s rules cannot rewrite yesterday’s result.
                  </p>
                </div>
              </div>
              <div className="guide-highlight">
                <ShieldCheck size={22} />
                <div>
                  <h3>Start with the controlled examples.</h3>
                  <p>
                    The checkout redesign deliberately changes three behaviors.
                    The safe layout refresh preserves all 16 checks under the
                    default contract. These examples execute real policy
                    functions; their changes are seeded and are not attributed
                    to an AI model.
                  </p>
                  <button className="text-link" onClick={onNew}>
                    Run a comparison
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
              <h3 className="guide-subheading">
                What makes a useful contract?
              </h3>
              <p>
                Keep it specific, independently reviewed, and focused on
                meaningful boundaries. Include a passing control, a failure you
                expect to catch, and interactions between rules. A coupon can
                change the shipping charge even when shipping code looks
                untouched.
              </p>
              <p>
                Passing the checks means the asserted fields matched for those
                inputs. It does not prove that every possible behavior is
                correct.
              </p>
            </>
          )}
          {section === 'code' && (
            <>
              <div className="guide-article-title">
                <span className="guide-feature-icon">
                  <Terminal size={25} />
                </span>
                <div>
                  <h2>Bring a real comparison.</h2>
                  <p>
                    Run trusted code locally. Review portable evidence here.
                  </p>
                </div>
              </div>
              <h3 className="guide-subheading">
                1. Download and run the example
              </h3>
              <p>
                Download the source, unzip it, and open a terminal in the{' '}
                <code>silentchange</code> folder. Use Node.js 22.12 or later.
                The CLI itself has no runtime dependencies; install the
                development dependencies to run the web workspace.
              </p>
              <Code
                content={exampleCommand}
                label="Run the controlled example"
                onCopy={copy}
              />
              <p className="guide-caption">
                The seeded example writes the report and exits with code 1
                because it finds regressions.
              </p>
              <h3 className="guide-subheading">2. Connect your two versions</h3>
              <p>
                Each adapter exports an <code>evaluate(input)</code> function
                and returns JSON-compatible output. Wrap the actual business
                logic you want to compare. Inputs can describe a cart, a return,
                or a custom JSON scenario. Store-specific context can travel with
                each cart or return; the complete runnable adapters are in{' '}
                <code>examples/</code>.
              </p>
              <Code
                content={adapterCode}
                label="Adapter shape — connect your own function"
                onCopy={copy}
              />
              <p>
                Keep the contract independent of the updated code. Supply
                expected fields such as <code>shippingCents</code> or{' '}
                <code>eligible</code>, then run both adapters against the same
                cases.
              </p>
              <Code
                content={adapterCommand}
                label="Run local adapters"
                onCopy={copy}
              />
              <div className="guide-exit-codes">
                <div>
                  <code>0</code>
                  <span>All checks pass</span>
                </div>
                <div>
                  <code>1</code>
                  <span>Regression or baseline drift</span>
                </div>
                <div>
                  <code>2</code>
                  <span>Invalid input or execution error</span>
                </div>
              </div>
              <p className="note">
                Adapters run as trusted local code with your user permissions.
                Worker timeouts limit execution time; they do not sandbox the
                code.
              </p>
              <h3 className="guide-subheading">3. Import and review</h3>
              <p>
                Import the full JSON report to inspect results in this
                workspace. SilentChange checks its structure, classifications,
                totals, and contract fingerprint. The browser reads the evidence
                file; it does not execute the adapter.
              </p>
              <div className="guide-actions">
                <button className="button primary" onClick={onImport}>
                  <Upload size={16} />
                  Import JSON report
                </button>
                <button
                  className="button secondary"
                  onClick={() =>
                    downloadFile(
                      'silentchange-contract.json',
                      JSON.stringify(DEFAULT_CONTRACT, null, 2)
                    )
                  }
                >
                  <FileJson size={16} />
                  Example contract
                </button>
              </div>
            </>
          )}
          {section === 'github' && (
            <>
              <div className="guide-article-title">
                <span className="guide-feature-icon">
                  <GitPullRequest size={25} />
                </span>
                <div>
                  <h2>Make behavior part of the review.</h2>
                  <p>Run the same comparison in a GitHub Actions workflow.</p>
                </div>
              </div>
              <p>
                The source includes a reusable composite Action. It evaluates
                two explicit adapters or JSON snapshot files, generates JSON, HTML, and Markdown
                reports, and fails the check when it finds regressions, baseline
                drift, or execution errors.
              </p>
              <h3 className="guide-subheading">
                Connect the code you actually want to protect
              </h3>
              <p>
                Copy the SilentChange source into{' '}
                <code>tools/silentchange</code> in your repository. Add your
                adapters or snapshots and independent contract under <code>checks/</code>,
                then save this workflow as{' '}
                <code>.github/workflows/business-rules.yml</code>. Paths are
                relative to your checked-out repository.
              </p>
              <Code
                content={actionExample}
                label="Run comparisons on pull requests"
                onCopy={copy}
              />
              <p>
                Each adapter must load the intended version of your application.
                The Action does not infer a baseline revision or automatically
                scan every changed file. The full guide in{' '}
                <code>docs/GITHUB_ACTION.md</code> includes separate-checkout
                examples and all inputs.
              </p>
              <div className="guide-highlight">
                <ShieldCheck size={22} />
                <div>
                  <h3>Keep the report even when the check fails.</h3>
                  <p>
                    The upload step runs after the comparison and attaches the
                    evidence to the workflow. Download{' '}
                    <code>evidence.json</code> and import it here to review the
                    exact outcomes.
                  </p>
                </div>
              </div>
              <p className="note">
                Adapters execute code from your checkout. Use a pull_request
                workflow with read-only permissions, no secrets, and a
                GitHub-hosted runner for changes you have not reviewed.
              </p>
              <div className="guide-actions">
                <button className="button primary" onClick={onImport}>
                  <Upload size={16} />
                  Import workflow evidence
                </button>
              </div>
            </>
          )}
          {section === 'trust' && (
            <>
              <div className="guide-article-title">
                <span className="guide-feature-icon">
                  <Fingerprint size={25} />
                </span>
                <div>
                  <h2>Know what the result means.</h2>
                  <p>Traceable observations, with their limits in view.</p>
                </div>
              </div>
              <h3 className="guide-subheading">Five outcomes, kept distinct</h3>
              <div className="guide-table-wrap">
                <table className="guide-table">
                  <thead>
                    <tr>
                      <th>Outcome</th>
                      <th>Original</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <span className="guide-dot green" />
                        Preserved
                      </td>
                      <td>Matches</td>
                      <td>Matches</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="guide-dot orange" />
                        Regression
                      </td>
                      <td>Matches</td>
                      <td>Fails</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="guide-dot amber" />
                        Baseline drift
                      </td>
                      <td>Fails</td>
                      <td>Fails</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="guide-dot green" />
                        Fixed
                      </td>
                      <td>Fails</td>
                      <td>Matches</td>
                    </tr>
                    <tr>
                      <td>
                        <span className="guide-dot orange" />
                        Check error
                      </td>
                      <td colSpan={2}>Either execution could not complete</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <h3 className="guide-subheading">
                The contract travels with the evidence
              </h3>
              <p>
                Every report includes the exact rules and scenarios it used,
                with a SHA-256 fingerprint of that contract. Import verifies the
                fingerprint and recomputes the report’s classifications and
                summary from the supplied evidence.
              </p>
              <p>
                The fingerprint detects accidental contract changes. It does not
                authenticate who ran the code or prove that imported outputs are
                genuine. Imported evidence is always labeled as imported,
                including uploaded example reports.
              </p>
              <p>
                JSON snapshot mode compares supplied observations without running
                the store. Missing scenario inputs remain errors. Keep the
                capture method and source versions with your evidence.
              </p>
              <h3 className="guide-subheading">
                Only named fields are assertions
              </h3>
              <p>
                An output may contain more fields than the contract specifies.
                You can inspect them, but only the expected fields affect the
                result. The inspector marks the others “Not asserted.” Uncovered
                inputs and external side effects remain outside the result.
              </p>
              <div className="guide-highlight">
                <FolderLock size={23} />
                <div>
                  <h3>Your browser is your workspace.</h3>
                  <p>
                    The latest 30 reports and your active contract are stored in
                    this browser. There is no account sync, code upload, or AI
                    provider call. Browser storage can be cleared or fill up;
                    export JSON to keep a portable copy.
                  </p>
                </div>
              </div>
              <h3 className="guide-subheading">Share evidence thoughtfully</h3>
              <p>
                HTML and Markdown exports include the full comparison. Reports
                can contain test inputs, observed outputs, and local source
                paths. Review these before sharing; SilentChange does not
                automatically redact them.
              </p>
            </>
          )}
        </article>
      </div>
    </>
  );
}
