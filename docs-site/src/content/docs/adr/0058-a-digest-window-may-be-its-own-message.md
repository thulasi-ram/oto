---
title: 0058 — A digest window may be its own message
---
**Status:** Accepted · 2026-12-04
**Amends:** SPEC §H.6 — the `digest` row of the oto-internal reasons table, which now names both
shapes — and the digest's threading rule (`notification/service.digestModes`: *"open the
conversation once, then reply to it once per window"*), which becomes the default of two.
**Holds:** ADR 0045 §1.2 (the digest is the only collapse mechanism, and it is opt-in) and §6 (a new
operator-authored mechanism is a policy column the operator wrote, can read back and can clear with
one `PATCH`). ADR 0020: a digest never broadcasts. A digest is never amended.
**Extends:** SPEC §D.8 — `notification_policies.digest_delivery` (migration 00113).
**Relates to:** [0045](/oto/adr/0045-a-case-is-a-conversation-and-a-thread-per-alert-is-accepted/),
[0057](/oto/adr/0057-a-digest-names-the-alerts-it-counted/), [0020](/oto/adr/0020-broadcast-the-transitions-that-must-be-seen/).

## Context

A digest policy opened one conversation per channel with its first window, and every later window
was a reply in that thread. For a ten-minute window that is the right shape: a fresh top-level message
every ten minutes would be a channel full of one-message threads, the noise a digest exists to replace.

For a long window it hides the digest. A policy batching warnings every six hours posts about four
cards a day, all of them after the first into one thread that stays open for days. A reply shows up
in the channel only as a reply count under the thread's root, which by then has scrolled out of sight,
so a reader of the channel never sees the window that just closed. The digest carries the whole weight of noise reduction
(ADR 0045 §5), and a summary nobody sees reduces nothing.

Which shape is right depends on the window, and the window is the operator's. So is this.

## Decision

### 1. A digest policy says how each window is posted

`notification_policies.digest_delivery` is one of:

- **`thread_reply`** — the default, and what every policy written before 00113 keeps doing: the first
  window opens the policy's conversation in each channel, and every later window is a reply in it.
- **`new_message`** — every window is its own top-level message in the channel.

It is settable through the notification-policy API (`digest_delivery` on create and on `PATCH`, always
present on a read) and in the policy editor beside the digest window. It decides where a window lands
and never whether it is sent: the floor alone decides that.

### 2. A new message is a `post_root` with no thread

A `new_message` window is delivered exactly as a destination that cannot thread is: one `post_root`
delivery with a NULL thread (`deliveries_thread_ck` already admits it). No `channel_threads` row is
opened or read for it, so nothing is ordered behind the previous window and dispatch cannot turn it
into a reply or an amend. The notification row is unchanged: its conversation pair still names the
policy, because that pair says what the digest is about, not where it was posted.

### 3. Neither shape amends or broadcasts

`update_root` stays forbidden for a digest: amending would overwrite the last window's summary. And
`broadcast_reply` is not the way to show a window in the channel: a broadcast is a reply that is
also copied into the channel, so every window would be posted twice and the thread would still grow
without bound. `new_message` posts each window once.

### 4. It needs a window, and turning the digest off resets it

`new_message` with no digest window is refused (`422`, `incomplete`, on `digest_delivery`). A `PATCH`
that clears `digest_window_seconds` and does not name `digest_delivery` resets it to `thread_reply`,
the way it clears the digest's Investigator.

The tie is held in Go and not by a CHECK, and that is the expand/contract rule. Release N-1 cannot
see the column, so its `PATCH` that turns a digest off leaves `new_message` behind on a row with no
window; a CHECK would turn that ordinary edit into a `23514`, during a rollout and after any rollback.
The CHECK holds the vocabulary only, and a row with no window reads back as `thread_reply` whatever
the column says.

## Consequences

- A long-window digest can be seen in the channel without opening a thread, and a short-window one
  keeps its quiet single thread. Nothing changes for a policy that does not ask.
- Switching a policy back to `thread_reply` resumes replying in its existing conversation, if it has
  one; past the reply ceiling a fresh root starts, as for any thread.
- The webhook renderer and the card are unchanged. A webhook destination never threads, so both
  settings post the same standalone envelope there, and the Slack card has one layout for both modes.

## What this is not

- **Not a schedule.** It says how a window is posted, not when oto may speak: the window still selects
  which facts a summary covers, aligned in UTC (SCOPE-BOUNDARY §4.8).
- **Not a new collapse mechanism.** Which Cases a digest covers is still the operator's matcher over
  the window, and every Case still gets its own conversation (ADR 0045 §1).
