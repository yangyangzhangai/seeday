# Profile Module

2026-12-16 · Avatar and profile updates check their originating login. Opt-out clears pending and delivered local reminders and invalidates the opaque token used for notification actions. Recovery handles each supported StoreKit transaction in a pending batch. Expired plan metadata alone cannot grant Plus.

2026-12-16. Both Free and Pro accounts see the membership feature grid. Pro shows all benefits as active and hides the upgrade action. AI consent is offered automatically only after loading the current account, for an unknown decision or an outdated grant. A decline or withdrawal stays off until the user opts in from the AI data settings. Both avatar controls use the shared iOS image picker.

2026-12-04: Profile routes paid upgrades through the disclosed paywall. On iOS the paywall fetches localized StoreKit product prices, exposes the existing Restore Purchase action and opens the existing terms and privacy sheets. The signed build and StoreKit Sandbox are required for final integration verification.

## Entry

- Page entry: `src/features/profile/ProfilePage.tsx`

## Public Interface

- Route: `/profile`, `/upgrade`
- Main user flows:
  - User identity: avatar upload (resized to 160px), display name editing
  - AI companion selection: 4 personas (`van`, `agnes`, `zep`, `momo`) with free/PLUS tiers
  - AI annotation sensitivity: 3-level drop-rate selector (low/medium/high)
  - Daily goal toggle: enable/disable daily goal popup in `/growth`
  - Routine settings panel (free): edit wake/sleep/meal-time inputs (`user_profiles.profile.manual`)
  - AI personal memory (Plus-only): enable/disable long-term memory pipeline (`user_profiles.long_term_profile_enabled`) and edit memory free text (`user_profiles.profile.manual.freeText`)
  - User profile snapshot card: show meal-time hints, upcoming anniversaries, and latest recall moment from `buildUserProfileSnapshot(...)`
  - Plant direction customization: 5-slot mapping of activity categories to plant root positions
  - Membership display: FREE/PLUS tier feature matrix with upgrade CTA
  - Account controls: help, privacy, AI data/consent status and withdrawal, about, logout, admin-only telemetry link
  - Account deletion: explicit confirmation; Apple-linked iOS accounts reauthorize natively before server-side Apple revoke and fail-closed data deletion
  - Password change verifies the existing email-password credential before updating to the new password; password setup for accounts without an email identity keeps the existing set-password flow.

## Component Hierarchy

```
ProfilePage
├── UserInfoCard (avatar, name, streak, stats)
├── AIModeSection (companion toggle + selection)
├── AIAnnotationDropRate (sensitivity control)
├── DailyGoalToggle
├── RoutineSettingsPanel (wake/sleep/meal editor)
├── LongTermProfileToggle (Plus-only)
├── UserProfilePanel (AI memory freeText editor, Plus-only)
├── UserProfileInsightsCard (snapshot overview)
├── MembershipCard (tier display)
├── DirectionSettingsPanel (plant root mapping)
├── AIConsentGate / AIConsentSettingsPanel (explicit consent + withdrawal; dev-only `preview=ui` hides the gate without granting consent)
└── SettingsList (account actions)

UpgradePage
├── Plan switcher (monthly / annual)
├── Feature list (reuses MembershipCard feature keys)
└── Payment CTA (build-time `@payment` adapter)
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

- **AI personas**: van (free), agnes/zep/momo (PLUS); selection stored in `preferences.aiMode`
- **Annotation drop-rate**: controls AI extraction aggressiveness; medium/high gated behind PLUS
- **Routine settings**: wake/sleep/meal-time fields are editable for all users and persisted in `manual`
- **AI personal memory**: Plus-only; `isPlus && longTermProfileEnabled` controls whether profile snapshot is injected into annotation/suggestion prompt chain and whether weekly extraction runs
- **Life goal sync**: `manual.lifeGoal` is shared with Growth-side life goal panel (two-way sync via `useAuthStore.updateUserProfile()`)
- **Weekly streak**: calculated from `user_login_days` plus activity fallback for older accounts
- **Account lifecycle state**: onboarding progress/completion, normalized FREE/PLUS snapshot, and future deletion intent are being centralized in `user_account_state`; profile surfaces should continue to treat `user_profiles` as memory/routine storage, not as the source of truth for onboarding status
- **AI consent**: the current status/version/timestamps live in `user_account_state`. The first gate is separate from sign-in/Terms, is not preselected, allows continued non-AI use, and the settings panel can withdraw consent at any time.
- **Direction settings**: maps 5 `PlantCategoryKey` values (work_study, exercise, social, entertainment, life) to plant root positions; saved via `usePlantStore.setDirectionOrder()` with local-first restore, and emits telemetry for open/change/reset/save outcomes
- **Privacy disclosure**: ZH/EN/IT policy keys list DeepSeek, OpenAI, and Google Gemini with current routing, the verified Supabase/OpenAI/Gemini settings, explicit AI consent/withdrawal, and fail-closed account deletion wording while retaining a qualified DeepSeek evidence boundary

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
