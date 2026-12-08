# Try a real local comparison

These are deliberately simple local application adapters. The candidate contains a
**hand-authored boundary regression**; it is not a recorded result from a coding model.

From the project root:

```sh
npm run compare -- --baseline examples/baseline.mjs --candidate examples/candidate.mjs --contract examples/contract.json --out evidence.json
```

The report is written even when a regression makes the command exit with code 1.
Import `evidence.json` into the SilentChange app to inspect the same results visually.
Use `--format html --out evidence.html` for a standalone report, or
`--format markdown --out evidence.md` for a review document. Existing output files
are protected; choose a new path or add `--force` to replace one intentionally.

To verify the passing path, use `examples/baseline.mjs` as both baseline and candidate.

## Connect your own code

Each ESM module must export `evaluate(input)`, which can be synchronous or async.
It should return a JSON object. An adapter can call your application's pure functions
or a local service and normalize the result into the fields the contract expects.

The current storefront contract accepts cart inputs (`kind: "cart"`, integer
`subtotalCents`, optional `couponCount`) and return inputs (`kind: "return"`, integer
`orderTotalCents`, integer `daysSinceDelivery`). Expected fields live in
`contract.json`; changing application code never rewrites those expectations.

Every scenario executes in a fresh child process, with a 5-second default timeout.
Use `--timeout 10000` if a trusted adapter needs longer. Processes enforce timeouts
and keep scenario state separate; **they are not a security sandbox**. Only run local
code you trust. Adapters have the permissions of the user running the CLI. The hosted
app imports evidence JSON and never executes uploaded application code.

Exit status:

- `0`: candidate has no failing checks (including corrected baseline failures).
- `1`: a regression or unresolved baseline drift needs review.
- `2`: invalid input, malformed output, timeout, or an execution error.

The report records actual Git revisions when they are available and separately
records whether the worktree was dirty. No revision is invented for a non-Git folder.
Adapter entry files are hashed before and after execution; a change aborts export.
Imported dependency trees are not snapshotted, so pin dependencies and use stable
worktrees for reproducible comparisons.
The contract SHA-256 identifies contract content; it is not an authenticity signature.
