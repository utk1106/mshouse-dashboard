# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 17:43 UTC

## Latest Claude response

# Frontend design and product scope: detailed report

**Status, 2026-12-29: the frontend design is complete and waiting for owner approval.** This covers all work since the production discovery handoff. No application code was changed, nothing was built, committed or deployed, and Odoo wasn't contacted in this period.

## 1. Summary

1. A dedicated agent now owns UI/UX, so design runs ahead of the backend.
2. The product PDF arrived and was read in full. It settled several open questions.
3. The owner confirmed that adding money in and out is a firm **release 2** feature. It won't be tested for now, to protect the real database.
4. The full design was produced, revised to match the PDF, reviewed and corrected.

## 2. Product scope

| Topic | Position |
|---|---|
| Release 1 | Strictly read-only on Odoo |
| Release 2 | Money in and out, Company/Personal/custom accounts, app khata entries, receipts, edit history |
| Mode | The PDF's "Hybrid" use: Odoo for sales and stock, plus the app's own entries |
| Out unless approved | Standalone mode, manual products and stock, other POS systems, CSV/Excel import |

**What the PDF settled**
- Manual entries are managed by the app. Imported records stay traceable to Odoo.
- The two must be clearly distinguished, to avoid double counting.
- Cash movement must be kept separate from accounting profit.
- Every entry shows who created it. Roles and an audit history are required.
- KWD with three decimals, Kuwait time, and English and Arabic with right-to-left support.

**Where the PDF differs from the current plan**

| PDF | Current plan |
|---|---|
| Manual expenses are kept in the app | The owner mentioned creating expenses in Odoo later. Decision needed |
| Responsive web first, phone apps planned | An Expo phone app exists. Phone first is suggested, with web from the same code later |
| Imported records are stored in the app's database | Odoo is read live. The design works with either |

## 3. Frontend before this work

- Expo and React Native, with 12 screens, 13 reusable components and five tabs. The look was consistent and worth keeping.
- **Missing:** accounts, money entries, creator attribution, khata history and statements, PDFs, Arabic, and tablet or desktop layouts.
- **Main problems found by reading the code:**
  - "Net Cash" shows sales minus vendor bills, not cash.
  - Changing period can leave old figures under the new dates.
  - One failed request hides the whole dashboard.
  - A missing field can crash a screen.
  - Faint grey (2.4:1) and gold (2.4:1) text fall below the 4.5:1 contrast minimum.

## 4. The design

**Direction:** "a clear daily account book". The warm off-white, white cards and deep green stay. Pale text colours are darkened, and one font family, IBM Plex Sans Arabic, serves both languages.

| Tab | Contents |
|---|---|
| Home | Sales, Cash/KNET, money in and out, costs, top salespeople, unpaid vendor bills, khata, stock |
| Sales | Summary, products, salespeople |
| Money | Cash & KNET and expenses. Release 2 adds accounts and entries |
| Khata | Customers and suppliers, history, statement PDF |
| Stock | Products, availability, low and out of stock |

**Rules built into the design**
- Every record shows "Odoo" with its reference, or "Added in app" with who and when.
- Combined totals always show From Odoo, Added in app and Together.
- No figure is called profit. "Net Cash" is replaced by "In minus out".
- A failed read never shows as zero. Old figures stay visible with their time.
- Personal money stays out of business totals.
- Release 2 entries can be edited or voided with a reason, but never deleted.
- An Odoo khata's running balance stays Odoo-only, so it still matches Odoo.

## 5. Backend changes the design needs

The design handoff lists 16 contract requests. The most important:

1. **A vendor bills endpoint** with totals and paid, part-paid, unpaid and overdue status. The current API plan has none.
2. More dashboard data: received by method, top salespeople and sales change.
3. A defined response for a section that couldn't load.
4. Daily figures for sales and money.
5. Khata entry type, due date and overdue flag.
6. Source and Odoo reference on every record.
7. Release 2: accounts, entries, receipts and history, stored in the app's database.

## 6. Checks

| Check | Result |
|---|---|
| Preview viewed by the coordinator in English and Arabic | Most phone screens viewed; layout and right-to-left look correct |
| Six new text and border colours re-measured | All match the design's stated contrast |
| Preview makes no outside requests | Confirmed |
| Automated layout check | Passed, as reported by the design agent |

**Three mistakes were found and sent back**
- Mixed Arabic and Western digits: fixed and confirmed.
- Statement PDF without its opening balance: the written specification now requires it. The preview fix is reported by the agent.
- Sample sales figures that didn't match the selected period: fix reported by the agent, not fully re-checked.

**Not tested:** the real app, real phones, screen readers, PDF output and web output. No backend or mobile tests were run, because no code changed. The Arabic wording is a draft and needs a native speaker.

## 7. Files

| File | Change |
|---|---|
| `project/design/BRIEF.md` | New: brief for the design agent, updated after the PDF arrived |
| `project/design/DESIGN_DIRECTION.md`, `DESIGN_SYSTEM.md`, `SCREENS.md`, `COMPONENTS.md`, `HANDOFF.md` | New: the design deliverables |
| `project/design/prototype.html` | New: preview with sample data and an English/Arabic switch |
| `business_management_app_overview.pdf` | Added by the owner |

These files are on the development computer and aren't included in this handoff. They are uncommitted, as is the earlier Milestone 1 backend work.

## 8. Decisions needed from the owner

1. Approval of the look and the five tabs.
2. Where money in and out is saved. **Suggested: the app's own database only,** so it never writes to Odoo and can be tested safely. These entries wouldn't appear in Odoo's accounting reports.
3. Roles, and whether each person signs in or staff pick a name on a shared phone.
4. Who can see Personal accounts. The design assumes only the owner.
5. Whether the business week starts on Sunday or Monday. The app uses Monday today.
6. Whether COD money counts as received at the time of sale.
7. Where rent, salaries and other running costs are recorded today.

## 9. Risks

- The Odoo account in use has manager rights, and the app's Odoo client still accepts any method. **A strict read-only limit is needed before the app uses real data.**
- Release 2 testing needs a separate database with sample data.
- Running costs may look empty in release 1, because none were found in Odoo so far.

## 10. Next steps

1. The owner reviews the preview and answers the decisions above.
2. After approval, add the read-only limit to the Odoo client.
3. Agree the API additions with the design agent.
4. Build the shared components and the new Home screen, then one tab at a time.
5. After the shop closes, run the remaining 7-day record counts in Odoo. They are read-only, about 13 small requests.
6. Keep release 2 designed but unbuilt until the owner approves it.

*Publishing note: this report is pushed after this response ends, so delivery can't be confirmed here.*
