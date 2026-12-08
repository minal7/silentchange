# SilentChange for GitHub Actions

The reusable composite action compares **two explicit adapter modules** against an
independently reviewed storefront contract. It creates JSON, HTML, and Markdown
evidence, exposes machine-readable outputs, and can fail a check when behavior
violates the contract.

It does not scan an arbitrary repository, infer its business rules, run a coding
agent, publish packages, or comment on pull requests.

## Run the included action

The action metadata lives at the repository root in `action.yml`. This example
runs inside a checkout of SilentChange and uses its passing sample adapter twice:

```yaml
name: Business behavior

on:
  pull_request:
  push:

permissions:
  contents: read

jobs:
  compare:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false

      - name: Compare behavior
        id: behavior
        uses: ./
        with:
          baseline: examples/baseline.mjs
          candidate: examples/baseline.mjs
          contract: examples/contract.json
          report-directory: silentchange-report

      - name: Preserve comparison evidence
        if: ${{ always() && steps.behavior.outputs.report-path != '' }}
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: silentchange-evidence
          path: ${{ steps.behavior.outputs.artifact-path }}
          if-no-files-found: error
          retention-days: 14
```

Set the candidate to `examples/candidate.mjs` to see an intentionally seeded
regression fail the check while preserving evidence. These adapters are controlled
examples, not measurements of a coding model.

## Use it in another repository

The reviewed remote action is pinned to this exact commit:

```yaml
uses: minal7/silentchange@570130ae356f137242a12a73ed1150732763b706
```

External repositories can use it after the repository is publicly available, or
through authorized private-repository access with the applicable GitHub Actions
sharing settings. This is a reviewed commit pin; it does not imply that a public
release or version tag has been published.

A complete local setup is also available: extract the source download into
`.github/actions/silentchange/` in the consuming repository, preserving its
`action.yml`, `scripts/`, `cli/`, and `core/` directories. Change `uses: ./` above to:

```yaml
uses: ./.github/actions/silentchange
```

Provide your own baseline and candidate adapter paths and contract. All three
paths are relative to the **consuming repository's checkout**, not the action
directory. Install your application's dependencies in an earlier workflow step
when its adapters need them. SilentChange itself needs no dependency installation
to execute the CLI or action; the composite action sets up Node.js 24.

Keep remote usage pinned to a reviewed full commit SHA. Before adopting a newer
revision, review its changes and verify its own CI result.

## Inputs

| Input | Required | Default | Meaning |
| --- | --- | --- | --- |
| `baseline` | Yes | — | Repository-relative module exporting `evaluate(input)` |
| `candidate` | Yes | — | Repository-relative module exporting `evaluate(input)` |
| `contract` | Yes | — | Repository-relative JSON business contract |
| `report-directory` | No | `silentchange-report` | Directory for three newly generated report files |
| `timeout` | No | `5000` | Per-scenario adapter timeout in milliseconds, from 50 to 60000 |
| `fail-on-findings` | No | `true` | Fail the action for regressions or baseline drift |

Absolute paths, parent traversal, control characters, repository metadata paths,
and symlinked paths are rejected. Paths containing spaces are supported. Values
are passed through environment variables and argument arrays, without interpolating
adapter paths into shell commands.

The reports are `evidence.json`, `report.html`, and `report.md`. Existing report
files are not overwritten. Use a separate `report-directory` for each comparison
in the same job.

## Outcomes and outputs

The comparison step writes its outputs and reports before the final gate applies
the failure policy. An execution-error report remains available for review.

| CLI exit code | `status` | Default action outcome | With `fail-on-findings: 'false'` |
| --- | --- | --- | --- |
| `0` | `passed` | Success | Success |
| `1` | `findings` | Failure | Success, with findings preserved |
| `2` | `error` | Failure | Failure |

Invalid configuration also produces an error. If execution cannot produce a
valid report, `report-path` is empty. Configuration errors do not fabricate
scenario results; the scenario-count outputs remain zero.

| Output | Meaning |
| --- | --- |
| `status` | `passed`, `findings`, or `error` |
| `exit-code` | Comparison outcome `0`, `1`, or `2` |
| `report-path` | JSON evidence path, relative to the consuming checkout |
| `html-path` | Standalone HTML report path |
| `markdown-path` | Markdown report path |
| `artifact-path` | Report directory suitable for `actions/upload-artifact` |
| `total` | Executed scenario count |
| `regressions` | Baseline passed and candidate failed |
| `baseline-drift` | Both versions failed the contract |
| `errors` | Scenario execution errors |

The job summary contains counts and the coverage boundary. Artifact upload is an
explicit consumer step, as shown above. `always()` preserves reports when the gate
fails; it does not suppress that failure.

## Contract and execution boundaries

The current contract schema supports cart and return inputs, with rules grouped
under shipping, returns, and discounts. Only fields named in each scenario's
`expected` object are assertions. A passing run is evidence for those scenarios
and fields. See [the CLI guide](CLI.md) for schema and adapter details.

Keep the expected values independent of the implementation being evaluated. The
action checks the contract you supply; it cannot decide whether that contract was
appropriately approved. In a pull request, protect contract changes through the
repository's review process or deliberately provide a reviewed baseline contract.

Adapters execute ordinary code with the runner's permissions. Process timeouts
are not an untrusted-code sandbox. Use standard `pull_request` workflows with
read-only repository permissions and no secrets, as shown above. Do not combine
pull-request adapter execution with a privileged `pull_request_target` job. The
action does not automatically check out additional branches or refs.

GitHub output/environment-file variables are removed from the CLI subprocess's
environment, and raw adapter logs are not forwarded to workflow command parsing.
These measures avoid accidental command/output corruption; they do not change
the trusted-code execution boundary.

Reports include actual observations, a frozen contract and its digest, adapter
entry-file hashes, and available Git revision information. Dependency trees and
external service state are not snapshotted. Hashes identify content and do not
authenticate a report's author.

## Verification and maintenance

`npm test` runs the action's actual Node runner and gate against passing,
regressing, throwing, and malformed configurations. Tests cover path boundaries,
literal shell-metacharacter filenames, output preservation, and error policies.
The repository CI includes a job for the real composite action on GitHub, including
an intentionally failing comparison whose outputs must remain available.

[GitHub Actions run 48171178890](https://github.com/minal7/silentchange/actions/runs/48171178890)
passed the Node.js 22, 24, and 26 jobs and the composite-action job for reviewed
commit [`570130ae356f137242a12a73ed1150732763b706`](https://github.com/minal7/silentchange/commit/570130ae356f137242a12a73ed1150732763b706).
This verifies that revision of the application, engine, CLI, and Action. Later
revisions need their own successful workflow run; this result does not certify
subsequent media, documentation, packaging, or code changes.

The CI matrix targets Node.js 22, 24, and 26. External actions are pinned to full
commit SHAs. When updating a pin, verify the corresponding official release and
run the workflow before treating that update as verified on GitHub.

Primary references for the current pins and workflow behavior:

- [Checkout v7.0.1](https://github.com/actions/checkout/releases/tag/v7.0.1)
- [Setup Node v7.1.0](https://github.com/actions/setup-node/releases/tag/v7.1.0)
- [Upload Artifact v7.0.2](https://github.com/actions/upload-artifact/releases/tag/v7.0.2)
- [Composite action metadata](https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax)
- [GitHub secure-use guidance](https://docs.github.com/en/actions/reference/security/secure-use)
- [Node.js release status](https://nodejs.org/en/about/previous-releases)
