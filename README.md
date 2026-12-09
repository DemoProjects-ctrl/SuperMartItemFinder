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
