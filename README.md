# StoryMe AI

Personalized illustrated children's stories in Arabic, German and English.

- One static page (`index.html`), hosted free on GitHub Pages.
- Story text and pictures: free service pollinations.ai (no key, no cost).
- Stories and child profiles are saved only in the visitor's browser (localStorage).
- The child's name is never sent to the AI (placeholder `HERO` is replaced in the browser).
- Payments: planned later.

## How the site is built (since Dec 2026)
- Edit files in `src/` (page.html, css/app.css, js/*.js), never the generated files.
- Run `python3 build.py` (needs node and esbuild). It writes `/ar/`, `/de/`, `/en/` pages (texts pre-filled for Google), the start page `/index.html` (sends visitors to their language), `/assets/app.css`, `/assets/app.js` and `sitemap.xml`.
- Pictures for the site are in `img/*.webp` (small). The `.jpg` originals stay for the share image and the picture workflow.
- The Cloudflare worker is in `worker/worker.js`; it is deployed from the Cloudflare dashboard.
