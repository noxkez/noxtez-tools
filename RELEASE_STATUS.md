# Noxtez release report

[Local app](http://127.0.0.1:3000) · [Complete inventory](TOOL_INVENTORY.md) · [Requests 959–1007](REQUESTED_TOOLS.md) · [Owner access](http://127.0.0.1:3000/owner)

## Version 2 local validation

The [current inventory](TOOL_INVENTORY.md) contains 1,029 tools in 17 categories. The owner can hide individual entries and categories. The local production check used the full catalog.

| Check | Coverage |
| --- | --- |
| Tool pages | 1,029 successful local HTTP responses with matching titles and workspaces |
| Batch processing | 885 tools returned a nonempty result for their batch example |
| Automated code checks | 225 tests across processing, validation, exports, database behavior and editor geometry |
| Browser worker | 901 tool IDs exercised with examples or generated files. The run decodes output images and reopens nine PDF outputs. |
| Interactive studios | 128 tools across PDF, image, media, code, data, file and everyday workflows. Coverage varies by workflow. |
| Browser checks | PDF drawing, typed and image signatures, rotated pages, OCR, DOCX and XLSX round trips, WAV and AIFF samples, photo, collage, MP4 and WebM exports, mobile sponsorship order, Home navigation and Tez in Edge. Layout checks from 320 to 1,920 CSS pixels wide. |

The page check verifies routing and rendering. The 781 registered operation examples also pass the directory checks. The batch check uses sample data and verifies that a result was produced. Neither establishes accuracy for every possible input. Device memory, codecs, file size, and individual format limits still apply. Owner and community tests use an isolated database and test authentication. Live provider credentials, hosted infrastructure and production traffic were outside this check.

## Earlier 1,000-tool release

| Measure | Tools |
| --- | ---: |
| Initial roadmap target | 900+ |
| Implemented in 17 categories | 1,000 |
| Exercised with sample input across Node and browser tests | 1,000 |
| Enabled in the local production build | 1,000 |
| Verified on a public deployment | 0 |

## What changed

The previous 950 entries remain available. Ten of the 49 requests were covered by existing tools or updates to them. The other requests added 40 tools, including separate tic-tac-toe and minesweeper pages. Ten new developer tools bring the total to 1,000. The full list includes specialized math, statistics, geospatial and barcode operations. The number of visible tools follows the owner's category and tool settings.

- Upload actions are filled icon buttons. The directory and owner catalog show all matches without loading additional batches. Compact tool headers give the workspace priority.
- The header switches between white and jet black in one click. Settings control the default quick group, private tool use, input size, reduced motion, storage and deletion. A sidebar icon still controls the sidebar.
- The PDF Editor combines direct text editing, text insertion, check marks, image placement, annotations, whiteout, shapes, web links, bookmarks and local English OCR. Each focused PDF tool opens the appropriate mode. Keep originals and download separate working copies.
- The owner can review sponsor inquiries and manage 0–24 homepage slots, campaign schedules and metrics. These are manually confirmed bookings without online payment collection.
- Public community rooms retain a fixed layout, browser-bound profiles, live updates, replies, reactions, moderation and account deletion. Local data clearing is separate from community account deletion.

## Verification

- The production build and TypeScript checks passed. All 47 Node tests passed. These include known unit values, source PDF text changes, input validation, owner authentication, TOTP replay prevention, PostgreSQL isolation, sponsor conflicts, moderation and Tez fixtures.
- All 27 Playwright tests passed in Edge against the production build in 9 minutes. The suite checked real exports, all new workflows, profile and community actions, sponsor controls, device layouts and automated accessibility on representative pages. An image-only PDF became searchable in the local OCR test, which reopened the export and extracted the expected words.
- The original preview returned HTTP 403 when accessed through localhost instead of 127.0.0.1. The updated app returned HTTP 200 for local owner sign-in. The sponsor settings opened and the session was signed out. The alias applies only to the same HTTP port with a matching Host in local database mode.
- All 1,000 workspace URLs rendered and matched the sitemap. The main pages and owner sign-in loaded with a ready local database.
- The mobile sweep found no page-level horizontal overflow across 102 initial layouts at 320 pixels. The 375 px and 1366 px WebP checks found 18 filled tool buttons with icons, transferred the file from a bottom-row selection and downloaded the PNG. The editor started 141 px and 168 px below the top of the viewport, respectively.
- The production dependency audit reported no known vulnerabilities at test time.
- See [testing](TESTING.md) for the scope and reproducible commands. Sample tests do not establish correctness for every file or input, full accessibility conformance or compatibility with physical devices.

[White theme](preview/white.png) · [Jet black](preview/black.png) · [Upload actions](preview/upload.png) · [Mobile](preview/mobile.png) · [Mobile upload](preview/mobile-upload.png) · [PDF Editor](preview/pdf.png) · [Mobile text editing](preview/mobile-pdf.png) · [Settings](preview/settings.png)

## Limits and launch requirements

- Direct PDF edits use top-level text objects and existing fonts. Some PDFs split text into many objects, encode glyphs unusually or embed text inside graphics. Check spacing and font coverage after editing. Text never automatically reflows. Whiteout only covers content. Editing a signed document can invalidate its signature. Drawn, typed and imported signatures are visual marks without a digital certificate. Page conversions to text, DOCX and images support up to 80 pages per operation. DOCX contains extracted text. Whole-document PDF downloads preserve more document features than a page selection.
- OCR runs locally on English image-only pages. Existing text layers are skipped. Review OCR output before use. PDF compression first looks for a smaller copy with the same document objects, retaining interactive fields, links and selectable text when verified. Optional compression flattening and PDF grayscale rasterize pages; they lose these features.
- Bigha sizes vary. Choose the applicable square-foot definition. Sizing charts, name associations, traditional calendars and compass guidance are approximate. The educational health tools have limited scope. See the [coverage notes](REQUESTED_TOOLS.md).
- General AI responses require a configured provider. Verify monitoring, backup restoration and hosted load capacity separately. The local checks do not measure production traffic capacity. Operating costs depend on hosting, bandwidth, storage, backups and optional model usage. See [deployment](DEPLOYMENT.md) and the [roadmap](ROADMAP.md).
