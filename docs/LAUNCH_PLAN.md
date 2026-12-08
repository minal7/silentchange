# SilentChange launch plan

## The release promise

SilentChange compares a baseline and a candidate against an explicit business contract, then shows the inputs and outputs behind each finding.

The initial storefront is a controlled demonstration. It should be introduced as deliberately seeded so people can inspect how the checker works. Do not describe it as a measured failure by a named AI model.

## The launch demonstration

Aim for one complete 20–30 second walkthrough:

1. Start on the comparison overview with the sample clearly identified.
2. Run the seeded checkout change.
3. Open a concrete shipping or returns finding.
4. Show the expected value, baseline value, and changed candidate value.
5. Run the behavior-preserving example and show the passing result.
6. Export a portable report.

The video should use real application output. Avoid fake terminal progress, unsupported performance numbers, or edited sequences that imply different results from those the code produces.

## Repository presentation

The README should answer these questions near the top:

- What does the project check?
- Can I see a complete example?
- How do I run it locally?
- How do I use my own baseline and candidate?
- What does a passing result mean?

Useful release assets:

| Asset | Purpose | Readiness requirement |
| --- | --- | --- |
| Working web app | Let visitors try the core experience | Seeded and passing cases work end to end |
| Short demo | Make the business consequence understandable | Recorded from the delivered version |
| README screenshot | Show the actual review experience | No fake model attribution or stale UI |
| CLI examples | Let developers reproduce the comparison | Commands execute successfully from a fresh checkout |
| Example report | Demonstrate portable evidence | Matches a recorded actual run |
| Feature specification | Explain decisions and interactions | Clearly distinguish delivered and planned scope |
| License and contribution guidance | Make reuse and contributions straightforward | Match the repository's actual choices |

## What to say accurately

Appropriate claims include:

- The sample detects deliberately introduced changes to named business rules.
- Baseline drift is distinguished from a regression introduced by the candidate.
- Reports include the contract and scenario evidence used for the comparison.
- The local command can run the supported adapter interface.

Claims requiring separate evidence include:

- A particular coding agent frequently changes business rules.
- The tool catches every policy change or application regression.
- A passing result proves the complete application is correct.
- A hash establishes that externally supplied evidence is authentic.
- A local adapter process is a secure sandbox for arbitrary code.

## Initial audience

Start with developers who review agent-generated changes, maintain small commercial applications, or want reproducible examples of business-rule testing. Share a real technical finding or demonstration and be available to answer questions.

When posting to a community, follow its current rules and write for its audience. Do not coordinate votes or present a promotional account as an independent user. A launch should be based on a usable project with a clear explanation of what is implemented.

## First-user review

Ask five people who resemble the intended audience to attempt the main flow without coaching. Suggested practical gates:

- Four can reach and understand a comparison result.
- Two independently want to try the project on their own code or problem.
- The most frequent setup or interpretation problem is fixed.

These are qualitative product checks, not statistically calibrated predictors of growth.

## Measurements

| Measure | Question answered |
| --- | --- |
| Repository/demo visits | Did the project reach people? |
| Successful first comparisons | Could they use it? |
| Time to a useful result | Was setup or explanation a barrier? |
| Independent examples and shares | Did the output create a reason to spread it? |
| Stars | Did people express interest or save it? |
| Repeat use and substantive issues | Does it remain useful beyond the demonstration? |

Keep attention measures separate from adoption. A star or clone alone does not establish successful use.

## Useful follow-up releases

Prioritize improvements that are justified by observed use:

1. Fix a reproducible setup or report-reading problem.
2. Add a contributed fixture with explicit expected behavior.
3. Publish a real application adapter example.
4. Extend the included CI workflow with repository-specific adapters and retained evidence artifacts.
5. Conduct a separately designed real-agent experiment with repeated runs, complete outputs, explicit budgets, and versioned prompts.

The first successful release is a usable, honest tool with a demonstration people can reproduce. Its ongoing value comes from making real changes easier to review.
