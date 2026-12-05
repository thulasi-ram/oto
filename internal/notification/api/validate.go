package api

import (
	"github.com/thulasiram/oto/internal/notification/domain"
	"github.com/thulasiram/oto/internal/platform/db"
)

// validateDraft proves a new policy against the DOMAIN's invariants before it is
// written.
//
// Layer 1 (the DTO tags) has already checked the bounds it can see. This is
// layer 3: it compiles every matcher regex, checks the reason vocabulary and the
// throttle's two-halves rule, and is the reason a bad policy comes back as a
// field-level 422 rather than as a 23514 — a 500 that tells the operator nothing
// about which control is wrong.
func validateDraft(scope db.TenantScope, d domain.PolicyDraft) error {
	return materialise(scope, d).Validate()
}

// materialise folds a draft onto the Policy the write would produce, applying
// the same defaults the repository does. Validating the materialised row rather
// than the draft is what makes the check honest: the DDL sees the row, not the
// request.
func materialise(scope db.TenantScope, d domain.PolicyDraft) domain.Policy {
	p := domain.Policy{
		OrgID:      scope.OrgID(),
		Name:       d.Name,
		Priority:   domain.DefaultPolicyPriority,
		Enabled:    true,
		Matchers:   d.Matchers,
		Reasons:    d.Reasons,
		ChannelIDs: d.ChannelIDs,
		// The binding is not a pointer and has no default to apply: an empty binding
		// IS the column default, so materialising is a copy.
		Subjects: d.Subjects,
	}
	if d.Priority != nil {
		p.Priority = *d.Priority
	}
	if d.Enabled != nil {
		p.Enabled = *d.Enabled
	}
	if d.Throttle != nil {
		p.Throttle = *d.Throttle
	}
	// The digest's four rules — range, the divisor rule, the pair rule and the
	// reason rule — are all `Policy.Validate`'s, so materialising the two halves is
	// the whole of this layer's job. A hand-written range check here would be the
	// second copy that drifts from `policies_digest_window_ck`.
	if d.DigestWindow != nil {
		p.Digest.Window = *d.DigestWindow
	}
	if d.DigestFloor != nil {
		p.Digest.Floor = *d.DigestFloor
	}
	if d.DigestInvestigatorID != nil {
		p.Digest.InvestigatorID = *d.DigestInvestigatorID
	}
	if d.DigestDelivery != nil {
		p.Digest.Delivery = *d.DigestDelivery
	}
	// The count condition's four rules — the two ranges, the symmetric pair rule and
	// the unit rule that ties it to a one-element binding — are all
	// `Policy.Validate`'s, so materialising the two halves is the whole of this
	// layer's job. A hand-written range check here would be the second copy that
	// drifts from `policies_count_min_ck`.
	if d.CountMin != nil {
		p.Count.Min = *d.CountMin
	}
	if d.CountWindow != nil {
		p.Count.Window = *d.CountWindow
	}
	return p
}
