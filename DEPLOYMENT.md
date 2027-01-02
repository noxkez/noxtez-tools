# Deployment

1. Provision PostgreSQL 15 or newer. Create separate migration and runtime roles, configure TLS, and run **pnpm migrate**. See [database setup](DATABASE.md).
2. Set the environment variables from **.env.example** through your host’s secret store. Set **SITE_URL** to the exact public HTTPS origin and disable **NOXTEZ_LOCAL_DB**. If enabling the owner workspace, follow [Owner setup](OWNER_AUTH.md) for Supabase Auth, its single permitted user UUID and TOTP. Enable general AI only after verifying your model and cost limits. Run **pnpm env:check --production** before deployment.
3. Install dependencies from the lockfile, typecheck, run unit and browser tests, and build. Deploy with **pnpm start** on a Node.js host.
4. Place a TLS-enabled reverse proxy in front of the application. Cache **/_next/static/** assets at the CDN. Keep API responses, owner routes and stream responses out of shared CDN caches. Forward the original site scheme and disable buffering for SSE and inference streams.
5. Test **/api/health**, public tools, community messages across two sessions, a staged sponsor placement, unauthorized and authorized owner requests, and Tez settings. Configure structured log collection, health probes and database backup monitoring before opening public traffic.
6. Pin the previous app image and retain a tested backup. Roll back application code to that image when database changes are compatible. For incompatible migrations, restore into a separate database and verify the restoration before switching traffic.

Domain ownership, DNS configuration, a production database and hosting access are operator credentials.

The default Tez adapter uses an HTTPS Chat Completions-compatible endpoint. Set **TEZ_TOKEN_PARAMETER** to match the provider’s completion limit option, and set **TEZ_STREAM_USAGE=1** when the provider supports streaming usage reports. For multiple providers, **TEZ_PROVIDERS_JSON** maps provider IDs to **baseUrl**, **apiKey**, **models**, and optional **tokenParameter** and **streamUsage** fields. Configure these values through the server’s secret store.


## Public contact links

Set `CONTACT_EMAIL` to a public business inbox, and any of `CONTACT_GITHUB_URL`, `CONTACT_LINKEDIN_URL`, `CONTACT_INSTAGRAM_URL`, `CONTACT_YOUTUBE_URL`, `CONTACT_FACEBOOK_URL`, and `CONTACT_X_URL` to verified public project profiles. The GitHub card defaults to the verified public Noxtez repository; other unset or invalid values are hidden. Never substitute an identity or owner-login address. Free homepage ad slots open the contact page at the sponsorship section with the chosen slot in the email subject when email is configured. The public page has no inquiry form.

Set the optional Cloudflare runtime variable `BUY_ME_A_COFFEE_URL` to a verified Noxtez creator profile at `https://buymeacoffee.com/<creator>` to enable the Home and footer support buttons. Blank or invalid values leave it hidden. No payment integration or third-party script is required. The language selector currently translates core shell navigation, the search trigger, the footer, and the support dialog in English, Hindi, Telugu, Kannada, and Tamil; tool content and input are not translated or sent to a translation service.

## Search and shared links

Set `SITE_URL` to the canonical HTTPS origin. For Noxtez this is `https://noxtez.com`. The production redirect rules expect the proxy to forward the original scheme and to route both hostnames to the Worker. A Cloudflare redirect rule for `www.noxtez.com` can also forward requests to the apex domain directly.

Use `pnpm build` to generate the public JPEG share cards before building Next.js. The card renderer uses the bundled artwork and public tool catalog only. Its output under `public/share/` is generated locally and excluded from Git. Bump the version in `cardPath` when replacing artwork already cached by social platforms.

Check `/robots.txt`, `/sitemap.xml` and the canonical URLs after a deployment. The sitemap tracks enabled tools, category availability and Tez. Private pages are excluded. If you use Google's HTML tag verification for a URL-prefix property, set `GOOGLE_SITE_VERIFICATION` to the tag's content value in the runtime environment. In Search Console, submit the sitemap for the canonical property and use URL Inspection for representative pages. Search coverage is reported separately from successful deployment.

## Edge traffic checks

- In Cloudflare Single Redirects, match the proxied hostname www.noxtez.com on both schemes. Use a 301 dynamic destination `concat("https://noxtez.com", http.request.uri.path)` with Preserve query string enabled. Verify a nested path with a query before closing the incident. An application redirect cannot handle requests that time out before reaching the Worker.
- For GET and HEAD to the apex domain under /_next/static/ and /share/v3/, allow caching and respect origin TTL. Keep existing hashed asset filenames immutable. For /robots.txt and /sitemap.xml allow a five-minute edge TTL. Never use a blanket Cache Everything rule on HTML, APIs or authenticated requests. HTML carries language-specific output and Next navigation responses vary by request headers.
- Public catalog and assistant configuration can take ten seconds to refresh per production Worker instance. No database connections or pending promises are shared.
- For HTTP request logs exported as newline-delimited JSON, run `node scripts/edge-report.mjs requests.ndjson` locally. Review error paths, host, cache result and origin status against Worker logs for the same interval. Exports can contain personal data. Keep them outside the repository. User agent labels are unverified and should not be used as blocking rules. Compare verified bot traffic separately. Inspect 404 referrers in Cloudflare before creating specific redirects.

## Cloudflare Hyperdrive database transport

Production uses the `NOXTEZ_HYPERDRIVE` binding with the existing Supabase
restricted runtime role. Query caching is disabled to preserve fresh owner,
session, and moderation data. The binding is selected before the direct
`DATABASE_URL` fallback; local development still uses the existing adapter.
The actual database password stays in Cloudflare's encrypted configuration.
Keep `keep_vars` enabled in Wrangler to retain dashboard-managed owner/auth
variables. Cloudflare Workers Builds uses `pnpm exec opennextjs-cloudflare build` to build and package Next.js, then `pnpm exec opennextjs-cloudflare deploy` to deploy the compiled worker. Deploying does not require a database migration. Verify
`/api/health` returns HTTP 200 and `database: "ready"` and inspect the
sanitized health log for the `hyperdrive` adapter.
