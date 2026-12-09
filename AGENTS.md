# Working on SilentChange

SilentChange compares baseline and candidate behavior against an independent
business-rule contract. Keep the result understandable, reproducible, and honest
about the scenarios and fields checked.

## Repository map

- `core/`: contract validation, controlled fixtures, comparison engine, and portable reports.
- `cli/`: trusted local adapters, starter setup, diagnostics, and command-line output.
- `src/`: React workspace, evidence review, contracts, playground, and setup guide.
- `tests/`: Node tests for the engine, CLI, adapters, exports, and persisted workspace.
- `action.yml` and `scripts/github-action.mjs`: reusable GitHub Action and runner.
- `docs/`: user guides and the copyable setup prompts in `docs/prompts/`.
- `scripts/package-source.mjs`: explicit source-download allowlist.

## Useful commands

Use Node.js **22.12 or later**. The CLI and engine need no runtime dependency
installation; the browser workspace uses `npm ci`.

```sh
node cli/silentchange.mjs --help
node cli/silentchange.mjs --fixture safe-refactor
npm test
npm run check
npm run build
```

The `checkout-redesign` fixture deliberately exits **1** with findings. That is
its expected result. Use a separate command for the passing control. Exit **2**
means an invalid configuration or execution failure.

For distribution changes, also run `npm run package:source` and
`npm run test:package`. Update the packaging allowlists when adding required files.
Use the actual archive name printed by the tooling instead of assuming a version.

## Implementation expectations

- Keep expected values independent of the candidate implementation. Never change
  a contract merely to make a failing comparison pass.
- Preserve historical reports and their frozen contracts. Contract edits create
  new versions; old evidence retains its original meaning.
- The input schema supports cart/return inputs with optional context and custom JSON inputs. Extend validation, types, exports,
  consumers, and documentation together if a task introduces another domain.
  Do not bypass validation to make an example fit.
- Preserve integer currency minor units, basis-point rates, and exact expected-field comparisons.
  Add relevant boundary cases and a passing control for behavior changes.
- Keep exceptions, timeouts, malformed output, and incomplete evidence visible.
  Do not turn execution errors into passing checks.
- Treat imported reports as untrusted data, validate classifications and hashes,
  and escape content in generated HTML and Markdown.
- Adapter processes are not a security sandbox. Do not describe timeouts or
  process isolation as protection against untrusted code.
- Use synthetic data in fixtures, screenshots, reports, and test output. Distinguish
  controlled examples from observed local runs; do not invent model results,
  timings, Git revisions, stars, or other popularity claims.
- Match the existing visual system and keyboard/dialog behavior. Verify changed
  interactions at desktop and mobile widths; a successful build is not UI proof.

## Finish a change

Run checks that address the behavior you changed, then the applicable build and
package gates. Keep README commands and agent prompts runnable from a clean setup.
Update the changelog and relevant guides for user-visible changes. Report what
changed, what was verified, and any concrete remaining limitation.

Keep unrelated work intact. Repository publication, account changes, and messages
to other people are separate actions from code edits; follow the user's actual
requested scope for those operations.
