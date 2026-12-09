Set up SilentChange v0.2.0 from https://github.com/minal7/silentchange in a new folder and show me a working comparison.

1. Check for Node.js 22.12 or later. Obtain the v0.2.0 source release, record its full Git commit SHA, and read README.md and docs/AGENT_SETUP.md. Keep existing files intact. Do not assume an npm package is published.
2. From the SilentChange checkout, run `node cli/silentchange.mjs init` and `node cli/silentchange.mjs doctor`. The CLI needs no dependency installation.
3. Compare `.silentchange/baseline.mjs` with `.silentchange/candidate.mjs` using `.silentchange/contract.json`. Save a standalone HTML report as `starter-review.html`. Expect three checks and one deliberately seeded regression: exit 1 is the expected result, and the report should still exist.
4. Run a separate passing control using `baseline.mjs` for both adapters, saving `starter-passing.html`. Verify all three checks pass and the exit code is 0. Use new output names if those files already exist.
5. Install the workspace dependencies with `npm ci`, then start `npm run dev` and give me the local address. Show the report locations and the actual results from both commands.

Explain that these are synthetic starter examples. They do not yet test my application's code. Finish with the next concrete step for connecting one real shipping, discount, or return rule.
