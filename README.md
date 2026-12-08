<h1 align="center">SilentChange</h1>

<p align="center"><strong>The UI changed. So did free shipping.</strong></p>

<p align="center">
  Catch the business rules a refactor quietly changes.<br>
  Compare two versions against explicit expectations. See the evidence for every finding.
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-78746f?style=flat-square" alt="MIT license"></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-22.12%2B-416c3b?style=flat-square" alt="Node.js 22.12 or later"></a>
</p>

<p align="center">
  <a href="#try-it">Try it</a> ·
  <a href="docs/GITHUB_ACTION.md">GitHub Action</a> ·
  <a href="docs/CLI.md">CLI reference</a>
</p>

<p align="center">
  <a href="docs/media/silentchange-demo.mp4">
    <img src="docs/media/silentchange-demo.gif" width="960" alt="SilentChange reviewing a controlled storefront change, with the expected, before, and after values behind its findings.">
  </a>
</p>

<p align="center">
  <a href="docs/media/silentchange-demo.mp4">Watch the 32-second walkthrough</a> ·
  <a href="docs/media/demo-poster.jpg">Static preview</a><br>
  <sub>Real application output. Deliberately seeded changes, not an AI model benchmark.</sub>
</p>

<details>
<summary><strong>Watch the 32-second walkthrough with playback controls</strong></summary>

https://github.com/user-attachments/assets/8d87176c-df92-45e8-a0ad-255b7d9a3bbc

[Download the MP4](docs/media/silentchange-demo.mp4) · [Captions](docs/media/silentchange-demo.vtt) · [Media details](docs/MEDIA.md)

</details>

## Try it

Use **Node.js 22.12 or later**. The CLI needs no dependency installation.

```sh
git clone https://github.com/minal7/silentchange.git
cd silentchange
node cli/silentchange.mjs --fixture checkout-redesign --format html --out review.html
```

Open `review.html` in your browser. The comparison deliberately exits **1**: it caught three seeded regressions and saved their evidence. Run the passing control separately; it exits **0**:

```sh
node cli/silentchange.mjs --fixture safe-refactor --out passing.json
```

| Same 8-rule contract | Scenarios | Regressions | Preserved |
| --- | ---: | ---: | ---: |
| Checkout redesign | 16 | **3** | 13 |
| Safe layout refresh | 16 | **0** | 16 |

The samples cover shipping, discounts, and returns: exact thresholds, rounding, caps, stacking, and the final eligible day. Existing output files are protected; choose a new name or use `--force` deliberately.

### Explore the workspace

```sh
npm ci
npm run dev
```

Open the local address shown in the terminal. Inspect a finding, edit a contract, or change the candidate policy in **Playground**. Reports and contract versions stay in your browser; export important evidence as HTML, Markdown, or JSON. No account or model API is required.

## What you get

| Capability | Why it matters |
| --- | --- |
| **Independent expectations** | Check both versions against a declared business rule. A shared mistake appears as baseline drift. |
| **Evidence for every finding** | See the input, expected fields, and both outputs. Distinguish regressions, fixes, preserved behavior, drift, and errors. |
| **Versioned contracts** | Edit tomorrow's expectations without rewriting yesterday's reports. |
| **Local adapters + GitHub Action** | Run the same engine on your application logic and retain portable evidence in CI. |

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

## Scope and trust

- **Explicit coverage:** the current schema supports cart and return inputs. Only declared scenarios and expected fields are checked; business rules are not inferred from a repository.
- **Trusted execution:** adapters run with your user or CI runner's permissions. Timeouts are not a security sandbox.
- **Reviewable evidence:** hashes identify content, not authenticity. Reports can contain sensitive inputs and outputs; review them before sharing. No automatic secret redaction is performed.

## Bring one business rule

Have a threshold, discount interaction, or return edge case worth checking? [Share a small reproducible rule](https://github.com/minal7/silentchange/issues/new?template=business_rule.md): one synthetic input, the expected result, and the boundary that makes it interesting.

[Contributing](CONTRIBUTING.md) · [Product specification](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
