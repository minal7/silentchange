# A reproducible 60-second demo

## The one-sentence explanation

SilentChange compares two versions of your code against explicit business rules and shows the input and outputs behind each regression.

Use actual application output throughout. The checkout example contains deliberate changes; do not present it as an observed failure by an AI model.

## Prepare

Use Node.js 22.12 or later. From the project folder:

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Use a clean browser profile or a separate local origin for the recording so existing personal history is not deleted. The default contract should show eight rules and sixteen scenarios, with free shipping at $250, a thirty-day inclusive return window, and a 10% coupon.

The first comparison should show **16 checks, 3 regressions, 13 preserved**. If using a previously edited workspace, its contract may correctly produce different results; use a fresh demo workspace instead of disguising that difference.

## Record the main path

| Time | Action | Suggested narration |
| --- | --- | --- |
| 0–8 seconds | Show Checkout redesign and its Controlled example label | “A checkout refresh can change more than its appearance. This sample deliberately changes three business behaviors.” |
| 8–22 seconds | Filter Regressions; open the shipping-with-coupon finding | “The promise is free shipping based on the original subtotal. This $270 basket gets a coupon. The original charges $0 shipping; the changed version charges $15.” |
| 22–31 seconds | Point to the expected, before, and after columns, then close the finding | “The expected value is declared in the contract. We check both implementations against it.” |
| 31–43 seconds | New comparison → Safe layout refresh → Run comparison | “The passing control preserves all sixteen scenarios under the same contract.” |
| 43–53 seconds | Open comparison history and return to Checkout redesign | “Each saved report keeps the exact contract version it used.” |
| 53–60 seconds | Export report → Standalone HTML | “The evidence travels as HTML, Markdown, or JSON. You can run the same method on your own local adapters.” |

Pause between actions if needed. The schedule is a recording outline, not a measured performance claim. Keep status labels, units, and the controlled-fixture disclosure readable in the final capture.

## Optional second clip: show the consequence

In **Playground**, select **Checkout redesign**. With a **$250 basket and one coupon**, the original total is **$225** and the candidate total is **$240**. Switch to returns: a **$200 order on day 30** receives **$180** under the original policy and **$0** under the seeded candidate.

Explain that these are live output differences. **Run full contract** determines which scenarios violate the saved expectations; it does not automatically make every changed field a regression.

## Terminal-only alternative

No npm installation is required for the built-in CLI proof:

```sh
node cli/silentchange.mjs --fixture checkout-redesign --out checkout.json
```

Expected: exit **1**, sixteen scenarios, three regressions, thirteen preserved. Run the passing control separately:

```sh
node cli/silentchange.mjs --fixture safe-refactor --out passing.json
```

Expected: exit **0**, sixteen preserved. Do not join these commands with `&&`: the first command intentionally returns a findings status. Choose fresh filenames or explicitly use `--force` when repeating the recording.

## Explain the limits plainly

- The built-in sample is a deterministic fixture, not a benchmark of a coding agent.
- The input schema covers carts, returns, optional context, and custom JSON inputs. It does not discover policies in an arbitrary repository.
- A pass covers the supplied scenarios and named expected fields.
- Baseline drift means the original already disagrees with the contract; it is not automatically a new regression.
- Imported evidence is checked for consistency. A contract hash does not authenticate who ran it.
- Reports can contain business data and local paths. Review them before sharing.
- Local adapters and the GitHub Action execute trusted code with the permissions of their environment.

For a longer technical walkthrough, use the [CLI guide](CLI.md), [GitHub Action guide](GITHUB_ACTION.md), and [product specification](PRODUCT_SPEC.md). Public demo hosting and community posting are separate launch actions; this script does not imply that either has already happened.
