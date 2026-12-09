# TC Generator: Design Doc

> Status: decisions D1–D29 approved (see §6). Saved certificates built (§4c); schema changes go through Supabase CLI migrations (§4b).

## 1. Goal

Let a school generate print-ready Transfer / School Leaving Certificates (A4):
- **Single**: fill a form, see a live preview, download as PDF / DOCX / PNG.
- **Bulk**: upload an Excel sheet (one row per student) and get one TC per row.

Client-side app. School profiles and logos live in Supabase, per signed-in account (§4b). Form data stays in the browser.

## 2. Stack

Next.js 16 (App Router), React 19.3, Tailwind v4, TypeScript.
Export: `@react-pdf/renderer` 4.9.2 (PDF), `docx` (editable Word), `html-to-image` (PNG), all loaded on demand when Download is clicked.

## 3. Structure

| Path | Role |
| :--- | :--- |
| `app/page.tsx` | Landing page |
| `app/generate/page.tsx` | Dashboard: Generate tabs (School Profile / Student / Template) beside a shared live preview + Download; Account → Settings |
| `components/analytics.tsx` | Vercel Analytics page views; strips the URL hash and all non-`utm_*` query params (auth tokens) and generalises `/c/<token>`, `/v/<id>` before sending |
| `components/certificate-viewer.tsx` | Preview fitted to its column under a sticky bar (title, actions, format toggle, Download); live preview, saved certificates and the share page |
| `components/saved-certificates.tsx` | Saved Certificates list: open, share link (create / copy / new / stop), verification page, Copy to form, delete |
| `lib/certificates.ts` | Snapshot save/load/delete, content-addressed image copies, share RPCs, public lookups, verification QR |
| `app/c/[token]/page.tsx` | Public share page: full certificate with download while the link is active |
| `app/v/[id]/page.tsx` | Public verification page (QR target): key facts and fingerprint |
| `components/fit-width.tsx` | Scales fixed-width content (the A4 preview) to its container's width, never above actual size |
| `components/app-shell.tsx` | Dashboard frame: left sidebar (app name, school switcher, grouped navigation; a top bar on small screens) and the active section |
| `components/brand.tsx` | The "TC Generator" wordmark on every page (sidebar, login bar, share and verification pages): links to the landing page, or to the dashboard when signed in (in the dashboard it also returns to the first tab). The login page's top bar adds "← Home" |
| `components/ui/password-fields.tsx` | New password + strength meter + confirmation (sign-up, set new password, change password) |
| `components/account-settings.tsx` | Account → Settings: signed-in email, sign out, change password, delete account |
| `components/ui/input-group.tsx`, `select-group.tsx` | Reusable form controls |
| `components/ui/select-with-other.tsx` | Select plus an "Other …" text box (Board, Caste Category, Medium, Recognition Status) |
| `components/ui/image-upload.tsx` | Upload / Change / Remove with thumbnail (school logo, student photo) |
| `components/template-picker.tsx` | Template preview cards (live miniatures), shown in the Template tab |
| `components/suggest-format.tsx` | "Suggest a TC Format" dialog (file + note → Supabase) |
| `lib/templates/model.ts` | Layout model (`TCLayout`, `Para`, `Col`, `Img`, `Run`), `FONTS`, `PAGE`, shared `metrics()` / `segments()` |
| `lib/templates/index.ts` | Template registry (`TEMPLATES`, `DEFAULT_TEMPLATE`, `templateOf()`) |
| `lib/templates/slc.ts` | School Leaving Certificate (Classic), from `sample/2026_04_04_5_Deepanshu.docx` |
| `lib/templates/cbse.ts` | CBSE Numbered (Style 1 = `sample3.jpg`, Style 2 = `sample4.jpg`), sharing one item builder |
| `lib/templates/primary.ts` | Primary with Photo & Receipt, from `sample2.webp` |
| `lib/fields.ts` | Form field definitions (`FIELDS`); each template lists the keys it prints |
| `public/fonts/` | Frank Ruhl Libre (FrankRuehl), Caladea (Cambria), Carlito (Calibri, 4 styles), all OFL, with licence files |
| `components/tc-page.tsx` | HTML renderer of a `TCLayout`, front or back side (live preview, PNG source) |
| `lib/export/index.ts` | `downloadTC(format, layouts, nodes, name)`: image prep (`containPng`, photo frames), dispatch, file save |
| `lib/export/pdf.tsx`, `docx.ts` | PDF / DOCX renderers of `TCLayout[]` (one page/section per layout) |
| `lib/types.ts` | `TCData = { school, meta, student }` |
| `lib/defaults.ts` | Empty `TCData` factory |
| `lib/storage.ts` | localStorage: saved schools (multi-tenant), form data |
| `lib/validation.ts` | `validateTC(data) → ValidationError[]` |
| `lib/acknowledgement.ts` | Builds the "Certified that…" paragraph |
| `lib/date-utils.ts` | `dd-mm-yyyy` formatting, date → words |

## 4. Certificate Template (base: `local_docs/sample/*.docx`)

The sample is a J.R. Convent School *School Leaving Certificate*: A4 portrait, margins ~7.5 mm top / 12.7 mm sides. Labels are in Times New Roman 14pt; filled values are in Courier New and underlined.

| Block | Sample content | Source in `TCData` |
| :--- | :--- | :--- |
| Logo (top-left, 34 mm) | school crest | `school.schoolLogoUrl` |
| Watermark (centre, 102 mm, faded) | same crest | `school.schoolLogoUrl` |
| School name (40pt bold) | J.R. CONVENT SCHOOL | `school.schoolName` |
| Subtitle | . English Medium (RECOGNISED) . | `school.schoolSubtitle` |
| Address (2 lines) + rule | Budh Bazar Road… | `school.schoolAddress` |
| Title | SCHOOL LEAVING CERTIFICATE / (To be filled in Block letters) | fixed |
| Class / Date of Issue | IInd / 05-05-2026 | `student.classAtLeaving` / `meta.dateOfIssue` |
| Admission no. / Session | 00619 / 2025 - 2026 | `meta.admissionNumber` / `student.session` |
| PEN | 22917913418 | `student.pen` **(new field)** |
| Name, Mother's, Father's | VIRAT PAL… | `studentName`, `motherName`, `fatherName` |
| Date of Birth + in words | 01 / 09 / 2017, First September, Two Thousand Seventeen | `dateOfBirth` (+ `dateOfBirthInWords` override) |
| Address | H. NO. 133/6… | `student.residentialAddress` |
| Religion/Community / Nationality | OBC / Indian | `casteCategory` / `nationality` |
| Date of Admission / Leaving | 01-04-2024 / 31-03-2026 | `dateOfFirstAdmission` / `dateOfLeaving` |
| Acknowledgement | Certified that … S/o Shri. … | `generateAcknowledgement()` |
| Footer | "Certified that the above information is true…", Prepared by / Issued by / Dated / Signature-Stamp of Principal | fixed (blank lines) |

### Template architecture (D1: modular)

```
TCData ──template.build()──▶ TCLayout ──▶ TCPage (HTML: preview, PNG)
                                       ├─▶ toPdf  (@react-pdf/renderer)
                                       └─▶ toDocx (docx, editable)
```

- A **template** is one file in `lib/templates/` that maps `TCData` to a `TCLayout`, and lists the form `fields` it prints. To add or remove one, register it in `TEMPLATES`.
- **`TCLayout`** has:
  - margins
  - base text style (font, size, line multiple, space after)
  - the value style (font, bold)
  - positioned images (logo, photo; an empty photo becomes a labelled frame)
  - watermark settings
  - `body`, a list of Word-like **paragraphs**. Headers are paragraphs too, so each template defines its own header.
- **A paragraph (`Para`)** has:
  - `runs`: plain strings are labels/prose; `{ value }` is filled-in data in the layout's value font
  - typography: `size`, `font`, `bold`, `italic`, `underline`, `band` (white on black: box or pill)
  - spacing: `line` (multiple of 1.2 × size) or an exact `height`, plus `before` / `after`
  - indentation: `left`, first-line `indent`, `num` (hanging number)
  - `align`, and `rule` (solid/dashed line under it)
  - `cols`: further columns starting `at` mm, each left/center/right-aligned within its box up to the next column
  - `leader`: a dotted line from the end of a segment's text to the end of its box
- **Renderers** share `metrics()` (resolved size, font, line height, spacing) and `segments()` (column boxes), so all three outputs agree:
  - **HTML:** flex boxes. The leader is a dotted border at the text baseline. Value spans use `line-height: 1` so mixed fonts don't grow a line.
  - **PDF:** the same flex structure in react-pdf. An exact-height line shorter than its font, with no columns, is positioned absolutely.
  - **DOCX:** columns become Word tab stops (left/center/right; leaders are native dot leaders). Numbers use hanging indents. Line heights are exact. Pictures float behind the text.
- **Fonts (`FONTS`):** text (Times), value (Courier), name (FrankRuehl), serif (Cambria), sans (Calibri). Each lists its CSS stack, PDF family and Word name.
- **Multi-page output:** all renderers accept many layouts and produce one combined file (D7). Each layout can add a back page (watermark only).
- DOCX → PDF conversion isn't possible client-side, so PDF is rendered natively.

### Templates (D18)

| Id | Name | Based on | Notes |
| :- | :--- | :--- | :--- |
| `slc` | School Leaving Certificate (Classic) | `2026_04_04_5_Deepanshu.docx` | Times + Courier values; measured against Word (below) |
| `cbseStyle1` | CBSE Numbered (Style 1) | `sample3.jpg` | Society line, Cambria name, small crest, contact lines, affiliation bar, Ref. No/Dated, bold-italic underlined title, 23 items, 3 signature columns |
| `cbseStyle2` | CBSE Numbered (Style 2) | `sample4.jpg` | Affiliation in the corner, large crest beside a bold name, "(Affiliated to …)" / "(Under …)", title in a black pill, SRN, 22 items (no mother), 4 signature columns |
| `primary` | Primary with Photo & Receipt | `sample2.webp` | Centred crest, UDISE code, label/value rows with leaders, photo box, reason + transfer date, dashed cut line, tear-off acknowledgement |

- **Naming:** templates are named by style, not by the sample schools.
- **Shared CBSE builder:** the two CBSE styles share one item builder, so both get the same answers:
  - SC/ST → "Yes (SC/ST)" / "No"
  - Father's/Guardian's name uses the father's name, falling back to the guardian's
  - subjects come from a comma-separated list
  - class and promoted-to class each have an "in words" field
  - promotion is Yes/No
- **Body fonts:** Carlito (Calibri) with bold values for the CBSE and primary templates; Times with Courier values for Classic.
- **Block letters (D5)** apply in every template.
- **New school fields:** `society` (managing society/trust; Style 1 top line, Style 2 "(Under …)", Primary header) and `website`. The UDISE code uses `schoolCode`.
- **New student/meta fields:** `srn`, `studentCode`, `district`, `lastClassPassed`, `photo`, `classAtLeavingInWords`, `lastExamResult`, `failedInClass`, `subjects`, `promotedToClass(InWords)`, `duesPaidUpto`, `feeConcession`, `meta.refNumber`.
- **Not reproduced:** the sample schools' own branding, i.e. the state logos and the "EDUCATION FIRST" watermark in sample 2.

### Template selection and form (D19)
- **Dashboard layout (D24, replaces D23; D22 popup before it):** `/generate` is a dashboard with a permanent left sidebar, like the Cloudflare dashboard (`components/app-shell.tsx`). On small screens the sidebar becomes a top bar with horizontal tabs (group headings hidden).
  - **Sidebar:** the app name, the active-school switcher with "+ New School", then grouped tabs:
    - **GENERATE:** **School Profile**, **Student**, **Template**
    - **ACCOUNT:** **Settings**
  - **Generate tabs:** the active tab's content on the left, and on the right the live preview shared by all three, under a sticky bar with "Template: <name>", the format toggle and Download. Every edit (school details, student fields, template choice) shows in the preview immediately.
    - **School Profile:** the school form and Save.
    - **Student:** Session, the student form, Clear Data.
    - **Template:** the preview cards and "Set as default for <school>".
  - **Settings:** full width, no preview (see 4b).
  - **Start tab:** Student, or School Profile when no school is saved yet. Student and Template are disabled until the first school exists.
  - **Tabs are page state, not routes,** so the unsaved student form survives switching tabs. Routes would need the form state lifted into a shared layout.
  - **Preview size:** `FitWidth` scales the A4 page to the preview panel's width (measured with ResizeObserver, capped at 100%). It uses `transform: scale()`, not CSS `zoom`: iOS Safari's zoom shrinks boxes but keeps text full size, so text overlaps. The template-card miniatures use a fixed transform for the same reason. Exports are unaffected: PDF/DOCX are rebuilt from the layout, and PNG captures the page at its full A4 size.
- **Mobile (D25), below the `lg` breakpoint:**
  - **Header:** the sidebar becomes a top bar: the title, the school switcher and "+ New School" on one row, and the tabs scrolling sideways (group headings hidden).
  - **One view at a time:** a sticky bottom bar with a **Form | Preview** toggle and Download. Download switches to Preview first (`flushSync`), so PNG captures a visible page and you see what you download.
- **School default:** each school stores a `templateId` (Supabase `template_id`, default `slc`). It's set from the Template tab with "Set as default for <school>", which saves only that.
- **Switching:** the cards (`components/template-picker.tsx`) switch the template for the current certificate. Each card is a live miniature drawn by `TCPage` scaled down with the current data, refreshed via `useDeferredValue`. A final dashed card opens "Suggest your TC format". Changing the school resets the choice to that school's default.
- **Form:** generated from `FIELDS` in the order the template lists them, so only the inputs the template prints are shown:
  - number fields now store numbers (fixes the old string bug)
  - yes/no fields are selects
  - Caste Category keeps its "Other" box
  - the photo uses `ImageUpload`
- **Student photo (D20):** optional, uploaded per certificate and kept in the browser with the form data. It's redrawn to the frame's aspect ratio. Without a photo, the primary template prints an "Affix Photo" box.

### Matching the sample
- **Metrics:** `PAGE` metrics come from Word's own measurements of the sample (paragraph positions via COM). One single-spaced 14pt line is 16.8 pt. The header uses exact line heights (36.6 / 18.7 / 19.3 pt). Tab stops are at 125, 90 and 60 mm; "(in words)" is indented 22.5 mm.
- **Logo:** 34 mm, top-left, at (8.94, 5.75) mm. The header text is centred in the area to its right, starting 33.4 mm from the margin. That block is at least 34 mm tall, so the rule always sits below the logo.
- **Header logo toggle (D16):** a per-school `showHeaderLogo` setting (default on; `show_header_logo` column). It's independent of the watermark and back-page settings, so one uploaded logo can appear in the header, the watermark, both, or neither.
- **No header logo:** the header lines are centred across the full width (DOCX does this naturally, since there's no wrapped image).
- **Logo upload:** the school profile uses `ImageUpload` (it replaces the old "Logo URL" text field). Uploads are redrawn by `containPng` as a 600 px square PNG data URL (about 200 KB) and stored with the school. No cross-site (CORS) issues on export.
- **Watermark:** 101.6 mm, centred on the margin box, greyscale at 22% opacity (Word's washout in the sample).
- **Measured accuracy against the sample:** DOCX in Word is within 0.4 mm on every line. PDF is exact in the header and drifts to at most about 1.2 mm by the signature line.
  - Re-measured after the layout-model rewrite: within 0.1 mm of these numbers.
  - A rule's border (`PAGE.rule`, 0.75 pt) is subtracted from the space after it, so it doesn't push later lines down.
  - The classic header is now paragraphs with left indent 33.4 mm when the logo shows. The rule gets `before` space so it clears the 34 mm logo; the number of address lines is estimated at about 62 characters per line.
- **Fonts (D12):**
  - DOCX names the sample's fonts (FrankRuehl, Cambria, Times New Roman, Courier New).
  - PDF embeds Frank Ruhl Libre, Caladea and Carlito, with built-in Times/Courier.
  - The HTML preview prefers the installed Windows fonts and falls back to the bundled ones.
- **react-pdf quirks handled in `pdf.tsx`:**
  - A unitless `lineHeight` multiplies the element's own `fontSize` (default 18), so every text element sets `fontSize`.
  - A line taller than its box is dropped, so exact-height lines shorter than their font (like the classic school name) are positioned absolutely.
  - Hyphenation is disabled.
- **Images:** for PDF/DOCX, each picture is redrawn on a canvas as a PNG of its box's aspect ratio (`containPng`). Empty photo frames are drawn as a labelled box (`framePng`). The watermark is a faded greyscale copy.

### Rules applied by the SLC template
- **D2 acknowledgement:** the session ends 31 March of its 2nd year.
  - Leaving on or after that date: "has studied in this school from A to B." + "He passed/failed in Class X in the year Y."
  - Leaving mid-session: "was studying in Class X of this school from A to B."
  - "He has paid all dues/sums" appears only if `allDuesPaid`.
  - Names, dates, class and year in the acknowledgement are values (Courier), as in the sample.
  - **D17:** the acknowledgement is one justified paragraph with no indent, spanning the full width (the sample used two indented paragraphs). Missing values print as `____` in Times New Roman, whose underscore is thinner than Courier's. In DOCX, hyphens inside values are Word non-breaking hyphens, so dates never wrap mid-way.
- **D3:** class is printed as typed.
- **D4:** DOB in words has a comma: "First September, Two Thousand Seventeen".
- **D5:** names and the address are uppercased.
- **D8:** front watermark is a per-school toggle (`showWatermark`).
- **D9:** the title is a per-school `certificateTitle`, default "SCHOOL LEAVING CERTIFICATE", uppercased.
- **D10:** label "Religion/Community", value = caste category.
- **D13:** band "{Medium} Medium ({STATUS})" from the per-school dropdowns Medium (English / Hindi / Other) and Recognition Status (Recognised / Affiliated / Other), each with an "Other" text box. Printed white on black in a squircle (`band: "squircle"`): rounded and padded in the preview and PDF, a black highlight padded with no-break spaces in DOCX (Word can't round a highlight). The old "." padding is gone. "Heading Subtitle" stays as an optional extra line.
- **Header fitting:** the template measures header text with `lib/templates/metrics.ts` and emits explicit lines, so the preview, PDF and DOCX break in the same places.
  - Width tables (ASCII advance widths) take the wider of each preview/Word font and its PDF lookalike per character: Cambria vs Caladea (Cambria's digits are wider), FrankRuehl vs Frank Ruhl Libre.
  - **School name:** shrinks from 40 pt to fit one line beside the logo; below 28 pt it wraps (balanced), with taller lines so descenders clear the band.
  - **Address:** one field. If too wide, it splits into two balanced lines, preferring a break after a comma; longer text wraps greedily. Manual line breaks still work. The rule below the header moves down to clear the extra lines.
- **D14:** back page is a per-school toggle (`showBackPage`).
  - PDF/DOCX: a second page with only the watermark (the logo is used even if the front watermark is off).
  - PNG: a second file, `<name>-back.png`.

## 4b. Cloud Storage: Supabase (D15, approved)

**Scope:**
- **Stored in Supabase:** school profiles and logos.
- **Kept in the browser:** student/TC form data.
- **Ownership:** one account owns many schools, which keeps today's school switcher.
- **Migration:** on first sign-in, the app offers a one-time import of the schools saved in this browser. Each school is removed from the browser as soon as it's saved, so a failed import can be retried without duplicates.

**Approach: browser-only Supabase client.**
- The app uses `@supabase/supabase-js` (2.119.0) with the publishable key.
- Security comes from Postgres row-level security (RLS) and Storage policies.
- No `@supabase/ssr`, cookies or `proxy.ts` are needed, because no page renders user data on the server.
- The client is created lazily (`getSupabase()`), so building or prerendering doesn't need the env vars.

**Auth: email + password.**
- `/login` handles sign-in, sign-up (with email confirmation), password reset, and setting a new password.
- When choosing a password (sign-up and "Set New Password"), there's a Confirm Password field (a mismatch blocks submit) and a 4-step strength meter (Weak / Fair / Good / Strong). It scores length ≥ 8, mixed case, digits, symbols, and length ≥ 12. The meter is advisory; Supabase's own minimum still applies.
- The reset link returns to `/login`, where the `PASSWORD_RECOVERY` event switches the form to "Set New Password".
- `/generate` redirects to `/login` without a session and has a Sign out button.
- The landing CTA opens `/login`, which goes straight to `/generate` when a session already exists (except for a password-reset link, which must stay on "Set New Password").
- Phone sign-in is deferred, because it needs a paid SMS provider.

**Data model** (`supabase/migrations/`; the baseline is the former `schema.sql`):
- **`public.schools`:** one typed column per `SchoolInfo` field, not JSON.
  - `name` is required. `board`, `medium` and `recognition_status` are limited to the same options as `lib/types.ts`; adding an option means updating both.
  - Other fields are optional, and empty strings are stored as NULL.
  - Also: `owner_id` (default `auth.uid()`), `logo_path`, `created_at`, and `updated_at` (kept current by a trigger).
- **Access rule:** "owner manages own schools" (RLS on `owner_id = auth.uid()`).
- **Logos:** a private bucket `logos`, with objects at `<user id>/<school id>.png`. A Storage policy allows access only where the first folder is the user's id.

**Code:**

| File | Role |
| :--- | :--- |
| `lib/supabase.ts` | Lazy singleton client from `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`.env.local`) |
| `lib/storage.ts` | `loadSchools()` and `saveSchool()`, mapped through one `COLUMNS` table (`SchoolInfo` field → column). Missing fields are omitted so column defaults apply; empty strings become NULL. The row is written first, then the logo is uploaded (or removed), so a failed save never orphans a file. Logos come back as data URLs, so the renderers are unchanged. `loadLocalSchools()` / `saveLocalSchools()` serve the import. `errorMessage()` surfaces Supabase error messages, which otherwise log as `{}`. Form autosave stays local. |
| `app/login/page.tsx` | Auth UI, using `InputGroup` (now also `email` / `password` types) |
| `app/generate/page.tsx` | Session gate, Sign out, async save with a "Saving…" state, import banner |

**Account → Settings (D22–D24):**
- Shows the signed-in email and a Sign out button.
- **Change password:** current password (re-checked by signing in again), then the new password with the strength meter and confirmation.
- **Delete account:** requires the password and typing DELETE.
  - The app first removes the user's files from the `logos` and `suggestions` buckets, because storage isn't cleared by SQL.
  - It then calls the `delete_my_account()` database function (security definer, callable only by signed-in users), which deletes the user from `auth.users`. Schools and suggestions are removed with it (cascade).

**Format suggestions (D21):**
- On `/generate`, "Don't see your format? Suggest a TC format →" opens a dialog: a file (PDF, DOCX, PNG, JPG or WEBP, up to 10 MB) plus an optional note.
- `submitFormatSuggestion()` uploads the file to the private `suggestions` bucket at `<user id>/<uuid>-<file name>` and inserts a `format_suggestions` row: owner, school, path, name, note, and a `status` of new / in progress / done / declined.
- The bucket enforces the size limit and the allowed file types. Access rules let users add and see only their own suggestions.
- Review happens in the Supabase dashboard (Table Editor → `format_suggestions`, Storage → `suggestions`). Email alerts (e.g. via a free Zoho account) are planned for later.
- The suggestions table and bucket, plus `society`, `website` and `template_id` on `schools`, are part of the baseline migration.

**One-time setup:**
1. Create a Supabase project.
2. `npx supabase login`, `npx supabase link --project-ref <ref>`, then `npm run db:push` to apply every migration.
3. In Auth → Providers, make sure Email is enabled.
4. In Auth → URL Configuration, set the Site URL (`https://tcg.obtuse.in`) and allow `https://tcg.obtuse.in/**`, `http://localhost:3001/**` and this project's Vercel previews (`https://tc-generator-*-utkarsh-vats-projects.vercel.app/**`), never all of `*.vercel.app`.
5. Put the project URL and publishable key in `.env.local` and in Vercel's environment variables (the same project), then restart the dev server or redeploy.
6. Auth → Emails: SMTP through Resend (`noreply@obtuse.in`), and each template's subject and body from `supabase/templates/` (subject on the file's first line). Every email ends with the team signature and points replies to `support@obtuse.in`.

**Migrations (D28):**
- `supabase/migrations/` holds every schema change as a timestamped SQL file; the Supabase CLI (pinned dev dependency) applies them.
- New change: `npm run db:new <name>`, write the SQL, then `npm run db:push` to apply it to the linked project (the CLI targets a local Docker stack unless given `--remote`, which the script passes). Applied migrations are never edited; a fix is a new migration.
- `20261207000000_baseline.sql` is the schema built before migrations. It was already live, so it was marked applied (`npx supabase migration repair --remote --status applied 20261207000000`) rather than pushed.
- Ship a migration before the app code that needs it; drop old columns only once no deployed build uses them.
- `supabase/config.jsonc` configures only the optional local stack (Docker); the hosted project is configured in the dashboard.

## 4c. Saved Certificates & Sharing (D27)

- **Status:** built (D27).
- **Save:** a "Save (n/limit)" button in the live-preview bar. It copies the logo and photo to content-addressed storage, inserts the snapshot, and opens it in the Saved Certificates tab.
- **Sidebar:** a new RECORDS group with the **Saved Certificates** tab.
  - The list is on the left; the open certificate is previewed on the right with Download.
  - Saved certificates are read-only. **Copy to form** puts the student details back into the Student tab (same school and template) for corrections.
- **Database (baseline migration):**
  - The `certificates` table: owners can select, insert and delete, never update.
  - **Limits (D29):** `public.profiles` holds each user's `plan` and `max_saved`; no row means the free plan (5). Users can only read their own row; changes come from the dashboard/SQL or, later, the billing webhook. Raise one user's limit with `insert into public.profiles (id, max_saved) values ('<user id>', 20) on conflict (id) do update set max_saved = excluded.max_saved;`
  - A before-insert trigger enforces the user's limit (advisory lock per user), computes `hash` = SHA-256 of `data` in the database, and clears any share fields.
  - Sharing goes only through `share_certificate()` / `unshare_certificate()`: a random 36-hex-character token, expiring after 30 days.
  - Public lookups through security-definer functions:
    - `get_shared_certificate(token)` returns the full snapshot behind an active link.
    - `verify_certificate(id)` returns only the key facts.
    - `is_shared_file(path)` backs a storage policy that lets anyone read just the logo/photo of an actively shared certificate.
  - **Buckets:** a new private `photos` bucket (2 MB). The snapshot's copy of the logo goes into the `logos` bucket under its content hash; the school profile's own logo path is unchanged.
- **QR:** the school's **QR Code on Saved Certificates** setting (`qr_position`: Front, the default / Back / Off) adds a 15 mm QR captioned "Scan to verify" that links to `/v/<id>`.
  - **Front:** bottom-centre, below the body, on every template.
  - **Back:** bottom-centre of the back page, drawn as a layout image with `back: true` (preview, PDF and DOCX). Without a back page it falls back to the front.
  - Front is the default because verification QRs on Indian documents usually sit there, and copies often omit the back.
  - Older snapshots carry `showQr` instead; `false` reads as Off.
  - Unsaved downloads have no QR.
- **Template versions:** each template has a `version`, and snapshots store `id@version`. `templateAt(ref)` resolves the current build or an entry in `ARCHIVED`, so a layout change means bumping `version` and archiving the old build.
- **Phones:** the bottom bar is only the Form / Preview toggle (List / Preview in Saved Certificates). Download sits in the viewer bar.
- **Decided:**
  - **Limit (SC1):** Free = 5 saved certificates *at a time*; deleting one frees a slot. Enforced in the database, not just in the UI. Paid tiers come later as new plan rows plus payments (e.g. Razorpay).
  - **Share links (SC3):**
    - The full certificate with download, at `/c/<random token>`, served by a security-definer lookup that returns only that certificate.
    - The owner can switch sharing off or regenerate the link. Links expire after 30 days.
    - The certificate also carries a QR code that opens a verification-only page (name, admission no., dates, school).
  - **Versioning (SC4):** each template gets a version, and saved certificates keep the version they were issued with, so later design changes don't alter them.
- **Storage (SC2): a frozen JSON snapshot per certificate.** It's the only option that both regenerates the same TC later and stays small.
  - **Compared:**
    - JSON snapshot: about 2–3 KB per TC, exact.
    - Student table linked to the live school profile: about 1–2 KB, but school edits silently change old TCs unless the school is versioned too.
    - Stored PDF: 50–300 KB, exact for PDF only.
  - **Row:** `certificates(id, user_id, school_id, created_at, share_token, share_expires_at, data jsonb, hash)`.
  - **`data`:** `{ v: 1, template: "slc@1", school: {...profile at issue time}, student: {...}, meta: {...} }`.
    - `v` is the snapshot format version, for future migrations.
    - `hash` is a SHA-256 of `data`, shown on the QR verification page to detect tampering.
  - **Images:** the logo and student photo are stored as files named by content hash (e.g. `logos/<uid>/<sha256>.png`) and referenced by path, never embedded as base64. A new upload never changes an old TC. The student photo moves from base64 to storage on save.
  - **Frozen templates (with SC4):** a published `id@version` (layout code and bundled fonts) is never edited. Design changes ship as a new version, and old TCs keep rendering with theirs.
  - **Search:** expression indexes on `data` fields (admission no., name). A separate student table is added only if Excel bulk import needs one.
- **Note:** this is children's personal data (DPDP Act 2023). Consent/terms, deletion and link exposure need a legal check before launch.

## 5. Feature Roadmap (to reach bulk Excel → TCs)

**Done:** template selection with 4 templates (Classic SLC, CBSE Style 1 & 2, Primary with Photo & Receipt), template-driven form, student photo, format-suggestion uploads, header-logo toggle, full-width acknowledgement, Supabase accounts and school storage (§4b), shared `SelectWithOther` component, unused-code cleanup, logo upload, centred header without a logo, values without underline, sample-matched layout/fonts/spacing, medium/recognition band, back page, PDF download fix (react-pdf 4.9.2: 4.9.0 resolved two pdfkit copies, so the browser threw "Standard font Helvetica is not registered"), landing page, data model, validation rules, input/select components, multi-school profiles, student form, modular template system plus SLC template, live A4 preview, PDF/DOCX/PNG download with format toggle (default PDF), PEN input, certificate title and watermark settings, React 19.3.

**Single TC: finish**
1. ~~Live preview~~ (done)
2. Run `validateTC` in the form (inline errors via the existing `error` prop) and block print when invalid.
3. ~~Download~~ (done)
4. Autosave the form (`saveFormData` / `loadFormData` already exist but aren't used).
5. ~~Fix the number inputs~~ (done with the template-driven form)
6. ~~Logo upload~~ (done)

**Bulk TC from Excel**
7. Excel parser: read `.xlsx`/`.csv` in the browser.
8. Downloadable sample sheet with the expected column headers.
9. Column → field mapping (fixed headers first; optional manual mapping later).
10. Normalisation: Excel serial dates, `dd-mm-yyyy` / `dd/mm/yyyy` strings → ISO; trim; gender/category enums.
11. Per-row validation (reuse `validateTC`) with an error table (row #, field, message).
12. Bulk review list: rows with status; click one to preview it in `TCTemplate`; exclude bad rows.
13. Bulk output: one combined file (all rows as consecutive pages) in the selected format. *Future:* choose between one file and a zip of per-student files. PNG for bulk needs either a zip or one image per page.
14. Shared per-batch fields (session, date of issue, school) set once, not per row.
15. Auto-numbering of TC serial / file name (sample file name: `2026_04_04_5_Deepanshu` = date_serial_name).

**Future (noted)**
- **Paid plans (D29):** billing through SubLedger (the owner's own subscription-billing project) once it's ready. Its webhook updates `profiles.plan` / `max_saved` (with the service key); plan names, prices and limits to be decided. The app already reads limits from `profiles`, so no rework is needed there.
- Watermark size and opacity controls (D8).
- More templates from user suggestions (D21), plus email alerts for new suggestions.
- Religion/Community line rules may change (D10).

**Polish**
16. App metadata (title is still "Create Next App"). The landing "See Templates" CTA points at nothing.
17. ~~Remove unused leftovers~~ (done: `react-to-print`, print CSS, commented-out storage code, the landing page's `getDefaults()` call, create-next-app SVGs). Kept for the roadmap: form autosave helpers, `validateTC`, `TemplateId`.

## 6. Decisions

| # | Decision | Outcome |
| :- | :--- | :--- |
| D1 | Template scope | SLC first; modular template registry |
| D2 | Acknowledgement wording | Grammatical, chosen by session completion derived from dates |
| D3 | Class format | Typed as-is |
| D4 | DOB in words | Comma after the month |
| D5 | Block letters | Uppercase names and address only |
| D6 | Excel library | `read-excel-file` |
| D7 | Bulk output | One combined file (zip option later) |
| D8 | Watermark | Per-school toggle (size/opacity later) |
| D9 | Certificate title | Editable per school, default "SCHOOL LEAVING CERTIFICATE", uppercased |
| D10 | Religion/Community | Keep label; value = caste category for now |
| D11 | Export engine | PDF via `@react-pdf/renderer`, DOCX via `docx`, PNG via `html-to-image` |
| D12 | Fonts | Bundle OFL lookalikes (Frank Ruhl Libre, Caladea) for PDF/web fallback |
| D13 | Medium & recognition | Two dropdowns with an "Other" text box |
| D14 | Back page | Per-school setting |
| D15 | Cloud storage | Supabase: email + password, typed columns (no JSON), private logo bucket, browser-only client with RLS, one-time local import |
| D16 | Header logo | Per-school toggle, independent of the watermark |
| D17 | Acknowledgement | One justified, full-width paragraph; blanks in the text font |
| D18 | New templates | 3 more (CBSE Style 1, CBSE Style 2, Primary with Photo & Receipt); the CBSE pair share one item builder; named by style |
| D19 | Template selection | Preview cards (live miniatures); per-school default (`template_id`) + switch on /generate; the form shows only the template's fields |
| D20 | Student photo | Optional upload kept with the form data; "Affix Photo" box when empty |
| D21 | Format suggestions | Private bucket + `format_suggestions` table, reviewed in the Supabase dashboard; email alerts later |
| D22 | Settings dialog | One popup with School Profile / Template / Account tabs; template choice moved out of the form (superseded by D23) |
| D23 | Dashboard layout | Permanent left sidebar (school switcher + Generate TC / School Profile / Template / Account), Cloudflare-style; sections are page state (superseded by D24) |
| D24 | Grouped tabs + shared preview | Sidebar groups GENERATE (School Profile / Student / Template) and ACCOUNT (Settings); the live preview and Download stay beside every Generate tab |
| D25 | Mobile layout | Preview scales to fit its panel (`FitWidth`); on phones a compact top bar and a sticky Form / Preview toggle with Download |
| D26 | Analytics | Vercel Analytics (`@vercel/analytics`, cookieless) in the root layout; URLs keep only `utm_*` params so campaign links are attributed and auth tokens never leave the app. Share-link paths (`/c/<token>`) are generalised to `/c/[token]` and `/v/[id]` |
| D27 | Saved certificates | Frozen JSON snapshots (5 per user, enforced in the database), read-only with Copy to form, 30-day share links, QR verification page, template versions; see §4c |
| D28 | Migrations + QR position | Schema changes as Supabase CLI migrations (`supabase/migrations/`, manual `db push`, no GitHub auto-apply yet); per-school QR position Front / Back (bottom-centre) / Off |
| D29 | Per-user limits + paid plans | `public.profiles` (plan, max_saved; no row = free, 5) drives the save limit in the database and the app; paid plans later via SubLedger webhooks |
