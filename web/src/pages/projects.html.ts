// Old index URL → new /projects/
import type {APIRoute} from 'astro'

export const GET: APIRoute = () =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex">
<link rel="canonical" href="/projects/"><meta http-equiv="refresh" content="0; url=/projects/">
<title>Redirecting…</title></head><body><a href="/projects/">Projects</a></body></html>`,
    {headers: {'Content-Type': 'text/html; charset=utf-8'}},
  )
