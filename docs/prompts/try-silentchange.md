Set up SilentChange v0.3.0 from https://github.com/minal7/silentchange in a new folder and show me a working comparison.

1. Check for Node.js 22.12 or later. Obtain the v0.3.0 source release, record its full Git commit SHA, and read README.md and docs/AGENT_SETUP.md. Keep existing files intact. Do not assume an npm package is published.
2. From the SilentChange checkout, run `node cli/silentchange.mjs init --preset retail` and `node cli/silentchange.mjs doctor`. The CLI needs no dependency installation. The starter saves its paths in `.silentchange/silentchange.json`.
3. Run `node cli/silentchange.mjs run --format html --out starter-review.html`. For this unmodified retail preset, expect 16 checks and one deliberately seeded regression: exit 1 is expected, and the report should still exist.
4. Run a separate passing control with `node cli/silentchange.mjs --baseline .silentchange/baseline.mjs --candidate .silentchange/baseline.mjs --contract .silentchange/contract.json --format html --out starter-passing.html`. Verify all 16 checks pass and the exit code is 0. Use new output names if those files already exist.
5. Install the workspace dependencies with `npm ci`, then start `npm run dev` and give me the local address. Show the report locations and the actual results from both commands. Open Get started → Store setup to choose my store type, currency, and JSON snapshot or adapter route.

Explain that these are synthetic starter examples. They do not yet test my application's code or connect to a live store. Finish with the next concrete step for connecting one independently specified business rule.
