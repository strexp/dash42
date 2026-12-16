# Dash42

A lightweight, JSON-driven service dashboard.

## Run

```bash
npm ci
npm run dev
```

Content is loaded at runtime from `data/dashboard.json` or `NUXT_DASHBOARD_CONFIG_URL`. See [.env.example](.env.example) for configuration variables.

## Docker

```bash
docker build -t dash42 .
docker run --rm -p 3000:3000 -v "$PWD/data:/app/data:ro" dash42
```

Mount the JSON file at `/app/data/dashboard.json`, or set `NUXT_DASHBOARD_CONFIG_URL`. Set `NUXT_PUBLIC_SITE_URL` to the public origin for canonical URLs and `sitemap.xml`.

## License

[AGPL-3.0-only](LICENSE)
