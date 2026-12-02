# GPA Credentialing Frontend

React + Vite frontend for the GPA Credentialing application.

## Setup

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set `VITE_API_URL` for the backend API.
3. Start the development server with `npm run dev`.
4. Create a production build with `npm run build`.

## Theme

The application defaults to dark theme and remembers the selected theme in browser storage. The dark theme uses GPA brand navy `#0E1E58`; the `#14B8A6` accent is not used.

## Notes

- Keep secrets in `.env`, never commit them.
- `.env.example` documents the required public frontend configuration.
- `node_modules/` and `dist/` are generated locally and are not included in source ZIPs.
- API routes, server behavior, and business workflows are outside the scope of this frontend visual refinement.
-build
