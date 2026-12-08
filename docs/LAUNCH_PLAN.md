# SilentChange launch kit

## Release status

The repository is **private** at the time this kit is prepared. These are publication-ready drafts, not posts that have been sent. Make the repository publicly accessible and complete the checks below before using them.

The release record includes a successful [GitHub-hosted CI run for `570130a`](https://github.com/minal7/silentchange/actions/runs/48171178890). Verify the final launch revision after the presentation changes; an earlier passing run does not validate later changes.

The project promise is concrete: **compare two implementations against explicit business expectations and show the evidence behind every finding.** The storefront examples contain deliberate changes. They establish a reproducible demonstration, not the failure rate of an AI model or a claim of complete application correctness.

## Presentation decisions and research

These are patterns observed in current primary sources. Their application here is a design judgment about clarity and ease of trying the project, not evidence that a particular README causes virality.

| Primary source | Observed pattern | SilentChange decision |
| --- | --- | --- |
| [Charm Crush README](https://github.com/charmbracelet/crush/blob/main/README.md) | A centered identity, concise pitch, restrained badges, and an early product demo precede the deeper setup material. | Put the recognizable product and real recording on the first screen. Keep two factual badges. |
| [Astral uv README](https://github.com/astral-sh/uv/blob/main/README.md) | Its initial explanation is followed by visible proof with a methodology link and practical installation paths. | Show a reproducible 16-scenario result and a passing control. Link the source and CLI details instead of inventing a benchmark. |
| [Uptime Kuma README](https://github.com/louislam/uptime-kuma/blob/master/README.md) | A clear description and dashboard image lead into a prominent way to try the software. | Let visitors see the actual interface before setup. Offer a few Node commands; no public hosted demo is assumed. |
| [GitHub README guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) | A README introduces purpose, usefulness, getting started, help, and contribution; longer material can live elsewhere. Relative links work with repository content. | Keep the README focused on a complete first experience. Link detailed contracts, architecture, adapters, and CI. Use relative media links. |
| [Show HN guidance](https://news.ycombinator.com/showhn.html) | Submissions should be usable, personally worked-on projects that people can try, with the author available for discussion. | Link runnable source, explain the real technical boundary, and launch when the author can answer questions. |
| [Reddit spam guidance](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam) | Repetitive mass promotion is prohibited, and community-specific rules determine whether a post belongs. | Adapt one technical post to a relevant community after reading its current rules. Do not distribute the same pitch across many communities. |

The hook is **“The UI changed. So did free shipping.”** It names an observable consequence without claiming that tests passed or blaming a particular coding model. The explanation immediately identifies explicit expectations and before/after evidence.

## GitHub metadata

The following About description and topics are configured on the repository. Recheck them against the final release presentation before publishing.

**About description**

```text
Catch silent regressions in shipping, discounts, and returns. Explicit contracts, before/after evidence, a local CLI, and GitHub Actions.
```

**Topics**

```text
regression-testing
business-rules
github-actions
developer-tools
testing
typescript
cli
local-first
```

These describe the actual domain, integration, and implementation. GitHub uses topics for repository discovery; its [topic guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics) also makes clear that private repositories remain visible only to authorized users. Topics do not substitute for changing repository visibility.

Leave the **Website** field empty until there is an actual public demo or documentation site to link. Do not use a private preview URL as a public try-it destination.

**Social preview**

Use `docs/media/social-preview.png`: a clear product name, the shipping consequence, and one legible piece of actual evidence on a solid background. Export **1280 × 640 pixels, under 1 MB**, and upload through the repository's social preview setting. Those dimensions and the size limit come from [GitHub's official social preview guidance](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview). The card becomes useful for public sharing once the repository is public. Uploading it is a separate repository-setting action, not something the README performs.

## Media and its job

| Asset | Placement | Required content |
| --- | --- | --- |
| `docs/media/silentchange-demo.gif` | README, above the quickstart | A short loop showing the actual comparison and legible evidence. Link it to the full recording. |
| `docs/media/silentchange-demo.mp4` | README link and an attached social video | The real app: seeded result, one concrete finding, passing control, and useful output. Keep it short enough to watch in one sitting. |
| `docs/media/demo-poster.jpg` | Static preview link | One understandable frame for readers who prefer a still image or cannot use the animation. |
| `docs/media/social-preview.png` | GitHub repository social preview | Product identity and the consequence, readable as a small link card. |

Keep the demo's claims consistent: **8 rules; 16 scenarios; 3 deliberately introduced regressions; 13 preserved.** The passing control preserves all 16. Use actual UI labels and outputs. Do not add fake terminal progress, model logos, customer counts, or an unsupported claim that a test suite missed the changes.

The animated loop should reward a quick glance. The full recording should show enough of the interaction to make the result inspectable. The static preview and descriptive image text provide another way to understand the same example.

## Final publication checks

- Render the actual README on GitHub at a desktop and phone width. Check that the hook, demo, and try-it link are visible, and that the GIF's evidence is readable.
- Open every media link and the static alternative. Confirm that the source download includes the media referenced by its README.
- Run the documented CLI commands in a clean checkout. The failing fixture must save a valid HTML report and exit 1; the control must exit 0. Do not join those commands with `&&`.
- Verify CI on the exact revision being launched. Open the retained Action evidence and confirm that the deliberate regression is treated as expected in the smoke test.
- Review the demo and source for accidental private information. The samples should remain synthetic.
- Make the repository public, then verify the repository, clone URL, issue templates, and media without relying on the maintainer's signed-in access.
- Upload the social card and check the repository's About description and topics. Add a website only when its public destination exists.
- Be available to respond to the first questions. Choose the posting time around that availability rather than an unsupported “best hour” rule.

## Show HN draft

Use this only after the repository is public and the commands are ready to try. The [Show HN rules](https://news.ycombinator.com/showhn.html) require the `Show HN` title prefix and discourage asking others to vote or comment to boost a submission.

**Title**

```text
Show HN: SilentChange – catch business rules a refactor quietly changes
```

**URL**

```text
https://github.com/minal7/silentchange
```

**First comment**

```text
I built SilentChange to make business-rule changes easier to review.

The example is a storefront refresh that changes shipping eligibility, coupon behavior, and the last eligible return day. The demo deliberately seeds three regressions across 16 scenarios; it is not a benchmark of an AI coding agent.

The useful distinction is that both implementations are checked against independently declared expectations. If both versions violate the rule, that is baseline drift. If only the candidate violates it, that is a new regression. Each finding includes the input, expected fields, and both outputs.

There is a dependency-free Node CLI, a local browser workspace, adapters for application functions, and a GitHub Action that preserves reports. The README's first command writes a standalone HTML report. No account or model API is needed.

The current schema is intentionally narrow: cart and return inputs, with shipping, returns, and discount rules. You supply the contract and trusted adapters; it does not infer policies from a repository.

I would like feedback on one practical question: which business-rule boundary is difficult to keep explicit in your own review process? A small synthetic input and expected result would help shape the next example.
```

## Short social post

Attach the real MP4 when the platform supports it. Keep the direct repository link in the post; a card or video is an aid to understanding, not a replacement for a runnable project.

```text
A checkout refresh quietly adds $15 shipping.

SilentChange checks two versions against explicit business rules. The controlled demo catches 3 seeded regressions across 16 scenarios.

Local CLI + GitHub Action:
https://github.com/minal7/silentchange
```

**Longer follow-up, only if people ask how it works**

```text
SilentChange checks the baseline too.

The contract declares the expected result independently. When both versions violate it, the report calls that baseline drift. When only the candidate violates it, the report calls it a regression. A matching candidate can also expose a fix.

That distinction makes the evidence useful to review: input, expected fields, before, after, and the exact contract version. The demo uses shipping, discount, and return boundaries. Local adapters and the GitHub Action use the same engine.

The examples are controlled fixtures, and the tool checks only the scenarios and fields you declare.

https://github.com/minal7/silentchange
```

## Reddit discussion draft

Choose a developer community where this technical problem fits. Read its current self-promotion and post-format rules; use a designated project thread when required. This kit does not assume that any particular subreddit permits a launch post. Disclose authorship and answer the discussion rather than reposting the pitch elsewhere.

**Title**

```text
I built a local tool to compare business-rule behavior before and after a refactor
```

**Body**

```text
I'm the author of SilentChange. It compares two implementations against an explicit business contract and produces a report with the input, expected result, and both outputs.

The storefront demo deliberately changes shipping eligibility, coupon behavior, and the final eligible return day. It catches three seeded regressions across 16 scenarios. A separate passing example keeps the same contract and preserves all 16.

I wanted the report to distinguish a new regression from a problem already present in the baseline. Expectations are declared separately from both implementations, so agreement between two incorrect results is not enough to pass.

You can try it with Node, without installing CLI dependencies. There is also a local UI, application adapters, and a GitHub Action. The first README command writes an HTML report you can open directly.

The current scope is cart and return inputs with shipping, discount, and return rules. It does not scan arbitrary repositories or discover the intended policies for you. Adapters are trusted local code, not sandboxed submissions.

Source and a recording: https://github.com/minal7/silentchange

Where do you currently keep expectations such as “free shipping is evaluated before discounts” or “day 30 is still eligible”? I would like to see one small, synthetic example of a rule that is awkward to express or review today.
```

## First 72 hours

| When | Action | Useful outcome |
| --- | --- | --- |
| Before posting | Finish the checks above and watch the recording without narration. | A visitor can identify the problem, evidence, and next action. |
| Launch session | Publish one suitable discussion and remain available. | Questions reveal where the explanation or setup breaks down. |
| Next day | Fix reproducible setup friction and answer substantive issues with an example or report. | A clearer first successful comparison. |
| Within 72 hours | Incorporate one useful rule example if offered, with contributor permission and credit. | An independent use case beyond the seed fixtures. |
| After observing use | Adapt a technical follow-up to another relevant audience, if it adds new information and fits the community's rules. | A discussion with a reason to exist beyond repeating the launch link. |

Do not promise a star target, create coordinated voting, or imply that timing guarantees reach. The release should be easy to understand, easy to reproduce, and worth discussing on its own.

## What to learn

Record observable feedback manually; this plan does not require adding telemetry to the local app.

| Signal | Interpretation | Response |
| --- | --- | --- |
| Visitors ask what the tool actually runs. | The adapter/contract boundary is unclear. | Improve the first explanation and runnable example. |
| First attempts fail before producing evidence. | Setup is the immediate adoption barrier. | Reproduce and fix the command or environment problem. |
| People share a synthetic rule or adapter. | There is a concrete use case to investigate. | Help them get one meaningful comparison working. |
| Findings are mistaken for universal correctness or model results. | The demonstration is being overinterpreted. | Tighten the caption and coverage explanation. |
| Stars or views increase without substantive use. | The project attracted attention; adoption is still unknown. | Ask about actual workflows and observe repeat use. |

There is no reliable formula for a viral week. This kit optimizes the parts under the maintainer's control: a specific consequence, honest visual proof, a short path to trying it, and a useful invitation to contribute.
