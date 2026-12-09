# Security policy

SilentChange is a public-beta developer tool. Security-sensitive work includes untrusted report handling, browser storage recovery, exported markup, local execution boundaries, and CI integration.

## Report a security issue privately

1. Open this repository's **Security** tab. If **Report a vulnerability** is available, use that private reporting flow.
2. If no private reporting option is available, use a private contact method explicitly listed by a repository maintainer on their GitHub profile.
3. If neither route is available, open a public issue or discussion containing only a request for a private reporting channel, such as: “I have a security report. How can I share it privately?” Wait for a private channel before sending the details.

The project does not claim that GitHub private vulnerability reporting or a particular contact address is enabled. Do not post credentials, private reports, customer data, sensitive exploit payloads, or a vulnerable private repository in public issues, discussions, or pull requests.

Once a private channel is established, provide the affected commit/version, environment, impact, minimal reproduction with synthetic data, and any proposed fix. Describe the boundary being crossed. Avoid running demonstrations against production systems or data you do not control.

## Scope and maintenance

This policy covers the current public-beta source on the default branch and the v0.2 release line. There is no long-term-support or guaranteed response-time commitment. Use the latest reviewed revision and inspect its change history when adopting updates.

Examples of relevant reports include imported data executing code, unsafe HTML/Markdown export, unexpected data disclosure, validation bypass that fabricates a passing classification, destructive workspace recovery, or an Action writing outside its intended checkout boundary.

## Execution and data boundaries

### Browser workspace

The browser reads JSON evidence and never executes uploaded adapter modules. Comparisons of the supplied policies run locally. The latest reports and active contract are stored in the current origin's browser storage. SilentChange does not encrypt that storage or isolate it from other code with access to the same origin.

A damaged workspace retains its original payload while recovery is pending. Recovery downloads can contain the complete original stored data; inspect them before sharing. The app does not automatically redact report inputs, outputs, local paths, or secrets.

### Trusted local adapters

Adapters execute as the user running the CLI, with access to that user's environment, files, processes, and network. A fresh child process and timeout are **not a sandbox for untrusted code**. Do not run adapters from an unreviewed change with credentials or production access.

Entry-file hashes identify those files. They do not snapshot dependencies, services, or all filesystem state. The caller must arrange any protected contract location, disposable environment, or service isolation needed for the comparison.

### GitHub Actions

The reusable Action executes checked-out adapter code. Review its revision and the code being tested, use minimal workflow permissions, and do not expose secrets or privileged tokens to untrusted pull-request code. In particular, do not combine privileged pull-request events with execution of an untrusted checkout.

The Action produces local evidence files and a job summary; it does not publish reports or post comments. A consuming workflow controls any later artifact upload and access to those artifacts. Review report contents and retention before enabling broader distribution.

### Evidence integrity

A contract SHA-256 is a content fingerprint, not a signature or execution attestation. A fabricated but internally consistent report can include a valid hash. This is an explicit trust limit, not proof that the checker ran on a trusted machine.

The parser must still reject inconsistent classifications, malformed data, unsupported schemas, and invalid content hashes. Treating supplied markup as executable content or presenting imported evidence as authenticated would cross the intended boundary.

## Safer reproduction

Use the controlled examples or synthetic reports, keep a backup of evidence you need, and run experiments in a disposable checkout without production credentials. Follow the [CLI guide](docs/CLI.md) and [Action guide](docs/GITHUB_ACTION.md) for the actual supported inputs and execution limits.
