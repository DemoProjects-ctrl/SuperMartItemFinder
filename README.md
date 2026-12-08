# MartItemFinder

Store-first supermarket product finder. React + Vite, Express, PostgreSQL, neumorphic light/dark theme, responsive installable PWA.

## Workflows
- Customers select a supermarket, search its catalog, and search nearby alternatives **only if** the chosen product is unavailable. Location may be filtered by GPS (25 km) or manual city/locality. The launch database contains no demonstration stores or products. Only approved partner branches are discoverable.
- Supermarket accounts are invitation-only. Administrators create a private one-time 48-hour activation link for a collaborating owner. After activation, owners register branches with business details and a PDF, survey and design their measured floor plan, and wait for administrator approval. Owners may assign existing customer accounts as managers or inventory staff. Only owners edit floor plans. Staff manage inventory and stock history; managers can view staff. Revoked partners lose access and their branches disappear from customer search.
- Measured floor plans use metres and centimetre precision for floor width/depth, ceiling height and fixture width/depth/height/position. Owners place shelves, aisles, walls, stairs, lifts, entrances and checkout by dragging or entering coordinates. A Three.js interactive 3D preview renders the same geometry, with illustrative shelf packaging. On devices without WebGL, a measured SVG isometric fallback supports rotation, zoom and fixture selection. Customers can switch between 3D and 2D navigation. Routing rasterizes measured geometry into a conservative grid and visits the nearest reachable shelf. Older unmeasured plans retain legacy A* routing. This release is a **single-floor** map per branch; stairs/lifts are visual markers, not cross-floor routing.
- Product images can be uploaded or linked, stock is allocated across compartments, and each adjustment is recorded. Excel/CSV import supports one location per imported row; edit products to add further locations.
- Compare shopping baskets by available items, subtotal and distance (when GPS and store coordinates exist). Different currencies aren't converted. No purchases or payments.
- Customer sign-in, email verification and reset token flows. Verification/reset delivery requires an SMTP account (not included).

## Login routes
- Public informational homepage: `/` (no catalog or partner links).
- Customer workspace: `/customer` (authenticated).
- Customer: `/customer/login` (public account registration).
- Supermarket partner: `/partner/login` (approved collaborators and assigned staff).
- Admin: `/admin/login` (platform administrator).
- Owner activation: private one-time link provided by administrator. Portal sessions and server permissions are separate. Older owner accounts need activation or explicit admin authorization.

## Local setup
1. Install Node.js 22+ and PostgreSQL.
2. Run `npm ci`.
3. Set environment variables using your own values:
   - `DATABASE_URL` — PostgreSQL connection string (required).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — create the first platform admin (use strong unique password).
   - `JWT_SECRET` — optional; cryptographically random DB-persisted secret generated when absent.
   - Optional email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `PUBLIC_URL`.
4. Run `npm run build && npm start`. The app creates its tables on startup and removes only stores explicitly marked as demo (including their products). For development, run `npm run server` and `npm run dev` in separate terminals.
5. `npm test` runs route/distance and measured-layout validation tests.

## Railway
Provision PostgreSQL, connect this repository to an app service, and set `DATABASE_URL` to the PostgreSQL service reference. Set administrator credentials in Railway variables, never in source. The start command and healthcheck are defined in railway.json. The live service listens on Railway's PORT variable.

## Security and operational notes
Use HTTPS for camera, location and PWA installation. Authenticated management endpoints enforce store roles; catalog APIs require an authenticated customer session and exclude pending/rejected branches. Business documents are stored privately in the database and only accessible through authorized management/admin endpoints. Do not use real sensitive documents before completing operational review. Review privacy, backup, email, multi-floor routing, currency conversions and operational security before a production rollout. Product availability is based on manually maintained store inventory, not POS integration.
