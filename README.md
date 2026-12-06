# ReUseU

ReUseU is a student-focused circular exchange website for finding, listing, and passing on useful items. Student authentication, profiles, listings, saved items, and transaction requests use Supabase when configured.

## Open the published site

https://kumarsahoosubrat18-design.github.io/ReUseU/

The site is hosted with GitHub Pages from the `gh-pages` branch.

For Supabase setup, database migrations, RLS policy notes, and remaining backend configuration, see [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md).

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. To validate a production build:

```sh
npm run build
npm run preview
```

For a GitHub Pages-compatible build, use `npm run build:pages`.

## What's included

- Supabase-backed listings with configurable categories, full-text search, filters, sorting, pagination, saved items, image galleries, seller profiles, and owner listing management.
- Supabase student registration, email verification, password recovery, protected routes, and editable student profiles.
- Database-backed listing requests, reservation decisions, and two-party handoff completion.
- Supabase-backed wanted requests, weighted listing matches, and in-app match notifications.
- Browser-local preview impact and semester-switch experiences.
- Student-facing dashboard, impact, semester-switch, and admin-preview screens.
- Product and architecture notes in [`docs/`](./docs/).

## Preview limitations

The repository does not contain project credentials or an approved university email domain. Until Supabase is configured and migrations are applied, registration/login cannot run and protected student routes remain locked. Marketplace listings, wanted requests, matching, and notifications use the connected Supabase project. Impact and semester-switch experiences remain previews.

Before using this with real students, configure Supabase email confirmation and a campus-approved domain, apply and test the migrations, and approve production moderation/privacy policies. A university email-domain match proves control of an email address, not current enrollment. See [`docs/SUPABASE_SETUP.md`](./docs/SUPABASE_SETUP.md) for setup and [`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md) for remaining product decisions.

## Project commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Check TypeScript types |
| `npm run build` | Typecheck and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
