// Finds the light scan/film borders that some original photos carry and stores them as a
// non-destructive Sanity `crop` on every use of the photo. Editors can still adjust the
// crop in the Studio. Usage (from web/):
//   node scripts/trim-borders.mjs            dry run: lists what would be cropped
//   node scripts/trim-borders.mjs --apply    writes the crops to Sanity
//   node scripts/trim-borders.mjs --preview  also saves before/after PNGs to scripts/.preview
import {readFileSync, mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {join} from 'node:path'
import sharp from 'sharp'
import {createClient} from '@sanity/client'

const APPLY = process.argv.includes('--apply')
const PREVIEW = process.argv.includes('--preview')
const token = JSON.parse(readFileSync(join(homedir(), '.config/sanity/config.json'), 'utf8')).authToken
const client = createClient({projectId: 'xwugtj19', dataset: 'production', apiVersion: '2026-12-01', token, useCdn: false})

const SEARCH = 0.09 // look for a border within the outer 9% of each side
const MIN_LIGHT = 190 // the border must be light (scan borders are white / off-white)
const MIN_JUMP = 18 // minimum brightness jump between border and photo
const INSET = 4 // px (at analysis size) cut into the photo to hide the border's soft edge

/** Per-side trim, as fractions of the image, or null when the photo has no light border. */
async function download(u) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(u)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      await sharp(buf).metadata() // throws if it isn't a readable image
      return buf
    } catch (err) {
      if (attempt >= 4) throw err
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
    }
  }
}

async function detect(url) {
  const {data, info} = await sharp(await download(`${url}?w=1200&fm=png`)).removeAlpha().raw().toBuffer({resolveWithObject: true})
  const {width: W, height: H} = info
  const lum = (x, y) => {
    const i = (y * W + x) * 3
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  const mean = (positions, fixedFrom, fixedTo, vertical) =>
    positions.map((p) => {
      let s = 0
      let n = 0
      for (let q = fixedFrom; q < fixedTo; q++) {
        s += vertical ? lum(p, q) : lum(q, p)
        n++
      }
      return s / n
    })
  // Brightness profile going inward from one edge, measured over the central 60% of the other axis
  const profile = (side) => {
    const along = side === 'top' || side === 'bottom' ? W : H
    const depth = Math.round((side === 'top' || side === 'bottom' ? H : W) * SEARCH)
    const from = Math.round(along * 0.2)
    const to = Math.round(along * 0.8)
    const idx = Array.from({length: depth}, (_, k) =>
      side === 'top' ? k : side === 'left' ? k : side === 'bottom' ? H - 1 - k : W - 1 - k,
    )
    return mean(idx, from, to, side === 'left' || side === 'right')
  }
  const out = {}
  for (const side of ['top', 'bottom', 'left', 'right']) {
    const p = profile(side)
    // Strongest step inward within the search band
    let best = 0
    let at = -1
    for (let k = 1; k < p.length - 1; k++) {
      const jump = Math.abs((p[k + 1] + p[k + 2 > p.length - 1 ? k + 1 : k + 2]) / 2 - (p[k - 1] + p[k]) / 2)
      if (jump > best) {
        best = jump
        at = k
      }
    }
    const outside = at > 0 ? p.slice(0, at).reduce((a, b) => a + b, 0) / at : 0
    out[side] = best >= MIN_JUMP && outside >= MIN_LIGHT && at >= 3 ? (at + 1 + INSET) / (side === 'top' || side === 'bottom' ? H : W) : 0
  }
  // Only trust plain, even scan borders: all four sides found, none thicker than 6.5%, and
  // no white frame left just inside the cut. Anything else (rotated or stacked prints, light
  // photo edges) is reported as "skip" and left for a manual crop in the Studio.
  const sides = Object.values(out)
  let skip = null
  if (sides.some((v) => v === 0)) skip = 'border not on all four sides'
  else if (sides.some((v) => v > 0.065)) skip = 'border too thick (probably a rotated print)'
  else {
    const x0 = Math.round(out.left * W)
    const x1 = W - Math.round(out.right * W)
    const y0 = Math.round(out.top * H)
    const y1 = H - Math.round(out.bottom * H)
    const band = Math.max(4, Math.round(Math.min(W, H) * 0.012))
    const stat = (xa, ya, xb, yb) => {
      let l = 0
      let c = 0
      let n = 0
      for (let y = ya; y < yb; y += 2)
        for (let x = xa; x < xb; x += 2) {
          const i = (y * W + x) * 3
          const r = data[i], g = data[i + 1], bl = data[i + 2]
          l += 0.299 * r + 0.587 * g + 0.114 * bl
          c += Math.max(r, g, bl) - Math.min(r, g, bl)
          n++
        }
      return {lum: l / n, chroma: c / n}
    }
    const inner = [
      stat(x0 + Math.round((x1 - x0) * 0.2), y0, x0 + Math.round((x1 - x0) * 0.8), y0 + band),
      stat(x0 + Math.round((x1 - x0) * 0.2), y1 - band, x0 + Math.round((x1 - x0) * 0.8), y1),
      stat(x0, y0 + Math.round((y1 - y0) * 0.2), x0 + band, y0 + Math.round((y1 - y0) * 0.8)),
      stat(x1 - band, y0 + Math.round((y1 - y0) * 0.2), x1, y0 + Math.round((y1 - y0) * 0.8)),
    ]
    if (inner.some((q) => q.lum > 226 && q.chroma < 16)) skip = 'a white frame remains after the cut (stacked prints)'
  }
  return {W, H, trims: out, skip}
}

const rows = await client.fetch(`*[_type == "project"]{
  _id, title,
  "cover": cover{_type, "asset": asset._ref, crop},
  "slides": slides[]{_key, "images": images[]{_key, "asset": asset._ref, crop}}
}`)

const assets = new Map() // asset id -> {url, uses: [{docId, path}]}
const url = async (id) => (await client.fetch(`*[_id == $id][0].url`, {id}))
const add = (id, docId, path, title) => {
  if (!assets.has(id)) assets.set(id, {uses: []})
  assets.get(id).uses.push({docId, path, title})
}
for (const p of rows) {
  if (p.cover?.asset) add(p.cover.asset, p._id, 'cover', p.title)
  for (const s of p.slides ?? [])
    for (const img of s.images ?? []) if (img.asset) add(img.asset, p._id, `slides[_key=="${s._key}"].images[_key=="${img._key}"]`, p.title)
}

if (PREVIEW) mkdirSync(join(import.meta.dirname, '.preview'), {recursive: true})
const results = []
let done = 0
const ids = [...assets.keys()]
const queue = [...ids]
await Promise.all(
  Array.from({length: 6}, async () => {
    while (queue.length) {
      const id = queue.shift()
      const u = await url(id)
      const {W, H, trims, skip} = await detect(u)
      if (Object.values(trims).some((v) => v > 0)) results.push({id, u, W, H, trims, skip, uses: assets.get(id).uses})
      if (++done % 50 === 0) console.log(`  analysed ${done}/${ids.length}`)
    }
  }),
)

const pct = (v) => (v * 100).toFixed(1).padStart(4) + '%'
results.sort((a, b) => a.uses[0].title.localeCompare(b.uses[0].title))
const good = results.filter((r) => !r.skip)
const skipped = results.filter((r) => r.skip)
console.log(`\n${good.length} photos will be trimmed, ${skipped.length} skipped, ${ids.length - results.length} have no border.\n`)
for (const r of good)
  console.log(`trim  ${r.uses[0].title.padEnd(30)} T ${pct(r.trims.top)}  B ${pct(r.trims.bottom)}  L ${pct(r.trims.left)}  R ${pct(r.trims.right)}`)
console.log('')
for (const r of skipped) console.log(`skip  ${r.uses[0].title.padEnd(30)} ${r.skip}`)

if (PREVIEW) {
  // One contact sheet per project: each photo shown before (left) and after (right) trimming
  const byTitle = new Map()
  for (const r of good) byTitle.set(r.uses[0].title, [...(byTitle.get(r.uses[0].title) ?? []), r])
  for (const [title, list] of byTitle) {
    const cells = []
    for (const r of list.slice(0, 6)) {
      const buf = await download(`${r.u}?w=420&h=420&fit=max&fm=png`)
      const m = await sharp(buf).metadata()
      const l = Math.round(r.trims.left * m.width)
      const t = Math.round(r.trims.top * m.height)
      const w = m.width - l - Math.round(r.trims.right * m.width)
      const h = m.height - t - Math.round(r.trims.bottom * m.height)
      const after = await sharp(buf).extract({left: l, top: t, width: w, height: h}).toBuffer()
      cells.push({buf, after})
    }
    const cw = 430
    const ch = 430
    await sharp({create: {width: cw * 2, height: ch * cells.length, channels: 3, background: '#7a7a7a'}})
      .composite(cells.flatMap((c, i) => [{input: c.buf, left: 5, top: i * ch + 5}, {input: c.after, left: cw + 5, top: i * ch + 5}]))
      .png()
      .toFile(join(import.meta.dirname, '.preview', `${title.replace(/\W+/g, '-')}.png`))
  }
}

if (APPLY) {
  let tx = client.transaction()
  let n = 0
  for (const r of good)
    for (const use of r.uses) {
      const crop = {_type: 'sanity.imageCrop', top: r.trims.top, bottom: r.trims.bottom, left: r.trims.left, right: r.trims.right}
      tx = tx.patch(use.docId, (p) => p.set({[`${use.path}.crop`]: crop}))
      n++
    }
  await tx.commit()
  console.log(`\nWrote ${n} crops.`)
} else console.log('\nDry run. Re-run with --apply to write these crops.')
