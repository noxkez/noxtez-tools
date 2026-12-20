# Testing

- **pnpm typecheck** runs Next.js route generation and the strict TypeScript checker.
- **pnpm test** covers the processing engines, data validation, Tez recommendations and provider adapter, PostgreSQL RLS, hashed credentials, TOTP replay, rate limiting, moderation, and sponsor accounting.
- **pnpm test:e2e** runs on Edge by default on Windows. On Linux install Chromium with **pnpm exec playwright install chromium**. The suite starts its own isolated in-memory PostgreSQL database. Set **E2E_PRODUCTION=1** after a successful build to exercise the production server.
- The browser suite uses real input fixtures and downloads. It checks the workspace at widths of 320, 375, 390, 768, 1024, 1440, and 1920 pixels.
- The provider transport fixture tests chunked streaming, failure, and cancellation. Live model verification requires operator-provided credentials and an allowed model.

Use **node scripts/local-assets.mjs** before executing tests directly on a fresh checkout. The **pnpm test** command stages these assets automatically.

## Local production coverage

Build with **pnpm build**, set **E2E_PRODUCTION=1**, then run **pnpm exec playwright test --workers=1** for the default browser suite. The fixture uses a separate database and mock authentication. Run dedicated password-mode tests with their own environment.

- **all-inputs.spec.ts** exercises the compiled worker on 901 unique tool IDs. The test supplies field values and generates two PDFs and a PNG, checks for execution errors and empty output, decodes images, and reopens output PDFs. A nonempty result alone does not establish mathematical accuracy.
- **sign-exports.spec.ts** uses touch emulation, rotates a PDF page, places a typed mark, moves and resizes it, downloads the marked file and checks page conversions. It also imports a scanned signature and opens DOCX and XLSX results in the independent document tools.
- **editing.spec.ts**, **editors.spec.ts**, **studio.spec.ts** and the domain-specific browser tests exercise the interactive studios. The video test verifies playback and checks MP4 when the browser offers it.
- **advanced-exports.test.ts** generates XLSX templates for all 885 batch-enabled tools and passes the saved cells through input validation. It also checks spreadsheet data types, neutralization of spreadsheet formulas, PCM byte order, track declarations and signature bounds.

To check the catalog routes, start the production build on port 3000 and run **node scripts/check-local-routes.mjs**. To run the worker, document, media, game, personal, business and data tests together, use this command after setting **E2E_PRODUCTION=1**.

```sh
pnpm exec playwright test sign-exports.spec editors.spec all-inputs.spec studio-edit-resume.spec studio.spec everyday.spec expanded.spec video-audio.spec video-clip.spec video-transcode.spec video-inspection.spec career.spec csv-file-batch.spec csv-delimiters.spec csv-reconciliation.spec csv-reshape.spec csv-schema.spec office-tools.spec subtitles.spec invoice-review.spec sales-analysis.spec regional-text.spec prompt-output-eval.spec recall.spec lead-follow-up.spec ai-usage-log.spec invoice-maker.spec editing.spec video-directory.spec --timeout=85000 v2.spec --workers=1
```

Record execution results and live-service gaps in [release status](RELEASE_STATUS.md).


The catalog has 1,029 entries. The original directory suite checks title lookups and route constraints for its first 1,000 tools. It runs 781 operation examples, tests each measurement unit in both directions, compares 50 calculators with numerical fixtures, checks 30 text and data outputs, and reopens the output of four additional page operations. The existing fixtures cover the original 36 tools. The Edge worker test sends the 861 non-PDF examples through the compiled engine. Tests cover representative examples and selected negative cases. They do not independently establish the accuracy of every formula for all inputs or verify barcode readability on physical scanners.

With the full catalog enabled on port 3000, run **node scripts/check-local-routes.mjs** to compare the local sitemap and inventory, fetch each tool workspace, and check the owner sign-in form. The script only reads localhost.

The additional studio suite in **tests/e2e/studio.spec.ts** exercises visual editors and actual downloads. The video fixture wraps a canvas-generated VP8 keyframe in WebM so the check is independent of headless display refresh. The photo checks inspect PNG dimensions. PDF checks reopen the exported documents, read text, inspect page order and validate ZIP contents. The archive, audio and business workflows check the formats of real exports.

## Local preview checks

With the complete production preview running on 127.0.0.1 port 3000, run **pnpm exec tsx scripts/check-mobile.ts** to check initial layouts at 320 pixels for the interactive tools and the settings, recent and saved pages. Run **node scripts/capture-preview.mjs** to regenerate the desktop, mobile and color-picker images in **preview/**. Both checks open clean browser contexts.

**tests/e2e/editing.spec.ts** checks the integrated editor, recognition and extraction from an image-only PDF, object edits, markup, link and outline updates, and every new code formatter. **tests/e2e/everyday.spec.ts** exercises the games, clocks, personal tools, loopback sign-in, themes, settings and unpaginated directory. **tests/requests.test.ts** verifies known unit conversions and origin rejection cases. **tests/pdf-text.test.ts** inspects the actual text objects after replacement and deletion.

With the preview on port 3000, **node scripts/check-upload.mjs** uses a synthetic WebP in a 375 px phone viewport and a 1366 px desktop viewport. It checks all 18 matching actions and icons, checks for clipping, opens Remove Image Metadata, verifies the editor starts near the top of the page and downloads the PNG.
