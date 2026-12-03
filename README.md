# ReUseU

ReUseU is a student-focused circular exchange website for finding, listing, and passing on useful items. The current version is a client-side preview: listings, saved items, requests, wanted posts, notifications, and profile details are stored in the browser with `localStorage`.

## Open the published site

https://kumarsahoosubrat18-design.github.io/ReUseU/

The site is hosted with GitHub Pages from the `gh-pages` branch.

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

- Responsive marketplace, search, categories, exchange-mode filters, sorting, and listing details.
- Browser-local listing and wanted-post forms, saved items, requests, notifications, and profile editing.
- Student-facing dashboard, impact, semester-switch, and admin-preview screens.
- Product and architecture notes in [`docs/`](./docs/).

## Preview limitations

This repository does not include a backend or production services. Registration, sign-in, campus verification, moderation, cross-device persistence, and communication between students are not connected. Browser-local changes are visible only in the same browser profile. Sample listings and notices are illustrative, not live offers.

Before using this with real students, choose and implement an approved identity/verification provider, server-side data storage and authorization, moderation and privacy policies, and production hosting. See [`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md) and [`docs/TECHNICAL_ARCHITECTURE.md`](./docs/TECHNICAL_ARCHITECTURE.md) for the open decisions and proposed architecture.

## Project commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Check TypeScript types |
| `npm run build` | Typecheck and create a production build in `dist/` |
| `npm run preview` | Serve the production build locally |
