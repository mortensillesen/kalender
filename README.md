# Julekalender

Julekalender med 24 låger. Låge N kan først åbnes den N. december, dansk tid.
Låsen sidder på serveren: indholdet udleveres ikke til browseren før dagen.

## Kør lokalt

```bash
npm install
```

```bash
npm run dev
```

Åbn derefter http://localhost:8787

## Testtilstand

Kopiér `.dev.vars.example` til `.dev.vars`. Så kan en dato simuleres:
http://localhost:8787/?testdato=2026-12-20&noegle=lokal-test

## Filer

- `content/laager.json`: indholdet bag de 24 låger. Ligger uden for `public/`, så det ikke kan hentes direkte.
- `src/worker.js`: serveren. `/api/status` og `/api/laage/<nummer>`.
- `src/dato.js`: datoreglerne. Testes med `npm test`.
- `public/`: forside, design og motiv.
- `wrangler.jsonc`: Cloudflare-opsætning. Kalenderens år står i `AAR`.
