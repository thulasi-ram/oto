package domain_test

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/thulasiram/oto/internal/notification/domain"
)

// These pin migration 00113 and ADR 0058 in the domain: a digest policy says how each
// window is posted, the default is the behaviour that shipped, and `new_message` means
// nothing — so it is refused — without a window.

// TestADigestRepliesInOneThreadUnlessItsPolicyAsks — the zero value is the column default,
// so every Policy built before 00113 (and every test fixture) keeps replying in the thread.
func TestADigestRepliesInOneThreadUnlessItsPolicyAsks(t *testing.T) {
	t.Parallel()

	p := digestPolicy(6*time.Hour, 0)
	require.NoError(t, p.Validate())
	assert.NotEqual(t, domain.DigestNewMessage, p.Digest.Delivery, "a policy that asked for nothing posts new messages")
	assert.Equal(t, domain.DigestThreadReply, p.Digest.DeliveryOrDefault(),
		"the zero value must read as the column default, `thread_reply`")

	p.Digest.Delivery = domain.DigestNewMessage
	require.NoError(t, p.Validate(), "a digest policy may ask for a new message per window")
	assert.Equal(t, domain.DigestNewMessage, p.Digest.Delivery)
	assert.Equal(t, domain.DigestNewMessage, p.Digest.DeliveryOrDefault())

	p.Digest.Delivery = domain.DigestThreadReply
	require.NoError(t, p.Validate(), "`thread_reply` named explicitly is the default, not a new state")
	assert.Equal(t, domain.DigestThreadReply, p.Digest.DeliveryOrDefault())
}

// TestANewMessagePerWindowNeedsAWindow — `new_message` says how each window is posted, so
// a policy with no window carrying it is a knob nothing reads, refused on the field the
// settings form points at. `thread_reply` is the default and is admissible either way.
func TestANewMessagePerWindowNeedsAWindow(t *testing.T) {
	t.Parallel()

	p := validPolicy()
	p.Digest.Delivery = domain.DigestNewMessage
	err := p.Validate()
	require.Error(t, err)
	_, ok := violation(err, "digest_delivery", "incomplete")
	assert.True(t, ok, "new_message without a window was not refused on digest_delivery: %v", err)

	p.Digest.Delivery = domain.DigestThreadReply
	require.NoError(t, p.Validate(), "the default must stay admissible on a policy with no digest")
}

// TestADigestDeliveryOutsideTheVocabularyIsRefused — `policies_digest_delivery_ck`, said
// in Go so a value the contract does not list is a 422 rather than a 23514.
func TestADigestDeliveryOutsideTheVocabularyIsRefused(t *testing.T) {
	t.Parallel()

	p := digestPolicy(time.Hour, 0)
	p.Digest.Delivery = domain.DigestDelivery("broadcast_reply")
	err := p.Validate()
	require.Error(t, err)
	_, ok := violation(err, "digest_delivery", "enum")
	assert.True(t, ok, "an unknown delivery was not refused as an enum violation: %v", err)
}

// TestTurningADigestOffPutsItsRepliesBack — the settings form omits `digest_delivery`
// when it clears the window, so a patch that clears the window and says nothing about
// the delivery resets it to `thread_reply` and is accepted. A patch that clears the
// window while asking for `new_message` is the caller's own contradiction and is refused.
func TestTurningADigestOffPutsItsRepliesBack(t *testing.T) {
	t.Parallel()

	p := digestPolicy(6*time.Hour, 0)
	p.Digest.Delivery = domain.DigestNewMessage

	var noWindow *time.Duration
	patch := domain.PolicyPatch{DigestWindow: &noWindow}.WithImpliedClears()
	require.NotNil(t, patch.DigestDelivery, "a cleared window left the delivery untouched")
	assert.Equal(t, domain.DigestThreadReply, *patch.DigestDelivery)
	require.NoError(t, patch.ValidateAgainst(p), "turning a new-message digest off was refused")

	asked := domain.DigestNewMessage
	explicit := domain.PolicyPatch{DigestWindow: &noWindow, DigestDelivery: &asked}.WithImpliedClears()
	assert.Equal(t, domain.DigestNewMessage, *explicit.DigestDelivery, "an explicit delivery was overridden")
	err := explicit.ValidateAgainst(p)
	require.Error(t, err, "clearing the window while asking for new_message must be refused")
	_, ok := violation(err, "digest_delivery", "incomplete")
	assert.True(t, ok, "the contradiction was not reported on digest_delivery: %v", err)

	// A patch that does not touch the window implies nothing, and naming the delivery
	// alone is a real change.
	renamed := "renamed"
	assert.Nil(t, domain.PolicyPatch{Name: &renamed}.WithImpliedClears().DigestDelivery,
		"a patch that left the window alone changed the delivery")
	assert.False(t, domain.PolicyPatch{DigestDelivery: &asked}.IsEmpty())
	require.NoError(t, domain.PolicyPatch{DigestDelivery: &asked}.ValidateAgainst(digestPolicy(time.Hour, 0)),
		"switching a digest policy to new_message was refused")
}
