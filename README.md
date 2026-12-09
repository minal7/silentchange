<h1 align="center">SilentChange</h1>

<p align="center"><strong>The UI changed. So did free shipping.</strong></p>

<p align="center">
  Catch the business rules a refactor quietly changes.<br>
  Compare two versions against explicit expectations. Give your agent the evidence to fix what broke.
</p>

<p align="center">
  <a href="https://github.com/minal7/silentchange/actions/workflows/ci.yml"><img src="https://github.com/minal7/silentchange/actions/workflows/ci.yml/badge.svg" alt="Verify SilentChange CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-78746f?style=flat-square" alt="MIT license"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-22.12%2B-416c3b?style=flat-square" alt="Node.js 22.12 or later"></a>
</p>

<p align="center">
  <a href="https://silentchange.fubg.chatgpt.site/">Live demo</a> ·
  <a href="#set-up-with-your-agent">Agent setup</a> ·
  <a href="docs/STORES.md">Set up your store</a> ·
  <a href="#try-it-locally">Quickstart</a> ·
  <a href="docs/GITHUB_ACTION.md">GitHub Action</a> ·
  <a href="docs/CLI.md">CLI reference</a>
</p>

<p align="center">
  <a href="docs/media/silentchange-launch.mp4">
    <img src="docs/media/silentchange-launch.gif" width="960" alt="SilentChange v0.3 launch film: a quiet shipping regression, actual before-and-after evidence, store setup presets, and agent repair prompts.">
  </a>
</p>

<p align="center">
  <a href="docs/media/silentchange-launch.mp4">Watch the v0.3 launch film — 40 seconds with sound</a> ·
  <a href="docs/media/launch-poster.jpg">Static preview</a> ·
  <a href="docs/media/silentchange-launch.vtt">Captions</a><br>
  <sub>Actual application captures. The example changes are deliberately seeded.</sub>
</p>

## Try the idea before installing

**[Open the interactive demo](https://silentchange.fubg.chatgpt.site/)** and inspect the shipping finding. A $270 basket keeps its $27 coupon, but free shipping becomes $15. The independent contract says shipping should still be $0.

Switch to **Playground** to change a policy and run the contract. Open **Get started → Store setup** to choose your store type, currency, and integration route, then download the configuration or copy a tailored prompt for your coding agent. The workspace runs in your browser; no account, model API key, or server-side report storage is required.

## Your store, your rules

Start with a physical store, digital products, subscriptions, or your own JSON business rules. Use the same engine with Shopify, WooCommerce, a custom backend, or an existing testing tool by supplying local adapters or exported observations.

| Store or workflow | Useful first checks |
| --- | --- |
| **Physical goods** | Shipping thresholds, coupon interactions, return windows, restocking fees |
| **Digital products** | Discounts, refund eligibility, refund amounts |
| **Subscriptions** | Active renewals, cancellation, trials |
| **Custom / headless / B2B** | Inventory boundaries, customer tiers, region rules, or other JSON outcomes you specify |

**[Build your setup in the demo](https://silentchange.fubg.chatgpt.site/#guide)** or use a preset directly:

```sh
node cli/silentchange.mjs init .silentchange --preset retail --currency USD
node cli/silentchange.mjs doctor
node cli/silentchange.mjs run --format html --out store-review.html
```

The starter deliberately catches a regression and exits **1**. Review its promises, connect your own outputs, and rerun with the same command. **JSON snapshot mode** works without writing an adapter: add `--mode snapshot` to `init`, then supply observations from both versions in the generated format.

The [store guide](docs/STORES.md) explains the setup routes, currencies, custom scenarios, and platform-specific considerations. Shopify and WooCommerce are integration targets, not installed live connectors; raw platform exports need to be mapped to the observations you want to check.

## Set up with your agent

Use Codex, Claude Code, Cursor, or any coding agent with repository and terminal access. Choose the task you actually want:

| Start here | The agent should leave you with |
| --- | --- |
| **[Try the starter](docs/prompts/try-silentchange.md)** | A local workspace, a failing example, a passing control, and two HTML reports |
| **[Connect my repository](docs/prompts/integrate-silentchange.md)** | Real adapters or recorded observations, independent expectations, demonstrated controls, and a CI workflow |

Copy this short request, or open either full prompt above:

```text
Set up SilentChange v0.3.0 in this project.
Read https://github.com/minal7/silentchange/blob/v0.3.0/docs/AGENT_SETUP.md
and follow its “Integrate one real rule” prompt.
Choose the right store preset, currency, and adapter or JSON snapshot route.
Start with one meaningful business rule. Preserve a stable baseline,
write independent expected values, prove a passing and a failing control,
and show me the saved evidence. Never change expectations just to make a check pass.
Use custom JSON inputs when the rule needs store-specific data.
```

The [complete setup guide](docs/AGENT_SETUP.md) includes exact commands and what a successful integration must demonstrate. Prompts use the source release; they do not assume an npm registry package exists.

## Try it locally

Use **Node.js 22.12 or later**. The CLI needs no dependency installation.

```sh
git clone --branch v0.3.0 https://github.com/minal7/silentchange.git
cd silentchange
node cli/silentchange.mjs --fixture checkout-redesign --format html --out review.html
```

Open `review.html`. This command deliberately exits **1**: it caught three seeded regressions and saved their evidence. Run the passing control separately; it exits **0**:

```sh
node cli/silentchange.mjs --fixture safe-refactor --format html --out passing.html
```

| Same 8-rule contract | Scenarios | Regressions | Preserved |
| --- | ---: | ---: | ---: |
| Checkout redesign | 16 | **3** | 13 |
| Safe layout refresh | 16 | **0** | 16 |

Existing report files are protected. Use a new filename when repeating a command, or use `--force` deliberately.

### Create a store-specific starter

```sh
node cli/silentchange.mjs init digital-checks --preset digital --currency EUR --mode snapshot
node cli/silentchange.mjs doctor digital-checks
node cli/silentchange.mjs run digital-checks --format html --out digital-review.html
```

This `init` command creates a new `digital-checks/` folder with the chosen contract, baseline/candidate examples, saved run configuration, instructions, and a workflow example. It refuses to overwrite an existing setup. `doctor` checks the runtime, contract, and input files without executing adapters; it also checks snapshot coverage. Follow the generated README to run both controls, then connect your actual business logic or captured outputs.

### Explore the workspace

```sh
npm ci
npm run dev
```

Open the local address shown in the terminal. Inspect findings, edit contracts, run policy experiments, or import CLI evidence. Reports and contract versions stay in your browser; export important evidence as HTML, Markdown, or JSON.

## What you get

| Capability | Why it matters |
| --- | --- |
| **Independent expectations** | Check both versions against a declared business rule. A shared mistake appears as baseline drift. |
| **Evidence for every finding** | See the input, expected fields, and both outputs. Distinguish regressions, fixes, preserved behavior, drift, and errors. |
| **Agent setup prompts** | Give your coding agent a concrete integration task with observable completion criteria. |
| **Starter + setup checks** | Create a runnable example with `init`; diagnose its structure with `doctor`. |
| **Store presets + saved configuration** | Start with physical goods, digital products, subscriptions, or a custom rule; rerun with one command. |
| **Currency-aware contracts** | Display and enter the correct integer minor units, including zero-decimal JPY and three-decimal KWD. |
| **JSON observations** | Compare exports from another language, hosted platform, or existing test runner without executing adapter code. |
| **Custom inputs and context** | Check inventory, renewal states, regions, customer tiers, and other explicitly declared behavior. |
| **Copy finding / repair prompt** | Move one verified finding into an issue or coding agent, with the contract and actual values attached. |
| **Versioned contracts** | Edit tomorrow's expectations without rewriting yesterday's reports. |
| **Interactive playground** | Explore thresholds, coupon interactions, rounding, caps, and return boundaries before running the full contract. |
| **Local adapters + GitHub Action** | Run the same engine on your application logic and keep portable evidence even when CI fails. |

## Use your own code

Provide two trusted ESM modules exporting `evaluate(input)` and a contract with independently reviewed expected values. Start with the runnable adapters:

```sh
node cli/silentchange.mjs \
  --baseline examples/baseline.mjs \
  --candidate examples/candidate.mjs \
  --contract examples/contract.json \
  --out local-evidence.json
```

Import the JSON through **Import report** in the workspace. Replace the adapter paths with your application logic when ready. The [adapter guide](examples/README.md) explains the interface; the [GitHub Action guide](docs/GITHUB_ACTION.md) includes a complete workflow that fails on findings and preserves reports.

A baseline must load a stable implementation. Copying an adapter that still imports the candidate's mutable code does not create an independent baseline.

## Scope and trust

- **Explicit coverage:** contracts support carts, returns, optional context, and custom JSON inputs. Only declared scenarios and expected fields are checked; business rules are not inferred from a repository.
- **Honest integrations:** local adapters run your code; JSON snapshots compare supplied observations and do not authenticate how those observations were captured. Missing observations are errors. Store setup does not automatically install a platform connector.
- **Trusted execution:** adapters run with your user or CI runner's permissions. Timeouts are not a security sandbox.
- **Reviewable evidence:** hashes identify content, not authenticity. Imported evidence is labeled. Review copied prompts and reports before sharing; no automatic secret redaction is performed.
- **Agent handoff:** copy actions create text for you to review. They do not run an agent, modify code, or post anything automatically.

## Bring one business rule

Have a threshold, discount interaction, or return edge case worth checking? [Share a small reproducible rule](https://github.com/minal7/silentchange/issues/new?template=business_rule.md): one synthetic input, the expected result, and the boundary that makes it interesting.

<details>
<summary><strong>Watch the original 32-second evidence walkthrough</strong></summary>

https://github.com/user-attachments/assets/8d87176c-df92-45e8-a0ad-255b7d9a3bbc

[Download the walkthrough](docs/media/silentchange-demo.mp4) · [Captions](docs/media/silentchange-demo.vtt) · [Media details](docs/MEDIA.md)

</details>

[Contributing](CONTRIBUTING.md) · [Agent contributor guide](AGENTS.md) · [Product specification](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
