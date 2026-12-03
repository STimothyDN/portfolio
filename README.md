## TiMo3 Portfolio

Built using Astro as a way to learn the framework on the fly.

```bash
npm install
npm run dev
```

The film desk on `/photography/` comes from [shoot.dev.scan](https://lab.timo3.dev) (its own repo, film-labs), read from its public API when the site builds (`src/utils/film.ts`). Old `/photography/lab/*` links redirect there (`src/pages/photography/lab/[...path].ts`). Digital shoots live in `src/content/photography/`.
