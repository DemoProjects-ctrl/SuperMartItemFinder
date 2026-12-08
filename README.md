# MartItemFinder

Store-first supermarket product finder. React + Vite, Express, PostgreSQL, neumorphic light/dark theme, responsive installable PWA.

## Workflows
- Customers select a supermarket, search its catalog, and search nearby alternatives **only if** the chosen product is unavailable. Location may be filtered by GPS (25 km) or manual city/locality. Demo stores are fictional and situated in Anantapur, India.
- Store owners register branches with business details and a PDF, then wait for an administrator to approve. Owners may assign existing accounts as managers or inventory staff. Managers edit floor plans and inventory; inventory staff edit inventory.
- Floor plans use a drag-and-drop/manual grid, shelf rows and columns, fixture labels, configurable hierarchy labels, walls, stairs, lifts, entrances and checkout. Navigation is grid-based A* with nearest reachable shelf ordering for multi-item lists. This release is a **single-floor** map per branch; stairs/lifts are visual markers, not cross-floor routing.
- Product images can be uploaded or linked, stock is allocated across compartments, and each adjustment is recorded. Excel/CSV import supports one location per imported row; edit products to add further locations.
- Compare shopping baskets by available items, subtotal and distance (when GPS and store coordinates exist). Different currencies aren't converted. No purchases or payments.
- Customer sign-in, email verification and reset token flows. Verification/reset delivery requires an SMTP account (not included).

## Local setup
1. Install Node.js 22+ and PostgreSQL.
2. Run `npm ci`.
3. Set environment variables using your own values:
   - `DATABASE_URL` — PostgreSQL connection string (required).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — create the first platform admin (use strong unique password).
   - `JWT_SECRET` — optional; cryptographically random DB-persisted secret generated when absent.
   - Optional email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `PUBLIC_URL`.
4. Run `npm run build && npm start`. The app creates its tables and demo catalog on startup. For development, run `npm run server` and `npm run dev` in separate terminals.
5. `npm test` runs route/distance unit tests.

## Railway
Provision PostgreSQL, connect this repository to an app service, and set `DATABASE_URL` to the PostgreSQL service reference. Set administrator credentials in Railway variables, never in source. The start command and healthcheck are defined in railway.json. The live service listens on Railway's PORT variable.

## Security and operational notes
Use HTTPS for camera, location and PWA installation. Authenticated management endpoints enforce store roles; the public catalog excludes pending/rejected branches. Business documents are stored privately in the database and only accessible through authorized management/admin endpoints. Do not use real sensitive documents in an unreviewed demo. Review privacy, backup, email, multi-floor routing, currency conversions and operational security before a production rollout. Product availability is based on manually maintained store inventory, not POS integration.
