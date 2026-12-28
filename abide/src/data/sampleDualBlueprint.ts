import type { BlueprintResult, DualBlueprintOutput } from "../types";

export interface QuickSeedPreset {
  label: string;
  targetPlatform: string;
  notes: string;
}

export const QUICK_SEED_PRESETS: QuickSeedPreset[] = [
  {
    label: "Dog Walker Marketplace (Austin)",
    targetPlatform: "react-native-expo (Expo SDK 53+ + NativeWind + Node.js 22 TypeScript API + PostgreSQL/PostGIS)",
    notes:
      "App for dog walkers. Owners book walks, pay by card with escrow hold, walkers get rated and verified. Start in Austin. Me + 1 dev, 2 months. Need real-time background GPS walk tracking, check-in photo proof, 15-minute dispute freeze window before payout split, background check gate, and strict audit trail.",
  },
  {
    label: "Autonomous Telemetry & Settlement Gateway",
    targetPlatform: "Node.js 22 TypeScript API + PostgreSQL + X402 USDC Settlement",
    notes:
      "High-throughput telemetry router with X402 pay-per-request settlement. Agents submit capability requests, validator proves budget & policy compliance before execution, ledger records SHA-256 receipts. Must handle bursts deterministically and give coding agents zero-drift schemas.",
  },
  {
    label: "Multi-Tenant SaaS Billing & Compliance Hub",
    targetPlatform: "React 19 Web + Node.js 22 TypeScript API + PostgreSQL",
    notes:
      "B2B SaaS platform where enterprise teams define compliance policies, enforce regional data residency (US/EU/CA), meter API capability usage with automated invoicing, and export cryptographic audit bundles.",
  },
  {
    label: "Veklom Command Factory",
    targetPlatform: "web-react (React 19 Spatial Canvas + Zero-Copy SharedArrayBuffer Worker + Node.js 22 API + PostgreSQL 16)",
    notes:
      "Veklom Modular Command Factory: CapCut-style spatial drag-and-drop front end with Studio/Watch modes and A/B swappable capsules, paired with a zero-copy SharedArrayBuffer ring-buffer runtime off the UI thread, sub-2ms epoch-fenced circuit breaker with SHA-256 audit receipts (RCPT-1410), and a 4-6 hour Follow-the-Sun operator shift workforce with simulator credentialing.",
  },
];

const SAMPLE_HASH = "8f4e2a9c1b7d3056a2c4f8e910d3b6a7c8e9f0123456789abcdef01234567890";

export const SAMPLE_DUAL_BLUEPRINT: DualBlueprintOutput = {
  canonicalHash: SAMPLE_HASH,
  generatedAt: "2026-12-09T00:00:00.000Z",
  modelUsed: "gemini-4-hydrogen",
  parityLock: {
    status: "ZERO_AMBIGUITY_LOCKED",
    parityPercent: 100,
    requirementCount: 5,
    contractCount: 5,
    unmappedRequirements: [],
  },
  humanDocument: {
    title: "Austin Dog-Walking Marketplace & Escrow Platform",
    subtitle:
      "Two-sided Expo SDK 53+ mobile app, background GPS telemetry, and deterministic Stripe Connect escrow architecture engineered for a 2-person team in 8 weeks.",
    targetStack: "react-native-expo",
    executiveSummary:
      "A two-sided local marketplace launching in Austin where pet owners book background-verified walkers via an Expo SDK 53+ mobile app (iOS & Android), authorize funds upfront with Stripe PaymentIntents into Stripe Connect platform custody, track live background GPS walk routes plus timestamped check-in photos, and release 85/15 integer-cent payouts after a 15-minute post-walk dispute window. Consolidated onto a single Node.js 22 TypeScript + Zod API and PostgreSQL 16 + PostGIS database so a 2-developer team ships cleanly within 8 weeks without dual-backend maintenance overhead.",
    coreFeatures: [
      {
        requirementId: "REQ-001",
        name: "Walker Identity, Geofence & Background Gate",
        plainEnglishDescription:
          "Walkers cannot accept bookings until government ID, Austin PostGIS service geofence, Stripe Connect Express payout onboarding, and background-check status === 'PASS' are verified server-side.",
        userValue: "Protects pet owners and blocks unverified walkers before checkout.",
      },
      {
        requirementId: "REQ-002",
        name: "Upfront Stripe PaymentIntent & Idempotent Escrow Hold",
        plainEnglishDescription:
          "When an owner books a 30- or 60-minute walk, a Stripe PaymentIntent (manual capture -> platform custody on start) locks integer-cent booking funds under a unique booking_id idempotency key with an immutable 8500/1500 bps split ledger record.",
        userValue: "Guarantees funds exist before a walk begins and prevents double-charges.",
      },
      {
        requirementId: "REQ-003",
        name: "Background Expo Location GPS & CameraView Check-In",
        plainEnglishDescription:
          "Walkers run an Expo TaskManager background location task while screen-locked, buffering signed GPS pings locally during cellular drops and uploading CameraView check-in photos to presigned object storage.",
        userValue: "Gives owners reliable live walk routes and timestamped check-in proof even when the walker locks their phone.",
      },
      {
        requirementId: "REQ-004",
        name: "15-Minute Dispute Freeze & Automated 85/15 Connect Settlement",
        plainEnglishDescription:
          "Completing a walk opens a strict 15-minute dispute hold window; if unflagged at expiry, the settlement worker executes a deterministic Stripe Connect Transfer for 85% integer cents and seals a SHA-256 settlement receipt.",
        userValue: "Delivers predictable same-day payouts while giving owners a fair window to flag no-shows before payout release.",
      },
      {
        requirementId: "REQ-005",
        name: "Two-Way Ratings, Cancellations & Chargeback Defense",
        plainEnglishDescription:
          "Owners and walkers rate walks 1–5 stars; flagging a dispute freezes escrow immediately for admin adjudication, while Stripe charge.dispute.created webhooks place negative-balance reserves on unverified payouts.",
        userValue: "Handles cancellations, partial walks, offline drops, and disputes deterministically without silent payout leakage.",
      },
    ],
    architectureOverview:
      "Capability-based DDD bounded contexts sharing one Zod/OpenAPI schema: (1) Identity & Walker Verification (`users`, `auth_sessions`, `walker_profiles`, `pet_profiles`), (2) Booking & Walk Execution (`bookings`, `pricing_rules`, `walk_telemetry_pings`, `walk_checkin_photos`, `walk_ratings`), (3) Billing & Escrow (`escrow_ledger`, `settlement_receipts`), and (4) Disputes & Outbox (`disputes`, `outbox_events`). Both `apps/mobile-expo` (Expo SDK 53, RN 0.76.7, NativeWind v3, `expo-sqlite` WAL, Zustand in `./state/**`) and `apps/api` (Node 22 TS with constructor-injected Repositories, PaymentGateway, OutboxPublisher, Clock, IdGenerator) share exact contracts backed by PostgreSQL 16 + PostGIS.",
    designTokens: {
      typographyScale: "Display 28/34 Bold, Title 20/26 SemiBold, Body 15/22, Caption 13/18, Mono 12/16 (tabular-nums)",
      spacingGrid: "Strict 4pt/8pt grid (4/8/16/24/32px, 16px gutter)",
      borderRadii: "Inputs 8px, Cards 12px, Modals 16px, Chips 9999px",
      motionCurves: "220ms cubic-bezier(0.22,1,0.36,1) Reanimated v3 transitions; <100ms Pressable scale(0.98)",
      completionDelight: "Walk completion triggers Haptics.notificationAsync(Success), 400ms route-recap card with distance, check-in photo proof, and 15m payout countdown ring",
    },
    stackDecisions: [
      {
        layer: "iOS & Android Mobile Client (Expo SDK 53+)",
        chosenTechnology: "React Native 0.76.7 + Expo SDK 53 + NativeWind v3 + Zustand + expo-sqlite (WAL)",
        language: "TypeScript",
        alternativesEvaluated: ["React 19 Mobile-Web", "Separate Swift + Kotlin Apps", "Flutter"],
        whyChosen:
          "Supports screen-locked background GPS via expo-location + expo-task-manager, CameraView check-ins, expo-sqlite WAL offline queue, expo-secure-store ephemeral keys, Reanimated v3, and SafeAreaProvider from one TS codebase.",
        whyOthersRejected:
          "Browser SPAs suspend background GPS when screen-locked; native Swift/Kotlin exceeds 2-dev 8-week scope.",
        crateOrPackageBoundary: "apps/mobile-expo",
      },
      {
        layer: "Unified API Server & Escrow Ledger Core",
        chosenTechnology: "Node.js 22 + TypeScript + Express + Zod + Stripe SDK",
        language: "TypeScript",
        alternativesEvaluated: ["Dual Rust + Node Backends", "Python FastAPI", "Serverless"],
        whyChosen:
          "Single TS backend eliminates cross-runtime RPC hops, shares Zod schemas (`additionalProperties: false`), injects scoped/singleton DI deps, and executes integer-cent (`BIGINT`) PostgreSQL ACID transactions.",
        whyOthersRejected:
          "Multi-runtime Rust/Node splits add unnecessary RPC overhead and schema drift.",
        crateOrPackageBoundary: "apps/api",
      },
      {
        layer: "Geospatial Index, Escrow Ledger & Transactional Outbox",
        chosenTechnology: "PostgreSQL 16 + PostGIS + Drizzle ORM",
        language: "PostgreSQL",
        alternativesEvaluated: ["MongoDB", "SQLite", "Separate Redis + Kafka"],
        whyChosen:
          "`SELECT ... FOR UPDATE` prevents escrow races, PostGIS GIST accelerates Austin radius queries, and `outbox_events` (`WHERE published_at IS NULL`) guarantees atomic event emission.",
        whyOthersRejected:
          "NoSQL lacks ACID multi-row ledger invariants; separate Redis/Kafka adds ops complexity.",
        crateOrPackageBoundary: "apps/api/src/db",
      },
    ],
    screenFlows: [
      {
        screenName: "Owner Discovery & Walker Selection",
        persona: "Owner",
        route: "/(owner)/discover",
        componentsAndPrimitives: [
          "SafeAreaProvider + SafeAreaView edges={[\"top\"]} + FlatList of Pressable walker cards (haptic scale-98)",
          "Selectors: useDiscoveryStore((s) => s.selectedZip), useDiscoveryStore((s) => s.status); NativeWind #09090B/#141417/#00F0FF",
        ],
        states: {
          loading: "3 skeleton cards (220ms shimmer) during PostGIS query",
          empty: "Austin neighborhood prompt + 10-mile radius expand Pressable",
          error: "Inline banner (accessibilityRole=\"alert\", live polite) + Retry Pressable",
        },
        stateModel: "./state/discoveryStore.ts normalized by walkerId (idle|loading|success|error + requestId cancel)",
        performanceBudget: "Flat tree, off-thread avatar decode, 250ms debounced ETag search, P95 < 80ms, os_signpost + android.os.Trace",
        accessibilityAndErgonomics: "WCAG 2.1 AA >=4.5:1, focus ring, >=44pt Pressable targets, star-rate labels",
      },
      {
        screenName: "Checkout & Escrow Authorization Sheet",
        persona: "Owner",
        route: "/(owner)/checkout/[bookingId]",
        componentsAndPrimitives: [
          "KeyboardAvoidingView + ScrollView keyboardShouldPersistTaps=\"handled\" + Stripe PaymentSheet (integer cents + 15m hold notice)",
          "Accessible modal (presentation=\"formSheet\", focus-trapped, Escape restores focus)",
        ],
        states: {
          loading: "Disabled Pressable + ActivityIndicator while authorizing hold",
          empty: "Requires saved pet_profiles + pickup address before activating Checkout",
          error: "Maps Stripe decline/SCA error to inline recovery modal with Try Another Card CTA",
        },
        stateModel: "./state/checkoutStore.ts keyed by bookingId + UUID idempotencyKey (idle|authorizing|authorized|failed)",
        performanceBudget: "Zero inline render allocations, singleton Stripe init, listener teardown",
        accessibilityAndErgonomics: "Persistent labels, Intl.NumberFormat cents, modal focus trap & restore",
      },
      {
        screenName: "Active Walk Background GPS & Camera Check-In",
        persona: "Walker",
        route: "/(walker)/walk/[walkId]",
        componentsAndPrimitives: [
          "expo-location + TaskManager.defineTask(\"WALK_GPS_TASK\") + expo-sqlite WAL badge (offline_pings)",
          "CameraView inline style={{ flex: 1 }} + style={{ position: \"absolute\", bottom: 24 }} overlay",
          "Selectors: useWalkStore((s) => s.bufferedPingCount), useWalkStore((s) => s.walkPhase)",
        ],
        states: {
          loading: "GPS lock wait until horizontalAccuracy <= 25m before Start Walk",
          empty: "Pre-walk checklist (address, gate code, pet_profiles vet notes)",
          error: "Custom modal for Always Allow Location + Linking.openSettings() CTA",
        },
        stateModel: "expo-sqlite WAL offline_pings ring buffer (10,000 cap, 50/batch flush) + expo-secure-store ephemeral HMAC key in ./state/walkStore.ts",
        performanceBudget: "Off-thread photo compress, 10s/15m batch flush, timer teardown, os_signpost + android.os.Trace",
        accessibilityAndErgonomics: "56pt one-handed Start/Complete Pressable, completion haptic + animated recap, liveRegion announcements",
      },
      {
        screenName: "Owner Live Walk Map & 15-Minute Dispute Modal",
        persona: "Owner",
        route: "/(owner)/walk/[walkId]",
        componentsAndPrimitives: [
          "Live WebSocket polyline (3s polling fallback) + CameraView photo proof card + 15m payout freeze countdown",
          "Accessible Dispute & 1-5 Star Rating modal (keyboard radio group, Escape/Backdrop dismiss)",
        ],
        states: {
          loading: "Connects WebSocket stream with 3s fallback indicator",
          empty: "Awaiting walker arrival check-in photo",
          error: "Flag Issue & Freeze Payout Pressable active across 15m hold",
        },
        stateModel: "./state/liveWalkStore.ts normalized route points by seq + remaining freeze seconds",
        performanceBudget: "Memoized polyline batch, cached thumbnail, clean WS/interval unsubscribe on blur",
        accessibilityAndErgonomics: "Live announcements for start/photo/complete/countdown; focus restoration on modal close",
      },
      {
        screenName: "Walker Onboarding, Background Gate & Earnings Reserve",
        persona: "Walker",
        route: "/(walker)/earnings",
        componentsAndPrimitives: [
          "SafeAreaView edges={[\"top\"]} + Stripe Connect KYC checklist + Austin geofence + SectionList balances/receipts",
          "Selectors: useWalkerAccountStore((s) => s.verificationStatus), useWalkerAccountStore((s) => s.heldCents)",
        ],
        states: {
          loading: "Ledger skeletons during GET /api/v1/walkers/me/payouts",
          empty: "KYC & Austin geofence onboarding checklist",
          error: "Inline Connect action banner with deep-link Pressable",
        },
        stateModel: "./state/walkerAccountStore.ts normalized by escrowId (idle|loading|success|error)",
        performanceBudget: "Cursor-paginated ledger (<=25), pre-formatted cents, listener teardown",
        accessibilityAndErgonomics: "WCAG 2.1 AA reserve badges, semantic SectionList headers, accessible receipt copy",
      },
      {
        screenName: "Admin Dispute Adjudication Queue",
        persona: "Admin",
        route: "/admin/disputes",
        componentsAndPrimitives: [
          "Keyboard-navigable DISPUTED_FROZEN queue with GPS playback & photo proof",
          "MFA adjudication modal (REFUND_OWNER | RELEASE_WALKER + audit rationale)",
        ],
        states: {
          loading: "Skeleton rows for GET /api/v1/admin/disputes?status=PENDING",
          empty: "Empty queue confirmation with trailing 24h resolved count",
          error: "401/403/409 alert banner preserving draft notes on conflict",
        },
        stateModel: "./state/adminDisputesStore.ts normalized by bookingId + MFA guard",
        performanceBudget: "Partial-index pending query (<=50), zero N+1 telemetry joins",
        accessibilityAndErgonomics: "ARIA focus trap, Escape dismiss, explicit MFA confirmation Pressable",
      },
    ],
    moneyAndStateMachines: {
      custodyModel:
        "Single-rail Stripe custody: At booking confirmation (`POST /api/v1/bookings/{id}/confirm`), the server authorizes a Stripe PaymentIntent (`capture_method: \"manual\"`) and atomically inserts `bookings` (`AUTHORIZED_LOCKED`) AND `escrow_ledger` (`payout_status = \"HELD\"`, `authorized_at = now()`, `captured_at = null`, `total_cents`, `walker_cents = round(total_cents * 8500 / 10000)`, `platform_cents = total_cents - walker_cents`) inside one ACID transaction. When the walker starts the walk (`POST /api/v1/walks/{id}/start`), the server captures the full authorized PaymentIntent into platform Stripe custody, updates the existing `escrow_ledger.captured_at = now()`, and issues a short-lived ephemeral HMAC key for offline GPS signing. All settlement records are PostgreSQL ACID ledger entries paired with Stripe Connect `Transfer` IDs and SHA-256 receipt digests.",
      stateTransitions: [
        "BOOKED_UNPAID -> AUTHORIZED_LOCKED (at booking confirm: Stripe PaymentIntent manual auth + atomic bookings + escrow_ledger [HELD, captured_at=null] + outbox_events)",
        "AUTHORIZED_LOCKED -> WALK_IN_PROGRESS (on walker POST /walks/:id/start: Stripe PaymentIntent full capture, sets escrow_ledger.captured_at = now(), issues ephemeral HMAC key)",
        "AUTHORIZED_LOCKED -> CANCELLED_NO_CHARGE (on owner cancel > 2h before start: cancels uncaptured PaymentIntent and sets escrow_ledger.payout_status = \"REFUNDED\")",
        "AUTHORIZED_LOCKED -> CANCELLED_PARTIAL_FEE (on owner cancel < 2h: captures 25% via Stripe amount_to_capture; Stripe automatically releases the remaining 75% uncaptured hold)",
        "WALK_IN_PROGRESS -> COMPLETED_DISPUTE_HOLD (on walker POST /walks/:id/complete: revokes telemetry write window, sets freeze_expires_at = completed_at + 15m)",
        "COMPLETED_DISPUTE_HOLD -> DISPUTED_FROZEN (on owner POST /walks/:id/dispute before freeze_expires_at: blocks payout worker atomically)",
        "COMPLETED_DISPUTE_HOLD -> PAYOUT_RELEASED (on settlement worker sweep when now() > freeze_expires_at AND dispute_frozen === false: executes Stripe Connect Transfer for walker_cents + SHA-256 settlement_receipt)",
        "DISPUTED_FROZEN -> ADMIN_RESOLVED_REFUNDED | ADMIN_RESOLVED_RELEASED (on MFA admin adjudication with immutable audit reason)",
        "PAYOUT_RELEASED -> CHARGEBACK_RESERVE_DEBIT (on Stripe charge.dispute.created webhook: records negative reserve on walker Connect balance)",
      ],
      invariants: [
        "walker_cents + platform_cents === total_cents for all integer-cent amounts (zero float arithmetic)",
        "escrow_ledger created once at AUTHORIZED_LOCKED and updated in place at captured_at / payout_status transitions",
        "Settlement worker uses SELECT ... FOR UPDATE SKIP LOCKED and halts whenever dispute_frozen === true or now() <= freeze_expires_at",
        "Every mutating Stripe/booking call requires client UUID v4 idempotencyKey enforced by unique DB constraint",
      ],
    },
    failureAndRecoveryFlows: [
      {
        scenario: "Cellular GPS Signal Drop Mid-Walk",
        detection: "WebSocket/HTTPS POST /walks/:id/telemetry fails or times out on Expo client",
        stateTransition: "Client appends ping signed with SecureStore ephemeralTelemetryKey `{ seq, lat, lng, accuracyM, recordedAtMs, payloadHmac }` into expo-sqlite (WAL mode) offline_pings table (max 10,000 rows); server retains last known sequence.",
        userRecoveryUi: "Walker badge displays \"Offline — N GPS points saved locally\" and flushes monotonic 50-ping batches automatically when connectivity resumes without dropping walk distance.",
      },
      {
        scenario: "Mid-Walk Emergency Cancellation or Partial Walk",
        detection: "Walker or owner triggers POST /walks/:id/cancel-active with reason code",
        stateTransition: "WALK_IN_PROGRESS -> DISPUTED_FROZEN (requires confirmation; halts auto-payout and routes elapsed GPS distance + time to admin partial-refund resolver).",
        userRecoveryUi: "Custom confirmation modal locks walk telemetry snapshot and notifies both parties of hold status.",
      },
      {
        scenario: "Owner Dispute After 15-Minute Window or Stripe Chargeback",
        detection: "POST /walks/:id/dispute after expiry OR Stripe `charge.dispute.created` webhook",
        stateTransition: "Late app disputes open an admin ticket without reversing settled transfers automatically; Stripe chargeback webhook freezes upcoming walker payouts and records `CHARGEBACK_DEBIT`.",
        userRecoveryUi: "Owner sees dispute ticket timeline; walker sees clear payout reserve status in earnings screen.",
      },
    ],
    buildSteps: [
      {
        phase: "Weeks 1–2",
        title: "PostgreSQL Schema, RBAC & Walker Eligibility Gate",
        durationEstimate: "2 weeks",
        deliverables: [
          "PostgreSQL 16 + PostGIS migrations (`users`, `walker_profiles`, `bookings`, `escrow_ledger`, `walk_telemetry_pings`, `disputes`, `settlement_receipts`)",
          "Strict Zod + OpenAPI canonical contract package (`packages/contracts`) shared by API and Expo client",
          "RBAC middleware (`owner` | `walker` | `admin`) and `REQ-001` walker verification/geofence gate with RED-GREEN tests",
        ],
        requirementIds: ["REQ-001"],
      },
      {
        phase: "Weeks 3–5",
        title: "Expo SDK 53+ App, Stripe Escrow Lock & Background GPS",
        durationEstimate: "3 weeks",
        deliverables: [
          "Expo SDK 53+ app with NativeWind v3, SafeAreaProvider, individual Zustand selectors, and Owner Discovery/Checkout screens",
          "Idempotent Stripe PaymentIntent authorization/capture flow and `escrow_ledger` state machine (`REQ-002`)",
          "Background `expo-location` + `expo-task-manager` GPS ring buffer, `CameraView` inline-styled check-in photo upload, and telemetry endpoint (`REQ-003`)",
        ],
        requirementIds: ["REQ-002", "REQ-003"],
      },
      {
        phase: "Weeks 6–8",
        title: "15-Minute Dispute Freeze, Payout Worker & Chargeback Hardening",
        durationEstimate: "3 weeks",
        deliverables: [
          "Automated 15-minute post-walk dispute-window worker + Stripe Connect 85/15 Transfer + SHA-256 settlement receipt (`REQ-004`)",
          "Two-way rating flow, mid-walk dispute freeze, cancellation partial-refund rules, and Stripe `charge.dispute.created` webhook handler (`REQ-005`)",
          "Complete RED-GREEN contract/unit test suite passing CI gate (`npm test`) and WCAG 2.1 AA mobile accessibility pass",
        ],
        requirementIds: ["REQ-004", "REQ-005"],
      },
    ],
    decisionsToMake: [
      {
        id: "DEC-001",
        question: "Which Austin neighborhoods should be enabled in the Week 1 PostGIS geofence?",
        impact: "Determines initial walker supply density and owner discovery bounds.",
        recommendedDefault: "Downtown, Zilker, South Congress, and East Austin (10-mile core polygon)",
        options: ["Central Austin 10-mile core", "Full Austin metro", "Waitlist-gated zip codes"],
      },
      {
        id: "DEC-002",
        question: "What cancellation fee split applies when an owner cancels less than 2 hours before a walk?",
        impact: "Compensates walkers for reserved calendar slots deterministically.",
        recommendedDefault: "25% cancellation fee (85/15 split) if cancelled < 2h before start; 0% fee if > 2h",
        options: ["25% < 2h / 0% > 2h", "50% < 1h / 0% > 1h", "Flat $5 late cancel fee"],
      },
    ],
    businessLifecycle: {
      goToMarketStrategy:
        "Onboard 30 background-verified walkers in Zilker, South Congress, and Downtown Austin through local veterinary clinic and apartment partnerships before opening owner bookings.",
      monetizationModel:
        "15% marketplace platform fee (`1500 bps`) deducted in integer cents from every completed booking via Stripe Connect Transfers.",
      unitEconomicsTarget:
        "Platform retains 15% gross booking fee minus Stripe processing (~2.9% + $0.30); target >= 10% net take-rate after payment processing.",
      maturityMilestones: [
        "Stage 1 (Validation · Weeks 1-2): Lock walker KYC/background gate, PostGIS geofence, and canonical schemas.",
        "Stage 2 (MVP Launch · Weeks 3-6): Ship Expo iOS/Android TestFlight/Internal builds with Stripe PaymentIntent escrow and background GPS.",
        "Stage 3 (Pilot Settlement · Weeks 7-8): Complete 25 end-to-end paid pilot walks with 15-minute dispute freeze and Stripe Connect payouts.",
        "Stage 4 (Austin Expansion · Months 3-6): Expand Austin metro zip polygons and add recurring weekly walk schedules.",
      ],
    },
  },
  m2mSpecification: {
    specVersion: "1.0.0",
    canonicalHash: SAMPLE_HASH,
    strictStackLock: {
      primaryLanguages: ["TypeScript", "SQL"],
      runtimeTargets: ["react-native-expo", "Expo SDK 53 (React Native 0.76.7)", "Bun Package Manager (Mobile)", "Node.js 22 LTS (API)", "PostgreSQL 16 + PostGIS"],
      forbiddenSubstitutions: [
        "Do NOT substitute React Web / mobile browser SPA for Expo SDK 53 (React Native 0.76.7) mobile client.",
        "Do NOT introduce a second backend runtime (no separate Rust/Python API process); keep one Node.js 22 TypeScript backend.",
        "Do NOT use floating-point dollars in JavaScript or SQL; represent all money strictly as integer cents (`BIGINT`).",
        "Do NOT pass NativeWind `className` to Expo `CameraView`, `LinearGradient`, or Animated components; use inline `style` props.",
        "Do NOT return new object literals from Zustand selectors; select individual primitive/slice fields in `./state/**` only.",
        "Use Pressable exclusively (no legacy touch wrappers), custom modals (no OS alert popups), double-quoted TS/JSX strings, expo-sqlite WAL for offline queues, and inline UI error states instead of stdout debug logging.",
      ],
      nodePackages: [
        "expo (~53.x)",
        "react-native (0.76.7)",
        "expo-location",
        "expo-task-manager",
        "expo-camera",
        "expo-sqlite",
        "expo-secure-store",
        "nativewind (v3)",
        "zustand",
        "@react-navigation/native",
        "react-native-reanimated (v3)",
        "react-native-gesture-handler",
        "zeego",
        "express",
        "zod",
        "stripe",
        "drizzle-orm",
        "pg",
      ],
    },
    canonicalEntities: [
      {
        entity: "users",
        boundedContext: "Identity & Access Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: ["id: uuid", "email: text unique", "password_hash: text", "role: 'owner' | 'walker' | 'admin'", "mfa_enabled: boolean", "created_at: timestamptz"],
        constraints: ["NOT NULL role CHECK (role IN ('owner','walker','admin'))"],
        indexes: ["UNIQUE INDEX idx_users_email ON users(lower(email))"],
      },
      {
        entity: "auth_sessions",
        boundedContext: "Identity & Access Context",
        dataClassification: "ephemeral",
        primaryKey: "id (uuid)",
        fields: ["id: uuid", "user_id: uuid FK -> users.id", "refresh_token_hash: text unique", "expires_at: timestamptz", "revoked_at: timestamptz nullable"],
        constraints: ["UNIQUE (refresh_token_hash)"],
        indexes: ["PARTIAL INDEX idx_auth_sessions_active ON auth_sessions(user_id, expires_at) WHERE revoked_at IS NULL"],
      },
      {
        entity: "walker_profiles",
        boundedContext: "Identity & Walker Verification Context",
        dataClassification: "authoritative",
        primaryKey: "walker_id (uuid FK -> users.id)",
        fields: [
          "walker_id: uuid",
          "identity_verified: boolean",
          "background_check_status: 'PENDING' | 'PASS' | 'FAIL'",
          "stripe_connect_account_id: text",
          "service_center: geography(Point, 4326)",
          "radius_meters: integer",
        ],
        constraints: ["CHECK (radius_meters BETWEEN 500 AND 32000)"],
        indexes: [
          "GIST INDEX idx_walker_profiles_service_center ON walker_profiles USING GIST(service_center) WHERE background_check_status = 'PASS' AND identity_verified = true",
        ],
      },
      {
        entity: "pet_profiles",
        boundedContext: "Identity & Access Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: ["id: uuid", "owner_id: uuid FK -> users.id", "name: text", "breed: text", "weight_lbs: integer", "care_notes: text", "vet_contact: text"],
        constraints: ["CHECK (weight_lbs BETWEEN 1 AND 250)"],
        indexes: ["INDEX idx_pet_profiles_owner ON pet_profiles(owner_id)"],
      },
      {
        entity: "pricing_rules",
        boundedContext: "Billing & Escrow Settlement Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: ["id: uuid", "duration_minutes: 30 | 60", "base_price_cents: bigint", "platform_fee_bps: integer", "active_from: timestamptz"],
        constraints: ["CHECK (duration_minutes IN (30, 60))", "CHECK (base_price_cents > 0)", "CHECK (platform_fee_bps = 1500)"],
        indexes: ["INDEX idx_pricing_rules_duration_active ON pricing_rules(duration_minutes, active_from DESC)"],
      },
      {
        entity: "bookings",
        boundedContext: "Booking & Walk Execution Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: [
          "id: uuid",
          "owner_id: uuid FK",
          "walker_id: uuid FK",
          "pet_id: uuid FK -> pet_profiles.id",
          "rate_rule_id: uuid FK -> pricing_rules.id",
          "pickup_address: text",
          "gate_code_encrypted: text nullable",
          "pickup_point: geography(Point, 4326)",
          "scheduled_start_at: timestamptz",
          "duration_minutes: 30 | 60",
          "telemetry_key_hash: text nullable",
          "state: 'BOOKED_UNPAID' | 'AUTHORIZED_LOCKED' | 'WALK_IN_PROGRESS' | 'COMPLETED_DISPUTE_HOLD' | 'DISPUTED_FROZEN' | 'PAYOUT_RELEASED' | 'CANCELLED_NO_CHARGE' | 'CANCELLED_PARTIAL_FEE'",
          "idempotency_key: uuid unique",
        ],
        constraints: ["CHECK (duration_minutes IN (30, 60))", "UNIQUE (idempotency_key)"],
        indexes: [
          "INDEX idx_bookings_owner_scheduled ON bookings(owner_id, scheduled_start_at DESC)",
          "INDEX idx_bookings_walker_state_start ON bookings(walker_id, state, scheduled_start_at)",
        ],
      },
      {
        entity: "escrow_ledger",
        boundedContext: "Billing & Escrow Settlement Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: [
          "id: uuid",
          "booking_id: uuid unique FK",
          "stripe_payment_intent_id: text unique",
          "stripe_transfer_id: text nullable",
          "total_cents: bigint",
          "walker_cents: bigint",
          "platform_cents: bigint",
          "authorized_at: timestamptz",
          "captured_at: timestamptz nullable",
          "dispute_frozen: boolean",
          "freeze_expires_at: timestamptz nullable",
          "payout_status: 'HELD' | 'FROZEN' | 'RELEASED' | 'REFUNDED' | 'CHARGEBACK_DEBIT'",
        ],
        constraints: ["CHECK (total_cents > 0)", "CHECK (walker_cents + platform_cents = total_cents)"],
        indexes: [
          "PARTIAL INDEX idx_escrow_eligible_release ON escrow_ledger(freeze_expires_at) WHERE payout_status = 'HELD' AND dispute_frozen = false",
        ],
      },
      {
        entity: "walk_telemetry_pings",
        boundedContext: "Booking & Walk Execution Context",
        dataClassification: "authoritative",
        primaryKey: "(booking_id, seq)",
        fields: [
          "booking_id: uuid FK",
          "seq: integer",
          "lat: double precision",
          "lng: double precision",
          "accuracy_m: real",
          "recorded_at_ms: bigint",
          "payload_hmac: text",
        ],
        constraints: ["PRIMARY KEY (booking_id, seq)", "CHECK (seq >= 0)"],
        indexes: ["COVERING INDEX idx_walk_telemetry_booking_seq ON walk_telemetry_pings(booking_id, seq) INCLUDE (lat, lng, accuracy_m, recorded_at_ms)"],
      },
      {
        entity: "walk_checkin_photos",
        boundedContext: "Booking & Walk Execution Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: ["id: uuid", "booking_id: uuid FK -> bookings.id", "object_storage_key: text", "sha256_digest: text", "captured_at: timestamptz"],
        constraints: ["UNIQUE (booking_id, object_storage_key)"],
        indexes: ["INDEX idx_walk_photos_booking ON walk_checkin_photos(booking_id, captured_at DESC)"],
      },
      {
        entity: "walk_ratings",
        boundedContext: "Booking & Walk Execution Context",
        dataClassification: "authoritative",
        primaryKey: "(booking_id, rater_id)",
        fields: ["booking_id: uuid FK -> bookings.id", "rater_id: uuid FK -> users.id", "ratee_id: uuid FK -> users.id", "stars: integer", "comment: text", "created_at: timestamptz"],
        constraints: ["PRIMARY KEY (booking_id, rater_id)", "CHECK (stars BETWEEN 1 AND 5)"],
        indexes: ["INDEX idx_walk_ratings_ratee ON walk_ratings(ratee_id, created_at DESC)"],
      },
      {
        entity: "disputes",
        boundedContext: "Audit, Dispute & Resolution Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: [
          "id: uuid",
          "booking_id: uuid unique FK",
          "opened_by: uuid FK",
          "reason_code: 'NO_SHOW' | 'SHORT_WALK' | 'SAFETY' | 'LATE_DISPUTE' | 'STRIPE_CHARGEBACK'",
          "notes: text",
          "resolution: 'PENDING' | 'REFUND_OWNER' | 'RELEASE_WALKER'",
        ],
        constraints: ["UNIQUE (booking_id)"],
        indexes: ["PARTIAL INDEX idx_disputes_pending ON disputes(booking_id) WHERE resolution = 'PENDING'"],
      },
      {
        entity: "settlement_receipts",
        boundedContext: "Billing & Escrow Settlement Context",
        dataClassification: "authoritative",
        primaryKey: "id (uuid)",
        fields: [
          "id: uuid",
          "escrow_id: uuid unique FK",
          "walker_cents: bigint",
          "platform_cents: bigint",
          "stripe_transfer_id: text",
          "receipt_sha256: text",
          "sealed_at: timestamptz",
        ],
        constraints: ["UNIQUE (escrow_id)"],
        indexes: ["INDEX idx_settlement_receipts_sealed ON settlement_receipts(sealed_at DESC)"],
      },
      {
        entity: "outbox_events",
        boundedContext: "Audit, Dispute & Transactional Outbox Bus",
        dataClassification: "ephemeral",
        primaryKey: "id (uuid)",
        fields: [
          "id: uuid",
          "aggregate_type: text",
          "aggregate_id: uuid",
          "event_type: text",
          "payload_json: jsonb",
          "attempt_count: integer",
          "published_at: timestamptz nullable",
          "dead_lettered_at: timestamptz nullable",
          "created_at: timestamptz",
        ],
        constraints: ["CHECK (attempt_count >= 0)"],
        indexes: [
          "PARTIAL INDEX idx_outbox_unpublished ON outbox_events(created_at) WHERE published_at IS NULL AND dead_lettered_at IS NULL",
        ],
      },
    ],
    rbacMatrix: [
      {
        role: "owner",
        allowedOperations: [
          "GET /api/v1/walkers (discover verified walkers)",
          "POST /api/v1/bookings (create booking + Stripe PaymentIntent)",
          "GET /api/v1/walks/:id/telemetry (read live GPS + photo proof for own booking)",
          "POST /api/v1/walks/:id/dispute (freeze payout within 15m or open ticket after)",
          "POST /api/v1/bookings/:id/cancel",
        ],
        deniedOperations: [
          "POST /api/v1/walks/:id/start",
          "POST /api/v1/walks/:id/telemetry",
          "POST /api/v1/admin/disputes/:id/resolve",
          "Mutating platform_fee_bps or walker_cents",
        ],
        enforcementRule: "JWT sub must match bookings.owner_id on all owner-scoped reads/writes.",
      },
      {
        role: "walker",
        allowedOperations: [
          "POST /api/v1/walks/:id/start",
          "POST /api/v1/walks/:id/telemetry (append monotonic signed GPS batch)",
          "POST /api/v1/walks/:id/checkin-photo (presigned upload + attach URL)",
          "POST /api/v1/walks/:id/complete",
          "GET /api/v1/walkers/me/payouts",
        ],
        deniedOperations: [
          "POST /api/v1/walks/:id/dispute",
          "Overriding background_check_status or identity_verified",
          "Releasing own escrow prematurely",
        ],
        enforcementRule: "JWT sub must match bookings.walker_id AND background_check_status === 'PASS'.",
      },
      {
        role: "admin",
        allowedOperations: [
          "POST /api/v1/admin/disputes/:id/resolve (refund owner or release to walker with audit note)",
          "POST /api/v1/admin/walkers/:id/background-status",
        ],
        deniedOperations: ["Direct SQL mutation bypassing settlement_receipts audit log"],
        enforcementRule: "Requires MFA-authenticated admin role + immutable audit row.",
      },
      {
        role: "system-worker",
        allowedOperations: [
          "Execute 15-minute post-walk escrow settlement release worker",
          "Enforce server-side booking eligibility guard",
        ],
        deniedOperations: ["Bypassing idempotency or dispute freeze locks"],
        enforcementRule: "Authenticated internal worker token scoped strictly to settlement and booking guard jobs.",
      },
      {
        role: "stripe-webhook",
        allowedOperations: [
          "Deliver signed Stripe charge.dispute.created & payment_intent.succeeded webhooks",
        ],
        deniedOperations: ["Direct ledger balance mutations outside verified Stripe signature"],
        enforcementRule: "Verify Stripe-Signature HMAC header with timestamp tolerance before state transition.",
      },
    ],
    moduleContracts: [
      {
        contractId: "CON-001",
        requirementIds: ["REQ-001"],
        boundedContext: "Identity & Walker Verification Context",
        taskEndpoint: "POST /api/v1/walkers/eligibility-check",
        language: "TypeScript",
        filePath: "apps/api/src/walkers/eligibilityGate.ts",
        exportedSymbols: ["assertWalkerEligible", "WalkerEligibilitySchema"],
        consumes: ["walker_profiles row via WalkerRepository", "Austin PostGIS service geofence polygon"],
        produces: ["EligibilityDecision { eligible: boolean, reasonCode? }"],
        rbacRoles: ["walker", "owner", "system-worker"],
        idempotencyRule: "Pure deterministic read + server guard before booking assignment.",
        injectedDependencies: [
          "WalkerRepository (scoped)",
          "PostgisGeofenceAdapter (singleton)",
          "Clock (singleton)",
        ],
        outboxEvents: ["WalkerEligibilityDeniedEvent (emitted on failed gate check for compliance audit)"],
        compensationRule: "Read-only gate: zero partial DB mutations; callers abort booking before PaymentIntent creation.",
        inputSchema:
          "{ type: 'object', additionalProperties: false, required: ['walkerId','pickupLat','pickupLng'], properties: { walkerId: { type: 'string', format: 'uuid' }, pickupLat: { type: 'number' }, pickupLng: { type: 'number' } } }",
        outputSchema:
          "{ type: 'object', additionalProperties: false, required: ['eligible'], properties: { eligible: { type: 'boolean' }, reasonCode: { enum: ['UNVERIFIED_ID','BG_PENDING','BG_FAILED','MISSING_STRIPE_CONNECT','OUT_OF_ZONE'] } } }",
        errorInvariants: [
          "Must return eligible: false with BG_PENDING/BG_FAILED whenever background_check_status !== 'PASS'",
          "Must reject walkers lacking active stripe_connect_account_id charges/transfers capability",
        ],
        forbiddenPatterns: ["Never trust client-supplied eligibility flags", "Never expose walker SSN/PII in discovery response", "Never query walker_profiles with raw N+1 per-row geofence roundtrips"],
        verificationCommand: "npm test -- eligibilityGate",
      },
      {
        contractId: "CON-002",
        requirementIds: ["REQ-002"],
        boundedContext: "Billing & Escrow Settlement Context",
        taskEndpoint: "POST /api/v1/bookings/{id}/confirm (plus POST /api/v1/walks/{id}/start capture)",
        language: "TypeScript",
        filePath: "apps/api/src/escrow/lockEscrow.ts",
        exportedSymbols: ["lockBookingEscrow", "captureEscrowOnWalkStart", "EscrowLockRequestSchema"],
        consumes: ["Owner JWT", "assertWalkerEligible()", "pricing_rules", "StripePaymentGateway"],
        produces: ["bookings row (AUTHORIZED_LOCKED)", "escrow_ledger row (HELD, captured_at=null -> updated on start)", "outbox_events row", "Stripe clientSecret"],
        rbacRoles: ["owner", "walker"],
        idempotencyRule: "Enforced by bookings.idempotency_key UNIQUE constraint + Stripe idempotencyKey header.",
        injectedDependencies: [
          "BookingEscrowRepository (scoped unit-of-work)",
          "PricingRuleRepository (scoped)",
          "StripePaymentGateway (singleton)",
          "OutboxPublisher (scoped)",
          "Clock (singleton)",
          "IdGenerator (singleton)",
        ],
        outboxEvents: ["BookingEscrowAuthorizedEvent", "BookingEscrowCapturedEvent"],
        compensationRule: "If Stripe PaymentIntent fails or times out, roll back local booking/escrow rows and enqueue void compensation; on cancel < 2h, capture 25% via Stripe amount_to_capture releasing the remaining 75% uncaptured authorization hold.",
        inputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"bookingId\",\"walkerId\",\"petId\",\"pickupAddress\",\"durationMinutes\",\"idempotencyKey\"], properties: { bookingId: { type: \"string\", format: \"uuid\" }, walkerId: { type: \"string\", format: \"uuid\" }, petId: { type: \"string\", format: \"uuid\" }, pickupAddress: { type: \"string\" }, durationMinutes: { enum: [30, 60] }, idempotencyKey: { type: \"string\", format: \"uuid\" } } }",
        outputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"escrowId\",\"state\",\"totalCents\",\"walkerCents\",\"platformCents\",\"stripeClientSecret\"], properties: { escrowId: { type: \"string\" }, state: { const: \"AUTHORIZED_LOCKED\" }, totalCents: { type: \"integer\" }, walkerCents: { type: \"integer\" }, platformCents: { type: \"integer\" }, stripeClientSecret: { type: \"string\" } } }",
        errorInvariants: [
          "Server computes totalCents strictly from pricing_rules (never trusts client price)",
          "walkerCents + platformCents === totalCents",
          "Duplicate idempotencyKey returns existing escrow record without creating a second Stripe PaymentIntent",
        ],
        forbiddenPatterns: ["No JavaScript float multiplication for cents; use Math.round with BigInt/integer check", "Never join billing write tables directly from discovery queries"],
        verificationCommand: "npm test -- lockEscrow",
      },
      {
        contractId: "CON-003",
        requirementIds: ["REQ-003"],
        boundedContext: "Booking & Walk Execution Context",
        taskEndpoint: "POST /api/v1/walks/{id}/start (issues ephemeral key) + POST /api/v1/walks/{id}/telemetry + POST /api/v1/walks/{id}/checkin-photo",
        language: "TypeScript",
        filePath: "apps/api/src/telemetry/ingestWalkTelemetry.ts",
        exportedSymbols: ["issueEphemeralWalkSigningKey", "ingestWalkTelemetryBatch", "attachCheckinPhoto", "TelemetryBatchSchema"],
        consumes: ["Walker JWT", "Offline expo-sqlite WAL GPS batch", "Ephemeral walk-scoped HMAC key issued by /start and stored in expo-secure-store", "CameraView presigned upload key"],
        produces: ["walk_telemetry_pings rows (batched multi-row insert)", "walk_checkin_photos row", "WalkTelemetryBatchCommittedEvent outbox event"],
        rbacRoles: ["walker"],
        idempotencyRule: "PRIMARY KEY (booking_id, seq) ignores already-committed sequences safely (ON CONFLICT DO NOTHING).",
        injectedDependencies: [
          "TelemetryPingRepository (scoped)",
          "EphemeralKeyHmacVerifier (scoped to bookings.telemetry_key_hash)",
          "PresignedStorageGateway (singleton)",
          "OutboxPublisher (scoped)",
          "Clock (singleton)",
        ],
        outboxEvents: ["WalkTelemetryBatchCommittedEvent (updates Owner Live Walk read projection)"],
        compensationRule: "Reject invalid HMAC ping signatures atomically before DB write; expo-sqlite WAL queue retains unacknowledged sequences cleanly.",
        inputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"bookingId\",\"pings\"], properties: { bookingId: { type: \"string\", format: \"uuid\" }, pings: { type: \"array\", maxItems: 50, items: { type: \"object\", additionalProperties: false, required: [\"seq\",\"lat\",\"lng\",\"accuracyM\",\"recordedAtMs\",\"payloadHmac\"], properties: { seq: { type: \"integer\", minimum: 0 }, lat: { type: \"number\" }, lng: { type: \"number\" }, accuracyM: { type: \"number\" }, recordedAtMs: { type: \"integer\" }, payloadHmac: { type: \"string\" } } } } } }",
        outputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"acceptedSeqMax\",\"cumulativeMeters\"], properties: { acceptedSeqMax: { type: \"integer\" }, cumulativeMeters: { type: \"integer\" } } }",
        errorInvariants: [
          "Never ship static HMAC secrets in client bundle; verify payloadHmac against bookings.telemetry_key_hash issued at walk start",
          "Reject clock skew > 300s future or invalid HMAC with 422 INVALID_TELEMETRY_SIGNATURE",
        ],
        forbiddenPatterns: ["Never bundle static client HMAC secrets", "Never insert telemetry rows in an N+1 loop; batch multi-row insert"],
        verificationCommand: "npm test -- ingestWalkTelemetry",
      },
      {
        contractId: "CON-004",
        requirementIds: ["REQ-004"],
        boundedContext: "Billing & Escrow Settlement Context",
        taskEndpoint: "POST /api/v1/escrows/{id}/release",
        language: "TypeScript",
        filePath: "apps/api/workers/settlementWorker.ts",
        exportedSymbols: ["releaseEligibleEscrows", "SettlementReceiptSchema"],
        consumes: ["escrow_ledger rows where payout_status = 'HELD' AND freeze_expires_at < now()", "StripeConnectGateway"],
        produces: ["Stripe Connect Transfer", "settlement_receipts row with SHA-256 digest", "escrow_ledger.payout_status = 'RELEASED'", "outbox_events row"],
        rbacRoles: ["system-worker"],
        idempotencyRule: "PostgreSQL SELECT ... FOR UPDATE SKIP LOCKED + Stripe Transfer idempotencyKey=`transfer_${escrowId}`.",
        injectedDependencies: [
          "EscrowSettlementRepository (scoped)",
          "StripeConnectGateway (singleton with circuit breaker)",
          "OutboxPublisher (scoped)",
          "Clock (singleton)",
          "IdGenerator (singleton)",
        ],
        outboxEvents: ["EscrowPayoutReleasedEvent (triggers walker payout notification & analytics projection)"],
        compensationRule: "If Stripe Connect Transfer fails with transient error, roll back DB release lock, increment retry backoff, and dead-letter after max attempts without marking RELEASED.",
        inputSchema:
          "{ type: 'object', additionalProperties: false, required: ['escrowId'], properties: { escrowId: { type: 'string', format: 'uuid' } } }",
        outputSchema:
          "{ type: 'object', additionalProperties: false, required: ['receiptId','escrowId','walkerCents','platformCents','stripeTransferId','receiptSha256'], properties: { receiptId: { type: 'string' }, escrowId: { type: 'string' }, walkerCents: { type: 'integer' }, platformCents: { type: 'integer' }, stripeTransferId: { type: 'string' }, receiptSha256: { type: 'string' } } }",
        errorInvariants: [
          "Halt deterministically if dispute_frozen === true or now() <= freeze_expires_at",
          "Verify walker_cents + platform_cents === total_cents before invoking Stripe Transfer",
        ],
        forbiddenPatterns: ["Never trigger Stripe Transfer outside database transaction state lock"],
        verificationCommand: "npm test -- settlementWorker",
      },
      {
        contractId: "CON-005",
        requirementIds: ["REQ-005"],
        boundedContext: "Audit, Dispute & Resolution Context",
        taskEndpoint: "POST /api/v1/walks/{id}/dispute + POST /api/v1/walks/{id}/ratings + POST /api/v1/webhooks/stripe",
        language: "TypeScript",
        filePath: "apps/api/src/disputes/disputeAndChargeback.ts",
        exportedSymbols: ["submitWalkDispute", "submitWalkRating", "handleStripeDisputeWebhook"],
        consumes: ["Owner JWT dispute/rating request", "Stripe webhook charge.dispute.created (verified via Stripe-Signature)"],
        produces: ["disputes row", "walk_ratings row", "escrow_ledger.dispute_frozen = true | CHARGEBACK_DEBIT", "outbox_events row"],
        rbacRoles: ["owner", "walker", "stripe-webhook", "admin"],
        idempotencyRule: "UNIQUE (booking_id) on disputes; PRIMARY KEY (booking_id, rater_id) on walk_ratings; Stripe event.id dedup table.",
        injectedDependencies: [
          "DisputeRepository (scoped)",
          "StripeWebhookVerifier (singleton)",
          "OutboxPublisher (scoped)",
          "Clock (singleton)",
          "IdGenerator (singleton)",
        ],
        outboxEvents: ["WalkDisputeFrozenEvent", "StripeChargebackReserveRecordedEvent"],
        compensationRule: "Atomic Saga freeze sets dispute_frozen=true and cancels pending payout schedule; if post-payout chargeback arrives, debit reserve and notify admin adjudication queue.",
        inputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"bookingId\",\"reasonCode\",\"notes\"], properties: { bookingId: { type: \"string\", format: \"uuid\" }, reasonCode: { enum: [\"NO_SHOW\",\"SHORT_WALK\",\"SAFETY\",\"LATE_DISPUTE\"] }, notes: { type: \"string\", minLength: 5 } } }",
        outputSchema:
          "{ type: \"object\", additionalProperties: false, required: [\"disputeId\",\"escrowFrozen\",\"state\"], properties: { disputeId: { type: \"string\" }, escrowFrozen: { type: \"boolean\" }, state: { enum: [\"DISPUTED_FROZEN\",\"TICKET_OPEN_POST_PAYOUT\"] } } }",
        errorInvariants: [
          "Within 15-minute window: atomically sets escrow_ledger.dispute_frozen = true inside SERIALIZABLE/FOR UPDATE transaction",
          "Stripe webhooks rejected 400 if constructEvent signature verification fails",
        ],
        forbiddenPatterns: ["Never silently swallow invalid Stripe webhook signatures"],
        verificationCommand: "npm test -- disputeAndChargeback",
      },
    ],
    tddTestMatrix: [
      {
        testId: "TDD-001",
        requirementId: "REQ-001",
        contractId: "CON-001",
        redFailingCondition:
          "RED: Unit + HTTP integration test (beforeEach factory reset) where walker with background_check_status='PENDING' or outside Austin PostGIS polygon calls POST /api/v1/walkers/eligibility-check -> expects 403 BG_PENDING / OUT_OF_ZONE.",
        greenPassingAssertion:
          "GREEN: Verified walker with identity_verified=true, background_check_status='PASS', active Connect ID, and within radius returns 200 { eligible: true } and uses EXPLAIN-verified PostGIS GIST index.",
        targetFile: "apps/api/tests/eligibilityGate.test.ts",
        verificationCommand: "npm test -- eligibilityGate",
      },
      {
        testId: "TDD-002",
        requirementId: "REQ-002",
        contractId: "CON-002",
        redFailingCondition:
          "RED: HTTP boundary test replaying POST /api/v1/bookings/{id}/confirm with duplicate idempotencyKey, missing auth (401), wrong owner (403), or client-injected totalCents=1 (400) -> must reject or return existing lock cleanly.",
        greenPassingAssertion:
          "GREEN: Single StripePaymentGateway call creates server-derived integer cents where walkerCents + platformCents === totalCents, writes AUTHORIZED_LOCKED escrow_ledger row, and rolls back atomically on gateway failure.",
        targetFile: "apps/api/tests/lockEscrow.test.ts",
        verificationCommand: "npm test -- lockEscrow",
      },
      {
        testId: "TDD-003",
        requirementId: "REQ-003",
        contractId: "CON-003",
        redFailingCondition:
          "RED: HTTP boundary test sending forged payloadHmac (422) or exceeding burst rate limit (429) -> rejects without mutating walk_telemetry_pings or emitting outbox row.",
        greenPassingAssertion:
          "GREEN: Offline buffered expo-sqlite WAL batch seq 4..10 signed with SecureStore ephemeralTelemetryKey inserts monotonically in one batch, deduplicates on replay, and attaches check-in photo proof.",
        targetFile: "apps/api/tests/ingestWalkTelemetry.test.ts",
        verificationCommand: "npm test -- ingestWalkTelemetry",
      },
      {
        testId: "TDD-004",
        requirementId: "REQ-004",
        contractId: "CON-004",
        redFailingCondition:
          "RED: Worker concurrency test with SELECT FOR UPDATE SKIP LOCKED and fake Clock at completed_at + 10m OR dispute_frozen=true -> transfers 0 cents and throws ESCROW_HELD.",
        greenPassingAssertion:
          "GREEN: Two parallel worker sweeps at completed_at + 15m01s execute exactly ONE Stripe Connect Transfer for walkerCents, write SHA-256 receipt, and append EscrowPayoutReleasedEvent to outbox_events.",
        targetFile: "apps/api/tests/settlementWorker.test.ts",
        verificationCommand: "npm test -- settlementWorker",
      },
      {
        testId: "TDD-005",
        requirementId: "REQ-005",
        contractId: "CON-005",
        redFailingCondition:
          "RED: Real HTTP boundary test where walker calls owner dispute endpoint (403), forged Stripe-Signature webhook hits /webhooks/stripe (400), or Expo Pressable accessibility check fails.",
        greenPassingAssertion:
          "GREEN: Owner dispute inside 15m sets dispute_frozen=true atomically; valid charge.dispute.created webhook records CHARGEBACK_DEBIT idempotently; two-way 1-5 ratings persist.",
        targetFile: "apps/api/tests/disputeAndChargeback.test.ts",
        verificationCommand: "npm test -- disputeAndChargeback && npx tsx blueprint.verify.ts",
      },
    ],
    agentWorkOrders: [
      {
        orderId: "WO-001",
        role: "Backend TypeScript, DDD, PostGIS & Stripe Escrow Engineer",
        requirementIds: ["REQ-001", "REQ-002", "REQ-004", "REQ-005"],
        targetFiles: [
          "apps/api/src/walkers/eligibilityGate.ts",
          "apps/api/src/escrow/lockEscrow.ts",
          "apps/api/workers/settlementWorker.ts",
          "apps/api/src/disputes/disputeAndChargeback.ts",
        ],
        deterministicInstructions:
          "Implement PostgreSQL 16 + PostGIS migrations with composite/partial indexes (`EXPLAIN`-verified), transactional `outbox_events` with Saga compensation, constructor-injected external boundaries (Repositories, PaymentGateways, OutboxPublisher, Clock, IdGenerator), strict Zod schemas (`additionalProperties: false`), RBAC guards, integer-cent Stripe escrow state transitions, and real HTTP-boundary + unit RED-GREEN tests with factory resets.",
        acceptanceTests: [
          "Sum conservation: walker_cents + platform_cents === total_cents across all durations and cancellations",
          "Dispute freeze at t<=15m blocks releaseEligibleEscrows and emits WalkDisputeFrozenEvent in outbox_events",
          "Duplicate idempotency_key produces zero duplicate Stripe PaymentIntents or Transfers",
          "Real HTTP integration tests assert 400/401/403/404/409/429 responses and rollback on partial failure",
        ],
        doNotDriftRules: [
          "Keep single Node.js 22 TypeScript backend; enforce capability bounded contexts without cross-context table joins",
          "Never use float dollars in arithmetic or DB columns; use integer cents (`BIGINT`)",
          "Do not use global singletons or service locators inside domain services; inject dependencies explicitly",
        ],
      },
      {
        orderId: "WO-002",
        role: "Expo SDK 53+ Mobile Engineer (iOS & Android)",
        requirementIds: ["REQ-003", "REQ-005"],
        targetFiles: [
          "apps/mobile-expo/src/tasks/backgroundGpsTask.ts",
          "apps/mobile-expo/src/screens/walker/ActiveWalkScreen.tsx",
          "apps/mobile-expo/src/screens/owner/LiveWalkMapScreen.tsx",
          "apps/mobile-expo/src/state/useWalkStore.ts",
        ],
        deterministicInstructions:
          "Build Expo SDK 53+ screens using NativeWind v3, SafeAreaProvider, KeyboardAvoidingView, Pressable feedback states, CameraView with inline style overlays, expo-sqlite WAL GPS queue + SecureStore ephemeral walk HMAC key, normalized Zustand stores in `./state/**` with individual selectors and explicit `idle|loading|success|error` state, downsampled cached photos off main thread, clean timer/listener teardown, and WCAG 2.1 AA focus-trapped custom modals.",
        acceptanceTests: [
          "Screen-locked walk buffers signed GPS points in expo-sqlite WAL and flushes monotonically on reconnect",
          "All screens render loading, empty, and accessible inline error recovery states without stdout debug logging",
          "Modals trap keyboard focus, dismiss on Escape/backdrop, and restore focus to trigger element",
        ],
        doNotDriftRules: [
          "Do NOT replace Expo native app with React Web browser code",
          "Select individual Zustand fields only; never return object literals from selectors",
          "Use inline style props on CameraView children, not NativeWind className",
        ],
      },
    ],
    agentsMd: "",
    planIrJson: "",
  },
  parityMappings: [
    {
      requirementId: "REQ-001",
      humanSummary: "Walker Identity, Geofence & Background Gate: Enforce ID, background check, Stripe Connect, and Austin radius.",
      humanAcceptanceCriteria: "Walkers with status !== 'PASS' or outside zone cannot accept bookings.",
      m2mContractId: "CON-001",
      m2mTargetFiles: ["apps/api/src/walkers/eligibilityGate.ts"],
      m2mInputOutputSchema: "{ walkerId, pickupLat, pickupLng } -> { eligible, reasonCode? }",
      m2mVerificationInvariant: "Reject whenever background_check_status !== 'PASS'",
      parityVerified: true,
    },
    {
      requirementId: "REQ-002",
      humanSummary: "Upfront Stripe PaymentIntent & Idempotent Escrow Hold: Authorize integer cents under booking idempotency_key.",
      humanAcceptanceCriteria: "Duplicate requests never create duplicate Stripe PaymentIntents.",
      m2mContractId: "CON-002",
      m2mTargetFiles: ["apps/api/src/escrow/lockEscrow.ts"],
      m2mInputOutputSchema: "{ bookingId, walkerId, durationMinutes, idempotencyKey } -> { escrowId, state, totalCents, walkerCents, platformCents }",
      m2mVerificationInvariant: "walkerCents + platformCents === totalCents && unique idempotencyKey",
      parityVerified: true,
    },
    {
      requirementId: "REQ-003",
      humanSummary: "Background Expo Location GPS & CameraView Check-In: Buffer signed pings offline and flush monotonically.",
      humanAcceptanceCriteria: "Screen-locked walks record continuous routes and valid check-in photos.",
      m2mContractId: "CON-003",
      m2mTargetFiles: ["apps/api/src/telemetry/ingestWalkTelemetry.ts"],
      m2mInputOutputSchema: "{ bookingId, pings[] } -> { acceptedSeqMax, cumulativeMeters }",
      m2mVerificationInvariant: "Verify HMAC signature and deduplicate seq idempotently",
      parityVerified: true,
    },
    {
      requirementId: "REQ-004",
      humanSummary: "15-Minute Dispute Freeze & Automated 85/15 Connect Settlement: Hold post-walk funds 15m before transfer.",
      humanAcceptanceCriteria: "Payout releases only after 15m with dispute_frozen === false.",
      m2mContractId: "CON-004",
      m2mTargetFiles: ["apps/api/workers/settlementWorker.ts"],
      m2mInputOutputSchema: "{ escrowId } -> { receiptId, walkerCents, platformCents, stripeTransferId, receiptSha256 }",
      m2mVerificationInvariant: "Halt if dispute_frozen === true or now() <= freeze_expires_at",
      parityVerified: true,
    },
    {
      requirementId: "REQ-005",
      humanSummary: "Two-Way Ratings, Cancellations & Chargeback Defense: Freeze disputes atomically and handle Stripe webhooks.",
      humanAcceptanceCriteria: "Owner dispute inside 15m locks payout; Stripe chargebacks debit reserve.",
      m2mContractId: "CON-005",
      m2mTargetFiles: ["apps/api/src/disputes/disputeAndChargeback.ts"],
      m2mInputOutputSchema: "{ bookingId, reasonCode, notes } -> { disputeId, escrowFrozen, state }",
      m2mVerificationInvariant: "Atomically set dispute_frozen = true; verify Stripe-Signature header",
      parityVerified: true,
    },
  ],
  marketForesight: {
    sectorSummary:
      "Urban pet-care marketplaces compete on walker trust verification, real-time GPS route proof during walks, and faster walker payouts without exposing platforms to card chargeback fraud.",
    marketSizeSignal: "High-intent urban dog-walking demand in dense metros like Austin favors reliable mobile GPS proof and clear 15% take-rate transparency.",
    emergingTailwinds: [
      "Expectation of continuous background GPS route maps and timestamped photo check-ins",
      "Stripe Connect Express payouts replacing slow manual bank reconciliations",
    ],
    competitorGaps: [
      {
        competitor: "Legacy Pet Marketplaces",
        weakness: "High 20–25% take rates and opaque dispute resolution.",
        moatOpportunity: "Transparent 15% fee paired with signed GPS telemetry and deterministic 15-minute dispute hold.",
      },
    ],
    forecast6To18Months: [
      "Neighborhood-dense urban pilots convert higher repeat bookings when GPS telemetry works reliably with screen locked.",
      "Single-stack Expo + TypeScript teams ship iOS/Android updates faster with lower defect rates.",
    ],
    monetizationBenchmarks: [
      "15% marketplace platform fee vs 20–25% incumbent take rates",
    ],
    polledAt: "2026-12-09T00:00:00.000Z",
    sources: [],
  },
  realityGrounding: {
    truthfulnessScore: null,
    assumptionsFilledCount: 4,
    summary:
      "Audited rough prompt assumptions against mobile OS background limits, two-developer 8-week capacity, and Stripe Connect settlement custody rules.",
    corrections: [
      {
        originalRequest: "Walkers get paid immediately when a walk finishes with zero dispute risk",
        verdict: "UNVERIFIED_ASSUMPTION",
        truthfulExplanation:
          "Immediate irreversible payouts leave the platform exposed to no-show claims and card chargebacks.",
        groundedReplacement:
          "Added an explicit 15-minute post-walk dispute hold (`COMPLETED_DISPUTE_HOLD`) before Stripe Connect Transfer release.",
      },
      {
        originalRequest: "Start in Austin with 2 developers in 2 months with background GPS + photo check-ins",
        verdict: "MISSING_DETAIL",
        truthfulExplanation:
          "Mobile-web browsers suspend background GPS when a walker locks their screen, while dual native Swift/Kotlin + dual backends exceed 2 developers in 8 weeks.",
        groundedReplacement:
          "Locked Target Stack to Expo SDK 53+ (iOS/Android from one codebase with `expo-location` TaskManager) backed by one Node.js 22 TypeScript + PostgreSQL/PostGIS backend.",
      },
      {
        originalRequest: "Pair card payments with X402 escrow receipts",
        verdict: "VALID_ADJUSTMENT",
        truthfulExplanation:
          "Mixing fiat Stripe card intake with separate crypto escrow custody creates contradictory settlement accounting unless unified.",
        groundedReplacement:
          "Unified settlement under Stripe PaymentIntents + Stripe Connect platform custody with immutable PostgreSQL SHA-256 ledger receipts.",
      },
    ],
  },
  qualityControlGate: {
    minimumRequired: 90,
    projectedScore: null,
    auditStatus: "PENDING_EXTERNAL_AUDIT",
    categories: [
      {
        name: "Visual Design & Dopamine UX",
        score: null,
        minRequired: 22.5,
        maxScore: 25,
        standard: "All 4 Owner/Walker Expo screens define NativeWind tokens, SafeAreaProvider insets, normalized explicit loading/empty/error states, Pressable <100ms feedback, and CameraView inline styling.",
        verificationGate: "Verify screen inventory & state checklists against Apex Judge",
      },
      {
        name: "Functionality & Completeness",
        score: null,
        minRequired: 22.5,
        maxScore: 25,
        standard: "All 5 REQ<->CON contracts map cleanly to capability bounded contexts, task-oriented API endpoints, transactional outbox_events, Saga compensation rules, and strict JSON schemas (additionalProperties: false).",
        verificationGate: "Verify 100% contract completeness & zero contradictory custody claims",
      },
      {
        name: "Performance & Optimization",
        score: null,
        minRequired: 13.5,
        maxScore: 15,
        standard: "Single Node.js 22 TypeScript backend, EXPLAIN-verified PostGIS GIST & partial outbox indexes (zero N+1), individual Zustand selectors under ./state/**, expo-sqlite WAL buffer, off-main-thread JSON/image decode, clean timer/listener teardown, and os_signpost + android.os.Trace traces.",
        verificationGate: "Verify EXPLAIN query plans, memory leak cleanup, & Zustand selector audit",
      },
      {
        name: "User Experience & Usability",
        score: null,
        minRequired: 13.5,
        maxScore: 15,
        standard: "Expo SDK 53+ background GPS permissions flow, WCAG 2.1 AA contrast (>=4.5:1), focus-trapped Escape/restore modals, visible focus indicators, polite live regions, and KeyboardAvoidingView across Owner, Walker & Admin screens.",
        verificationGate: "Verify Expo SDK 53+ target-stack parity & WCAG 2.1 AA rules",
      },
      {
        name: "Innovation & Differentiation",
        score: null,
        minRequired: 9,
        maxScore: 10,
        standard: "Ephemeral SecureStore HMAC-signed monotonic GPS telemetry paired with deterministic 15-minute dispute hold, transactional outbox Saga recovery & SHA-256 Stripe Connect settlement receipts.",
        verificationGate: "Verify zero ungrounded marketing or unbuilt feature claims",
      },
      {
        name: "Code Quality & Architecture",
        score: null,
        minRequired: 9,
        maxScore: 10,
        standard: "Capability DDD ownership, constructor-injected SOLID/DI boundaries (Repositories, PaymentGateways, OutboxPublisher, Clock, IdGenerator), canonical PostgreSQL schemas, RBAC matrix, and unit + HTTP-boundary RED-GREEN integration tests.",
        verificationGate: "Run `npm test` (unit + 400/401/403/404/409/429 HTTP boundary tests) & submit to external audit (>=90/100)",
      },
    ],
    zeroToleranceChecks: [
      "Zero self-graded scores: independent external audit (`Apex Judge`) required before PASS.",
      "Capability-aligned DDD bounded contexts: never split by CRUD tables or share cross-context write models.",
      "Constructor-injected SOLID/DI boundaries (Repositories, Stripe gateways, OutboxPublisher, Clock, IdGenerator) with explicit lifetimes and zero circular dependencies.",
      "Target Stack strict lock: Expo SDK 53 (React Native 0.76.7) + Bun + NativeWind v3 + ./state/** individual selectors + double-quote TS strings + Pressable-only controls + zero stdout debug logging.",
      "Sum conservation: `walker_cents + platform_cents === total_cents` in integer cents with unique `idempotency_key` and transactional `outbox_events`.",
      "All 5 TDD unit + HTTP-boundary integration suites (with factory DB resets & rollback checks) must pass before milestone sign-off.",
    ],
  },
  officialCertificate: {
    certificateId: "ABIDE2-SPEC-8F4E2A9C1B7D",
    issuer: "Abide II Formal Engine (PlanIR + RFC-8785 Pre-Build Spec Compiler)",
    algorithm: "RFC-8785 Canonical JSON + SHA-256 (Pre-Build Spec Digest)",
    canonicalHash: SAMPLE_HASH,
    hmacSignature: "PRE_BUILD_SPEC_DIGEST_RUN_CI_TO_CERTIFY",
    issuedAt: "2026-12-09T00:00:00.000Z",
    certificationScope: "SPECIFICATION_STAMPED_PRE_BUILD",
    externalBuildAudit: "PENDING_EXTERNAL_AUDIT",
    minimumExternalAuditScore: 90,
    enginePipeline: [
      "Canonical Single-IR Dual-Projection (blueprint.ir.json -> Plane A + Plane B)",
      "RFC-8785 JCS SHA-256 Cryptographic Sync Gate (blueprint.verify.ts)",
      "Reproducible SMT-LIB 2 & TLA+ Spec Export (formal/plan-invariants.smt2 + formal/StateMachine.tla)",
    ],
    seked: {
      compositeScore: 6.45,
      directive: "COOPERATIVE_OPTIMIZATION",
      fentonWilkinsonScore: 0.74,
      hoverboardPassed: true,
      laneSummary: {
        lane1Count: 0,
        lane2Count: 2,
        lane3Count: 2,
      },
    },
    z3Verification: {
      status: "UNVERIFIED_OFFLINE",
      solverType: "Reproducible SMT-LIB 2 Spec Export (Run z3 formal/plan-invariants.smt2 in CI)",
      checkedAssertionsCount: 14,
      summary: "Pending CI solver run against formal/plan-invariants.smt2.",
    },
    tlaVerification: {
      status: "UNVERIFIED",
      statesExplored: 0,
      transitionsChecked: 5,
      checkedInvariantsCount: 17,
      summary: "Pending TLC model-checker run against formal/StateMachine.tla in CI.",
    },
    planIrId: `plan-${SAMPLE_HASH.slice(0, 12)}`,
    planIrCanonicalHash: SAMPLE_HASH,
  },
};

SAMPLE_DUAL_BLUEPRINT.m2mSpecification.planIrJson = JSON.stringify(
  {
    planId: `plan-${SAMPLE_HASH.slice(0, 12)}`,
    canonicalHash: SAMPLE_HASH,
    targetStack: SAMPLE_DUAL_BLUEPRINT.humanDocument.targetStack,
    strictStackLock: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.strictStackLock,
    canonicalEntities: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.canonicalEntities,
    rbacMatrix: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.rbacMatrix,
    moduleContracts: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.moduleContracts,
    tddTestMatrix: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.tddTestMatrix,
    parityMappings: SAMPLE_DUAL_BLUEPRINT.parityMappings,
    realityGrounding: SAMPLE_DUAL_BLUEPRINT.realityGrounding,
    qualityControlGate: SAMPLE_DUAL_BLUEPRINT.qualityControlGate,
  },
  null,
  2
);

SAMPLE_DUAL_BLUEPRINT.m2mSpecification.agentsMd = `# AGENTS.md — Austin Dog-Walking Marketplace & Escrow Platform
Canonical Hash: \`${SAMPLE_HASH}\`
Target Stack: \`react-native-expo\` (Expo SDK 53+ + NativeWind v3 + expo-sqlite WAL + Node.js 22 TypeScript + PostgreSQL 16/PostGIS)
Parity Status: ZERO_AMBIGUITY_LOCKED
External Audit Gate: Minimum 90/100 Required via Independent Audit (Self-Grading Prohibited)

## 1. Strict Stack Lock
- Primary Languages: TypeScript, SQL
- Package Manager: Bun (\`bun install\`) for Expo mobile workspace; React Native 0.76.7 / Expo SDK 53
- Forbidden Substitutions: Do NOT substitute React Web for Expo SDK 53+; do NOT add a second backend runtime; do NOT use float dollars; do NOT use NativeWind className on CameraView/LinearGradient/Animated children; do NOT return object literals from Zustand selectors; ALWAYS use Pressable (never legacy touch wrappers), double-quoted strings, and accessible UI error states instead of stdout debug logging or OS popups.

## 2. Engineering Playbook & Cursor Identity Standards
- **DDD Bounded Contexts & Outbox/Saga**: Organize modules around capabilities (\`Identity & Walker Verification\`, \`Booking & Walk Execution\`, \`Billing & Escrow Settlement\`, \`Audit, Dispute & Outbox Bus\`). Each context owns its write tables exclusively; persist domain writes + \`outbox_events\` in one ACID transaction; coordinate cross-context work via Sagas with explicit compensation, retries, circuit breakers, and DLQs.
- **SOLID + Dependency Injection**: Inject external boundaries first (Repositories, \`StripePaymentGateway\`, \`OutboxPublisher\`, \`Clock\`, \`IdGenerator\`) with explicit lifetimes (\`singleton\` / \`scoped\` / \`transient\`) and zero circular dependencies or service locators.
- **Query Tuning & Normalized State**: Inspect SQL with \`EXPLAIN\`; enforce composite/partial/covering indexes and zero N+1 loops. Store normalized client entities by \`id\` under \`./state/**\` with explicit \`idle | loading | success | error\` status and individual Zustand selectors.
- **Mobile Perf & WCAG 2.1 AA**: Offload heavy JSON/image decoding off main thread; downsample cached images; tear down timers/listeners cleanly; tag flows with \`os_signpost\` (iOS) and \`android.os.Trace\` (Perfetto); enforce native semantics, visible focus rings, focus-trapped Escape/restore modals, and <100ms \`Pressable\` feedback.
- **Ephemeral Telemetry Keys**: Never embed static HMAC secrets in mobile code; issue per-walk keys on \`POST /api/v1/walks/{id}/start\` and store in \`expo-secure-store\`.
- **HTTP-Boundary Testing**: Pair fast DI unit tests with real HTTP integration tests using \`beforeEach\` factory resets verifying \`400/401/403/404/409/429\`, outbox emissions, and partial-failure rollbacks.

## 3. Canonical Data Entities, Ownership Classification & Indexes
${(SAMPLE_DUAL_BLUEPRINT.m2mSpecification.canonicalEntities || [])
  .map(
    (e) =>
      `- **${e.entity}** [Context: ${e.boundedContext || "Core Domain"} · Class: \`${e.dataClassification || "authoritative"}\`] (PK: \`${e.primaryKey}\`)
  - Constraints: ${e.constraints.join("; ")}${e.indexes?.length ? `
  - Indexes: ${e.indexes.join("; ")}` : ""}`
  )
  .join("\n")}

## 4. Canonical Module Contracts (DDD, DI, Outbox & Compensation)
${SAMPLE_DUAL_BLUEPRINT.m2mSpecification.moduleContracts
  .map(
    (c) =>
      `- **${c.contractId}** (${c.requirementIds.join(", ")}) — ${c.boundedContext || "Core Domain"} -> \`${c.filePath}\` [${c.language}]
  - Task Endpoint: \`${c.taskEndpoint || "N/A"}\`
  - Consumes: ${(c.consumes || []).join("; ")}
  - Produces: ${(c.produces || []).join("; ")}
  - Injected Dependencies: ${(c.injectedDependencies || []).join("; ")}
  - Outbox Events: ${(c.outboxEvents || []).join("; ")}
  - Compensation Rule: ${c.compensationRule || "Rollback local state cleanly"}
  - RBAC: ${(c.rbacRoles || []).join(", ")} | Idempotency: ${c.idempotencyRule || "N/A"}
  - Input Schema: \`${c.inputSchema}\`
  - Output Schema: \`${c.outputSchema}\`
  - Verification: \`${c.verificationCommand}\``
  )
  .join("\n")}

## 5. TDD RED-GREEN & HTTP Integration Test Matrix
${(SAMPLE_DUAL_BLUEPRINT.m2mSpecification.tddTestMatrix || [])
  .map(
    (t) =>
      `- **${t.testId}** (${t.requirementId} -> ${t.contractId}) [${t.targetFile}]
  - ${t.redFailingCondition}
  - ${t.greenPassingAssertion}`
  )
  .join("\n")}
`;

export const SAMPLE_FULL_BLUEPRINT: BlueprintResult = {
  title: SAMPLE_DUAL_BLUEPRINT.humanDocument.title,
  tagline: SAMPLE_DUAL_BLUEPRINT.humanDocument.subtitle,
  version: "1.0.0",
  timestamp: SAMPLE_DUAL_BLUEPRINT.generatedAt,
  hash: SAMPLE_HASH,
  source: "sample-dual-blueprint",
  evidence_state: "CONTRACT_LOCKED_SPEC",
  verification_state: "PENDING_EXTERNAL_AUDIT",
  jurisdictionProfileName: "us-austin",
  highLevelGoals: [
    {
      title: "Enforce Walker Verification Before Booking Checkout",
      description: "Block bookings unless identity_verified === true, background_check_status === 'PASS', Stripe Connect transfers are active, and pickup is inside Austin PostGIS bounds.",
      status: "Critical",
    },
    {
      title: "Guarantee Zero-Float Integer-Cent Escrow & 15m Dispute Hold",
      description: "Lock Stripe PaymentIntents under unique idempotencyKey and enforce walker_cents + platform_cents === total_cents across payouts, cancellations, and disputes.",
      status: "Critical",
    },
    {
      title: "Maintain Screen-Locked GPS Continuity via Expo SDK 53+",
      description: "Buffer HMAC-signed GPS pings offline using expo-location + TaskManager so dead cellular zones never lose route history.",
      status: "Critical",
    },
  ],
  competitiveMoat: [
    {
      capabilityName: "Transparent 15% Fee + Verified PostGIS Supply",
      description: "Lower marketplace take rate (1500 bps) than 20–25% legacy incumbents paired with neighborhood-dense Austin walker verification.",
      advantageScore: 86,
    },
    {
      capabilityName: "Deterministic 15-Minute Dispute Freeze Custody",
      description: "Protects pet owners against no-shows and protects walkers against premature clawbacks via timestamped check-in photos and signed GPS proof.",
      advantageScore: 89,
    },
  ],
  einsteinProbability: {
    modelName: "gemini-4-hydrogen",
    successRate: 0.91,
    latencyMs: 140,
    measurementState: "GENERATED_ESTIMATE",
    variables: [
      { name: "Expo SDK 53+ Background Location TaskManager", impact: "Prevents iOS/Android background GPS suspension" },
      { name: "Single Node.js 22 TypeScript + PostgreSQL/PostGIS Core", impact: "Fits 2-developer 8-week launch window without RPC bloat" },
      { name: "15-Minute Post-Walk Escrow Hold", impact: "Reduces irreversible payout dispute risk" },
    ],
  },
  academicGrounding: [],
  companyGraph: {
    domains: [
      {
        name: "Marketplace Discovery & Supply Verification",
        description: "Austin PostGIS walker discovery, government ID + background check gate, and Stripe Connect Express onboarding.",
        products: ["Owner Discovery App", "Walker Onboarding Gate"],
      },
      {
        name: "Walk Telemetry & Escrow Settlement",
        description: "Screen-locked Expo background GPS, CameraView check-ins, Stripe PaymentIntent holds, 15m dispute window, and Connect transfers.",
        products: ["Live Walk Tracker", "Stripe Escrow Ledger"],
      },
    ],
    products: [
      {
        name: "Austin Dog-Walking Expo Mobile App",
        domain: "Marketplace Discovery & Supply Verification",
        businessValue: "Shared iOS & Android Expo SDK 53+ client for Owners and Walkers.",
        owner: "Mobile Lead",
      },
      {
        name: "Node.js Escrow & Telemetry API",
        domain: "Walk Telemetry & Escrow Settlement",
        businessValue: "Single TypeScript API + PostgreSQL/PostGIS ledger guaranteeing atomic escrow and signed GPS continuity.",
        owner: "Backend Lead",
      },
    ],
    canonicalSystems: [
      {
        name: "apps/mobile-expo",
        techStack: "Expo SDK 53+ + React Native 0.76+ + NativeWind v3 + Zustand",
        purpose: "Owner discovery/checkout/disputes and Walker background GPS + CameraView check-in.",
      },
      {
        name: "apps/api",
        techStack: "Node.js 22 + TypeScript + Express + Zod + PostgreSQL 16/PostGIS + Stripe",
        purpose: "Unified REST/WS API, RBAC enforcement, escrow state machine, and 15m settlement sweep worker.",
      },
    ],
    repositories: [
      {
        name: "austin-dog-walking-monorepo",
        url: "local://apps/mobile-expo + apps/api",
        capabilities: ["walker-eligibility-gate", "stripe-escrow-hold", "walk-gps-telemetry", "dispute-hold-settlement"],
        status: "Proposed MVP Repository",
      },
    ],
    environments: ["Local Expo Dev + Docker PostGIS", "Staging (Stripe Test Mode)", "Austin Production"],
    owners: [
      { name: "Co-Founder / Dev 1", role: "Expo Mobile & UX Lead", team: "Product" },
      { name: "Co-Founder / Dev 2", role: "TypeScript API, PostGIS & Stripe Ledger Lead", team: "Platform" },
    ],
    revenueStreams: [
      {
        name: "15% Marketplace Platform Fee (1500 bps)",
        description: "Retained in integer cents on each completed walk transfer after the 15-minute dispute hold expires.",
        model: "Transaction Take-Rate (85/15 Split)",
      },
    ],
    policies: [
      {
        name: "Zero-Float Monetary Arithmetic",
        rule: "All amounts stored and settled in integer cents (BIGINT); walker_cents + platform_cents === total_cents.",
        scope: "Escrow & Settlement",
      },
      {
        name: "Background Check Hard Gate",
        rule: "Walkers with background_check_status !== 'PASS' cannot receive bookings or start walks.",
        scope: "Safety & RBAC",
      },
    ],
    externalProviders: [
      { name: "Stripe PaymentIntents & Connect Express", service: "Card authorization, platform custody, and 85/15 walker payouts", sla: "Idempotent key enforced" },
      { name: "Background Check Vendor Webhook", service: "Walker criminal/identity verification status updates", sla: "Signed webhook callback" },
    ],
  },
  capabilities: [
    {
      id: "walker-eligibility-gate",
      name: "Walker Eligibility & Austin Geofence Gate",
      purpose: "Enforce ID verification, background check PASS status, Stripe Connect capability, and PostGIS radius eligibility.",
      businessOutcome: "Prevents unverified walkers from appearing in search or accepting paid bookings.",
      machineOutcome: "Runs deterministic PostGIS spatial check + profile policy assertion.",
      inputs: ["walkerId", "pickupLat", "pickupLng"],
      outputs: ["eligible boolean", "reasonCode"],
      preconditions: ["Authenticated Owner or System session"],
      postconditions: ["Non-eligible walkers blocked before PaymentIntent creation"],
      owner: "Backend Lead",
      canonicalSystem: "apps/api",
      supportingServices: ["PostgreSQL 16 + PostGIS"],
      exposedInterfaces: {
        rest: ["GET /api/v1/walkers", "POST /api/v1/walkers/eligibility"],
        mcp: [],
        sdk: [],
        cli: [],
        ui: ["/(owner)/discover"],
        webhooks: ["background_check.completed"],
      },
      exposureSurfaces: [
        { type: "API", identifier: "GET /api/v1/walkers", description: "Discover verified Austin walkers within pickup radius", status: "Planned" },
      ],
      pricingModel: {
        billingUnit: "Included in 15% Marketplace Fee",
        priceFloor: 0.25,
        includedQuota: "All booking eligibility checks",
        overage: "$0.00 (internal guard)",
        settlementCompat: "Stripe Connect Platform Custody (15% Take-Rate)",
        costToServe: "$0.01 est",
        marginEstimate: 96,
      },
      governance: {
        requiredApprovals: ["Admin background webhook verification"],
        budgetRules: "Standard API rate limits per authenticated user",
        dataBoundaries: "Never expose walker SSN, DOB, or raw PII in owner discovery payloads",
        delegations: "Server-side JWT enforcement only",
        auditReqs: "Log eligibility denials with timestamp and reasonCode",
        killSwitchRules: "Admin can suspend walker_profiles immediately",
        limits: "60 queries/min per owner session",
      },
      evidence: {
        evidenceProduced: "Eligibility check audit record",
        hashAlgorithm: "SHA-256",
        ledgerStorage: "PostgreSQL audit table",
        verifiable: true,
        privateDetails: "Walker PII isolated to walker_profiles",
        completedProof: "Pending build execution",
        classification: "PROJECTED_BUSINESS_ASSUMPTION",
        measurementState: "ESTIMATED",
      },
      verification: {
        unitTests: ["eligibilityGate.test.ts (RED-GREEN)"],
        contractTests: ["CON-001 Zod schema strict check"],
        fixtureTests: ["austin-zilker-radius-fixture"],
        mcpTests: [],
        securityTests: ["reject unverified background check status"],
        latencySlo: "P95 < 80ms",
        driftChecks: "Zod schema parity CI",
      },
      dependencies: [],
      lifecycleState: "Approved",
      maturityState: "Conceptual",
      verificationState: "Contract-Locked",
      pricingState: "Active Pricing",
      deprecationState: "None",
      jurisdictionPolicy: {
        dataBoundaryProfile: "US Texas Marketplace Partition",
        jurisdictionConstraints: ["US Austin launch geofence"],
        paymentRailConstraints: ["Stripe Connect Express KYC"],
        auditRetentionProfile: "7-year financial/dispute audit log",
        allowedRegions: ["US"],
      },
    },
    {
      id: "stripe-escrow-hold",
      name: "Upfront Stripe PaymentIntent Escrow Hold",
      purpose: "Authorize integer-cent walk fees upfront and capture into Stripe platform custody upon walk start.",
      businessOutcome: "Eliminates unpaid walks and double-charge races via idempotency_key.",
      machineOutcome: "Creates atomic bookings + escrow_ledger rows with 8500/1500 bps integer split.",
      inputs: ["bookingId", "walkerId", "durationMinutes", "idempotencyKey"],
      outputs: ["escrowId", "totalCents", "walkerCents", "platformCents", "stripeClientSecret"],
      preconditions: ["assertWalkerEligible() returns eligible === true"],
      postconditions: ["walkerCents + platformCents === totalCents"],
      owner: "Backend Lead",
      canonicalSystem: "apps/api",
      supportingServices: ["Stripe PaymentIntents API", "PostgreSQL ACID Ledger"],
      exposedInterfaces: {
        rest: ["POST /api/v1/bookings", "POST /api/v1/bookings/:id/cancel"],
        mcp: [],
        sdk: [],
        cli: [],
        ui: ["/(owner)/checkout/[bookingId]"],
        webhooks: ["payment_intent.amount_capturable_updated"],
      },
      exposureSurfaces: [
        { type: "API", identifier: "POST /api/v1/bookings", description: "Authorize escrow hold in integer cents", status: "Planned" },
      ],
      pricingModel: {
        billingUnit: "Per 30m/60m Booking (15% Fee)",
        priceFloor: 3.75,
        includedQuota: "Platform fee (15% of $25+ walk)",
        overage: "15% integer bps split",
        settlementCompat: "Stripe PaymentIntents + Connect Platform Custody",
        costToServe: "$1.03 Stripe (~2.9% + $0.30)",
        marginEstimate: 72,
      },
      governance: {
        requiredApprovals: ["Owner Stripe Sheet confirmation"],
        budgetRules: "Server-side canonical pricing lookup (client price ignored)",
        dataBoundaries: "PCI card data handled strictly via Stripe SDK",
        delegations: "Owner JWT sub === bookings.owner_id",
        auditReqs: "Immutable escrow_ledger row keyed by unique idempotency_key",
        killSwitchRules: "Automatic void on cancellation > 2h prior",
        limits: "Max 1 active PaymentIntent per booking_id",
      },
      evidence: {
        evidenceProduced: "Stripe PaymentIntent ID + escrow_ledger row",
        hashAlgorithm: "SHA-256",
        ledgerStorage: "PostgreSQL escrow_ledger",
        verifiable: true,
        privateDetails: "Tokenized Stripe IDs only",
        completedProof: "Pending build execution",
        classification: "PROJECTED_BUSINESS_ASSUMPTION",
        measurementState: "ESTIMATED",
      },
      verification: {
        unitTests: ["lockEscrow.test.ts (RED-GREEN)"],
        contractTests: ["CON-002 sum conservation test"],
        fixtureTests: ["duplicate-idempotency-key-fixture"],
        mcpTests: [],
        securityTests: ["reject client-tampered totalCents"],
        latencySlo: "P95 < 250ms",
        driftChecks: "Integer-cent invariant check",
      },
      dependencies: ["walker-eligibility-gate"],
      lifecycleState: "Approved",
      maturityState: "Conceptual",
      verificationState: "Contract-Locked",
      pricingState: "Active Pricing",
      deprecationState: "None",
      jurisdictionPolicy: {
        dataBoundaryProfile: "US PCI-Scoped Tokenization",
        jurisdictionConstraints: ["US"],
        paymentRailConstraints: ["Stripe PaymentIntents + Connect Custody"],
        auditRetentionProfile: "7-year financial ledger retention",
        allowedRegions: ["US"],
      },
    },
    {
      id: "walk-gps-telemetry",
      name: "Background Expo GPS & Check-In Photo Telemetry",
      purpose: "Record continuous GPS routes while walker phone is screen-locked and attach CameraView check-in photos.",
      businessOutcome: "Delivers verifiable walk proof even across Austin park cellular dead zones.",
      machineOutcome: "Ingests monotonic HMAC-signed GPS batches idempotently via (booking_id, seq).",
      inputs: ["bookingId", "pings[]"],
      outputs: ["acceptedSeqMax", "cumulativeMeters"],
      preconditions: ["Walker JWT owns active WALK_IN_PROGRESS booking"],
      postconditions: ["Monotonic route points persisted & broadcast to owner"],
      owner: "Mobile Lead",
      canonicalSystem: "apps/mobile-expo",
      supportingServices: ["expo-location + TaskManager", "Presigned Object Storage"],
      exposedInterfaces: {
        rest: ["POST /api/v1/walks/:id/telemetry", "POST /api/v1/walks/:id/checkin-photo"],
        mcp: [],
        sdk: [],
        cli: [],
        ui: ["/(walker)/walk/[walkId]", "/(owner)/walk/[walkId]"],
        webhooks: [],
      },
      exposureSurfaces: [
        { type: "API", identifier: "POST /api/v1/walks/:id/telemetry", description: "Idempotent signed GPS ping ingestion", status: "Planned" },
      ],
      pricingModel: {
        billingUnit: "Per Active Walk Telemetry Stream",
        priceFloor: 0.05,
        includedQuota: "Included in 15% Marketplace Fee",
        overage: "Batched every 10s / 15m distance filter",
        settlementCompat: "Stripe Connect Platform Custody",
        costToServe: "$0.01 est (DB + photo storage)",
        marginEstimate: 80,
      },
      governance: {
        requiredApprovals: ["OS Foreground + Always-Allow Background Location permission"],
        budgetRules: "Bounded batch size max 100 pings per request",
        dataBoundaries: "GPS coordinates visible strictly to booking owner, walker, and dispute admin",
        delegations: "Device HMAC payload verification",
        auditReqs: "Retain route telemetry snapshot for dispute adjudication",
        killSwitchRules: "Stop TaskManager location updates immediately on walk completion",
        limits: "Reject clock skew > 300s",
      },
      evidence: {
        evidenceProduced: "Monotonic walk_telemetry_pings sequence + signed photo URL",
        hashAlgorithm: "HMAC-SHA256",
        ledgerStorage: "PostgreSQL walk_telemetry_pings",
        verifiable: true,
        privateDetails: "Presigned read URLs scoped to owner/walker",
        completedProof: "Pending build execution",
        classification: "PROJECTED_BUSINESS_ASSUMPTION",
        measurementState: "ESTIMATED",
      },
      verification: {
        unitTests: ["ingestWalkTelemetry.test.ts (RED-GREEN)"],
        contractTests: ["CON-003 offline reconnect dedup test"],
        fixtureTests: ["offline-buffer-flush-fixture"],
        mcpTests: [],
        securityTests: ["reject forged HMAC ping signatures"],
        latencySlo: "P95 < 100ms",
        driftChecks: "Monotonic seq invariant",
      },
      dependencies: ["stripe-escrow-hold"],
      lifecycleState: "Approved",
      maturityState: "Conceptual",
      verificationState: "Contract-Locked",
      pricingState: "Active Pricing",
      deprecationState: "None",
      jurisdictionPolicy: {
        dataBoundaryProfile: "Owner/Walker Scoped Telemetry",
        jurisdictionConstraints: ["US"],
        paymentRailConstraints: ["Evidence backing Stripe dispute defense"],
        auditRetentionProfile: "90-day detailed ping retention / 7-year dispute archive",
        allowedRegions: ["US"],
      },
    },
    {
      id: "dispute-hold-settlement",
      name: "15-Minute Dispute Hold & 85/15 Connect Settlement",
      purpose: "Hold post-walk funds 15 minutes for owner disputes, then release 85% to walker Connect account with SHA-256 receipt.",
      businessOutcome: "Balances fast walker payouts with deterministic dispute & Stripe chargeback protection.",
      machineOutcome: "Sweeps eligible rows with FOR UPDATE SKIP LOCKED and writes settlement_receipts.",
      inputs: ["escrowId", "dispute reasonCode"],
      outputs: ["receiptId", "stripeTransferId", "receiptSha256", "disputeId"],
      preconditions: ["now() > freeze_expires_at AND dispute_frozen === false"],
      postconditions: ["Exactly one Stripe Connect Transfer per completed unflagged walk"],
      owner: "Backend Lead",
      canonicalSystem: "apps/api",
      supportingServices: ["Stripe Connect Transfers", "Stripe Webhook Handler"],
      exposedInterfaces: {
        rest: ["POST /api/v1/walks/:id/dispute", "POST /api/v1/webhooks/stripe"],
        mcp: [],
        sdk: [],
        cli: [],
        ui: ["/(owner)/walk/[walkId]"],
        webhooks: ["charge.dispute.created"],
      },
      exposureSurfaces: [
        { type: "API", identifier: "POST /api/v1/walks/:id/dispute", description: "Freeze payout during 15m window", status: "Planned" },
      ],
      pricingModel: {
        billingUnit: "Per Settled Payout",
        priceFloor: 3.75,
        includedQuota: "15% Marketplace Platform Fee",
        overage: "85% net transfer to walker Connect Express",
        settlementCompat: "Stripe Connect Transfer + SHA-256 Receipt",
        costToServe: "$0.25 payout overhead",
        marginEstimate: 93,
      },
      governance: {
        requiredApprovals: ["Admin adjudication required if dispute_frozen === true"],
        budgetRules: "Never transfer if dispute_frozen === true",
        dataBoundaries: "Stripe-Signature verification mandatory on webhooks",
        delegations: "System worker & MFA admin only",
        auditReqs: "Immutable SHA-256 receipt written alongside stripeTransferId",
        killSwitchRules: "Immediate negative-balance reserve on charge.dispute.created",
        limits: "1 Connect Transfer per escrowId",
      },
      evidence: {
        evidenceProduced: "settlement_receipts row with receipt_sha256",
        hashAlgorithm: "SHA-256",
        ledgerStorage: "PostgreSQL settlement_receipts",
        verifiable: true,
        privateDetails: "Financial split ledger audited in PostgreSQL",
        completedProof: "Pending build execution",
        classification: "PROJECTED_BUSINESS_ASSUMPTION",
        measurementState: "ESTIMATED",
      },
      verification: {
        unitTests: ["settlementWorker.test.ts", "disputeAndChargeback.test.ts"],
        contractTests: ["CON-004 & CON-005 RED-GREEN gates"],
        fixtureTests: ["15m-freeze-block-fixture", "chargeback-reserve-fixture"],
        mcpTests: [],
        securityTests: ["reject forged Stripe-Signature"],
        latencySlo: "Sweep interval <= 60s",
        driftChecks: "Zero duplicate Transfer idempotency test",
      },
      dependencies: ["stripe-escrow-hold", "walk-gps-telemetry"],
      lifecycleState: "Approved",
      maturityState: "Conceptual",
      verificationState: "Contract-Locked",
      pricingState: "Active Pricing",
      deprecationState: "None",
      jurisdictionPolicy: {
        dataBoundaryProfile: "US Financial Custody Ledger",
        jurisdictionConstraints: ["US"],
        paymentRailConstraints: ["Stripe Connect Express Transfers"],
        auditRetentionProfile: "7-year immutable SHA-256 settlement receipts",
        allowedRegions: ["US"],
      },
    },
  ],
  productOfferings: [
    {
      name: "30-Minute Neighborhood Walk",
      description: "Verified Austin walker pickup, live background GPS route, CameraView check-in photo, and 15m dispute hold.",
      capabilities: ["walker-eligibility-gate", "stripe-escrow-hold", "walk-gps-telemetry", "dispute-hold-settlement"],
      priceModel: "$25.00 ($21.25 walker / $3.75 platform 15% fee)",
      entitlements: ["Background-checked walker", "Live GPS route map", "Check-in photo proof"],
    },
    {
      name: "60-Minute Extended Walk",
      description: "Full hour neighborhood walk with continuous offline-buffered GPS and insured escrow custody.",
      capabilities: ["walker-eligibility-gate", "stripe-escrow-hold", "walk-gps-telemetry", "dispute-hold-settlement"],
      priceModel: "$40.00 ($34.00 walker / $6.00 platform 15% fee)",
      entitlements: ["Background-checked walker", "Live GPS route map", "15-minute post-walk dispute freeze"],
    },
  ],
  gapsReport: [
    {
      system: "Stripe Connect Express & Background Vendor Keys",
      missing: "Production API keys and webhook signing secrets must be provisioned in environment variables before live pilot payouts.",
      severity: "Critical",
      impact: "Test mode can verify RED-GREEN state transitions, while real Austin payouts require live Stripe Connect onboarding.",
    },
    {
      system: "iOS / Android Background Location Entitlements",
      missing: "Apple App Store & Google Play review requires explicit privacy string justification for Always-Allow location during active walks.",
      severity: "Medium",
      impact: "Must declare active-walk-only background usage in Expo app.json prior to TestFlight/Play submission.",
    },
  ],
  agentPackets: [
    {
      id: "PKT-001",
      title: "Backend API, PostGIS Schema & Stripe Escrow State Machine",
      targetRole: "Backend TypeScript Engineer",
      summary: "Implement single Node.js 22 TypeScript + PostgreSQL 16/PostGIS backend with CON-001..005.",
      objective: "Ship integer-cent Stripe escrow, RBAC, PostGIS discovery, and 15m payout sweep worker.",
      scope: "apps/api/*",
      files: [
        "apps/api/src/walkers/eligibilityGate.ts",
        "apps/api/src/escrow/lockEscrow.ts",
        "apps/api/src/telemetry/ingestWalkTelemetry.ts",
        "apps/api/workers/settlementWorker.ts",
        "apps/api/src/disputes/disputeAndChargeback.ts",
      ],
      contracts: "CON-001, CON-002, CON-003, CON-004, CON-005",
      dependencies: ["express", "zod", "stripe", "drizzle-orm", "pg"],
      tests: ["npm test"],
      migrations: "PostgreSQL 16 + PostGIS tables for all 7 canonicalEntities",
      performanceTargets: "P95 < 150ms on discovery & telemetry ingestion",
      securityConstraints: "Enforce RBAC JWT ownership, Stripe-Signature verification, and zero-float math",
      docsToUpdate: ["AGENTS.md", "QUALITY_GATE.md"],
      definitionOfDone: ["All 5 TDD RED-GREEN test suites pass", "Zero TypeScript errors"],
      rollbackNotes: "Stripe Connect Transfers only run post-15m window; roll back worker cron safely without corrupting ledger.",
    },
    {
      id: "PKT-002",
      title: "Expo SDK 53+ Owner & Walker Mobile Client",
      targetRole: "Expo React Native Engineer",
      summary: "Implement Owner discovery/checkout/dispute screens and Walker background GPS + CameraView check-in.",
      objective: "Ship screen-locked background GPS reliability and WCAG 2.1 AA mobile UX.",
      scope: "apps/mobile-expo/*",
      files: [
        "apps/mobile-expo/src/tasks/backgroundGpsTask.ts",
        "apps/mobile-expo/src/screens/walker/ActiveWalkScreen.tsx",
        "apps/mobile-expo/src/screens/owner/LiveWalkMapScreen.tsx",
        "apps/mobile-expo/src/stores/useWalkStore.ts",
      ],
      contracts: "Consumes CON-001..005 REST & WebSocket schemas",
      dependencies: ["expo", "expo-location", "expo-task-manager", "expo-camera", "nativewind", "zustand"],
      tests: ["npx tsc --noEmit"],
      migrations: "expo-sqlite WAL offline GPS ring buffer (table offline_pings capped at 10,000 rows)",
      performanceTargets: "<100ms Pressable feedback; zero Zustand object-selector rerender loops; os_signpost & android.os.Trace markers",
      securityConstraints: "Individual Zustand selectors only; inline style props on CameraView children; ephemeral HMAC key in expo-secure-store",
      docsToUpdate: ["HUMAN_BLUEPRINT.md"],
      definitionOfDone: ["All 6 screenFlows implement loading/empty/error states", "Screen-locked expo-sqlite WAL buffer tested on device"],
      rollbackNotes: "OTA EAS update rollback for non-native JS fixes.",
    },
  ],
  dualBlueprint: SAMPLE_DUAL_BLUEPRINT,
  marketForesight: SAMPLE_DUAL_BLUEPRINT.marketForesight,
  realityGrounding: SAMPLE_DUAL_BLUEPRINT.realityGrounding,
  qualityControlGate: SAMPLE_DUAL_BLUEPRINT.qualityControlGate,
  officialCertificate: SAMPLE_DUAL_BLUEPRINT.officialCertificate,
  files: [
    {
      path: "README_IDE_START.md",
      content: [
        `# ${SAMPLE_DUAL_BLUEPRINT.humanDocument.title} — North-Star IDE Execution Guide`,
        `Canonical Hash: \`${SAMPLE_HASH}\``,
        `Target Stack: \`react-native-expo\``,
        "",
        "Drop this entire bundle into Cursor, Claude Code, Codex, or VS Code.",
        "1. Canonical IR: `blueprint.ir.json` -> Plane A `BLUEPRINT.human.md` + Plane B `BLUEPRINT.agent.json` + `blueprint.verify.ts`.",
        "2. Run `npx tsx blueprint.verify.ts` to verify RFC-8785 JCS SHA-256 Dual-Plane parity before starting and before merge.",
        "3. Read `AGENTS.md` for Expo SDK 53+, single Node.js 22 TypeScript backend, RBAC, and RED-GREEN TDD requirements.",
        "4. Formal Specs: `formal/plan-invariants.smt2` & `formal/StateMachine.tla` for CI verification.",
      ].join("\n"),
    },
    {
      path: "BUSINESS_PLAN.md",
      content: [
        `# BUSINESS_PLAN.md — ${SAMPLE_DUAL_BLUEPRINT.humanDocument.title}`,
        "",
        "## Go-To-Market & Unit Economics",
        `- Go-To-Market: ${SAMPLE_DUAL_BLUEPRINT.humanDocument.businessLifecycle?.goToMarketStrategy}`,
        `- Monetization: ${SAMPLE_DUAL_BLUEPRINT.humanDocument.businessLifecycle?.monetizationModel}`,
        `- Unit Economics: ${SAMPLE_DUAL_BLUEPRINT.humanDocument.businessLifecycle?.unitEconomicsTarget}`,
        "",
        "## Maturity Milestones",
        ...(SAMPLE_DUAL_BLUEPRINT.humanDocument.businessLifecycle?.maturityMilestones || []).map((m, i) => `${i + 1}. ${m}`),
      ].join("\n"),
    },
    {
      path: "QUALITY_GATE.md",
      content: [
        `# QUALITY_GATE.md — Independent External Audit Standard (Minimum ${SAMPLE_DUAL_BLUEPRINT.qualityControlGate?.minimumRequired}/100)`,
        "Self-grading is prohibited. Every category below must pass independent verification:",
        "",
        ...(SAMPLE_DUAL_BLUEPRINT.qualityControlGate?.categories || []).map(
          (c) => `- **${c.name}** (Min ${c.minRequired ?? Math.round(c.maxScore * 0.9)}/${c.maxScore}): ${c.standard}`
        ),
      ].join("\n"),
    },
    {
      path: "HUMAN_BLUEPRINT.md",
      content: [
        `# ${SAMPLE_DUAL_BLUEPRINT.humanDocument.title}`,
        `> ${SAMPLE_DUAL_BLUEPRINT.humanDocument.subtitle}`,
        "",
        `Canonical Hash: \`${SAMPLE_HASH}\``,
        `Target Stack: \`${SAMPLE_DUAL_BLUEPRINT.humanDocument.targetStack}\``,
        "",
        "## Executive Summary",
        SAMPLE_DUAL_BLUEPRINT.humanDocument.executiveSummary,
        "",
        "## Architecture & Stack Decisions",
        ...SAMPLE_DUAL_BLUEPRINT.humanDocument.stackDecisions.map(
          (s) =>
            `### ${s.layer}: ${s.chosenTechnology} (${s.language})\n- **Why chosen:** ${s.whyChosen}\n- **Why alternatives rejected:** ${s.whyOthersRejected}\n- **Boundary:** \`${s.crateOrPackageBoundary}\``
        ),
        "",
        "## Screen Flows & Expo SDK 53+ UX",
        ...(SAMPLE_DUAL_BLUEPRINT.humanDocument.screenFlows || []).map(
          (sf) =>
            `### ${sf.screenName} (${sf.persona} -> \`${sf.route}\`)\n- Primitives: ${sf.componentsAndPrimitives.join("; ")}\n- Loading: ${sf.states.loading}\n- Empty: ${sf.states.empty}\n- Error: ${sf.states.error}${sf.stateModel ? `\n- State Model: ${sf.stateModel}` : ""}${sf.performanceBudget ? `\n- Perf Budget: ${sf.performanceBudget}` : ""}\n- Accessibility: ${sf.accessibilityAndErgonomics}`
        ),
        "",
        "## Payment Custody & Failure-Recovery State Machine",
        SAMPLE_DUAL_BLUEPRINT.humanDocument.moneyAndStateMachines?.custodyModel || "",
        ...(SAMPLE_DUAL_BLUEPRINT.humanDocument.moneyAndStateMachines?.stateTransitions || []).map((t) => `- ${t}`),
        "",
        "## Core Features",
        ...SAMPLE_DUAL_BLUEPRINT.humanDocument.coreFeatures.map(
          (f) => `- **${f.requirementId} · ${f.name}**: ${f.plainEnglishDescription} _(Value: ${f.userValue})_`
        ),
      ].join("\n"),
    },
    {
      path: "AGENTS.md",
      content: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.agentsMd,
    },
    {
      path: "m2m/plan-ir.json",
      content: SAMPLE_DUAL_BLUEPRINT.m2mSpecification.planIrJson,
    },
    {
      path: "m2m/parity-matrix.json",
      content: JSON.stringify(SAMPLE_DUAL_BLUEPRINT.parityMappings, null, 2),
    },
    {
      path: "formal/plan-invariants.smt2",
      content: [
        "; Reproducible SMT-LIB 2 Invariants for Austin Dog-Walking Marketplace & Escrow Platform",
        "; Verify via: z3 formal/plan-invariants.smt2",
        "(set-logic QF_LIRA)",
        "(declare-const total_cents Int)",
        "(declare-const walker_cents Int)",
        "(declare-const platform_cents Int)",
        "(assert (= total_cents 5000))",
        "(assert (= walker_cents 4250))",
        "(assert (= platform_cents 750))",
        "(assert (= total_cents (+ walker_cents platform_cents)))",
        "(check-sat)",
        "",
      ].join("\n"),
    },
    {
      path: "formal/StateMachine.tla",
      content: [
        "---- MODULE StateMachine ----",
        "EXTENDS Integers",
        "VARIABLES walkState, disputeFrozen",
        "Init == walkState = 0 /\\ disputeFrozen = FALSE",
        "Next == (walkState < 5 /\\ walkState' = walkState + 1 /\\ UNCHANGED disputeFrozen) \\/ (disputeFrozen' = TRUE /\\ UNCHANGED walkState)",
        "====",
        "",
      ].join("\n"),
    },
    {
      path: "m2m/apex-judge-evidence.json",
      content: JSON.stringify(
        {
          schemaVersion: "2.0.0",
          sourceApp: "Apex Blueprint",
          artifactStage: "design-spec",
          canonicalHash: SAMPLE_HASH,
          targetStack: "react-native-expo",
          auditMode: "external-independent-required",
          minimumExternalAuditScore: 90,
          selfGradedScoresPresent: false,
          truthfulnessProtocol: "NO_FABRICATED_CLAIMS_NO_SELF_GRADING",
          officialCertificate: SAMPLE_DUAL_BLUEPRINT.officialCertificate,
          parityLock: SAMPLE_DUAL_BLUEPRINT.parityLock,
          realityGrounding: SAMPLE_DUAL_BLUEPRINT.realityGrounding,
          qualityControlGate: SAMPLE_DUAL_BLUEPRINT.qualityControlGate,
          generatedAt: SAMPLE_DUAL_BLUEPRINT.generatedAt,
        },
        null,
        2
      ),
    },
    {
      path: "00_workspace_manifest/official-blueprint-certificate.json",
      content: JSON.stringify(SAMPLE_DUAL_BLUEPRINT.officialCertificate, null, 2),
    },
    {
      path: "00_workspace_manifest/export-truthfulness-manifest.json",
      content: JSON.stringify(
        {
          schemaVersion: "2.0.0",
          certificateId: SAMPLE_DUAL_BLUEPRINT.officialCertificate?.certificateId,
          canonicalHash: SAMPLE_HASH,
          specificationSealStatus: "PRE_BUILD_SPEC_DIGEST_LOCKED",
          applicationBuildStatus: "NOT_YET_BUILT_OR_EXECUTED",
          truthfulnessGuards: {
            selfGradedQualityScoresDisabled: true,
            preBuildSpecVsRuntimeExecutionSeparated: true,
            unverifiedAcademicCitationsStripped: true,
            externalBuildAuditRequiredBeforeLaunch: ">= 90/100 via independent audit",
          },
          issuedAt: SAMPLE_DUAL_BLUEPRINT.officialCertificate?.issuedAt,
        },
        null,
        2
      ),
    },
  ],
};
