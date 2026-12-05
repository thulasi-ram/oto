package api

import (
	"encoding/json"
	"net/http"
	"testing"

	"github.com/thulasiram/oto/internal/notification/domain"
	"github.com/thulasiram/oto/test/contract/schema"
)

// Migration 00113, ADR 0058: `digest_delivery` on the notification-policy API. It is
// validated like the other digest fields — the vocabulary by the DTO tag, the tie to the
// window by `Policy.Validate` — and it always comes back, `thread_reply` by default.

// digestPolicyBody is a create body for a six-hourly digest, the shape Treebo runs.
func digestPolicyBody(extra map[string]any) map[string]any {
	body := map[string]any{
		"name":                  "warnings → #alerts-warning",
		"reasons":               []string{"digest"},
		"channel_ids":           []string{notifChannel.String()},
		"digest_window_seconds": 21600,
	}
	for k, v := range extra {
		body[k] = v
	}
	return body
}

// TestADigestPolicyCanAskForANewMessagePerWindow — the field is accepted on create,
// reaches the store as the domain value, and is read back on the response.
func TestADigestPolicyCanAskForANewMessagePerWindow(t *testing.T) {
	t.Parallel()

	w := newNotifWorld(t)
	body := digestPolicyBody(map[string]any{"digest_delivery": "new_message"})
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("marshal fixture: %v", err)
	}
	schema.AssertRequest(t, "createNotificationPolicy", raw)

	resp := w.client.POST(t, "/notification-policies", body).MustStatus(t, http.StatusCreated)
	schema.Assert(t, "createNotificationPolicy", http.StatusCreated, resp.Body())

	if len(w.policies.created) != 1 {
		t.Fatalf("CreatePolicy ran %d times, want 1", len(w.policies.created))
	}
	if got := w.policies.created[0].DigestDelivery; got == nil || *got != domain.DigestNewMessage {
		t.Fatalf("the draft carried digest_delivery %v, want new_message", got)
	}
	data, _ := resp.JSON(t)["data"].(map[string]any)
	if data["digest_delivery"] != "new_message" {
		t.Fatalf("the response says digest_delivery = %v, want new_message", data["digest_delivery"])
	}
}

// TestADigestPolicyThatSaysNothingRepliesInOneThread — omitting the field is the default,
// and the response states it rather than leaving it out.
func TestADigestPolicyThatSaysNothingRepliesInOneThread(t *testing.T) {
	t.Parallel()

	w := newNotifWorld(t)
	resp := w.client.POST(t, "/notification-policies", digestPolicyBody(nil)).
		MustStatus(t, http.StatusCreated)
	schema.Assert(t, "createNotificationPolicy", http.StatusCreated, resp.Body())

	if got := w.policies.created[0].DigestDelivery; got != nil {
		t.Fatalf("an omitted digest_delivery reached the store as %v; it must take the column default", *got)
	}
	data, _ := resp.JSON(t)["data"].(map[string]any)
	if data["digest_delivery"] != "thread_reply" {
		t.Fatalf("the response says digest_delivery = %v, want the default thread_reply", data["digest_delivery"])
	}
}

// TestADigestDeliveryIsRefusedWhereItMeansNothing — `new_message` without a window, and a
// value outside the vocabulary, are each a 422 naming `digest_delivery`, and nothing is
// written.
func TestADigestDeliveryIsRefusedWhereItMeansNothing(t *testing.T) {
	t.Parallel()

	for name, body := range map[string]map[string]any{
		"new_message without a window": {
			"name":            "warnings → #alerts-warning",
			"reasons":         []string{"fired"},
			"channel_ids":     []string{notifChannel.String()},
			"digest_delivery": "new_message",
		},
		"a value the contract does not list": digestPolicyBody(map[string]any{"digest_delivery": "broadcast_reply"}),
	} {
		w := newNotifWorld(t)
		resp := w.client.POST(t, "/notification-policies", body).
			MustStatus(t, http.StatusUnprocessableEntity)
		schema.AssertProblem(t, "createNotificationPolicy", http.StatusUnprocessableEntity, resp.Body())
		resp.MustViolate(t, "digest_delivery")
		if len(w.policies.created) != 0 {
			t.Fatalf("%s: a refused policy was written anyway", name)
		}
	}
}

// TestPatchingTheDigestDeliveryIsDifferentFromLeavingItAlone — the field is not nullable:
// present is the new value, absent leaves it alone.
func TestPatchingTheDigestDeliveryIsDifferentFromLeavingItAlone(t *testing.T) {
	t.Parallel()

	w := newNotifWorld(t)
	body := map[string]any{"digest_delivery": "thread_reply"}
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatalf("marshal fixture: %v", err)
	}
	schema.AssertRequest(t, "updateNotificationPolicy", raw)
	resp := w.client.PATCH(t, "/notification-policies/"+policyMine.String(), body).MustStatus(t, http.StatusOK)
	schema.Assert(t, "updateNotificationPolicy", http.StatusOK, resp.Body())
	if got := w.policies.patched[0].DigestDelivery; got == nil || *got != domain.DigestThreadReply {
		t.Fatalf("an explicit digest_delivery reached the store as %v, want thread_reply", got)
	}

	w2 := newNotifWorld(t)
	w2.client.PATCH(t, "/notification-policies/"+policyMine.String(), map[string]any{"name": "renamed"}).
		MustStatus(t, http.StatusOK)
	if got := w2.policies.patched[0].DigestDelivery; got != nil {
		t.Fatalf("a rename asked to change the digest delivery: %v", *got)
	}
}
