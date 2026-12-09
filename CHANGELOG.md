# Changelog

## 0.3.0 — More stores, less setup

- Added a store setup view with shared presets for physical goods, digital products, subscriptions, and custom JSON business rules; downloadable configuration and tailored agent prompts.
- Added currency-aware contracts, exact amount entry, and formatted evidence, including zero-decimal JPY and three-decimal KWD. Historical contracts without a currency retain USD behavior.
- Added custom JSON inputs, optional cart/return context, and a custom rule category. Built-in sample functions reject unsupported context rather than pretending to exercise it.
- Added strict JSON observation comparisons without executable adapters, saved `silentchange.json` paths, and `run` for repeatable one-command comparisons. `doctor` validates snapshot coverage without executing application code.
- Fixed generated coupon-cap scenarios that could miss cap regressions after a store changed its policy, and shipping/discount interactions that missed very small coupons.
- Fixed inconsistent character/byte limits, impossible oversized expectations, and generated reports that exceeded their own import limit.
- Fixed hidden comparison errors and workspace recovery discarding valid history after malformed records.
- Capture baseline output before running the candidate, including when programmatic adapters reuse a mutable object. Adapter calls for a scenario now run sequentially; slow asynchronous comparisons may take longer.
- Reject malformed UTF-8 in setup, configuration, contract, snapshot, and browser report files instead of silently replacing bytes. Accept a single leading UTF-8 byte-order mark while retaining original snapshot bytes for hashing.
- Reject broken saved configuration links before adapter execution; legacy input paths are used only when the configuration entry is absent. Reject explicit null setup fields and invalid report timestamps.
- Verify saved report fingerprints before duplicate filtering and history limits, reject conflicting imported report IDs, and check the report's final size after adding import metadata and before saving it.
- Escape bare carriage returns in Markdown exports so supplied text cannot introduce unintended formatting.
- Deduplicated source ZIP entries and extended installed-package verification for currency-aware custom snapshot checks.
- Refuse symlinked source-package output paths. Added package-path safety tests and a 72-configuration policy boundary matrix.
- Refreshed setup documentation and launch media for the current interface.

## 0.2.0 — Public launch

- Added copyable setup prompts for coding agents, a dedicated agent setup view, and repository instructions in `AGENTS.md`.
- Added dependency-free `init` scaffolding and read-only `doctor` diagnostics, with runnable passing and deliberately failing controls.
- Added per-finding Markdown and agent repair prompts, including explicit provenance, expected values, and clipboard fallback.
- Fixed inherited object properties being displayed as actual output or an asserted field in the evidence inspector.
- Improved secondary-text contrast, mobile setup controls, project metadata, and launch documentation.
- Updated the launch film to show agent setup and the evidence-to-agent handoff.

## 0.1.0 — beta (unreleased)

### Added

- Deterministic before/after comparison against explicit business-rule contracts, with preserved, regression, baseline-drift, fixed, and error outcomes.
- An eight-rule, sixteen-scenario storefront contract covering shipping, returns, discounts, and their boundaries.
- Four controlled fixtures, including a passing control and three independently seeded checkout regressions.
- A browser workspace with evidence inspection, filters, search, pagination, and complete report exports.
- Validated policy editing, expectation previews, immutable contract versions, and a live checkout/returns playground.
- Browser history for the latest thirty reports, remembered selection and onboarding state, and explicit recovery that preserves the original saved payload before replacement.
- JSON import with bounded validation, classification checks, contract SHA-256 verification, persistent error guidance, and imported-origin labeling.
- Standalone HTML, Markdown, and JSON evidence formats; exported text remains data.
- A dependency-free Node CLI for built-in fixtures and trusted local baseline/candidate adapters, with per-scenario processes and timeouts.
- A reusable GitHub Action that writes evidence reports, exposes outcome outputs, and fails on findings or execution errors according to its documented policy.
- Runnable source packaging, offline CLI-package checks, contributor guidance, a security policy, and a reproducible demo script.
- An edited walkthrough from actual app captures, with MP4/GIF previews, a poster, a social-preview image, and WebVTT caption support; the controlled fixture and editorial timing are documented in [the media guide](docs/MEDIA.md).
- A polished README with visual previews, a clear local quick start, and paths to the demo, CLI, reusable Action, and contribution guide.
- Business-rule, bug, and feature issue templates and a focused pull-request template that ask for reproducible evidence, passing controls, and explicit coverage.
- Source downloads that include the complete launch-media set and captions, enforce size limits, and preserve the previous archive when packaging fails.

### Verified revision

[GitHub Actions run 48171178890](https://github.com/minal7/silentchange/actions/runs/48171178890)
passed the Node 22, 24, and 26 jobs and the composite-action job for the initial
application, engine, CLI, and Action commit
[`570130ae356f137242a12a73ed1150732763b706`](https://github.com/minal7/silentchange/commit/570130ae356f137242a12a73ed1150732763b706).
The reusable Action guide includes that reviewed commit pin. Later launch-media,
documentation, packaging, and code revisions must be checked against their own
workflow results before being described as verified. These notes do not assert
that a public release or version tag already exists.

### Beta scope

Node.js 22.12 or later is required. The current contract schema supports cart and return inputs. Controlled fixtures are not a model benchmark. Passing checks cover only declared scenarios and asserted fields. Local adapters are trusted executable code, and a contract hash does not authenticate imported execution. The browser has no shared report backend, hosted account system, or automatic secret redaction.
