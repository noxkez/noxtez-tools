# Noxtez

A Next.js and TypeScript workspace with [1,029 registered tools](TOOL_INVENTORY.md) in 17 categories, public community rooms, sponsor placements, an owner dashboard, and Tez tool guidance.

## Run locally

Use Node.js 22.18 or newer and pnpm 11.

1. Run **pnpm install --frozen-lockfile**.
2. For a new checkout, copy **.env.example** to **.env.local**. Its defaults configure a persistent local PostgreSQL database through PGlite.
3. Run **pnpm dev** and open [http://127.0.0.1:3000](http://127.0.0.1:3000). For the local PGlite preview you can also use localhost on the same port. Hosted sites require an exact **SITE_URL**.

Public tools and Tez catalog guidance also work with the database disabled. The community uses public rooms and browser-bound guest sessions. The owner URL is **/owner** once the database and both owner credentials are configured. General AI uses a separately configured provider.

## Editors

- **PDF Editor** opens with an editable three-page example. Choose **Open PDF** to replace it. Select existing text to replace, recolor or scale it, or use **New text** to add an overlay. Switch to **Select** to move or delete additions. Whiteout covers content and leaves the original data in place. Download a copy before leaving.
- **Sign PDF** lets you draw, type or import a signature. Tap a page, drag a box or use **Place signature**. Choose **Move or resize signature** to adjust a placed mark. A mark is a visual image without a digital certificate. The pad and signature image are omitted from edit recovery. The downloaded document includes the mark.
- **Export pages** saves selected pages as PDF, PNG, JPEG, WebP, BMP, selectable text, DOCX or ODT. Multiple images are packaged in a ZIP. Choose 72, 144 or 216 dpi for images. Text extraction excludes images and handwritten marks.
- **Create Blank PDF** starts with an A4 sheet. The PDF editors can add and remove pages, append another document, draw and annotate, place images, manage links and bookmarks, and recognize English scans.
- **Photo Editor** and **Video Editor** share cropping, rotation, mirroring, color adjustments, looks, captions, undo, redo and a comparison view. Photos export to PNG, JPEG, WebP or BMP. GIF imports use the first frame. BMP exports place transparent areas on white. **Photo Collage Maker** arranges up to twelve photos.
- **Video Editor** exports a selected section as WebM or MP4 with optional audio, or a single frame as PNG, JPEG, WebP or BMP. MP4 requires H.264 recording support and AAC when audio is enabled. The compressor, resizer and mute tool share these formats. Audio effects and audio extraction offer WAV and AIFF. Keep the tab visible during encoding. Exports use supported browser codecs, up to 120 seconds and 1080p.
- The file picker inspects local PDF, image, audio and video sources without a general size cutoff. Other file tools default to 100 MB per file and 300 MB per batch. Opt-in recent copies, saved trays and individual drafts allow 100 MB each, subject to browser storage. Browser memory, pixel counts, codec support, export sizes, recovery storage and specialized formats still have limits.

## Everyday workflows

- Use the homepage to paste an image, text, JSON or a HEX value, or select multiple files. A shortcut opens the appropriate tool with the input already loaded.
- Use **Quick actions** to choose a group, reopen a recent tool or find a saved favorite. Press **Ctrl+K**, **Command+K** or **/** to search. Arrow keys and Enter open the selected result.
- Open **Focus** on any tool to hide navigation. Use the print control to save a printable copy of a workspace. Browser fullscreen is available on supported devices. Press **Esc** to return. Compatible editors accept source files or pasted text. The browser checks file contents and format-specific limits before opening a file.
- In **Batch processing**, try **Batch example** for the field names. Download an **Excel template** with the field names and example values, then import the worksheet. You can also use ODS, CSV, TSV, pipe-separated text, JSON arrays or JSON Lines (.jsonl or .ndjson). Use up to 200 rows and 1 MB of input. Workbook imports read cached values without executing formulas. Missing columns use the current form values. Press **Run batch** to get results and row errors in CSV and JSON. Generated files are bundled into a ZIP. Batches run locally with a 90-second timeout and a 20 MB output limit before packaging.
- **CSV Studio**, **Chart Maker** and **CSV to PDF** detect comma, semicolon, tab and pipe separators. CSV Studio lets you edit and export matches beyond the first 100 rows. **Excel Workbook to CSV** also opens ODS and **Word Document to Text** also opens ODT.
- Filter and sort result tables before downloading. **Save export** offers XLSX, ODS, CSV, TSV, JSON, JSON Lines, TXT, DOCX, ODT, Markdown and printable PDF for text and tables. Image formats and combined ZIP downloads appear for compatible results. **Pin for comparison** holds a short result in memory until removed or the workspace closes.
- In the results panel, use **Use result in another tool** to continue with a compatible export. When there are multiple exports you can select a single file. **Open originals with…** passes the source files without applying unsaved edits.
- In **/settings** choose white, jet black, or the device theme. Filenames and saved copies are independent local opt-ins. Reopening a file requires a saved copy. The top-right profile manages your separate community identity.
- In **/owner**, choose **Sponsors** from the section menu. Create, preview, duplicate, schedule or pause campaigns. Book a homepage slot directly or prepare an inquiry. Set capacity from 0 to 24. Upload a PNG, JPEG or WebP logo up to 25 MB and 16 megapixels. Only the resized logo is saved with the campaign. Filter by placement, status or search text before exporting a report.

## Owner access

See [Owner setup](OWNER_AUTH.md) for configuring your single pre-created Supabase Auth user, enrolling your authenticator, and signing into **/owner**. Email/password and a verified six-digit code are required.

## New workflows

See the [browser-local workflow tools](WORKFLOWS.md) for sales analysis, invoice OCR, follow-up queues, regional language tools, career and recall practice, AI log analysis and clips.

Open **/workflows/csv** from the Data & Spreadsheets category to find local CSV pivot/unpivot, schema validation, reconciliation, splitting, header-aligned append, and delimiter conversion. Split and append support up to 4 MB per file; append supports up to 12 files and 8 MB total. Reconciliation supports up to five exact key-column pairs and optional decimal amount comparisons, with right-minus-left deltas and source record numbers. Amounts use plain decimals with up to 24 digits before the decimal point and 12 after, without currency symbols or grouping separators.

See the [item-by-item checklist](REQUESTED_TOOLS.md) for requests 959–1007 and the ten additional developer tools. The unified PDF Editor keeps a working copy while you switch editing tools. Each edit changes that copy, with up to eight levels of undo subject to a memory limit. Download to keep the result.

The build, development and test commands stage PDFium, the OCR worker, the English language data and library licenses from installed packages into **public/engines**. Use **node scripts/local-assets.mjs** before calling Next.js or the test runner directly in a fresh checkout. Serve **public/engines** at the same origin.

## Verification

- **pnpm typecheck** checks TypeScript and routes.
- **pnpm test** runs processing and PostgreSQL integration tests.
- **pnpm test:e2e** runs browser workflows and responsive checks.
- **pnpm build** builds the production application.

See [release status](RELEASE_STATUS.md), [deployment](DEPLOYMENT.md), [security](SECURITY.md), and [roadmap](ROADMAP.md).

