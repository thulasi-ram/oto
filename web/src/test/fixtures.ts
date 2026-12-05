/**
 * Payloads shaped like the ones the server actually sends.
 *
 * Every builder is typed against `~/api/types`, which is typed against the
 * generated contract — so a field the contract adds as required breaks this file
 * at `tsc --noEmit` rather than producing a fixture the screens would never see
 * in production. That is the point of building them here rather than casting a
 * literal at each call site.
 */
import type {
  Alert,
  AlertDetail,
  AlertRef,
  ApiToken,
  ModelProvider,
  ToolServer,
  ToolServerTool,
  InvestigatorDetail,
  Channel,
  ChannelConnection,
  Cluster,
  DeliveryDrill,
  Notification,
  Case,
  CaseDetail,
  CaseListItem,
  CaseSource,
  CaseSources,
  Incident,
  IncidentDetail,
  IncidentMember,
  Investigation,
  InvestigationDetail,
  InvestigationStep,
  Investigator,
  OrgSettingsView,
  Policy,
  RuleSnapshot,
  SettingBound,
  Snooze,
  Source,
  StatsOverview,
  StreamFrame,
} from "~/api/types";
import type { Bound } from "~/test/contract";

const T0 = "2026-08-09T09:00:00.000Z";

export function alertCase(patch: Partial<Case> = {}): Case {
  return {
    id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    alert_id: "8b1f0d38-6ae4-4f2d-9d3f-1f6b1f0d38ae",
    seq: 3,
    // ⭐ DIFFERENT FROM `seq`, DELIBERATELY. `seq` 3 is the third firing of this
    // alert; `number` 412 is the case's name across the whole org. A fixture that
    // set them equal would pass against a screen that rendered either one.
    number: 412,
    state: "open",
    ack_state: "unacked",
    started_at: T0,
    last_observed_at: T0,
    source_starts_at: T0,
    observed_skew_ms: 0,
    ...patch,
  };
}

/**
 * The reference an org-wide case row carries.
 *
 * ⛔ IT IS NOT OPTIONAL ON `CaseListItemDTO`, AND THE FIXTURE MIRRORS THAT. A
 * case holds `alert_id` and nothing else about the identity — `alertname`,
 * `severity`, `namespace` and `cluster_key` describe the ALERT — so a row
 * without the reference could not be rendered without a request per row.
 */
export function alertRef(patch: Partial<AlertRef> = {}): AlertRef {
  return {
    id: "8b1f0d38-6ae4-4f2d-9d3f-1f6b1f0d38ae",
    alert_key: "b3f1c2d4e5a60718",
    alertname: "HighErrorRate",
    severity: "critical",
    namespace: "payments",
    cluster_key: "prod-eu",
    state: "firing",
    ...patch,
  };
}

/** One live source on a Case's cluster: healthy, with the new-source default of a day. */
export function caseSource(patch: Partial<CaseSource> = {}): CaseSource {
  return {
    id: "2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
    name: "prod-eu alertmanager",
    healthy: true,
    max_silence_seconds: 86_400,
    ...patch,
  };
}

/**
 * Who can still speak for a Case, derived from its cluster's live sources the
 * way the server derives it (owner ruling R1): `all_healthy` only with at least
 * one live source and every one healthy; the effective max silence the longest
 * of theirs, or null when any one turned it off; `source` only under exactly one.
 */
export function clusterSources(live: readonly CaseSource[], removed = 0): CaseSources {
  const silences = live.map((s) => s.max_silence_seconds);
  return {
    live: live.length,
    removed,
    all_healthy: live.length > 0 && live.every((s) => s.healthy),
    max_silence_seconds:
      live.length === 0 || silences.some((s) => s === null)
        ? null
        : Math.max(...(silences as number[])),
    live_sources: live.slice(0, 10),
    source: live.length === 1 ? live[0]! : null,
  };
}

/**
 * Who can still speak for a Case (ADR 0056 §1), in its ordinary shape: one live,
 * healthy source with the default max silence of a day. `source` patches that
 * one source (and the cluster facts derived from it); `patch` overrides the
 * result. For an HA cluster or none, build it with `clusterSources`.
 */
export function caseSources(
  patch: Partial<CaseSources> = {},
  source: Partial<CaseSource> = {},
): CaseSources {
  return { ...clusterSources([caseSource(source)]), ...patch };
}

/** One row of `GET /api/v1/cases`: a firing episode plus its identity. */
export function caseListItem(patch: Partial<CaseListItem> = {}): CaseListItem {
  return { ...alertCase(), alert: alertRef(), sources: caseSources(), ...patch } as CaseListItem;
}

/** One expanded case, as `GET /api/v1/cases/{id}` serves it. */
export function caseDetail(patch: Partial<CaseDetail> = {}): CaseDetail {
  return {
    ...alertCase(),
    alert: alertRef(),
    sources: caseSources(),
    enrichments: [],
    delivery_summary: { total: 0, sent: 0, failed: 0, pending: 0, suppressed: 0 },
    ...patch,
  } as CaseDetail;
}

/**
 * One Incident as a row of `GET /api/v1/incidents`.
 *
 * ⭐ `number` 4 IS NOT ANY CASE'S NUMBER. Incidents count from a counter of their
 * own, and a fixture that reused the case fixture's 412 would pass against a
 * screen that rendered the wrong one.
 */
export function incident(patch: Partial<Incident> = {}): Incident {
  return {
    id: "5a0e9c8e-3c1f-4b8e-9a51-6f0d2c7b1e44",
    number: 4,
    state: "active",
    drawn_at: T0,
    drawn_by: { kind: "human", label: "Priya R.", correlator_id: null },
    member_count: 1,
    open_member_count: 1,
    alertnames: ["HighErrorRate"],
    ...patch,
  };
}

/** One spell of one Case inside an Incident — current unless `removed_at` is set. */
export function incidentMember(patch: Partial<IncidentMember> = {}): IncidentMember {
  return {
    case_id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    case_number: 412,
    case_state: "open",
    alert_id: "8b1f0d38-6ae4-4f2d-9d3f-1f6b1f0d38ae",
    alertname: "HighErrorRate",
    labels: { alertname: "HighErrorRate", severity: "critical" },
    added_at: T0,
    added_by: { kind: "human", label: "Priya R.", correlator_id: null },
    removed_at: null,
    removed_by_label: null,
    moved_to_number: null,
    ...patch,
  };
}

/** One Incident with its membership history, as `GET /api/v1/incidents/{number}` serves it. */
export function incidentDetail(patch: Partial<IncidentDetail> = {}): IncidentDetail {
  return { ...incident(), members: [incidentMember()], outbound: [], ...patch } as IncidentDetail;
}

export function ruleSnapshot(patch: Partial<RuleSnapshot> = {}): RuleSnapshot {
  return {
    id: "1c9d3f4a-2b5e-4c7d-8e9f-0a1b2c3d4e5f",
    source_id: "2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
    rule_fingerprint: "sha256:abc",
    rule_file: "/etc/prometheus/rules/oto.yaml",
    rule_group: "oto",
    rule_name: "HighErrorRate",
    expr: "sum(rate(http_errors[5m])) > 0.05",
    for_seconds: 900,
    keep_firing_for_seconds: 0,
    rule_labels: {},
    rule_annotations: {},
    origin: "prometheus_api",
    match_confidence: "exact",
    candidate_count: 1,
    captured_at: T0,
    ...patch,
  };
}

export function alert(patch: Partial<Alert> = {}): Alert {
  return {
    id: "8b1f0d38-6ae4-4f2d-9d3f-1f6b1f0d38ae",
    alert_key: "b3f1c2d4e5a60718",
    source_fingerprint: "9a8b7c6d5e4f3021",
    alertname: "HighErrorRate",
    severity: "critical",
    namespace: "payments",
    cluster_key: "prod-eu",
    labels: { alertname: "HighErrorRate", severity: "critical", namespace: "payments", pod: "api-7" },
    annotations: { summary: "Error rate above 5% for 15 minutes" },
    state: "firing",
    first_seen_at: T0,
    last_seen_at: T0,
    last_state_change_at: T0,
    total_cases: 3,
    flap_score: 0,
    is_flapping: false,
    synthetic: false,
    // ⭐ THE OPEN EPISODE IS PART OF THE DEFAULT ROW, because in production it
    // always is: every alert list the app compiles sends
    // `include=["current_case","rule"]` (`filters.ts`), and the dry-run picker
    // sends `include=["current_case"]` because the policy preview takes a
    // `case_id` and nothing else (git-bug 7570090). A firing alert with no
    // `current_case` is a shape only a hand-written fixture produces, and a
    // picker that filters on it found every seeded row unpickable.
    current_case: alertCase(),
    ...patch,
  };
}

/**
 * An active snooze.
 *
 * It carries no `ended_at`, because a snooze that has ended is history rather
 * than a hold — and the screens read exactly that difference to decide whether
 * the button offers to start one or to end one.
 */
export function snooze(patch: Partial<Snooze> = {}): Snooze {
  return {
    id: "9d4e0a1b-8c2f-4d5e-6a7b-8c9d0e1f2a3b",
    snoozed_at: T0,
    snoozed_until: "2026-08-09T10:00:00.000Z",
    snoozed_by_label: "Ada Lovelace",
    ...patch,
  };
}

export function alertDetail(patch: Partial<AlertDetail> = {}): AlertDetail {
  return {
    ...alert(),
    current_case: alertCase(),
    delivery_summary: { total: 0, sent: 0, failed: 0, pending: 0, suppressed: 0 },
    ...patch,
  } as AlertDetail;
}

export function cluster(patch: Partial<Cluster> = {}): Cluster {
  return {
    id: "3e9f5b6c-4d7a-4e9f-0b1c-2d3e4f506172",
    cluster_key: "prod-eu",
    display_name: "Production (EU)",
    source_count: 1,
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

/**
 * One personal access token as the list returns it — prefix, never a secret.
 * `ApiTokenDTO` has no field for one, which is the contract's way of making the
 * mistake unrepresentable rather than merely discouraged.
 */
export function apiToken(patch: Partial<ApiToken> = {}): ApiToken {
  return {
    id: "6b2c8e9f-7a0d-4b2c-3e4f-5061728394a5",
    kind: "pat",
    name: "laptop CLI",
    prefix: "oto_pat_AbCd",
    source_id: null,
    last_used_at: T0,
    expires_at: null,
    created_at: T0,
    revoked_at: null,
    ...patch,
  };
}

export function channel(patch: Partial<Channel> = {}): Channel {
  return {
    id: "4f0a6c7d-5e8b-4f0a-1c2d-3e4f50617283",
    type: "slack",
    name: "#sre-alerts",
    config: { channel_id: "C0123456789" },
    connection_id: "7c1d8e9f-6a0b-4c1d-8e9f-6a0b4c1d8e9f",
    renderer: "slack.default",
    verbosity: "status_changes",
    thread_updates: true,
    show_field_emoji: true,
    enabled: true,
    health_status: "healthy",
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

export function channelConnection(patch: Partial<ChannelConnection> = {}): ChannelConnection {
  return {
    id: "7c1d8e9f-6a0b-4c1d-8e9f-6a0b4c1d8e9f",
    type: "slack",
    name: "Acme Slack workspace",
    config: { team_id: "T9TK3CUKW" },
    credential_kind: "slack_bot_token",
    credential_rotated_at: T0,
    mapping_secret_names: [],
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

export function policy(patch: Partial<Policy> = {}): Policy {
  return {
    id: "5a1b7d8e-6f9c-4a1b-2d3e-4f5061728394",
    name: "critical → #sre-alerts",
    priority: 100,
    enabled: true,
    matchers: [{ name: "severity", op: "=", value: "critical" }],
    reasons: ["fired", "all_resolved"],
    channel_ids: ["4f0a6c7d-5e8b-4f0a-1c2d-3e4f50617283"],
    // The EMPTY binding, which is "this policy is about every subject kind" —
    // migration 00072's default and the state of every policy written before it.
    // It is required rather than optional on the wire because "claims every
    // altitude" is an answer and not an absence, so the fixture states it.
    subject_kinds: [],
    // The column default (migration 00113), required on the wire for the same
    // reason: `thread_reply` is an answer, not an absence.
    digest_delivery: "thread_reply",
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

/**
 * One notification intent, as the activity log and the alert detail read it.
 *
 * It defaults to a DELIVERED one, because the interesting fixtures are the
 * departures from it: `notification({ status: "suppressed", suppressed_reason:
 * "no_policy" })` is the row this record exists for, and a builder that made the
 * happy path the awkward one to write would get that backwards.
 */
export function notification(patch: Partial<Notification> = {}): Notification {
  return {
    id: "7c3d9f0a-8b1e-4c3d-4f50-617283940516",
    // A `case`-kind fact, because a Case IS the conversation (git-bug 7570090).
    // ⛔ IT WAS `alert_group`-KIND WITH A `group_id`, and both went: the enum no
    // longer admits the value and `NotificationDTO` no longer carries the field.
    // `case_id` now matches `subject_id` rather than being `null` — a `case`-kind
    // row whose case link is absent is a shape the server cannot produce, and a
    // fixture that produces it teaches the tests a domain that does not exist.
    subject_kind: "case",
    subject_id: "9d4e0a1b-9c2f-4d4e-5061-728394051627",
    alert_id: "8b1f0d38-6ae4-4f2d-9d3f-1f6b1f0d38ae",
    case_id: "9d4e0a1b-9c2f-4d4e-5061-728394051627",
    reason: "fired",
    policy_id: "5a1b7d8e-6f9c-4a1b-2d3e-4f5061728394",
    state_version: 1,
    status: "delivered",
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

/* -------------------------------------------------------------------------- */
/* Sources and their route timings                                            */
/* -------------------------------------------------------------------------- */

export interface TimingSpec {
  readonly groupWaitS?: number | null;
  readonly groupIntervalS?: number | null;
  readonly repeatIntervalS?: number | null;
  readonly route?: "top_level" | "oto_receiver";
  readonly routesAgree?: boolean;
  readonly receiverBasis?: Source extends never ? never : "sole_webhook" | "ambiguous" | "no_webhook" | "unknown";
}

/** A source whose configuration oto has read, with the provenance of each timing. */
export function source(patch: Partial<Source> = {}, timings: TimingSpec = {}): Source {
  const timing = (
    seconds: number | null | undefined,
  ): { provenance: "observed" | "default_applies" | "unknown"; value_ms: number | null } =>
    seconds === null || seconds === undefined
      ? { provenance: "unknown", value_ms: null }
      : { provenance: "observed", value_ms: seconds * 1000 };

  const inherited = (
    seconds: number | null | undefined,
  ): {
    provenance: "observed" | "default_applies" | "unknown";
    value_ms: number | null;
    from_depth: number | null;
  } => ({ ...timing(seconds), from_depth: 0 });

  return {
    id: "2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
    cluster_id: "3e9f5b6c-4d7a-4e9f-0b1c-2d3e4f506172",
    name: "prod-eu alertmanager",
    kind: "alertmanager",
    base_url: "http://alertmanager.prod:9093",
    tls_skip_verify: false,
    inject_labels: {},
    ignore_labels: [],
    redact_labels: [],
    redact_annotations: [],
    push_enabled: true,
    reconcile_interval_seconds: 60,
    max_silence_seconds: 86_400,
    ingest_path: "/api/v1/ingest/alertmanager/2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
    created_at: T0,
    updated_at: T0,
    health: {
      source_id: "2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
      status: "healthy",
      consecutive_failures: 0,
      clock_skew_ms: 0,
      divergence_count: 0,
      warnings: [],
      updated_at: T0,
      route_timings: {
        group_wait: timing(timings.groupWaitS ?? 30),
        group_interval: timing(timings.groupIntervalS ?? 300),
        repeat_interval: timing(timings.repeatIntervalS ?? 14_400),
        route: timings.route ?? "oto_receiver",
        child_routes: 1,
        child_routes_with_timings: 1,
        receiver: "oto",
        receiver_basis: timings.receiverBasis ?? "sole_webhook",
        webhook_receivers: ["oto"],
        routes: [
          {
            receiver: "oto",
            path: [
              { matchers: [], deprecated: false, continue: false },
              { matchers: ['severity="critical"'], deprecated: false, continue: false },
            ],
            group_wait: inherited(timings.groupWaitS ?? 30),
            group_interval: inherited(timings.groupIntervalS ?? 300),
            repeat_interval: inherited(timings.repeatIntervalS ?? 14_400),
            group_by: ["alertname"],
            group_by_all: false,
            reaches_oto: true,
            unreachable: false,
          },
        ],
        routes_agree: timings.routesAgree ?? true,
        routes_dropped: 0,
        defaults_from_version: "0.28.0",
        defaults_verified: true,
        observed_at: T0,
      },
    },
    ...patch,
  };
}

/* -------------------------------------------------------------------------- */
/* Org settings — built FROM the contract's own bounds                        */
/* -------------------------------------------------------------------------- */

/**
 * The tuning view, with `bounds` taken from the OpenAPI document rather than
 * typed here.
 *
 * ⛔ THAT IS THE WHOLE POINT. The screen validates against `bounds`, so a
 * fixture carrying hand-written ranges would test the screen against a second
 * invention of the server's table. Pass `integerBounds("UpdateOrgSettingsRequest")`
 * and the form is exercised against the numbers the server will actually reject
 * with.
 */
export function orgSettings(
  bounds: ReadonlyMap<string, Bound>,
  patch: {
    readonly settings?: Readonly<Record<string, unknown>>;
    readonly origins?: Readonly<Record<string, "default" | "org" | "config">>;
    readonly configKeys?: Readonly<Record<string, string>>;
    readonly shadowed?: Readonly<Record<string, unknown>>;
    readonly why?: string;
  } = {},
): OrgSettingsView {
  const settings: Record<string, unknown> = {
    resolve_grace_s: 300,
    flap_threshold: 5,
    flap_window_s: 7200,
    flap_digest_interval_s: 900,
    raw_retention_days: 30,
    event_retention_months: 13,
    default_verbosity: "status_changes",
    investigations_enabled: true,
    investigation_daily_tokens: 2000000,
    investigation_concurrency: 2,
    remedy_approval_window_s: 3600,
    // ⛔ `refire_grace_s` AND `group_close_delay_s` LED THIS BAG AND BOTH ARE
    // DELETED (git-bug 7287b28) — off the wire, not merely off the screen.
    //
    // ⛔ FIVE MORE KEYS WERE HERE AND NONE OF THEM EXISTS ON THE WIRE EITHER.
    // `broadcast_on_resolved` went with Slack thread-broadcast (git-bug 7570090);
    // `unacked_reminder_after_s` and the three `unacked_reminder_mention*` went
    // with the unacked reminder (git-bug bd0fb1d) and this bag outlived them.
    //
    // ⚠️ IT IS TYPED `Record<string, unknown>`, WHICH IS WHY NOTHING CAUGHT THEM.
    // The whole point of this helper is to stand in for the server, and `origins`
    // below is built from `Object.keys(settings)` — so every ghost key here was a
    // key the tuning screen was told the server serves and has an origin for.
    ...patch.settings,
  };

  const origins: Record<string, "default" | "org" | "config"> = {};
  for (const key of Object.keys(settings)) origins[key] = "default";
  Object.assign(origins, patch.origins ?? {});

  const served: Record<string, SettingBound> = {};
  for (const [key, b] of bounds) {
    served[key] = {
      min: b.min,
      max: b.max,
      why: patch.why ?? "the range oto enforces on this key.",
    };
  }

  return {
    settings,
    origins,
    config_keys: { ...patch.configKeys },
    shadowed: { ...patch.shadowed },
    bounds: served,
  } as unknown as OrgSettingsView;
}

/* -------------------------------------------------------------------------- */
/* Drills                                                                     */
/* -------------------------------------------------------------------------- */

/** A drill whose stages are built from the contract's own stage names. */
export function drill(
  stageNames: readonly string[],
  patch: Partial<DeliveryDrill> = {},
): DeliveryDrill {
  return {
    id: "6b2c8e9f-7a0d-4b2c-3e4f-506172839405",
    source_id: "2d8e4a5b-3c6f-4d8e-9f0a-1b2c3d4e5f60",
    severity: "warning",
    status: "running",
    stages: stageNames.map((name) => ({
      name,
      status: "pending",
      detail: "waiting",
    })) as DeliveryDrill["stages"],
    destinations: [],
    started_by_label: "Ada Lovelace",
    started_at: T0,
    deadline_at: "2026-08-09T09:01:30.000Z",
    ...patch,
  } as DeliveryDrill;
}

/* -------------------------------------------------------------------------- */
/* The dashboard roll-up                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The roll-up, empty everywhere but the counts a case is about.
 *
 * The source counts are the interesting half here: they are computed over the
 * whole of the org's `source_health` and are the only thing that can tell a
 * caller whether ANY source is out, however many sources the org has.
 */
export function statsOverview(patch: Partial<StatsOverview> = {}): StatsOverview {
  return {
    alerts: { firing: 0, suppressed: 0, resolved: 0, expired: 0, acked: 0, unacked: 0, flapping: 0 },
    // ⛔ `groups: { open, closed }` WAS HERE AND IS DELETED (git-bug 7570090).
    // `StatsOverviewDTO` no longer publishes a group tally because there are no
    // alert groups to tally, and no dashboard tile read it.
    deliveries: { sent: 0, failed: 0, dead: 0, skipped: 0, pending: 0, ambiguous: 0 },
    sources: { healthy: 0, degraded: 0, unreachable: 0, unknown: 0 },
    channels: { healthy: 0, degraded: 0, auth_failed: 0, config_invalid: 0 },
    generated_at: T0,
    ...patch,
  };
}

/* -------------------------------------------------------------------------- */
/* Investigators (ADR 0053)                                                   */
/* -------------------------------------------------------------------------- */

const INVESTIGATOR_ID = "3e7b1c2d-4f5a-4b6c-8d7e-9f0a1b2c3d4e";

/** One Investigator as a row of `GET /api/v1/investigators`, at version 3. */
export function investigator(patch: Partial<Investigator> = {}): Investigator {
  return {
    id: INVESTIGATOR_ID,
    name: "firstlook",
    enricher: "investigator.firstlook",
    enabled: true,
    budgets: { max_steps: 20, max_tokens: 200000, max_wall_seconds: 300 },
    min_interval_seconds: 600,
    investigates_incidents: false,
    current_version: {
      id: "6a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d",
      version: 3,
      model_provider_id: "9d8c7b6a-5f4e-4d3c-8b2a-1f0e9d8c7b6a",
      model: { endpoint: "https://llm-gateway.internal/v1", name: "gpt-4.1-mini" },
      prompt: "Read the Case and say what is most likely wrong.",
      tools: ["oto_case_timeline", "oto_prior_findings"],
      created_at: T0,
    },
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

/**
 * One finished Investigation of the case fixture, as a row of
 * `GET /api/v1/cases/{id}/investigations`.
 *
 * ⭐ `ended_at` IS NOT `requested_at`, AND NEITHER IS T0. The Finding is labelled
 * with the moment it was REACHED, so a fixture whose three instants coincided
 * would pass against a screen that labelled it with the wrong one.
 */
export function investigation(patch: Partial<Investigation> = {}): Investigation {
  return {
    id: "c0ffee00-1111-4222-8333-444455556666",
    subject_kind: "case",
    subject_id: "0f8fad5b-d9cb-469f-a165-70867728950e",
    investigator_id: INVESTIGATOR_ID,
    investigator_name: "firstlook",
    investigator_version: 3,
    investigator_version_id: "6a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d",
    model: { endpoint: "https://llm-gateway.internal/v1", name: "gpt-4.1-mini" },
    status: "completed",
    reason: null,
    reason_detail: null,
    budgets: { max_steps: 20, max_tokens: 200000, max_wall_seconds: 300 },
    tokens_in: 1200,
    tokens_out: 340,
    tool_calls: 1,
    finding: "The checkout pods are crash-looping on a missing secret since the 09:02 deploy.",
    // ⭐ null BY DEFAULT: oto ships no classes, so a Finding carries none until an
    // operator writes a set (ADR 0053 §5).
    classification: null,
    partial: false,
    requested_by_label: "Priya R.",
    requested_at: "2026-08-09T09:10:00.000Z",
    not_before: null,
    started_at: "2026-08-09T09:10:02.000Z",
    ended_at: "2026-08-09T09:11:30.000Z",
    ...patch,
  };
}

/** One transcript entry. A model turn unless `kind` says otherwise. */
export function step(patch: Partial<InvestigationStep> = {}): InvestigationStep {
  return {
    seq: 1,
    kind: "model_turn",
    text: null,
    tool_calls: null,
    finish_reason: null,
    tokens_in: null,
    tokens_out: null,
    call_id: null,
    tool_name: null,
    arguments: null,
    outcome: null,
    result: null,
    duration_ms: 0,
    recorded_at: "2026-08-09T09:10:05.000Z",
    ...patch,
  };
}

/** One Investigation with its transcript, as `GET /api/v1/investigations/{id}` serves it. */
export function investigationDetail(
  patch: Partial<InvestigationDetail> = {},
): InvestigationDetail {
  return {
    ...investigation(),
    steps: [
      step({
        seq: 1,
        tool_calls: [{ id: "call_1", name: "oto_case_timeline", arguments: "{}" }],
        finish_reason: "tool_calls",
        tokens_in: 600,
        tokens_out: 40,
        duration_ms: 900,
      }),
      step({
        seq: 2,
        kind: "tool_call",
        call_id: "call_1",
        tool_name: "oto_case_timeline",
        arguments: "{}",
        outcome: "ok",
        result: "[fired 09:02]",
        duration_ms: 35,
      }),
      step({
        seq: 3,
        text: "The checkout pods are crash-looping on a missing secret since the 09:02 deploy.",
        finish_reason: "stop",
        tokens_in: 600,
        tokens_out: 300,
        duration_ms: 2100,
      }),
    ],
    ...patch,
  };
}

/* -------------------------------------------------------------------------- */
/* Stream frames                                                              */
/* -------------------------------------------------------------------------- */

/** One `ui_events` frame, as it arrives on the wire. */
export function frame(seq: number, kind: string, data: Readonly<Record<string, unknown>> = {}): StreamFrame {
  return {
    seq,
    kind,
    org_id: "7c3d9f0a-8b1e-4c3d-4f50-617283940516",
    occurred_at: T0,
    data,
  } as unknown as StreamFrame;
}

/** Serialise frames into `text/event-stream` bytes, id line and all. */
export function sse(...frames: readonly StreamFrame[]): string {
  return frames
    .map((f) => {
      const seq = (f as unknown as { seq: number }).seq;
      const kind = (f as unknown as { kind: string }).kind;
      return `id: ${seq}\nevent: ${kind}\ndata: ${JSON.stringify(f)}\n\n`;
    })
    .join("");
}

export function modelProvider(patch: Partial<ModelProvider> = {}): ModelProvider {
  return {
    id: "3f1a9c2e-5b7d-4e8f-a0b1-c2d3e4f50617",
    name: "gateway",
    base_url: "https://llm.internal.example/v1",
    model: "gpt-4o",
    has_key: true,
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

export function toolServer(patch: Partial<ToolServer> = {}): ToolServer {
  return {
    id: "5c4b3a29-1807-4f6e-8d5c-4b3a29180716",
    name: "k8s",
    url: "https://mcp-k8s.internal.example/mcp",
    transport: "streamable_http",
    access: "read",
    has_token: true,
    call_timeout_seconds: 15,
    max_result_bytes: 16384,
    discovered_at: T0,
    discovery_failed_at: null,
    discovery_error: null,
    created_at: T0,
    updated_at: T0,
    ...patch,
  };
}

export function toolServerTool(patch: Partial<ToolServerTool> = {}): ToolServerTool {
  return {
    name: "pods_list",
    qualified_name: "k8s__pods_list",
    description: "List pods in a namespace.",
    input_schema: null,
    read_only_hint: true,
    usable: true,
    unusable_reason: null,
    ...patch,
  };
}

export function investigatorDetail(patch: Partial<InvestigatorDetail> = {}): InvestigatorDetail {
  const base = investigator();
  return { ...base, versions: [base.current_version], ...patch };
}
