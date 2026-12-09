# Set up your store

SilentChange compares a known baseline and a candidate against independently
written expectations. You can supply trusted JavaScript adapters or JSON
observations from another language, a staging environment, or a store platform.
The JSON route needs no JavaScript adapter or runtime package installation.

The [Store setup page](https://silentchange.fubg.chatgpt.site/#guide) creates a
configuration and an agent prompt for your store type, currency, and integration
route. The CLI uses the same presets and configuration validation.

## Get a useful example running

Download the v0.3.0 source release from the
[repository](https://github.com/minal7/silentchange) and open a terminal in its
source folder. Use Node.js 22.12 or later. Start with a snapshot example:

```sh
node cli/silentchange.mjs init .silentchange --preset retail --currency EUR --store-name "Example store" --mode snapshot
node cli/silentchange.mjs doctor .silentchange
```

Then run the comparison:

```sh
node cli/silentchange.mjs run .silentchange --format html --out starter-review.html
```

The default physical-goods starter has 16 checks and one deliberate regression.
The report is still written when the command exits **1**. This proves the example
can detect a seeded violation; it is not evidence about your live store.

Run the passing control separately:

```sh
node cli/silentchange.mjs --baseline .silentchange/baseline.json --candidate .silentchange/baseline.json --contract .silentchange/contract.json --format html --out starter-passing.html
```

That control should exit **0**. Existing folders and report files are protected
from accidental overwrite. Use another directory or output filename to repeat
these examples.

## Choose the right starting point

| Preset | Example promises | Default example checks |
| --- | --- | --- |
| `retail` | Shipping thresholds, shipping after discounts, returns, restocking, coupon rates and stacking | 16 |
| `digital` | Discounts and refunds, without physical-shipping checks | 10 |
| `subscription` | Active subscriptions renew; cancelled and trial subscriptions remain uncharged | 3 |
| `custom` | Inventory at zero, exactly enough, and above the requested quantity | 3 |

Each default preset contains one deliberate violation and a passing baseline.
Customizing policy values can change the number of findings. Templates are
editable examples; a subscription business may have a different renewal promise,
and a digital seller may have a different refund policy. Review those promises
before connecting real observations.

Use `--mode adapter` to generate trusted local `evaluate(input)` adapters instead
of snapshot files. The generated README includes the exact commands for both
controls. The starter's `store.json` records its setup choices;
`silentchange.json` records the baseline, candidate, and contract paths used by
`run`. The sample GitHub workflow remains inactive until you deliberately add it
to `.github/workflows/`.

## Keep setup in one small configuration

Save this as `silentchange-store.json` beside the CLI source folder's
`package.json`:

```json
{
  "schemaVersion": 1,
  "storeName": "Example store",
  "preset": "retail",
  "currency": "EUR",
  "mode": "snapshot",
  "policy": {
    "freeShippingThresholdCents": 7500,
    "shippingFeeCents": 495,
    "returnWindowDays": 30,
    "restockingFeeBps": 0
  }
}
```

```sh
node cli/silentchange.mjs init .silentchange --config silentchange-store.json
node cli/silentchange.mjs run .silentchange
```

Policy overrides are optional. CLI flags override the matching configuration
fields. Unknown fields, invalid currencies, and invalid policies are rejected.
The optional policy fields describe the sample retail/digital rules; subscription
and custom business rules belong in their contract's scenarios.

The repeat command is just `run .silentchange`. It resolves paths relative to that
setup directory and writes JSON to standard output by default. Add `--format
html --out review.html` for a standalone review, or `--out evidence.json` for
portable evidence you can import into the workspace.

## Connect the platform you actually use

| Store setup | Practical integration route | What still needs your attention |
| --- | --- | --- |
| Custom or headless storefront | Wrap two stable builds with local adapters, or export observations as JSON from either language/runtime | Keep builds, dependencies, configuration, and test inputs separate |
| Shopify | Capture controlled cart or other test outcomes and normalize them into snapshot observations; wrap custom business logic separately when you control it | Preserve the cart currency and customer context; a cart response does not establish shipping, return, or subscription coverage |
| WooCommerce | Use separately controlled staging versions with the intended plugin/settings configuration and export normalized cart or other outcomes | Preserve session, currency precision, and configuration; normalize integer strings before comparison |
| Another hosted platform | Export test outcomes into the snapshot format, using custom JSON scenarios for its input shape | You must be able to obtain both versions' relevant outputs; a screenshot or site URL alone is not a structured observation |

These are integration routes, not installed platform connectors. SilentChange does
not automatically authenticate to, crawl, or modify a live store.

For Shopify, the official [Ajax API](https://shopify.dev/docs/api/ajax) operates
in Shopify-hosted themes and supports locale-aware cart endpoints. The
[Cart API reference](https://shopify.dev/docs/api/ajax/reference/cart) describes
cart money values in the customer's presentment currency and separate shipping
rate requests. Do not interpret `total_price` as proof of shipping or return
behavior, or treat a raw cart response as a complete SilentChange observation.

For WooCommerce, the official
[Store API cart reference](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/cart/)
describes session-specific carts and totals with `currency_code`,
`currency_minor_unit`, and monetary integer strings. Normalize the fields you
actually assert; retain the currency precision and test-session context. Avoid
live orders or customer data for regression fixtures.

## The snapshot format

Each file contains observations keyed by the complete input. This example is one
observation for a custom inventory case:

```json
{
  "schemaVersion": 1,
  "observations": [
    {
      "input": {
        "kind": "custom",
        "data": {
          "sku": "DEMO-001",
          "availableQuantity": 1,
          "requestedQuantity": 1
        }
      },
      "output": {
        "canFulfill": true
      }
    }
  ]
}
```

Supply an observation for every distinct scenario input in your contract. The
example above is not a complete three-case inventory fixture. Input property
order does not matter, but values and structure do: omitted context and explicit
context are different inputs. Duplicate inputs are rejected so there is no
ambiguous observation to choose. Missing inputs produce execution errors rather
than a passing result.

Raw platform responses usually need normalization. A capture script in Python,
PHP, Ruby, JavaScript, or another language can write this JSON shape. Keep the
normalizer's job small: map the declared input and actual observed output into
stable fields. It must not synthesize expected behavior or quietly fill in a
missing observed field. The contract owns the independent expectations.

A snapshot compares supplied evidence without running the store. A content hash
identifies the supplied data; it does not authenticate when, where, or how the
observation was captured. Record baseline and candidate revisions, configuration,
and capture method alongside your evidence.

## Model the context that changes a result

Cart and return inputs can carry a `context` object for attributes such as market,
shipping region, membership tier, or product type. Your real adapter must use that
context, and snapshot inputs must preserve it. The sample policy evaluator rejects
context it cannot model rather than ignoring it.

Use a custom scenario for inventory, renewals, tax calculations, loyalty, B2B
pricing, or another input shape:

```json
{
  "kind": "custom",
  "data": {
    "customerTier": "trade",
    "quantity": 10,
    "unitPriceMinorUnits": 2500
  }
}
```

A custom rule uses category `custom`, declares the exact expected output fields,
and supplies a `displayKey`. Nested objects and arrays are compared as JSON. These
are extension points, not prebuilt tax or subscription-platform integrations.

## Currencies and amounts

A contract has one optional `currency` code. Existing contracts without one use
USD. Legacy field names ending in `Cents` are retained for compatibility; their
values are **integer minor units of that contract's currency**.

| Currency | Human amount | Integer amount |
| --- | --- | --- |
| USD / EUR | 12.34 | 1234 |
| JPY | 1200 | 1200 |
| KWD | 12.345 | 12345 |

The setup UI and CLI preserve currency precision. They do not convert exchange
rates. Use a separate contract for each currency, and keep percentage fields in
basis points: 10% is `1000`. A platform's raw money representation may differ;
normalize it explicitly before comparing it.

## What makes the integration ready

Keep the baseline independent of the candidate, write expected values from an
approved business promise, and prove both controls. A known legitimate case
should pass; a disposable mutation should fail; then remove the mutation from the
real candidate. Keep execution errors visible and save the actual evidence.

Start with one meaningful rule and add interactions: a discount crossing a
shipping threshold, a final refund day, a cancelled renewal, or inventory exactly
matching a request. A green report covers only the scenarios and fields declared
in that contract.

[Agent setup](AGENT_SETUP.md) · [CLI reference](CLI.md) · [GitHub Action](GITHUB_ACTION.md)
