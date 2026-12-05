---
title: 0057 — A digest names the alerts it counted
---
**Status:** Accepted · 2026-12-03
**Holds:** ADR 0045 §1.2 (the digest is the only collapse mechanism, and it is opt-in) and §1.3 (no
structural replacement for the group). The "no links" ruling on the digest card (git-bug
`78388fb`, recorded at `notification/service.ViewService.digest`) is unchanged.
**Extends:** SPEC §H — `notifications.digest_alertnames` (migration 00112).
**Relates to:** [0045](/oto/adr/0045-a-case-is-a-conversation-and-a-thread-per-alert-is-accepted/),
[0053](/oto/adr/0053-an-investigator-reads-proposes-and-never-decides-delivery/) §4 (the Finding a digest
carries, whose copy-at-send shape this follows).

## Context

ADR 0045 made the digest the only way an operator collapses a burst, and said its ergonomics are
now "load-bearing product surface". The card said how many Cases opened in its span — `59 new
cases in 6h` — and named none of them. A reader learned that 59 things had happened and had to go
to the Cases list to find out which, and the card cannot link there (`78388fb`: the list has no
upper time bound and no policy filter). A digest that reduces noise by hiding what it collapsed is
the product defect 0045 §5 warns about.

The tick already had the answer. `foldDigest` walks every matched Case's full label set to count
it, and it logged the `(alertname, namespace)` pairs it saw (`groups 14` beside `cases 59`).

## Decision

### 1. A digest records its Cases tallied by alert name

When a digest is sent, the Cases it counted — the policy's matcher over the window, after the
marks are subtracted, exactly the set `digest_count` counts — are tallied by their `alertname`
label. Each name carries its Case count and the `namespace` label values it fired in. Names are
ordered by Cases descending, then by name; namespaces the same way inside each name.

### 2. The tally is copied onto the row, for the Finding's reason

`notifications.digest_alertnames` (JSONB, migration 00112) holds it, written in the transaction
that writes the count. A digest reads nothing when it is drawn (`ViewService.digest`), so a retried
delivery renders the same list, and a Case reaped later cannot shrink what a posted digest said it
covered. A digest written before 00112 has no tally and stays without one: rebuilding it would read
today's `alert_cases` and could disagree with the count the row already asserts.

### 3. It is bounded on the row and on the card, and the count never is

The row stores at most **15** names and **5** namespaces per name, plus how many names and Cases
the list leaves out. The Slack card prints one line per name and a closing `+N more alert names,
M cases` line; a line that would take the section past Slack's 3 000 characters folds into that
remainder rather than being cut. On every card the listed counts plus the remainder equal the
count. Alert names and namespaces are label values, so each is escaped.

### 4. Both renderers carry it

The webhook envelope's `digest` gains `alertnames` (`top`, `more`, `more_cases`), additive and
absent on a digest without a tally — the same parity the span and the Finding have.

## What this is not

- **Not a grouping.** It keys no thread and decides no message: which Cases a digest covers is
  still the operator's matcher, and every Case still gets its own conversation (0045 §1). It is a
  description of one message's contents, like the count it sits beside.
- **Not a link.** The card still says where to look instead of linking, for `78388fb`'s reasons.
  A link that names exactly the digest's Cases needs an upper time bound and a policy- or
  digest-scoped filter on `GET /cases`; that is API work for its own change.
