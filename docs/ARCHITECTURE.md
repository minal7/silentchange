# SilentChange architecture

**Status:** Implemented public-beta architecture for application v0.3.0, engine v1.1.0, report schema 1. This document describes the delivered source rather than an implementation proposal.

## System shape

SilentChange separates intended business behavior, evaluated implementations, and presentation. A React/Vite app and a local Node CLI share the portable ESM comparison engine and report schema. The browser is a static application with browser-local persistence; it has no backend account or repository service. Node.js 22.12 or later is the supported floor. The core and CLI use built-ins with no runtime npm packages; React/Vite and the other installed packages support browser/build development.

| Layer | Implementation | Responsibility |
| --- | --- | --- |
| Contract | `core/contract.mjs` | Default independent expectations, editable policy template, contract validation |
| Store behavior | `core/policy.mjs` | Pure cart/return calculations, integer-minor-unit arithmetic, strict inputs and policy bounds |
| Store setup | `core/store-presets.mjs`, `src/store-setup.mjs` | Shared presets and validation; downloadable settings and tailored agent prompts |
| Currency | `core/money.mjs`, `src/amount-input.mjs` | Exact integer minor units and currency-aware formatting/entry |
| Observations | `cli/snapshots.mjs`, `cli/project-config.mjs` | Validated JSON observation lookup, stable file hashes, saved run paths |
| Fixtures | `core/fixtures.mjs` | Four hand-authored baseline/candidate configurations |
| Engine | `core/engine.mjs` | Execute both sides, classify, snapshot, hash, validate, summarize |
| Types | `core/types.ts`, `core/index.d.mts` | Shared report/contract/input interfaces and ESM declarations |
| Web state | `src/App.tsx`, `src/workspace.mjs`, `src/lib.ts` | Navigation, contract, bounded history, selected report, onboarding, import, recoverable storage |
| Views | `src/components/` | Comparisons, Contracts, Playground, Guide, dialogs, evidence formatting |
| CLI | `cli/silentchange.mjs`, `cli/adapters.mjs`, `cli/adapter-worker.mjs` | Argument handling, trusted child-process adapters, provenance, output, exit codes |
| Exporters | `core/export.mjs` | Escaped Markdown and self-contained HTML from complete report snapshots |
| GitHub Action | `action.yml`, `scripts/github-action.mjs` | Trusted adapters or JSON observations, report outputs, job summary, findings/error gates |
| Distribution | `scripts/package-source.mjs`, `scripts/test-package.mjs`, `public/downloads/` | Allowlisted source ZIP and a separate offline CLI-tarball installation check |

`examples/` provides a contract and runnable baseline/candidate adapters. `tests/` covers engine and CLI behavior. `docs/` contains the product specification, this architecture, CLI reference, and launch plan. The repository also includes a CI workflow, README, license, and contribution guidance.

## Shared engine and equality

A contract contains rules and scenarios. Each scenario names a rule, a supported cart/return or custom JSON input, a nonempty expected object, and a display field. The default has eight rules and sixteen scenarios.

`runComparison` builds baseline and candidate evaluators from a fixture or custom candidate policy. `runAdapterComparison` performs the shared work:

1. Validate the contract and adapter metadata.
2. Clone and freeze the contract snapshot; copy applicable implementation policies.
3. For each scenario, evaluate baseline and candidate with separate cloned inputs.
4. Capture actual JSON outputs or an error for each side.
5. Compare both observations with the same explicit expectation.
6. Derive mismatches, classifications, policy-change evidence, and summary counts.
7. Attach creation time, measured duration, provenance, and the contract SHA-256; freeze the generated report.

Scenarios run in order. The two sides of one scenario evaluate concurrently. The browser's controlled evaluator is pure and synchronous; the common engine also accepts asynchronous adapters. Substantive outcomes are deterministic for fixed inputs and implementations. Time, measured duration, and run ID are run-specific.

Only top-level fields named in `expected` are assertions. Canonical JSON equality ignores object-key order while preserving array order and value distinctions. Nested expected values must match completely. Additional observed fields are preserved for inspection; their change alone does not fail a scenario.

| Baseline matches | Candidate matches | Serialized classification |
| --- | --- | --- |
| Yes | Yes | `pass` |
| Yes | No | `regression` |
| No | Yes | `fixed` |
| No | No | `baseline-drift` |

An exception, invalid output, or execution failure overrides that table with `error`. The completed side remains in the evidence. An unasserted output change and a contract violation are different facts; the report records both `changed` and `status`.

## Numeric model and contract lifecycle

Money uses nonnegative integer minor units in the optional contract currency, defaulting to USD. `core/money.mjs` validates the currency and formats its correct precision, including JPY (0 decimals) and KWD (3 decimals). Existing fields ending in `Cents` keep their names for compatibility. Rates use integer basis points. The pure policy evaluator performs half-up rounding with integer arithmetic; validation bounds keep multiplication within safe integer limits. Shipping qualification can use the original or discounted subtotal and an inclusive or exclusive threshold. Returns have a separate inclusive/exclusive day boundary. Discounts are limited to both the configured cap and the subtotal; empty carts have zero shipping.

`DEFAULT_CONTRACT` contains literal independently declared expectations. The Contracts view converts decimal strings exactly into currency minor units/basis points, validates bounds, and previews `createContract` output. That generator derives a new explicit specification from the approved policy through a separate code path rather than executing `evaluateStore` or the candidate.

A substantive save increments the version. Semantically equivalent formatting does not create a version. The active contract is saved separately from reports, and the next comparison receives its snapshot. Earlier evidence is never recomputed when the user changes intended behavior. Tests exercise regenerated expectations and labels, including difficult boundary policies.

The UI edits this storefront template. It does not provide a general arbitrary-scenario authoring interface. CLI contracts can supply arbitrary custom JSON scenarios or cart/return scenarios with context, under the supported rule categories. Built-in sample functions reject custom/context inputs; adapters or captured observations must implement those cases.

## Web interaction and state boundaries

`App.tsx` owns the active page, saved contract, report collection, selected report ID, onboarding state, import dialog, recovery state, and global notices. Navigation uses the four hash routes. Page components own transient edits, search/filter/pagination state, dialogs, and playground inputs.

`ComparisonView` is keyed by report ID. Selecting a different history entry therefore resets its previous detail and filter state. Findings sort by errors, regressions, baseline drift, fixes, and passes. Pagination displays six rows. These presentation operations do not mutate reports or limit exports.

`PlaygroundView` always evaluates the shipped original policy and its edited candidate against the same input. It reports raw output differences. Running the full contract uses the saved scenario set and returns a new custom-policy report; it does not silently add the exploratory basket to the contract.

Custom candidates have `fixtureId: null`, a custom title, their supplied policy snapshot, and an in-memory policy source label. The workspace calls them **Policy experiment**. Controlled fixture provenance does not imply a coding agent was invoked.

The initial walkthrough is an inline, dismissible cue rather than a modal tour. Native dialogs use unique title/description IDs, initial heading focus, and focus restoration. Backdrop clicks require a pointer sequence that starts and ends outside, so a selection drag does not accidentally dismiss evidence. The mobile drawer manages focus and inert background content; navigation and playground tabs remain keyboard operable.

## Report persistence and import

The report is the unit of review, storage, and portability. `silentchange.workspace.v1` stores the active contract, at most thirty reports, selected report ID, and onboarding dismissal in `localStorage`. `src/workspace.mjs` separates storage reads/writes from React state and accepts an injected storage port for tests. Adding a report deduplicates by ID and retains the newest thirty entries. Importing an existing ID replaces that complete entry and marks its imported provenance; it does not merge scenario fields or create another row.

Startup validates the workspace version and saved structures, then asynchronously verifies each retained contract digest. Invalid or duplicate reports are excluded from the usable view; if none remain, the app creates the controlled checkout report. Invalid active-contract settings also trigger recovery rather than a silent reset.

Recovery preserves the original raw payload and pauses autosaving. On explicit replacement, a separate copy under `silentchange.workspace.recovery.v1` is attempted when storage permits. A persistent banner offers download of the original data or an explicit action to replace the saved workspace with recovered state. Merely reading a damaged workspace never overwrites it. A recovery download is a workspace payload for inspection, not a single report accepted by the report importer.

Quota or storage-access failure leaves the in-memory workspace usable, with a visible export warning. Storage is per browser and origin, with no cross-device synchronization or app-provided encryption. New runs while autosave is paused remain in memory until exported or the user chooses to resume saving with recovered state.

The import dialog retains errors and shows a busy state while checking a file. It recognizes contract-only JSON, finding excerpts, and workspace backups and directs the user to a complete report. Browser file import enforces a **5 MiB byte limit**, parses JSON, and calls `verifyReport`. Rejected imports leave current state untouched. Accepted reports receive an `importedAt` timestamp, so even an uploaded controlled example is visibly external evidence.

`validateReport` checks both structure and internal consistency. It validates contract/scenario alignment, IDs, allowed values, outputs and error correspondence, expected-field mismatches, pass/changed flags, classifications, policy-change entries, and derived summaries. It is defensive against malformed values and unsafe property names.

Current bounds include:

| Boundary | Limit |
| --- | --- |
| Browser file import | 5 × 1,024 × 1,024 bytes |
| Entire report traversal | 200,000 nodes, nesting depth 32, bounded total text |
| Object fields and array length | At most 100 object keys and 1,000 array entries |
| Contract rules/scenarios | At most 100 rules and 1,000 scenarios |
| One observed output | At most 100,000 serialized characters, with additional JSON depth/shape limits |
| Browser history | 30 unique report IDs |

These checks limit accepted data and reject fabricated internal classifications. They do not establish that the supplied observations came from actual execution.

## Content fingerprints and provenance

`contractDigest` computes SHA-256 over canonical JSON with sorted object keys. Web Crypto requires a secure browser context or a supported Node environment. `verifyReport` performs structural/consistency validation and checks that the digest matches the embedded contract.

**The digest is not authentication.** A report author can fabricate outputs and calculate a matching contract hash. There is no signature, trusted execution attestation, or remote origin verification. A matching digest establishes which contract content the report identifies.

Generated fixture reports identify deliberately seeded examples. Custom browser policies identify their in-memory origin. Local reports include adapter paths and entry-file hashes, real Git metadata when available, and execution-limit information. On browser upload, the Imported label takes precedence over the report author's original origin description.

## Trusted local adapter execution

The CLI resolves two local ESM adapter files and an explicit contract. Each call to an adapter runs in a fresh Node child process. Baseline and candidate receive independent copies of the same scenario input. Each child is terminated after completion, error, or timeout.

The timeout defaults to 5,000 ms and is configurable from 50 to 60,000 ms. Console output is bounded at 256,000 bytes. Premature exits, invalid IPC messages, exceptions, non-JSON values, and oversized output produce errors. Logs are not copied into report evidence.

This is **not an untrusted-code sandbox**. Child adapters inherit the user's permissions and environment and can access files, start processes, or use the network. Fresh processes isolate scenario state and support timeouts; they do not eliminate side effects or authenticate execution.

Entry files are hashed before execution and checked again afterward. The CLI records actual Git revision/dirty state when available. It does not snapshot imported dependency trees or external services. Stable worktrees, pinned dependencies, and deterministic test services remain developer responsibilities.

CLI exit codes are 0 for pass/fixed-only reports, 1 for regression or baseline drift, and 2 for execution/configuration/output failure. Code 2 has priority. Existing output files require `--force`. JSON is the importable evidence format; Markdown and HTML serve human review. See [CLI.md](CLI.md) for exact commands.

## Reusable GitHub Action

The root `action.yml` is a composite Action using `scripts/github-action.mjs`. The consumer checks out its repository first. The Action installs Node 24, then compares trusted baseline/candidate adapters or JSON snapshots against an explicit contract without an npm installation for SilentChange.

Input paths are repository-relative and must stay inside the checkout; symlinks are rejected. The report directory defaults to `silentchange-report`, and existing output files are protected. Inputs also configure a 50–60,000 ms scenario timeout and `fail-on-findings`, which defaults to true.

The runner writes `evidence.json`, `report.html`, and `report.md`; exposes status, exit code, paths, and counts; and writes a job summary. A following gate fails the step for findings unless explicitly allowed. Execution/configuration errors always fail. A consumer-controlled artifact-upload step can preserve evidence after a finding. The Action does not post comments, publish reports, or automatically discover code or policy.

The execution boundary is still trusted adapter code with runner permissions. The calling workflow controls credentials, permissions, artifact access, and retention. Exact workflow examples and outputs are in [GITHUB_ACTION.md](GITHUB_ACTION.md).

## Export and source distribution boundaries

JSON preserves the complete report. Markdown and HTML include all scenarios, observations, expectations, errors, frozen contract, and provenance. The asynchronous HTML/Markdown exporters take a stable report copy, validate it, and verify its contract fingerprint before rendering; callers await their result. They escape untrusted content and preserve Imported/Policy experiment provenance. Markdown code fences account for embedded backticks. HTML contains no executable scripts or remote asset dependencies.

The UI exports the full selected report regardless of current filters. Its single-finding download is an explicitly smaller artifact and is not accepted as a full report import. A saved contract download is likewise a specification, not a report.

`npm run package:source` creates `public/downloads/silentchange-source.zip` using Node built-ins and an allowlist. The archive contains a `silentchange/` project folder and excludes installed dependencies, build output, environment files, private workspace metadata, generated reports, and itself. Fixed timestamps and sorted entries support reproducible packaging for unchanged inputs on the same compression implementation. Packaging is separate from the Vite build, so maintainers regenerate the ZIP after changing included source or docs. `npm run test:package` is a different check: it packs the CLI npm tarball, installs it offline into a temporary consumer, and exercises the installed executable and ESM exports without publishing to a registry.

## Verification and operational limits

Engine tests cover literal expectations, all fixture outcomes, cents/rounding boundaries, contract edits, baseline drift/fixes, snapshot independence, error capture, import consistency, malformed JSON bounds, hash stability, and policy-change evidence. CLI tests exercise real commands, trusted modules, process failures/timeouts, output protection, and hostile export strings.

The automated release gates are `npm test`, `npm run build`, and `npm run test:package`; the suite also covers workspace recovery and Action behavior. The principal browser flows exercised during development include: default 16/3/13 counts, safe 16/0 control, contract-v2 changes preserving v1 history, checkout/return output changes, custom provenance, and JSON download/import. The source ZIP handoff was checked, and browser layouts were inspected at 390px mobile and 768px tablet widths with no application console errors observed in those flows. Responsive styles, semantic forms, native dialogs, focus treatments, and reduced-motion behavior are implemented; no formal accessibility certification or universal performance score is claimed.

The included GitHub Actions workflow is configured for Node 22, 24, and 26, installs locked development dependencies, runs tests/build/package checks, and checks the contrasting fixture exit codes. Inclusion of that file does not claim that a remote run completed successfully. The reusable Action is a separate integration surface from this project-maintenance workflow.

## Decisions and consequences

| Choice | Benefit | Limit |
| --- | --- | --- |
| Shared ESM core | Browser and CLI use the same classification | Common modules must remain runtime-portable |
| Explicit independent expectations | Reviewable and reproducible business rules | Users must state intended behavior and review generated templates |
| Snapshots inside reports | Stable history and portable inspection | More data per report |
| Browser-local workspace | Immediate use without accounts | Origin-specific storage and quota limits |
| Explicit recovery before saving | Preserves damaged original data for inspection | Saving pauses until the user deliberately replaces recovered state |
| Controlled fixtures | Deterministic examples of detection | No evidence about a coding agent's failure rate |
| Trusted child-process adapters | Real application integrations with explicit failures | Local code still has user-level capabilities |
| Strict validation and SHA-256 | Consistent evidence and identifiable contract content | No authentication of external execution |
| Reusable composite Action | Consistent CI gates and portable evidence | Consumer workflow remains responsible for trust, permissions, and sharing |
| Static source distribution | Runnable handoff without package publication | Source ZIP must be regenerated after source edits |

Future authenticated repository integrations, real-agent execution, additional domains, and shared team history are described separately in [PRODUCT_SPEC.md](PRODUCT_SPEC.md). They are not part of the delivered runtime.


## Store setup and observed-data comparisons

The store setup view and CLI share `normalizeStoreSetup` and `createStoreContract`.
Presets define explicit controlled examples for physical goods, digital products,
subscriptions, and inventory. The browser downloads `silentchange-store.json`
for `init --config`; the generated setup retains those choices in `store.json`.
`silentchange.json` records the paths used by subsequent `run` commands. Changing
setup metadata does not rewrite an existing approved contract.

For snapshot comparisons, each JSON file contains one observation per canonical
input. Duplicate inputs are rejected, missing observations become execution
errors, and actual outputs are never filled from expected values. Snapshot
files are hashed before and after comparison. Evidence labels distinguish
supplied snapshots from executed adapters; neither hashes nor labels authenticate
the original recording process. The same file paths work in the GitHub Action.

Custom and contextual inputs pass unchanged to a user's adapter or observation
lookup. The controlled storefront evaluator rejects them because it does not
implement arbitrary inventory, subscription, tax, or customer-group logic.
