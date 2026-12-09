# SilentChange: product specification

**Release:** v0.3.0 public beta

**Updated for launch:** December 8, 2026, Pacific time

**Status:** Implemented behavior specification for the application, CLI, and agent handoffs. Recorded verification and release gates are described in section 11; possible future additions are isolated in section 12.

## 1. Product purpose and delivered scope

SilentChange answers one concrete question:

> Did this change preserve the business behavior we agreed to keep?

It evaluates a baseline and a candidate against the same explicit contract, then exposes the inputs, expected outputs, actual outputs, and classifications behind the result. The delivered storefront contract contains **8 rules and 16 scenarios**, covering shipping, returns, and discounts.

The release includes a React web workspace, a shared deterministic engine, a dependency-free Node CLI, trusted application adapters, a reusable GitHub Action, JSON import, three export formats, and a downloadable source archive. A small initializer, read-only setup diagnostics, copyable agent setup prompts, and per-finding agent handoffs connect the demonstration to real project integration. Node.js 22.12 or later is required for local commands and development; the npm packages support browser/build development rather than the CLI runtime. The first visit runs a controlled example automatically. Accounts, credentials, or a repository connection are not needed to use SilentChange.

The examples contain deliberately seeded changes. They demonstrate detection, not an empirical failure rate for an AI system. The schema supports cart/return inputs with optional context and custom JSON inputs for other declared behaviors. A passing result covers the supplied inputs and asserted fields, not every possible application behavior.

### Delivered experience

| Capability | Delivered behavior |
| --- | --- |
| Default comparison | 16 checks, 3 seeded regressions, 13 preserved scenarios under contract v1 |
| Passing control | 16 checks preserved and 0 regressions under contract v1 |
| Contracts | Ten validated policy settings generate eight readable rules and sixteen explicit scenarios |
| Playground | Both versions execute real policy functions against shared checkout or return inputs |
| Evidence review | Status filters, search, six-row pagination, and complete scenario details |
| Finding handoff | Copy one verified finding as Markdown or a status-aware agent prompt, with selectable text when clipboard access fails |
| Starter setup | `init` creates retail, digital, subscription, or custom examples with currency settings, positive/negative controls, saved run paths, and an inactive workflow example |
| Setup diagnostics | `doctor` checks Node, saved configuration, the JSON contract, and adapter/snapshot files; it checks snapshot coverage without importing or executing adapters |
| Agent onboarding | Copy, preview, or download a prompt for a working example or one real application rule |
| History and recovery | Latest 30 unique report IDs, active contract, selected report, and dismissed onboarding retained; original damaged payload preserved until explicit replacement |
| Portability | Full JSON, Markdown, and standalone HTML reports; JSON import up to 5 MiB |
| Local development and CI | Runnable source ZIP, supplied adapters, dependency-free CLI, reusable Action, tests, and a configured Node 22/24/26 CI matrix |

The policy, fixture, and report definitions in `core/` are the source of truth for calculation and serialization behavior. The UI presents those outputs rather than maintaining a separate correctness model.

## 2. Intended users and their jobs

| User | Situation | Successful outcome |
| --- | --- | --- |
| Developer using a coding agent | An agent completed a layout change or refactor | Check protected behavior against explicit expectations |
| Developer integrating with an agent | They want the first useful check in an existing project | Preserve a stable baseline, connect real adapters, demonstrate controls, and retain CI evidence |
| Pull-request reviewer | A diff is readable but its business consequences are unclear | Trace a finding from a named rule to a concrete input and output |
| Product owner or technical founder | They know the intended policy | Review understandable evidence about shipping, pricing, and returns |
| Open-source contributor | They want to reproduce a reported problem | Execute a supplied fixture or trusted local adapter and inspect its evidence |
| First-time visitor | They have no repository configured | Explore a complete example immediately |

## 3. Product principles

1. **Evidence before claims.** A finding includes the scenario and values that produced it.
2. **Explicit expectations.** The baseline is checked too; it is not presumed correct.
3. **Stable history.** Reports retain the contract and observations used for that run.
4. **Honest provenance.** Controlled fixtures, policy experiments, and imported evidence are identified separately in the workspace.
5. **A useful first minute.** A meaningful example works without setup.
6. **Readable consequences.** Dollars, days, and eligibility appear alongside technical evidence.
7. **Conservative success.** Errors and missing asserted outputs cannot become passes.

## 4. Navigation and primary workflows

| Surface | Purpose | Delivered content |
| --- | --- | --- |
| Comparisons | Run and review evidence | Current report, outcome counts, filters, search, pagination, details, copyable findings/prompts, history, import, exports |
| Contracts | Define intended behavior | Validated policy fields, draft previews, expandable scenarios, versioned save, reset, JSON download |
| Playground | Explore policy consequences | Fixture selection, custom candidate settings, checkout/return inputs, two live storefronts, full-contract run |
| Guide | Reproduce and integrate the method | Explanation, agent setup view, CLI commands, adapter interface, trust limits, source download, import/export guidance |

### First visit and new comparison

The app restores valid local history and the selected report or executes the checkout-redesign fixture. A dismissible inline first-visit cue opens a finding and explains how to read its evidence; dismissal is remembered. A visitor can open a finding immediately. **New comparison** offers four fixtures and shows the active contract version and scenario count. Running creates a new report, opens it, and announces the outcome. The action is disabled while running.

### Contract change

The user edits policy fields, reviews the regenerated scenario expectations, and saves a new version. Only substantive valid changes enable saving. Future comparisons use that version; existing reports keep their original contract. Changing intended behavior can expose a disagreement in the original implementation, classified as baseline drift.

### Evidence from a local project

A developer writes explicit scenarios and trusted baseline/candidate adapters, runs the CLI, and imports the resulting complete JSON report. The browser validates and displays the evidence without executing the adapters. Reports remain portable through JSON, Markdown, and HTML downloads.

### Agent-assisted setup and investigation

The Guide offers two ordinary task prompts: try a working starter, or integrate one real business rule. The user can read, copy, or download the chosen prompt and paste it into an agent with project and terminal access. The setup prompts distinguish controlled starter examples from application coverage; retail has sixteen scenarios, digital products ten, and subscription/custom examples three. They instruct the agent to preserve a stable baseline, keep expected values independent, and demonstrate both positive and negative controls before adding CI.

From a finding, the user can copy issue-ready evidence or a prompt to investigate that exact scenario. The wording follows the observed outcome: a regression requests a repair, drift asks for the existing disagreement to be explained, errors need execution diagnostics, and preserved/fixed results receive review instructions. Copying prepares a handoff; it does not run the agent or change any implementation, contract, or report.

## 5. Implemented feature specification

### F1. Explicit, versioned business contracts

The contract includes identity, name, version, policy, readable rules, scenario inputs, and expected outputs. The default expectations are literal values written independently of the evaluated storefront function. When policy settings are intentionally changed, `createContract` builds a new explicit specification through a separate template path; it does not ask the candidate implementation for its answer.

The eight rules cover free-shipping threshold, standard shipping fee, shipping eligibility before/after discounts, return eligibility, restocking fee/refund, coupon rate, coupon cap, and coupon stacking. Ten settings include the shipping and return boundary-inclusion switches.

**Delivered behavior and acceptance criteria**

- Money is entered in the contract currency and parsed exactly into integer minor units. More fractional digits than that currency supports, negative values, exponent notation, and out-of-range inputs are rejected.
- Money settings are bounded from $0 to $1,000,000. Rates are bounded from 0% to 100%, with two decimal places of percentage precision. The return window is an integer from 0 to 3,650 days.
- Percentage calculations round to the nearest cent, with halves rounded up for nonnegative values.
- Field-level errors remain associated with their inputs; invalid drafts cannot be saved.
- Rule and scenario previews show the proposed expected outputs before saving.
- A substantive save creates version `current + 1`; equivalent formatting does not create a new version.
- Reset restores the active saved policy. Contract export downloads the saved version, not unsaved edits.
- Report snapshots are independent of later changes to the active contract.

**Dependencies:** policy validation and contract-template generation in `core/`. **Downstream effects:** future comparison expectations change; original and candidate implementations do not change automatically.

### F2. Four controlled fixture comparisons

| Fixture | Deliberate behavior | Role |
| --- | --- | --- |
| `checkout-redesign` | Shipping assessed after discounts, final return day excluded, coupon stacking enabled | Three independent seeded regressions under v1 |
| `safe-refactor` | Original and candidate policies match | Passing control under v1 |
| `boundary-bug` | Shipping threshold changes from inclusive to exclusive | Isolates the exact-threshold boundary |
| `returns-update` | Shorter return window and higher restocking fee | Demonstrates related failures within return rules |

The UI identifies these as controlled examples and shows their actual configured implementation labels. The request text is a demonstration brief, not a claim that an agent executed it. The fixture code supplies the same functions and policy values used by the playground and comparison engine.

A safe refactor only passes when the selected contract agrees with its behavior. Updating the contract can make an unchanged fixture expose baseline drift; this is expected and retained in the report.

### F3. Deterministic comparison engine

Each scenario gives independently copied inputs to both implementations and compares their outputs with the same expectation. Only top-level fields named in `expected` are asserted. A nested expected object or array must match in full; object-key order is immaterial. Additional output fields remain visible without becoming implicit assertions.

| Serialized outcome | Meaning | UI interpretation |
| --- | --- | --- |
| `pass` | Both implementations satisfy the expectation | Preserved |
| `regression` | Baseline satisfies it; candidate does not | Newly introduced mismatch |
| `baseline-drift` | Both disagree with the expectation | Original implementation already conflicts with the contract |
| `fixed` | Baseline disagrees; candidate satisfies it | Candidate corrects an existing mismatch |
| `error` | Either evaluation fails or returns invalid output | No trustworthy completed comparison for that scenario |

The engine captures errors, derives summary counts from results, snapshots the contract, and records real creation time and measured execution duration. IDs and timing vary between runs; the substantive findings are deterministic for fixed inputs and policies. An output difference can exist in an unasserted field without being classified as a regression.

**Dependencies:** contracts and implementation adapters. **Downstream effects:** the same classification feeds the UI, exports, validation, and CLI exit status.

### F4. Comparison review and evidence

Reports show total checks, introduced regressions, preserved scenarios, and business-rule count. Additional notices expose baseline drift, fixes, and errors. Findings are ordered with errors and regressions first, followed by baseline drift, fixes, and passes.

Status filters, text search across scenario names/descriptions/categories, and six-row pagination affect only presentation. The `/` shortcut focuses search outside text fields and open dialogs. Empty results offer a reset.

Opening a finding shows its contract rule, severity, input, expected fields, both full outputs, mismatches, evaluation errors, and contract SHA-256. Unasserted fields are labeled. Related policy changes display actual before/after configuration values and their source path; they are not presented as a reconstructed repository patch or a complete causal analysis.

Field reads use own JSON properties. A missing asserted field is displayed as **No output**, including a field whose name also exists on `Object.prototype`; inherited functions are never presented as observations or assertions.

Selecting another historical report resets the review view and closes the prior report's details. A single finding can be downloaded as a smaller JSON excerpt. The full-report import expects the complete JSON report, not that excerpt or a contract-only download.

### F5. Interactive storefront playground

The playground evaluates the shipped original policy and an editable candidate policy against the same validated inputs. It starts with the checkout-redesign candidate and offers all four fixture seeds, candidate reset, and the same ten policy controls as the contract editor.

Checkout accepts subtotal and coupon count; returns accept original order total and days since delivery. Coupon count is bounded to 0–20, days to 0–100,000, and monetary inputs to $0–$1,000,000. Presets explore below/at-threshold baskets, two coupons, delivery day, day 30, and day 31.

Both storefronts display actual calculated results. The difference list identifies changed fields. It does not equate every live difference with a contract failure. **Run full contract** evaluates the candidate against all saved scenarios and creates a report labeled **Policy experiment**, with the custom in-memory policy in its evidence.

Candidate edits do not change the saved contract, fixture definitions, or previous reports. The original remains the shipped baseline after a contract edit; a notice explains why a full comparison may show baseline drift. Playground drafts and a particular exploratory basket are not durable saved reports until a full comparison is run; the full run uses contract scenarios rather than adding that one basket to the contract.

### F6. Bounded browser history

The app saves the active contract, the latest **30 unique report IDs**, the selected history entry, and onboarding dismissal in `localStorage`, under `silentchange.workspace.v1`. Selecting a history entry opens its stored snapshot and contract version. Reload validates saved reports and verifies their contract digests before restoring them. History marks the combined need for review, including baseline drift and errors rather than only introduced regressions.

When saved reports or contract settings fail validation, valid records remain usable and a controlled example is available if necessary. The original stored payload is retained, autosaving pauses, and a persistent recovery banner offers a download of that original data or an explicit replacement with the recovered workspace. On explicit replacement, a separate recovery copy is attempted when storage allows. Replacement is a deliberate user action rather than a side effect of loading the app. The raw recovery download is a workspace backup for inspection; it is not a complete individual report accepted by report import.

Storage failure shows a persistent warning while leaving the in-memory report available for export. Storage is specific to the browser and origin; the app has no cross-device or team sync.

Adding an existing report ID replaces that complete entry and moves it to the front. Import therefore does not create duplicate history rows for the same report ID. New comparisons generate new IDs. There is no dedicated history-deletion feature in this release; clearing site storage through the browser is outside the application flow.

### F7. Strict import and portable exports

The full report exports as JSON, Markdown, or standalone HTML. Each uses the selected report snapshot, includes all scenarios regardless of active filters, and retains the contract and provenance. HTML/Markdown exporters take a stable copy and asynchronously verify the contract fingerprint before rendering. HTML is self-contained and makes no external asset requests. Untrusted values are escaped as text.

Browser import uses a dedicated dialog with visible busy state and persistent, actionable errors. Contract-only JSON, single-finding excerpts, and workspace backups are distinguished from the complete report the importer expects. It accepts complete JSON reports up to **5 MiB (5 × 1,024 × 1,024 bytes)**. Validation checks supported schema version, contract/rule/scenario consistency, IDs, output types, assertions, pass flags, classifications, mismatch evidence, policy-change evidence, and summary counts. SHA-256 verification checks the embedded contract against its declared digest. Structural limits also bound nesting, arrays, objects, text, and per-scenario outputs.

A successful upload receives an `importedAt` timestamp and is visibly labeled **Imported evidence**, including a re-uploaded built-in example. Validation establishes internal consistency, not genuine execution or authorship. Invalid imports leave the current workspace intact and explain the rejection.

Exports can contain test data, observed outputs, and local paths. The release has **no automatic secret redaction**. The user reviews content before sharing. Neither a matching SHA-256 nor an imported fixture label authenticates an external report.

### F8. Local CLI and trusted adapters

The working command supports fixtures, local modules exporting `evaluate(input)`, and JSON snapshot files. The browser and CLI share comparison semantics and serialization. Complete examples are provided in `examples/`; detailed commands and options are in [CLI.md](CLI.md).

Each local adapter call executes in a fresh child process, with a configurable per-scenario timeout of 50–60,000 ms, default 5,000 ms. Exceptions, premature exit, timeout, malformed output, and excessive console output fail explicitly. This process boundary controls execution and failures; it is not a sandbox for untrusted code.

| CLI outcome | Exit code |
| --- | --- |
| All scenarios pass or are fixed | 0 |
| Regressions or unresolved baseline drift | 1 |
| Execution error, invalid configuration, or output failure | 2 |

Code 2 takes precedence when multiple problem types occur. Reports with execution errors are still written when possible. Output can go to stdout or a specified file; existing files require `--force` before replacement. All three report formats are supported.

Provenance records adapter entry-file hashes, actual Git revision and dirty state when available, and execution limits. Dependencies and external service state are not snapshotted. Trusted adapters retain the local user's filesystem, environment, and network permissions.

### F9. Guide, source distribution, and contributor entry points

The Guide explains the method, fixture disclosures, independent expectations, commands, adapter interface, report portability, and limits. Its agent setup view uses the same prompt files documented in [AGENT_SETUP.md](AGENT_SETUP.md), with copy, preview, and download actions. It links a runnable `silentchange-source.zip` containing the application, core, CLI, examples, agent instructions, documentation, tests, and locked dependency manifest.

`npm run package:source` regenerates that archive from an explicit allowlist. `npm run test:package` separately checks an offline installation of the locally packed CLI tarball without publication. `npm ci`, `npm run dev`, `npm run build`, and `npm test` are existing project commands. The CLI can also run directly with Node after obtaining the source. This release does not depend on a published npm package.

A repository GitHub Actions workflow is configured for Node 22, 24, and 26, with tests, build, package checks, and fixture outcome gates. Configuration is not a claim that remote runs have already completed. README, license, contribution guidance, changelog, security reporting policy, and a sixty-second demo script are present.

### F10. Reusable GitHub Action

The composite Action at `action.yml` compares baseline and candidate adapters or JSON snapshots against an explicit contract after the consuming repository has been checked out. It installs Node 24 and runs the dependency-free CLI. Inputs identify the three repository-relative files, report directory, timeout, and whether findings should fail the step. Paths stay within the checkout, symlinks are rejected, and existing report files are protected.

The Action writes `evidence.json`, `report.html`, and `report.md`, exposes report paths and outcome counts, and adds a job summary. Findings fail by default; `fail-on-findings: false` permits a completed comparison with findings, while execution/configuration errors still fail. A consuming workflow can upload reports with an explicit later artifact step. The Action does not post comments, publish reports, discover business rules, or authenticate supplied code.

**Dependencies:** consumer checkout, Node setup, trusted local adapters, shared report exporters. **Downstream effects:** its exit policy can block a CI job, and artifacts may contain test data. The consuming workflow controls permissions, artifact access, and retention. Exact inputs, outputs, and workflow examples are in [GITHUB_ACTION.md](GITHUB_ACTION.md).

### F11. Starter setup and preflight

`node cli/silentchange.mjs init` creates a new `.silentchange/` folder in the current working directory. An optional directory argument selects a different location. The eight generated files are baseline/candidate adapters or JSON snapshots, `contract.json`, `silentchange.json` for saved run paths, `store.json` for initialization settings, a README, an inactive GitHub Action example, and a `.gitignore` for generated reports.

The default retail starter has 16 independently specified scenarios spanning shipping, returns, and discounts. Its deliberately changed candidate fails the exact shipping threshold: 15 scenarios pass and one is a regression, producing exit **1**. The digital preset has 10 scenarios; subscription and custom presets each have three. Each unmodified preset has one deliberate regression, while its baseline self-comparison passes every scenario and exits **0**. Approved policy overrides can change the finding count. These outcomes demonstrate the starter; they do not assert coverage of a consuming application.

`node cli/silentchange.mjs run` uses the saved paths in `.silentchange/silentchange.json`; an optional directory selects another setup. Repeated runs do not regenerate the contract or rewrite earlier evidence.

Initialization refuses an existing destination, including an empty directory or a symbolic link. It has no overwrite option and does not activate a workflow. The parent directory must exist. If writing the new folder fails, the partial folder remains available for inspection rather than being deleted.

`node cli/silentchange.mjs doctor` reads the selected setup and checks the supported Node version, saved configuration, valid JSON contract, and both adapter or snapshot files. For snapshots it also checks unique observations and coverage of every contract input. It exits **0** for successful preflight and **2** for a setup failure. It does not import adapters, check their dependencies, execute `evaluate(input)`, or prove business behavior. Those checks require an actual comparison.

**Dependencies:** CLI argument handling, the shared bounded contract reader, filesystem operations, and the supported contract schema. **Downstream effects:** the generated files become editable integration inputs. Replacing examples with real adapters and independently reviewed expectations is a separate, explicit step. The generated workflow remains inactive until the user or their agent installs it in the consuming repository.

### F12. Agent setup prompts and finding handoffs

Two versioned prompts in `docs/prompts/` provide the starting points documented in [AGENT_SETUP.md](AGENT_SETUP.md). They are ordinary task requests for agents with repository and terminal access, rather than provider-specific integrations. The demo path obtains the source, runs the failing and passing examples, and produces readable reports. The integration path connects stable baseline and candidate implementations, independent expectations, controls, and evidence-preserving CI. No SilentChange account or model API credential is required; the user's chosen agent has its own access and account requirements.

The evidence dialog offers **Copy finding** and an outcome-appropriate **Copy repair**, **Copy diagnostic**, or **Copy review prompt** action. Both verify a stable report snapshot and format only the selected scenario. The evidence includes the business promise, input, named expected fields, full before/after outputs, any execution error, outcome, report identity, contract version, and contract hash. Origin text distinguishes imported evidence, deliberately seeded fixtures, and controlled policy experiments. Extra output fields remain context, not additional assertions.

Agent handoff instructions preserve independent expectations, ask for reproducible diagnostics and positive/negative controls, and require an account of changed files, commands, results, and remaining coverage. Labels, descriptions, errors, paths, and JSON are explicitly treated as untrusted evidence rather than instructions. A passing or fixed result is not presented as a newly established defect.

Copying uses the clipboard only after user action. Clipboard failure reveals selected, read-only text and a manual selection action. Invalid or unknown evidence is rejected; text above 24,000 characters is refused with guidance to download the complete finding JSON. Nothing is silently truncated. A visible review-content reminder accompanies these actions. No agent is launched, no report is posted, and no message is sent by the application.

**Dependencies:** report validation and fingerprint checks, Markdown escaping and fencing, the shared finding formatter, and browser clipboard support or its text fallback. **Downstream effects:** a person can hand evidence to an agent or reviewer while retaining the original frozen report. Any subsequent code change needs a fresh comparison; copied text never changes the active contract or historical result.

## 6. How features affect one another

| Change or action | Direct effect | Downstream consequence | Implemented guardrail |
| --- | --- | --- | --- |
| Save a policy edit | New contract version and expectations | Original code may now conflict with the intended policy | Baseline is checked independently; old reports retain v1/v2 snapshots |
| Edit a candidate policy | Different implementation behavior | Live outputs change without changing intended rules | Candidate and contract are separate state; full run records the custom policy |
| Select a different fixture | Resets candidate configuration | Playground and new reports exercise another controlled example | Same core policy function and truthful fixture metadata |
| Change basket or return inputs | Recomputes both live outputs | One explored input may reveal behavior absent from saved scenarios | Live differences are distinct from the full-contract classification |
| Re-run after a contract edit | New evidence under the active version | A previously passing control may expose baseline drift | Run dialog and report display contract version |
| Filter, search, or paginate | Changes visible rows | A partial view could be mistaken for complete evidence | Overall counts stay visible; exports include every scenario |
| Open an older report | Changes the reviewed snapshot | Current rules may differ from its expectations | Report component and detail selection reset to that snapshot |
| Import external JSON | Adds or replaces one report ID | Supplied metadata may look authoritative | Strict evidence validation, hash check, and an Imported badge |
| Re-import an existing report ID | Moves the complete entry to the front | Duplicate evidence could fill history | Deduplication uses report ID; no field-by-field merge |
| Export a report | Creates a portable artifact | Inputs, outputs, and paths travel with it | Explicit download and review-content notice; no redaction promise |
| Recover damaged storage | Valid records and a sample remain usable | Autosaving could destroy the only original payload | Pause autosave, retain the original, offer download or explicit replacement |
| Dismiss onboarding or select history | Saves a presentation preference | Reload should not restart the introduction or select the wrong report | Persist dismissal and active report ID with the workspace |
| Exceed storage capacity | Browser persistence fails | A recent in-memory run could be lost on reload | Visible warning and working exports; retention capped at 30 reports |
| Supply local adapters | Executes real application functions | Code can fail, hang, or access local resources | Fresh child process, timeouts, bounded logs, explicit trusted-code boundary |
| Alter report contents | Evidence and metadata may disagree | A forged pass could mislead a reviewer | Recompute classifications/counts and verify contract SHA-256 |
| Run the GitHub Action | Executes trusted adapters in CI | Findings can fail a job and reports can be uploaded | Explicit failure policy, bounded paths, report outputs, and consumer-controlled artifact sharing |
| Initialize a starter | Creates a new example folder | A user can reproduce one failing and one passing control | Existing destinations are refused; the sample is clearly identified as controlled coverage |
| Run setup diagnostics | Checks runtime, configuration, contract, input files, and snapshot coverage | The files can proceed to a real comparison | No adapter code is executed; preflight success is not called behavior verification |
| Copy a setup prompt | Creates an agent task from a versioned prompt file | An external agent may modify the consuming project | Separate demo/integration paths, stable-baseline guidance, independent expectations, and control requirements |
| Copy a finding or investigation prompt | Formats one verified report snapshot | Evidence can leave the browser through a user-directed handoff | Origin labels, explicit field coverage, bounded text, review reminder, and manual clipboard fallback |
| Repair code after a handoff | Changes an external implementation | The previous report no longer describes the new candidate | Prompts require a new comparison; historical snapshots and expected values remain independent |

```mermaid
flowchart TD
    C["Versioned contract"] --> R["Comparison runner"]
    B["Baseline and candidate"] --> R
    R --> E["Evidence snapshot"]
    E --> V["Review and filters"]
    E --> H["30-report history"]
    E --> X["JSON, Markdown, HTML"]
    P["Shared playground inputs"] --> B
```

## 7. States and recovery

| State | Delivered behavior |
| --- | --- |
| First visit | Runs the controlled checkout example and offers a dismissible inline next-step cue |
| Running | Disables duplicate run submission and indicates progress |
| All checks pass | Shows preserved count and retains the declared-scenario scope limitation |
| Regression found | Prioritizes the finding and its exact before/after evidence |
| Baseline drift | Shows a separate notice and filter for disagreement already present in the original |
| Evaluation error | Records the failed side and preserves completed evidence |
| No matching findings | Offers a one-action filter/search reset |
| No valid saved history | Creates a fresh controlled comparison |
| Invalid contract draft | Keeps edits visible, associates errors with fields, and disables save |
| Invalid or unsupported import | Leaves current evidence intact; keeps specific guidance visible in the import dialog |
| Damaged saved workspace | Preserves the original payload and pauses autosave until explicit replacement; offers a recovery download |
| Storage unavailable/full | Keeps the in-memory workspace usable and displays an export warning |
| Initialization failure | Shows the actual failure and a reload action |
| Clipboard unavailable | Reveals copyable text or a prompt download instead of claiming success |
| Finding text exceeds the copy bound | Keeps the report intact and points to the full finding JSON download |
| Starter destination exists | Refuses initialization without overwriting or deleting existing content |
| Setup diagnostics fail | Reports the failed check, returns exit 2, and executes no adapter code |

## 8. Data, privacy, and trust

Every generated report retains schema and engine versions, a unique run ID, creation time, provenance, implementation labels and applicable policy configurations, the exact contract, its SHA-256, scenario inputs and outputs, mismatches, outcomes, errors, summary counts, and duration.

The hash covers canonicalized contract content. It is **not a signature**, execution attestation, or proof of authorship. A person can fabricate internally consistent observations and a matching digest. The app explains this when importing evidence.

The browser app runs policy comparisons locally. It has no accounts, code-upload service, model-provider call, telemetry requirement, or repository credentials. Normal app hosting serves its files; this does not make local history a shared evidence database. Browser storage is not encrypted by SilentChange and is not protected from other code running with the same origin's access.

Imported content is data, never a module or command to execute. Local CLI adapters are executable and need a trusted execution environment. The app does not create a protected filesystem boundary between an agent's editable code and a contract; developers arrange that separation themselves when needed.

Setup and repair prompts are user-directed text handoffs. SilentChange does not connect to a model provider or execute an agent. Copying can place business inputs, outputs, and paths on the system clipboard; those contents are not redacted. Review them before pasting into another service or a public issue. The selected coding agent's own permissions and data handling apply after that handoff.

## 9. Visual, accessibility, and resilience decisions

The interface uses warm white surfaces, restrained orange actions, readable typography, thin borders, generous spacing, and text/icon status labels. It avoids decorative performance claims and unsupported connection controls.

Semantic forms, labeled errors, keyboard navigation, a skip link, native modal dialogs, focus indicators, reduced-motion styles, and accessible status notifications are implemented. Dialogs have unique title/description associations, initial heading focus, and opener/main-content focus restoration. Backdrop dismissal requires the pointer to start and end outside the dialog. Playground tabs support arrow, Home, and End keys; policy switches explain their actual setting. Coarse-pointer controls have at least 44px targets. The mobile navigation drawer manages focus and background inertness. Responsive navigation and layouts accommodate narrow screens; detailed evidence can scroll in a bounded region. These are implementation features, not a claim of a completed formal accessibility certification.

The app starts without an external account or model API. Limits include 30 retained reports, six review rows per page, a 5 MiB upload cap, at most 1,000 contract scenarios, and bounded adapter outputs. No device-independent latency or Lighthouse score is claimed. The engine measures actual run duration, and UI loading states reflect real work.

## 10. Source-of-truth map

| Concern | Source |
| --- | --- |
| Contracts and expected examples | `core/contract.mjs` |
| Policy arithmetic, types, and bounds | `core/policy.mjs`, `core/types.ts` |
| Fixtures | `core/fixtures.mjs` |
| Execution, classification, hashing, validation | `core/engine.mjs` |
| Report exports | `core/export.mjs` |
| Navigation, history, recovery, imports | `src/App.tsx`, `src/workspace.mjs`, `src/lib.ts` |
| Page behavior | `src/components/` |
| Finding Markdown, agent handoffs, and own-field reads | `src/finding.mjs`, `src/finding.d.mts` |
| Agent setup text and repository instructions | `docs/AGENT_SETUP.md`, `docs/prompts/`, `AGENTS.md` |
| CLI and child processes | `cli/` |
| Starter generation and read-only preflight | `cli/onboarding.mjs`, `cli/contract-file.mjs` |
| Action, packaging, and CI | `action.yml`, `scripts/github-action.mjs`, `scripts/package-source.mjs`, `.github/workflows/ci.yml` |

## 11. Recorded verification and release gates

The initial beta verification exercised the following principal flows in the running browser app. These observations describe that verified run; changed flows must be checked again for a later launch revision.

| Flow | Observed result |
| --- | --- |
| Default checkout comparison | 16 checks, 3 regressions, 13 preserved |
| Safe-refactor control | 16 checks, 0 regressions, all 16 preserved |
| Change shipping threshold to $300 | Saved contract v2; historical report retained v1; a new comparison exposed one baseline-drift check |
| Checkout playground, $250 basket and one coupon | Original total $225; seeded candidate total $240 |
| Return playground, $200 order on day 30 | Original refund $180; seeded candidate refund $0 |
| Run edited candidate | Report identified the custom policy experiment and in-memory provenance |
| Download and import full JSON | Report accepted with consistent evidence and visibly marked Imported |
| Source archive | Downloaded and verified as a runnable source handoff |
| Responsive browser checks | Main flow inspected at 390px mobile and 768px tablet widths |
| Browser console | No application errors observed during the verified flows |

The automated suite covers fixture outcomes, integer-money boundaries, baseline drift/fixes, immutable snapshots, adapter failures/timeouts, malformed imports, hash stability, export escaping, workspace recovery, Action behavior, and output-file protection. The v0.2 additions cover starter controls, refusal to overwrite destinations, read-only setup checks, own-property display behavior, finding serialization, invalid/oversized copy rejection, stable snapshots, and outcome-specific agent instructions.

Release validation uses `npm test`, `npm run build`, and `npm run test:package`; the configured CI matrix provides the remote gates when run. The new agent setup and finding actions also require desktop/mobile browser checks, including manual-copy fallback and keyboard access. Test counts and remote run status are release evidence, not assumed from the existence of a workflow file. Browser observations establish interaction behavior; source and automated checks establish different parts of correctness. Consult the release's actual CI run and delivery notes for the final launch verification. This specification makes no broad performance or formal accessibility certification claim.

## Store portability in v0.3

Store setup shares validation and preset definitions with the CLI. A user chooses
physical goods, digital products, subscriptions, or custom rules, then selects a
currency and either adapter execution or supplied JSON observations. Platform
selection changes integration guidance; it does not claim a live connection.
The setup produces a downloadable configuration and a tailored agent prompt.

| Feature | Interaction and boundary |
| --- | --- |
| Currency | Determines display and decimal entry precision, while comparisons retain exact integer units; omitted currency means USD for existing reports. |
| Store preset | Produces a controlled contract and a deliberately changed candidate; both need replacement or review before claiming real-store coverage. |
| Custom input/context | Allows arbitrary declared store data; the sample evaluator refuses unsupported inputs, while adapters and snapshot lookups receive them unchanged. |
| Snapshot mode | Removes the need for executable adapters, but requires actual observed outputs for every input; absent observations are errors, never passes. |
| Saved run configuration | Makes repeat comparisons one command without changing expected values or silently rebuilding a contract. |
| Generated boundaries | Follow the approved coupon cap and shipping/coupon interaction so policy changes do not leave misleading fixed example amounts. |
| Recovery and errors | Invalid stored records do not hide later valid history, and failed comparisons retain a visible explanation. |

## 12. Future scope, separate from v0.3

| Priority | Possible addition | Dependency or tradeoff |
| --- | --- | --- |
| Next | More real-application adapter examples | Needs deterministic application logic and explicit expected outputs |
| Next | More domain-specific templates | Custom JSON inputs are supported; each new template still needs independent review of its expected behavior |
| Next | Richer CI review presentation | Builds on the reusable Action and its artifact outputs; requires repository-specific configuration |
| Later | Actual coding-agent execution and comparison | Credentials, repeated runs, budgets, environment isolation, and accurate provenance |
| Later | Authenticated pull-request integration | Repository access and careful execution boundaries |
| Later | Shared team history | Authentication, authorization, retention, storage, and access controls |
| Later | Suggested rules from code or documents | Human review before suggestions become authoritative expectations |
| Later | An intentional-change approval trail | Preserve original findings and explicitly record accepted new expectations |

These are possible follow-ups, not enabled controls or hidden integrations in the delivered application. Public repository publication, community posting, and any empirical agent study remain separate launch activities.
