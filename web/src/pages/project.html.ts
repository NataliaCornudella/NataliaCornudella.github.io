// Old URLs were project.html?id=N. GitHub Pages can't redirect on query strings,
// so this static page maps the old id to the new /projects/<slug>/ address in the browser.
import type {APIRoute} from 'astro'
import {getProjects} from '../sanity/queries'

export const GET: APIRoute = async () => {
  const projects = await getProjects()
  const map = Object.fromEntries(
    projects.filter((p) => p.legacyId != null).map((p) => [p.legacyId, `/projects/${p.slug}/`]),
  )
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<title>Redirecting…</title>
<script>
  var map = ${JSON.stringify(map)};
  var id = new URLSearchParams(location.search).get('id');
  location.replace(map[id] || '/projects/');
</script>
<noscript><meta http-equiv="refresh" content="0; url=/projects/"></noscript>
</head><body><a href="/projects/">Projects</a></body></html>`
  return new Response(html, {headers: {'Content-Type': 'text/html; charset=utf-8'}})
}
