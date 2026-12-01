# TC Generator: Design Doc

> Status: decisions D1–D17 approved (see §6).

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
| `app/generate/page.tsx` | Form (left), live preview (right), format toggle and Download, school profile modal |
| `components/ui/input-group.tsx`, `select-group.tsx` | Reusable form controls |
| `components/ui/select-with-other.tsx` | Select plus an "Other …" text box (Board, Caste Category, Medium, Recognition Status) |
| `lib/templates/index.ts` | Layout types (`TCLayout`, `Para`, `Run`), fonts (`FONTS`), measured page metrics (`PAGE`), template registry (`TEMPLATES`) |
| `public/fonts/` | Frank Ruhl Libre (FrankRuehl lookalike) and Caladea (Cambria lookalike), OFL, with licence files |
| `lib/templates/slc.ts` | School Leaving Certificate template (from the sample): `TCData → TCLayout` |
| `components/tc-page.tsx` | HTML renderer of a `TCLayout`, front or back side (live preview, PNG source) |
| `lib/export/index.ts` | `downloadTC(format, layouts, node, name)`: image prep, dispatch, file save |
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

- A **template** is one file in `lib/templates/` that maps `TCData` to a `TCLayout`: a school header (name, medium/recognition band, optional subtitle, address, logo), title/note, and a body of Word-like **paragraphs**.
- A **paragraph** (`Para`) is `runs` plus an optional `tab` (a second column at `at` mm), `align`, first-line `indent` (mm), `line` (line-spacing multiple, default 1.15), and `after` (pt, default 10). A run is a plain string (label/prose, Times) or `{ value }` (filled-in data, Courier, no underline). An empty paragraph is vertical space.
- **Renderers** know only this model. To add or remove a template, register it in `TEMPLATES`.
- All renderers accept many layouts and produce one combined file (D7). Each layout can add a back page (watermark only).
- DOCX → PDF conversion isn't possible client-side, so PDF is rendered natively.

### Matching the sample
- **Metrics:** `PAGE` metrics come from Word's own measurements of the sample (paragraph positions via COM). One single-spaced 14pt line is 16.8 pt. The header uses exact line heights (36.6 / 18.7 / 19.3 pt). Tab stops are at 125, 90 and 60 mm; "(in words)" is indented 22.5 mm.
- **Logo:** 34 mm, top-left, at (8.94, 5.75) mm. The header text is centred in the area to its right, starting 33.4 mm from the margin. That block is at least 34 mm tall, so the rule always sits below the logo.
- **Header logo toggle (D16):** a per-school `showHeaderLogo` setting (default on; `show_header_logo` column). It's independent of the watermark and back-page settings, so one uploaded logo can appear in the header, the watermark, both, or neither.
- **No header logo:** the header lines are centred across the full width (DOCX does this naturally, since there's no wrapped image).
- **Logo upload:** the school profile has Upload / Change / Remove with a thumbnail (it replaces the old "Logo URL" text field). Uploads are redrawn by `squarePng` as a 600 px square PNG data URL (about 200 KB), stored in the school profile in localStorage. No cross-site (CORS) issues on export.
- **Watermark:** 101.6 mm, centred on the margin box, greyscale at 22% opacity (Word's washout in the sample).
- **Measured accuracy against the sample:** DOCX in Word is within 0.4 mm on every line. PDF is exact in the header and drifts to at most about 1.2 mm by the signature line.
- **Fonts (D12):**
  - DOCX names the sample's fonts (FrankRuehl, Cambria, Times New Roman, Courier New).
  - PDF embeds Frank Ruhl Libre and Caladea, with built-in Times/Courier.
  - The HTML preview prefers the installed Windows fonts and falls back to the bundled ones.
- **react-pdf quirks handled in `pdf.tsx`:**
  - A unitless `lineHeight` multiplies the element's own `fontSize` (default 18), so every text element sets `fontSize`.
  - A line taller than its box is dropped, so the school name is positioned absolutely.
  - Hyphenation is disabled.
- **Images:** for PDF/DOCX, the logo is redrawn on a canvas as a square PNG, and the watermark as a faded greyscale copy. External logo URLs need CORS, so an uploaded data URL is preferred.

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
- **D13:** band ". {Medium} Medium ({STATUS}) ." from the per-school dropdowns Medium (English / Hindi / Other) and Recognition Status (Recognised / Affiliated / Other), each with an "Other" text box. Printed white on black. "Heading Subtitle" stays as an optional extra line.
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
- Phone sign-in is deferred, because it needs a paid SMS provider.

**Data model** (`supabase/schema.sql`, safe to re-run):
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

**One-time setup:**
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor.
3. In Auth → Providers, make sure Email is enabled.
4. In Auth → URL Configuration, set the Site URL (e.g. `http://localhost:3000`) and add `/login` and `/generate` as redirect URLs.
5. Put the project URL and publishable key in `.env.local`, then restart the dev server.

## 5. Feature Roadmap (to reach bulk Excel → TCs)

**Done:** header-logo toggle, full-width acknowledgement, Supabase accounts and school storage (§4b), shared `SelectWithOther` component, unused-code cleanup, logo upload, centred header without a logo, values without underline, sample-matched layout/fonts/spacing, medium/recognition band, back page, PDF download fix (react-pdf 4.9.2: 4.9.0 resolved two pdfkit copies, so the browser threw "Standard font Helvetica is not registered"), landing page, data model, validation rules, input/select components, multi-school profiles, student form, modular template system plus SLC template, live A4 preview, PDF/DOCX/PNG download with format toggle (default PDF), PEN input, certificate title and watermark settings, React 19.3.

**Single TC: finish**
1. ~~Live preview~~ (done)
2. Run `validateTC` in the form (inline errors via the existing `error` prop) and block print when invalid.
3. ~~Download~~ (done)
4. Autosave the form (`saveFormData` / `loadFormData` already exist but aren't used).
5. Fix the number inputs (working days / present currently store strings).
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
- Watermark size and opacity controls (D8).
- More templates (e.g. CBSE TC with conduct/attendance fields) (D1).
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
