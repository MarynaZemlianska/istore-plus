# IStore+ — electronics & tech store (demo)

A portfolio project by **Web{LAB} Zemlianska**: a responsive, multilingual landing page for a fictional electronics store.

> **Demo only.** IStore+ is a fictional brand. The site sells nothing, accepts no orders or payments and collects no personal data. It is not an official store, representative or authorised reseller of any manufacturer. Model names and trademarks belong to their respective owners and are used for illustration only.

**Live demo:** https://iphones14pro-demo.netlify.app

## Features

- Three language versions: Ukrainian (`index.html`), Russian (`index.ru.html`), English (`index.eng.html`), each with its own privacy policy page.
- "Black / Acid" editorial design: preloader, split-text and scroll-reveal animations, marquee bands, custom cursor, magnetic buttons. Respects `prefers-reduced-motion`.
- Responsive layout for mobile, tablet and desktop.
- Modern image formats (AVIF → WebP → JPEG/PNG fallback via `<picture>`).
- Demo order form: validated in the browser only. The fields have no `name` attributes, the forms have no `method`, and the CSP sets `form-action 'none'` and `connect-src 'none'`, so nothing can be sent anywhere.

## Security

Headers are set in [`netlify.toml`](netlify.toml): a strict Content-Security-Policy (same-origin scripts only, no inline code, Google Fonts as the only third party), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP. No analytics, cookies, trackers or serverless functions.

## Stack

HTML, CSS, vanilla JavaScript. No build step; Netlify publishes the repository root.

## Development

```bash
npx serve .        # or any static server
npm test           # static checks: brand, links, images, SEO basics, demo-only forms, CSP, secrets
```
