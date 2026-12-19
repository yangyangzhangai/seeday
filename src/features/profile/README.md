# Profile Module

2026-12-19 · 「我的作息」入口仅显示标题。详情页的 `RoutineReminderSettings` 在「周末少打扰」下实时显示按起床、睡觉时间计算的周末提醒时间，无可用时段时显示说明，「作息定时提醒」保留独立的权限入口。总开关关闭时停用周末选项并保留选择。周末选项单独改动也会触发保存或返回自动保存。

2026-12-19 · 作息页的「去开启通知权限」链接通过 useNotificationPermissionStore 打开 iOS 系统设置，仅在用户点击时跳转。

2026-12-19 · AI 授权页挂在 document.body，最后一项可滚到安全区上方，统计开关和授权保存逻辑不变。

2026-12-18 · Public pages

- `PublicInfoPage.tsx` renders privacy, terms and help without the authenticated application. The public entry shares translation resources and legal text with the sheets, using a separate language instance. The language menu does not write account preferences.
- Public routes are allowlisted in `publicPageRoute.ts`. Changing between public and signed-in routes reloads the correct entry. The regular help form stays inside the app.
- Public privacy text distinguishes per-account, per-device optional input metrics from separate operational events. Consent remains on the existing DeepSeek version. See `publicInfoPage.test.tsx` and `src/lib/privacyRelease.test.ts`.

2026-12-18 · `useMembershipSync` handles a pending checkout on the upgrade page. Purchase and restore results refresh server-owned membership via the store. Only a confirmed ownership mismatch advances to another candidate after a failed restore request.

2026-12-16 · Avatar and profile updates check their originating login. Opt-out clears pending and delivered local reminders and invalidates the opaque token used for notification actions. Recovery handles each supported StoreKit transaction in a pending batch. Expired plan metadata alone cannot grant Plus.

2026-12-16. Both Free and Pro accounts see the membership feature grid. Pro shows all benefits as active and hides the upgrade action. AI consent is offered automatically only after loading the current account, for an unknown decision or an outdated grant. A decline or withdrawal stays off until the user opts in from the AI data settings. Both avatar controls use the shared iOS image picker.

2026-12-04: Profile routes paid upgrades through the disclosed paywall. On iOS the paywall fetches localized StoreKit product prices, exposes the existing Restore Purchase action and opens the existing terms and privacy sheets. The signed build and StoreKit Sandbox are required for final integration verification.

## Entry

- Page entry: `src/features/profile/ProfilePage.tsx`

## Public Interface

- Routes include `/profile`, `/profile/memory`, `/profile/routine` and `/upgrade`.
- Main user flows:
  - User identity: avatar upload (resized to 160px), display name editing
  - AI companion selection: 4 personas (`van`, `agnes`, `zep`, `momo`) with free/PLUS tiers
  - AI annotation sensitivity: 3-level drop-rate selector (low/medium/high)
  - Daily goal toggle: enable/disable daily goal popup in `/growth`
  - Routine settings panel (free): edit wake/sleep/meal-time inputs (`user_profiles.profile.manual`)
  - AI personal memory (Plus-only): enable/disable long-term memory pipeline (`user_profiles.long_term_profile_enabled`) and edit memory free text (`user_profiles.profile.manual.freeText`)
  - The current profile links to memory via `UserProfileSection`. The standalone `UserProfileInsightsCard` is absent from the profile tree.
  - Plant direction customization: 5-slot mapping of activity categories to plant root positions
  - The Free card opens `/upgrade`. On iOS, Settings offers restore and Apple subscription management even for Plus users. Deletion also links to management.
  - Account controls: help, privacy, AI data/consent status and withdrawal, about, logout, Web-only telemetry link for administrators (#/telemetry). The iOS build excludes the dashboards and keeps the original feedback and reporting paths
  - Account deletion: explicit confirmation; Apple-linked iOS accounts reauthorize natively before server-side Apple revoke and fail-closed data deletion
  - Password change verifies the existing email-password credential before updating to the new password; password setup for accounts without an email identity keeps the existing set-password flow.

## Component Hierarchy

```
ProfilePage
├── UserInfoCard (avatar, name, streak, stats)
├── AIModeSection (companion toggle + selection)
│   └── AIAnnotationDropRate (embedded)
├── MembershipCard (Free only)
├── DailyGoalToggle
├── RoutineSettingsPanel (wake/sleep/meal editor)
├── UserProfileSection (locked for Free)
│   └── /profile/memory → UserProfilePanel
├── LanguageSwitcher
└── SettingsList (account actions)
    ├── DirectionSettingsPanel
    └── AIConsentSettingsPanel (AIConsentGate is app-wide)

UpgradePage
├── Plan switcher (monthly / annual)
├── MembershipPurchaseModal (provider prices, renewal, restore, privacy, terms)
└── Payment CTA (build-time `@payment` adapter, explicit iOS restore action)
```

## Shared UI Semantics

- The Profile root renders its title inside the shared frosted `src/components/layout/Header.tsx` shell.
- Feedback issue type and Root Direction use `src/components/AppSelectMenu.tsx`; Root Direction keeps its language-specific field widths, duplicate validation, position values, telemetry, and save behavior.
- The separate Upgrade/payment presentation remains outside the shared modal migration.

## Upstream Dependencies

- Stores:
  - `src/store/useAuthStore.ts` (user, preferences, isPlus, updatePreferences, updateAvatar, signOut)
  - `src/store/useChatStore.ts` (messages for daily activity count)
  - `src/store/useGrowthStore.ts` (bottles for completed goals count)
  - `src/store/usePlantStore.ts` (directionOrder, setDirectionOrder)
- Helpers:
  - `src/lib/imageUtils.ts` (resizeImageToDataUrl)
  - `src/constants/aiCompanion.ts` (ai_CompanionVisuals: avatar URLs, names, free/paid flags)
- API: `src/api/supabase.ts` (auth.updateUser for display name, auth.getUser for refresh)

## Key Business Logic

- The feedback form supports email-free submissions linked to the active account. The staff dashboard reads through an authenticated server endpoint. Upgrade the client and endpoint before restricting direct table access. See [API guide](../../../api/README.md).

- **AI personas**: van (free), agnes/zep/momo (PLUS); selection stored in `preferences.aiMode`
- **Annotation drop-rate**: controls AI extraction aggressiveness; medium/high gated behind PLUS
- **Routine settings**: wake/sleep/meal-time fields are editable for all users and persisted in `manual`
- **AI personal memory**: Plus-only; `isPlus && longTermProfileEnabled` controls whether profile snapshot is injected into annotation/suggestion prompt chain and whether weekly extraction runs
- **Life goal sync**: `manual.lifeGoal` is shared with Growth-side life goal panel (two-way sync via `useAuthStore.updateUserProfile()`)
- **Weekly streak**: calculated from `user_login_days` plus activity fallback for older accounts
- **Account lifecycle**: login never triggers deletion. Explicit deletion verifies the active account. Membership uses server app_metadata and expiry. See [membership](../../../docs/MEMBERSHIP_SPEC.md).
- **Privacy**: AI consent v2 and device-local, per-account input metrics are independent. Metrics default to off. Profile photos are loaded as private objects.
- **Feedback**: email is optional. The AI report form opened from a comment or diary includes the record reference and user-entered details. The submitted account ID is still linked.
- **AI consent**: the current status/version/timestamps live in `user_account_state`. The first gate is separate from sign-in/Terms, is not preselected, allows continued non-AI use, and the settings panel can withdraw consent at any time.
- **Direction settings**: maps 5 `PlantCategoryKey` values (work_study, exercise, social, entertainment, life) to plant root positions; saved via `usePlantStore.setDirectionOrder()` with local-first restore, and emits telemetry for open/change/reset/save outcomes
- **Privacy disclosure**: ZH/EN/IT policy keys and server routes use DeepSeek only. Verify production routing, retention and withdrawal behavior against [B-09](../../../docs/SEEDAY_B_CODE_AUDIT.md).

## Downstream Impact

- AI mode preference affects annotation prompts (`/api/annotation`), diary prompts (`/api/diary`), and plant diary prompts inside `/api/plant-generate`
- Daily goal toggle controls popup visibility in `/growth` GrowthPage
- Direction settings affect plant root rendering in `/report` PlantRootSection
- Avatar and display name changes reflect across all features via `useAuthStore.user`

## Related Docs

- `LLM.md`
- `docs/PROJECT_MAP.md`
- `docs/CURRENT_TASK.md`

## Shared Button Surface

- Profile controls with a visible rounded or circular shell opt into `.app-glass-button` or the shared inline base across main, secondary, membership, and dialog surfaces.
- Unframed rows, avatar/image triggers, text actions, and bare icons are excluded; Profile colors, radii, dimensions, toggles, and semantic states remain authoritative.

Manual Save actions use the shared two-second SaveNotice after an accepted edit. Local-first edits can still be awaiting cloud sync. Automatic saves stay silent.
