---
name: Business rule example
about: Share one synthetic input, its expected result, and an interesting boundary.
title: 'Rule: '
---

<!--
Small examples are welcome; a full contract or adapter is not required.
Replace the sample values below with your own synthetic example.
Keep secrets and customer data out. Use SECURITY.md for sensitive security findings.
The current engine supports cart and return inputs; identify other domains explicitly.
-->

## Rule and boundary

What should happen, and which threshold, final eligible day, rounding case, or interaction matters?

Example: an order of exactly $250 qualifies for free shipping before discounts.

## Synthetic input

Use a small JSON input. Money is expressed in integer cents.

```json
{ "kind": "cart", "subtotalCents": 25000, "couponCount": 0 }
```

## Independent expected output

Include only the fields this example should check:

```json
{ "shippingCents": 0 }
```

What business policy or intended promise establishes this result? State it independently of the candidate implementation.

## Baseline and candidate (optional)

If available, include their observed outputs or a minimal, trusted code example. A nearby passing control is useful too. Otherwise, leave this section empty.
