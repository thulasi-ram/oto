package service_test

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/thulasiram/oto/internal/notification/domain"
)

// These pin ADR 0058 on the delivery path: a digest policy's `digest_delivery` decides
// whether a window is a reply in the policy's conversation or a top-level message of its
// own, on a destination that can thread. The tick, the count and the row are unchanged;
// only what `fanOut` writes for the destination differs.

// slackDigestRig is the digest rig with its one destination swapped for a Slack channel —
// one that threads and amends, so the policy's conversation is real.
func slackDigestRig(t *testing.T, delivery domain.DigestDelivery, rootLanded bool) digestRig {
	t.Helper()

	reads := &digestReads{
		coveredTo: coveredThrough1330,
		cases:     sameEvery(episodes("observability", newestClosed.Add(time.Minute), 3)...),
	}
	p := tickPolicy(newestClosedTo.Sub(newestClosed), 0)
	p.Digest.Delivery = delivery
	rig := newDigestRig(t, tickNow, p, reads, &digestNotifications{})
	rig.dests.channels = []domain.Channel{{
		ID: p.ChannelIDs[0], OrgID: p.OrgID, Type: domain.ChannelTypeSlack,
		Name: "#alerts-warning", Config: json.RawMessage(`{"channel":"C0DIGEST"}`),
		Renderer: "slack.default", Verbosity: domain.VerbosityAll, Enabled: true,
		HealthStatus: domain.HealthHealthy,
		Capabilities: domain.CapThreading | domain.CapAmend,
	}}
	rig.threads.rootLanded = rootLanded
	return rig
}

// TestADigestRepliesInItsPolicysThreadByDefault — the behaviour that shipped with 00058 and
// that every policy written before 00113 keeps: the first window opens the conversation and
// every later one is a reply in it.
func TestADigestRepliesInItsPolicysThreadByDefault(t *testing.T) {
	t.Parallel()

	for _, delivery := range []domain.DigestDelivery{"", domain.DigestThreadReply} {
		first := slackDigestRig(t, delivery, false)
		sent, err := first.svc.SweepOrg(t.Context(), first.scope)
		require.NoError(t, err)
		require.Equal(t, 1, sent)
		require.Len(t, first.deliver.created, 1)
		assert.Equal(t, 1, first.threads.ensured, "the first window did not open the policy's conversation")
		assert.NotNil(t, first.deliver.created[0].ThreadID, "the first window is not bound to the conversation")
		assert.Equal(t, domain.ModePostRoot, first.deliver.created[0].Mode,
			"the first window must be the conversation's root card")

		later := slackDigestRig(t, delivery, true)
		sent, err = later.svc.SweepOrg(t.Context(), later.scope)
		require.NoError(t, err)
		require.Equal(t, 1, sent)
		require.Len(t, later.deliver.created, 1)
		assert.Equal(t, 1, later.threads.ensured)
		assert.NotNil(t, later.deliver.created[0].ThreadID)
		assert.Equal(t, domain.ModeThreadReply, later.deliver.created[0].Mode,
			"with %q a window after the first must be a reply in the policy's thread", delivery)
	}
}

// TestADigestThatAskedForANewMessagePostsEveryWindowAtTheTop — `new_message`: every window
// is a `post_root` with no thread, even when the policy's conversation already has a root
// from the days it replied. No conversation is opened, so nothing is ordered behind one and
// nothing can be amended or broadcast.
func TestADigestThatAskedForANewMessagePostsEveryWindowAtTheTop(t *testing.T) {
	t.Parallel()

	for _, rootLanded := range []bool{false, true} {
		rig := slackDigestRig(t, domain.DigestNewMessage, rootLanded)
		sent, err := rig.svc.SweepOrg(t.Context(), rig.scope)
		require.NoError(t, err)
		require.Equal(t, 1, sent)

		require.Len(t, rig.deliver.created, 1, "one window, one destination, one delivery")
		d := rig.deliver.created[0]
		assert.Equal(t, domain.ModePostRoot, d.Mode, "a new-message window must be a top-level post")
		assert.Nil(t, d.ThreadID,
			"a new-message window was bound to a thread; it would be ordered behind it and "+
				"dispatch could turn it into a reply")
		assert.Zero(t, rig.threads.ensured, "a new-message digest opened a conversation it never uses")
		assert.Len(t, rig.jobs.jobs, 1, "the delivery job is enqueued in the creating transaction")

		// The row is the same digest either way: the delivery says where a window lands,
		// never what it is about.
		require.Len(t, rig.notifs.inserted, 1)
		n := rig.notifs.inserted[0]
		assert.Equal(t, domain.ConversationDigest, n.ConversationKind)
		assert.Equal(t, rig.policy.ID, n.ConversationID)
	}
}
