# SecureBank client

React 19, Vite and Motion. `npm run dev` serves it on http://localhost:5173 and expects the API on port 5000.

- `src/index.css` holds the whole design system: colours for both themes, type and components.
- `src/lib/guilloche.js` draws the banknote line work from any seed. A receipt's pattern comes from its SHA-256 hash.
- `public/theme.js` sets the theme before the page paints. It is a file because the site's content policy blocks inline scripts.
