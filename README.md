# MartItemFinder

Store-first supermarket product finder. React + Vite, Express, PostgreSQL, neumorphic light/dark theme, responsive installable PWA.

## Workflows
- Customers select a supermarket, search its catalog, and search nearby alternatives **only if** the chosen product is unavailable. Location may be filtered by GPS (25 km) or manual city/locality. The launch database contains no demonstration stores or products. Only approved partner branches are discoverable.
- Supermarket accounts are invitation-only. Administrators create a private one-time 48-hour activation link for a collaborating owner. After activation, owners register branches with business details and a PDF, survey and design their measured floor plan, and wait for administrator approval. Owners may assign registered email accounts as managers or inventory staff. Staff account registration is linked from the partner portal, not the shopper interface. Only owners edit floor plans. Staff manage inventory and stock history; managers can view staff. Revoked partners lose access and their branches disappear from customer search.
- Smart Layout offers a measured rack-bank template (horizontal/vertical, aisle width, rack depth, rack count, shelf levels, slot count, entrance placement), PDF/image/hand-sketch upload with local rectangular-outline suggestions, and a two-corner tracing tool. First enter surveyed floor dimensions. Crop an uploaded drawing to the floor boundary before uploading; select the appropriate PDF page. Reference files remain in the browser, not the database. Suggestions are intentionally conservative, not AI-based reconstruction of arbitrary photos. Review every fixture, mark walls or blocked areas, check walking-route connectivity and confirm the actual physical survey before saving. Existing product mappings are protected by the server when fixtures are removed or resized.
- Measured floor plans use metres and centimetre precision for floor width/depth, ceiling height and fixture width/depth/height/position. Owners place shelves, aisles, walls, stairs, lifts, entrances and checkout by dragging or entering coordinates. A Three.js interactive 3D preview renders the same geometry, with illustrative shelf packaging. On devices without WebGL, a measured SVG isometric fallback supports rotation, zoom and fixture selection. Customers can switch between 3D and 2D navigation. Routing rasterizes measured geometry into a conservative grid and uses A* to visit the nearest reachable shelf. Textual directions are relative to the top-down map. Owners can download printable QR checkpoint labels for saved entrances and aisle markers; a scan establishes a route start, without pretending to provide live indoor GPS. Product cards show aisle, rack, shelf level and slot; routes stop at a reachable rack edge and the compartment diagram identifies the exact level and slot. Older unmeasured plans retain legacy A* routing. This release is a **single-floor** map per branch; stairs/lifts are visual markers, not cross-floor routing.
- Product images can be uploaded or linked, stock is allocated across compartments, and each adjustment is recorded. Excel/CSV import supports one location per imported row; edit products to add further locations.
- Compare shopping baskets by available items, subtotal and distance (when GPS and store coordinates exist). Different currencies aren't converted. No purchases or payments.
- The informational homepage is public. Sign in or create an account before accessing supermarket discovery, search, maps, navigation and basket comparison. Shopping lists are stored against the authenticated account. The public UI never identifies the account type or asks visitors to select a role. Verification/reset delivery requires SMTP (not included).

## Entry points
- Public informational landing page: `/`.
- Generic sign in and registration: `/login` and `/register`.
- Authenticated shopping workspace: `/shop`. Legacy account and workspace URLs redirect to the generic routes.
- Supermarket partner: `/partner/login` (approved collaborators and assigned staff).
- Admin: `/admin/login` (platform administrator).
- Owner activation: private one-time link provided by administrator. Portal sessions and server permissions are separate.
- QR checkpoint: `/?store=<branch ID>&checkpoint=<fixture ID>`.

### Owner layout workflow
1. Open the private partner portal, select a registered branch and open **Floor plan**.
2. Measure floor width/depth and ceiling height. Use **Generate plan**, **Upload floor plan**, or **Upload sketch**.
3. Generate and accept a draft, or add detected racks and trace missing fixtures on the reference using two corners. Drag, rotate and edit exact measurements as needed.
4. Add entrances, walls, checkout counters, and aisle markers. Check layout connectivity and confirm the physical measurements before saving.
5. Download QR labels from the saved layout and place them at the measured locations.
6. Map inventory to rack, shelf level and slot, or import the Excel/CSV product template.

The generator supports rectangular bounding floors of 1–100 m per side, up to 200 fixtures, one floor per branch. Irregular floor boundaries must be represented by measured blocking fixtures. Generated routes and stock locations must be checked in the real store; the tool does not calculate live indoor positioning or guarantee aisle accessibility. Replacing an existing draft generates fresh fixture IDs; a save cannot remove racks still assigned to inventory.

## Local setup
1. Install Node.js 22+ and PostgreSQL.
2. Run `npm ci`.
3. Set environment variables using your own values:
   - `DATABASE_URL` — PostgreSQL connection string (required).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — create the first platform admin (use strong unique password).
   - `JWT_SECRET` — optional; cryptographically random DB-persisted secret generated when absent.
   - Optional email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `PUBLIC_URL`.
4. Run `npm run build && npm start`. The app creates its tables on startup and removes only stores explicitly marked as demo (including their products). For development, run `npm run server` and `npm run dev` in separate terminals.
5. `npm test` runs route/distance, measured-layout validation, template fit/connectivity and rectangular-outline detection tests. Browser PDF rendering uses the pinned Mozilla PDF.js 5.6.205 npm dependency. The build copies its self-hosted browser assets and Apache 2.0 license to `public/pdfjs/`.

## Railway
Provision PostgreSQL, connect this repository to an app service, and set `DATABASE_URL` to the PostgreSQL service reference. Set administrator credentials in Railway variables, never in source. The start command and healthcheck are defined in railway.json. The live service listens on Railway's PORT variable.

## Security and operational notes
Use HTTPS for camera, location and PWA installation. Authenticated management endpoints enforce store roles; catalog, search, basket comparison and navigation APIs require a valid shopping session and exclude pending/rejected branches and revoked partners; private management and saved-account lists retain authorization. Business documents are stored privately in the database and only accessible through authorized management/admin endpoints. Do not use real sensitive documents before completing operational review. Review privacy, backup, email, multi-floor routing, currency conversions and operational security before a production rollout. Product availability is based on manually maintained store inventory, not POS integration.

## Enhanced application workflow (December 2026)

- Public pages: homepage, help/contact inbox, privacy notice, terms and actual not-found status. No shopping access before a verified session. Private pages are excluded from crawlers. The privacy and terms text describe the current product; the operator should review it before a commercial launch.
- Catalogue: barcode, package size, alternative names, keywords, timestamp, fuzzy/natural-language token search, paginated store catalogue, exact barcode or name + compatible package-size basket comparisons. Prices and inventory are store-maintained, not inferred.
- Named lists and favourites persist in PostgreSQL; account name can be edited. Recent searches are stored locally and cleared on sign-out.
- Multi-floor layouts: the root geometry is the ground floor; additional floors are stored in the same layout JSON. Give each floor's fixtures unique IDs and pair stairs/lifts using an identical connection ID; physical transfer locations must be surveyed. The planner returns floor-by-floor legs, with explicit transition instructions and horizontal walking distance (not vertical travel time). A single building can contain up to eight floors and 200 fixtures per floor with dimensions up to 100 m; split larger layouts only after a suitable extended map model is designed.
- Drafts are private and do not replace the published layout. Publish after physical review and geometric route validation. Existing product assignments are preserved or the publication is rejected. Previous published plans are recorded in layout_versions.
- Import fixture spreadsheets from the editor template; use individual metre coordinates or the visual editor, and review the generated geometry. Image/PDF recognition is limited to isolated rectangular candidates and tracing; it does not infer real dimensions or all architectural elements.
- Staff can review location reports; authorized owners/managers resolve them. Administration includes account directory, support inbox, aggregate usage, system health and mutation audit records. No advertising trackers or non-essential cookies.
- Security: password reset invalidates existing sessions. Rate limits apply to authentication, support and APIs. Audit records contain actor ID, action, resource and status, not password/reset tokens or request bodies.

### Database migration and recovery

The application starts with additive migrations (new tables and nullable/defaulted columns); existing stores, products, lists and users remain intact. Existing product package size and update timestamps may be unknown until a branch updates its records. Existing named-list data is retained; the legacy working list stays separately available.

Before operational rollout configure a Railway database backup policy in the hosting account and test a restore to a separate empty database. For a manual encrypted/private backup, install PostgreSQL client tools and run `bash scripts/backup-postgres.sh` with DATABASE_URL in the environment. Store the resulting dump securely outside the application and source repository; the script verifies the archive table of contents. To rehearse recovery, set RESTORE_DATABASE_URL to a separate empty database and run `bash scripts/restore-postgres.sh backup.dump`. The script refuses the original DATABASE_URL. Never restore into a running production database without an approved recovery plan. These scripts do not schedule or remotely enable provider backups.

### Launch checks and external prerequisites

Configure genuine SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM with a verified sender; PUBLIC_URL should be the HTTPS deployment domain. Until configured, email verification and password reset delivery are unavailable; the application reports that state rather than claiming delivery. No real recipient or SMTP secret is hard-coded. Confirm real email receipt and reset token handling in a controlled environment after configuration.

Validate surveyed physical layouts in a participating supermarket, confirm rack/slot placement, and test QR checkpoints against actual signage. Demo data must not be presented as live availability. Bluetooth/Wi-Fi/AR positioning is not implemented or simulated. The current 2D and 3D maps require a signed-in online session; static app assets are cacheable, but protected API data is not cached for offline use.

The sitemap points at the existing Railway domain. Update canonical and preview URLs if the domain changes. Review retention, privacy and support handling with the operator before external rollout. Audit and location reports are operational tools, not a substitute for continuous security monitoring. The automated test suite verifies pure routing, template, search, package matching, list validation and public routing behavior; real account and multi-tenant integration require a PostgreSQL test environment and credentials.

### Automatic product photos

When a branch adds or imports inventory, the background photo worker searches open/licensed image sources using the product name, brand and package size (barcode is optional). Branded candidates must pass Gemini visual verification before being stored as compressed WebP in the existing PostgreSQL database. The app reuses locally stored, verified photos for compatible product identities. Existing photos are preserved and branch staff can upload a real product photo when no exact image is found. Uncertain matches are rejected and missing images retried automatically; an explicitly illustrative category preview is used where available. No paid AI image generation or separate administrative review screen is required. Keep the Gemini API key configured on the server; availability and quota affect automatic matching, and coverage of every product is not guaranteed. Source credits remain on the separate photo credits page.

### Branch account activity and inventory corrections

Platform administrators can open **Supermarket accounts** from branch approvals and filter the last 90 days of account-to-branch interactions by branch or name/email. Explicit selections, branch-specific searches and navigation requests are recorded without search text or GPS coordinates. Recent existing pickup and location-report records also establish an association. These records do not prove visits or purchases; partner accounts cannot access this directory. New activity records are pruned daily after 90 days.

Inventory staff can clear selected quantities; owners and managers can remove individual or selected products. Whole-branch **Clear all stock** (keeps product records) and **Delete all products** (removes catalogue entries) are owner-only, use a server-generated preview and typed confirmation, and reject stale previews and active pickup reservations. Stock history, reports and previous pickups remain; deleted sponsor placements and associated offers are disabled. Each action is branch-scoped and atomic. No live inventory is deleted by deployment.
