# @inscriva/docs

The user documentation, built with [VitePress](https://vitepress.dev) and served
by every instance at `/docs` (`backend/src/routes/static.ts`), so it always
matches the running version. Internal design documents live in
[`architecture/`](../architecture).

```bash
npm run dev --workspace docs      # dev server with hot reload
npm run build --workspace docs    # static build to .vitepress/dist (fails on dead links)
npm run preview --workspace docs  # serve the build
```

The build also writes `.vitepress/dist/csp.json`, the hashes of the inline
scripts VitePress emits; the backend allows exactly those for `/docs`.

English only for now; `locales` in `.vitepress/config.mts` is where further
languages are added.
