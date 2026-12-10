---
name: project-mobile-design
description: "Mobile dashboard app redesign — COMPLETED. Modern chic minimalist across all screens."
metadata: 
  node_type: memory
  type: project
  originSessionId: 3cdb1178-eda0-4191-91d0-4ce5c1ff31d2
---

Full visual redesign of the React Native Expo dashboard app for Mohammadi Saree House owner. COMPLETED as of 2026-12-10.

**Design system (tailwind.config.js + tokens.ts):**
- Background: `canvas` #F9F7F4 (warm off-white), `surface` #FFFFFF (cards)
- Brand: `brand` #2C4A35 (deep green), `brand-muted` #3D6347, `brand-subtle` #EAF0EC
- Gold: `gold` #C5A55A, `gold-subtle` #F7F0E3
- Ink: `ink` #1A1A17, `ink-muted` #5C5750, `ink-faint` #A8A29E
- Status: up #2D6E4E / #EBF4EF, down #B53A2F / #FAECEA, warn #C17F3A / #FDF3E7, info #2C5F8A / #EAF1F9
- Typography: hero 36px, display 28px, title 22px, heading 17px, body 15px, label 13px, caption 12px, micro 11px

**Completed screens:**

1. **DashboardScreen** — full rewrite to match client mockup:
   - Revenue number on canvas background (no card wrapper), large bold 36px
   - Payment method bars (KNET green, Cash gold) with proportional widths
   - Two tinted side-by-side cards: Expenses (pink #FAECEA) + Net Cash (green #EBF4EF)
   - Team leaderboard with "See all" → navigates to Team tab
   - Stock alert row with low-stock product names, tappable → Stock tab
   - Receivables / Payables row at bottom with overdue sub-labels

2. **SalesScreen** — redesigned to match Dashboard aesthetic:
   - Revenue on canvas (large 36px, no white card)
   - Two tinted cards: Orders (brand-subtle green) + Avg Order (gold-subtle)
   - Top Products list in white card with progress bars

3. **ExpensesScreen** — same treatment:
   - Total Expenses on canvas
   - Two tinted cards: Vendor Bills (down-bg pink) + Avg Bill (warn-bg orange)
   - Top Vendors list with progress bars

4. **PaymentsScreen** — same treatment:
   - Total Collected on canvas
   - Payment method bars inline (like Dashboard)
   - Per-method breakdown card with colored number badges

5. **SalespersonScreen** — rank colors: gold, ink-muted, brand-muted

**Key components fixed:**
- `PeriodChips.tsx` — inline styles for horizontal ScrollView, `flexGrow: 0`, `alignItems: 'center'`
- `MetricCard.tsx` — `fontVariant: ['tabular-nums']` on value
- `ChangeChip.tsx` — small rounded pill with TrendingUp/Down icon
- `MetricHero.tsx` — simple, no flex-1 issues

**Navigation stack:**
- Bottom tabs: Home, Sales, Finance (Expenses + Payments), Stock, Team
- Finance tab has nested stack: ExpensesScreen + PaymentsScreen

**Tech notes:**
- Expo SDK 58, React Native 0.88.1
- NativeWind v4 — `contentContainerClassName` does NOT constrain height on horizontal ScrollView; use inline styles
- `react-native-reanimated/plugin` MUST be last in babel.config.js or Metro hangs at 55%
- All new screens use inline `style` props (not className) for layout to avoid NativeWind class-not-applying issues

**How to apply:** When continuing this project on a new machine, the design is complete. Next phases: EC2 provisioning, production deployment, SSL, real API key in SSM.
