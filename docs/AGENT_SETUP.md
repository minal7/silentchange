# Set up SilentChange with your coding agent

Give your agent a concrete task: run a comparison, prove that it detects a broken
rule, and leave you the evidence. These prompts work as ordinary project requests
for a coding agent with repository and terminal access, including Codex, Claude
Code, and Cursor. No agent-specific integration or model API key is required.

## Choose your starting point

| You want to… | Copy this prompt | What you should receive |
| --- | --- | --- |
| See a working example first | [Try SilentChange](prompts/try-silentchange.md) | A local workspace, a failing example, a passing control, and two HTML reports |
| Check a rule in an existing application | [Integrate one real rule](prompts/integrate-silentchange.md) | Two real adapters, an independent contract, demonstrated controls, and a CI workflow |

Open a prompt, copy its contents, and paste it into your agent's task box. The
prompts pin the **v0.2.0 source release**; they do not rely on an npm registry
package. Review the resulting contract alongside the application change.

## The first working comparison

From a SilentChange source checkout, use **Node.js 22.12 or later**:

```sh
node cli/silentchange.mjs init
node cli/silentchange.mjs doctor
```

`init` creates a new `.silentchange/` folder with adapters, a contract, instructions,
and a GitHub Action example. It preserves existing files. `doctor` checks the
runtime, contract, and adapter paths without executing the adapters.

The starter deliberately focuses on one rule: free shipping at the threshold.
Its three cases check one cent below, exactly at, and one cent above that boundary.
Run the seeded regression:

```sh
node cli/silentchange.mjs \
  --baseline .silentchange/baseline.mjs \
  --candidate .silentchange/candidate.mjs \
  --contract .silentchange/contract.json \
  --format html --out starter-review.html
```

That command should save the report and exit **1** with **one regression**. Run the
passing control separately so the expected nonzero exit does not stop your shell:

```sh
node cli/silentchange.mjs \
  --baseline .silentchange/baseline.mjs \
  --candidate .silentchange/baseline.mjs \
  --contract .silentchange/contract.json \
  --format html --out starter-passing.html
```

The control should exit **0**, with all three cases passing. These checks prove the
starter is functioning; they do not establish coverage of your application.
Existing reports are protected, so use a new filename when repeating a command.

To explore the browser workspace, run `npm ci` and `npm run dev`. The CLI itself
has no runtime package dependencies. Save JSON evidence to import a local
comparison into the workspace, or open an HTML report directly in your browser.

## Connect one real rule

Keep the integration small enough to review. Choose a policy with an observable
outcome, such as whether a coupon removes free-shipping eligibility or whether the
last return day is included. Write the expected result from the intended policy,
existing approved requirements, or an independently reviewed test case.

Each adapter exports `evaluate(input)` and returns a finite JSON object. The
current schema accepts **cart** and **return** inputs; it does not infer business
rules or support arbitrary input shapes. See the [adapter examples](../examples/README.md)
and [contract reference](CLI.md#write-an-independent-contract).

| Piece | What makes it useful |
| --- | --- |
| Baseline | Calls a stable, known revision of the implementation and its dependencies |
| Candidate | Calls the implementation you are reviewing |
| Contract | States the intended result independently of either implementation |
| Passing control | Shows the check accepts behavior that meets the promise |
| Controlled mutation | Shows a known violation produces a finding, then is removed from the normal candidate |
| Evidence | Records the inputs, named expected fields, actual outputs, and observed outcome |

Preserve the baseline **before** changing the application. Copying an adapter is
insufficient if both copies import the same mutable module. Use isolated source
revisions or stable builds with their required dependencies, and record how each
was obtained. SilentChange hashes adapter entry files; it does not snapshot their
dependency trees or external services.

If the baseline also violates the intended policy, keep that finding visible as
baseline drift. Do not teach the contract to accept a shared mistake. A passing
result covers only the declared inputs and expected fields.

## Keep the tool installation reproducible

For a small integration, obtain the v0.2.0 source release and place `cli/`, `core/`,
`package.json`, and `LICENSE` under `tools/silentchange/`. These are the local
CLI's required source files; preserve their directory layout. Record the resolved
release commit SHA in your integration notes. Do not copy a nested `.git` folder
into the consuming repository or assume an unrelated npm package is this project.

Run the vendored tool with:

```sh
node tools/silentchange/cli/silentchange.mjs init .silentchange
node tools/silentchange/cli/silentchange.mjs doctor .silentchange
```

The generated files are an editable example. Connect the adapters and replace the
sample expectations with your actual rule before calling the result an application
check. `doctor` validates setup structure; it does not prove adapter behavior.

## Add CI after the local controls work

Follow the [GitHub Action guide](GITHUB_ACTION.md) and the generated workflow
example. Pin the remote Action to the full commit SHA resolved from the release.
The Action's adapter and contract paths are relative to the consuming checkout;
place both revisions' adapter files and required implementation files within that
checkout using ordinary directories. Install application dependencies before the
comparison when the adapters need them.

Preserve JSON, HTML, and Markdown artifacts with an `always()` upload step so a
failing comparison still leaves evidence. Keep the distinction between exit **1**
(business-rule findings) and exit **2** (invalid setup or execution errors).

Adapters execute trusted code with the caller's permissions. Use synthetic data
and controlled test services. The starter and prompts do not require production
credentials, publish a package, or post a report anywhere.

## What your agent should report back

Ask for the exact runnable commands, source revision, changed files, and actual
control results. You should be able to open the evidence and explain which rule
was checked, what input triggered it, and which behavior remains untested.

[CLI reference](CLI.md) · [GitHub Action](GITHUB_ACTION.md) · [Contributing](../CONTRIBUTING.md)
