# Changelog

## 0.1.0 — public beta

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
- A configured Node 22/24/26 CI matrix; remote execution results must be checked separately.

### Beta scope

Node.js 22.12 or later is required. The current contract schema supports cart and return inputs. Controlled fixtures are not a model benchmark. Passing checks cover only declared scenarios and asserted fields. Local adapters are trusted executable code, and a contract hash does not authenticate imported execution. The browser has no shared report backend, hosted account system, or automatic secret redaction.
