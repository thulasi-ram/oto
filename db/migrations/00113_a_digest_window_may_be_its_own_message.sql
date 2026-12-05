-- ADR 0058: A DIGEST WINDOW MAY BE ITS OWN MESSAGE. A digest policy opened one conversation per
-- channel and replied into it once per window, so a policy with a six-hour window kept one thread
-- open for days and every window after the first landed where nobody scrolled. An operator could
-- not ask for anything else. `notification_policies.digest_delivery` is that ask, per policy:
--
--   thread_reply — the default and every existing row: the first window opens the policy's
--                  conversation and each later window is a reply in it.
--   new_message  — every window is its own top-level message in the channel (`post_root`, no
--                  thread). Nothing is amended and nothing is broadcast.
--
-- ⭐ NOT NULL WITH A DEFAULT, BECAUSE THERE IS NO THIRD STATE. "No digest" is `digest_window_s IS
-- NULL`; this column only says HOW the windows of a digest that exists are posted, and the answer
-- for a policy that never asked is the behaviour that shipped. The default writes `thread_reply`
-- into every existing row, which is exactly what each of them already does.
--
-- ⛔ NO CHECK TIES IT TO `digest_window_s`, AND THE OMISSION IS THE EXPAND/CONTRACT RULE, NOT AN
-- OVERSIGHT. Release N-1 knows nothing of this column, and its PATCH that clears a digest window
-- leaves `new_message` behind. A `CHECK (digest_delivery = 'thread_reply' OR digest_window_s IS NOT
-- NULL)` would turn that ordinary edit into a 23514 on N-1 — during a rollout, and after any
-- rollback, forever. So the tie is the domain's: `Policy.Validate` refuses `new_message` without a
-- window, a PATCH that clears the window resets it, and a row N-1 left behind reads back as
-- `thread_reply` while it has no window (`policyRow.toDomain`).
--
-- EXPAND/CONTRACT (CONTEXT.md §6). One column with a default, which N-1 never reads or writes.

-- +goose Up

ALTER TABLE notification_policies
  ADD COLUMN digest_delivery TEXT NOT NULL DEFAULT 'thread_reply';

ALTER TABLE notification_policies ADD CONSTRAINT policies_digest_delivery_ck
  CHECK (digest_delivery IN ('thread_reply', 'new_message'));

-- +goose StatementBegin
COMMENT ON COLUMN notification_policies.digest_delivery IS
  'ADR 0058 (00113): how each window of this policy''s digest is posted. thread_reply, the default, opens one conversation per channel with the first window and replies into it once per window; new_message posts every window as its own top-level message, with no thread. A digest is never amended and never broadcast either way. Read only while digest_window_s is set.';
-- +goose StatementEnd

-- +goose Down

-- Every policy goes back to the one way a digest was posted before this column: a reply per
-- window in the policy's conversation. A digest that was already posted as a new message stays
-- where it is; nothing about a sent message depends on this column.
ALTER TABLE notification_policies DROP CONSTRAINT policies_digest_delivery_ck;
ALTER TABLE notification_policies DROP COLUMN digest_delivery;
