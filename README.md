# nataliacornudella.com

Portfolio of photographer Natàlia Cornudella.

| Folder    | What                                                                                |
| --------- | ----------------------------------------------------------------------------------- |
| `web/`    | The website — [Astro](https://astro.build), built to static HTML                     |
| `studio/` | The CMS — [Sanity Studio](https://www.sanity.io), hosted at https://nataliacornudella.sanity.studio |

Sanity project `xwugtj19`, dataset `production`.

## How it works

1. Natàlia edits projects and the Information panel in the Studio and presses **Publish**.
2. A Sanity webhook triggers the **Build & deploy** GitHub Action (`repository_dispatch: sanity-publish`).
3. The Action builds the site. Every photo is downloaded from Sanity once, resized to a few widths and
   re-encoded as WebP, then served from GitHub Pages together with the HTML. Visitors never load images
   from Sanity, so the site doesn't depend on Sanity's bandwidth quota or uptime.
4. Optimized photos are cached between runs, so a publish only processes new or changed photos.

Pushing to `main` also rebuilds. The Action can be run by hand from the **Actions** tab.

## Local development

Requires Node from `.nvmrc` (`nvm use`).

```bash
cd web && npm install && npm run dev        # site on http://localhost:4321
cd studio && npm install && npm run dev     # Studio on http://localhost:3333
```

Deploy the Studio after changing its schema:

```bash
cd studio && npx sanity schemas deploy && npx sanity deploy
```

## Pages

- `/` — full-screen slider of project covers
- `/projects/` — index grid with three views (images + titles, images, titles)
- `/projects/<slug>/` — project gallery; after the last slide, the next four projects
- `/project.html?id=N`, `/projects.html` — redirects from the old site's URLs

## One-time setup (repo admin)

1. **Settings → Pages → Source: GitHub Actions.**
2. **Webhook so publishing rebuilds the site.** Create a fine-grained GitHub token with
   *Contents: read & write* on this repository only, then in
   [Sanity Manage](https://www.sanity.io/manage/project/xwugtj19/api/webhooks) add a webhook:
   - URL: `https://api.github.com/repos/NataliaCornudella/NataliaCornudella.github.io/dispatches`
   - Dataset `production`, trigger on **create, update, delete**, filter `_type in ["project", "siteSettings"]`
   - Drafts: **off**. HTTP method **POST**. Projection: `{"event_type": "sanity-publish"}`
   - Headers: `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`

## Content import

`studio/scripts/import-legacy.ts` imported the old site (`data/projects.json` + `assets/images`, still in
git history before the Astro rebuild). It is idempotent and kept for reference.
