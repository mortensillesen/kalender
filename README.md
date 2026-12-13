# Julekalender

Julekalender med 24 låger. Låge N kan først åbnes den N. december, dansk tid.
Låsen sidder på serveren: indholdet udleveres ikke til browseren før dagen.

Der er to kalendere, én til Malthe og én til Emil. Man logger ind med navn og kode
og ser kun sin egen. Bag hver låge er der et quizspørgsmål.

## Kør lokalt

```bash
npm install
```

Kopiér `.dev.vars.example` til `.dev.vars`. Den indeholder lokale koder (Malthe 1111, Emil 2222).

```bash
npm run dev
```

Åbn derefter http://localhost:8787

## Testtilstand

Når `TEST_NOEGLE` er sat, kan en dato simuleres:
http://localhost:8787/?testdato=2026-12-20&noegle=lokal-test

## Filer

- `content/malthe.json` og `content/emil.json`: de 24 spørgsmål til hver. Ligger uden for `public/`, så de ikke kan hentes direkte.
- `src/worker.js`: serveren. `/api/login`, `/api/logud`, `/api/status` og `/api/laage/<nummer>`.
- `src/session.js`: login-cookien, signeret så den ikke kan forfalskes.
- `src/dato.js`: datoreglerne. Testes med `npm test`.
- `public/`: forside, design og motiv.
- `wrangler.jsonc`: Cloudflare-opsætning. Kalenderens år står i `AAR`.

## Hemmeligheder på Cloudflare

Disse skal sættes, før kalenderen virker på Cloudflare:

- `SESSION_NOEGLE`: en lang tilfældig tekst, der signerer login-cookien.
- `KODE_MALTHE` og `KODE_EMIL`: de to koder.
- `TEST_NOEGLE`: valgfri. Udelad den for at slå testtilstand fra.
