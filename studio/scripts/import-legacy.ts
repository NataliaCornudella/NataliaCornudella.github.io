/**
 * One-off import of the old static site (data/projects.json + assets/images) into Sanity.
 *
 *   npx sanity exec scripts/import-legacy.ts --with-user-token -- <path-to-legacy-site>
 *
 * Idempotent: projects are matched by `legacyId`, images are de-duplicated by Sanity
 * (same file → same asset), and Information is written to the `siteSettings` singleton.
 */
import {createReadStream, readFileSync, existsSync} from 'node:fs'
import {basename, join, resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {getCliClient} from 'sanity/cli'
import {LexoRank} from 'lexorank'

type LegacySlide = {layout: string; images: string[]}
type LegacyProject = {
  id: number
  title: string
  year: string
  client: string
  mainImage: string
  slides: LegacySlide[]
}

const root = resolve(process.argv[process.argv.length - 1] ?? '..')
const dataFile = join(root, 'data/projects.json')
if (!existsSync(dataFile)) throw new Error(`No data/projects.json under ${root}`)

const client = getCliClient({apiVersion: '2026-12-01'})
const {projects} = JSON.parse(readFileSync(dataFile, 'utf8')) as {projects: LegacyProject[]}

const key = () => randomUUID().replace(/-/g, '').slice(0, 12)

const slugify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const assetCache = new Map<string, string>()
async function upload(relPath: string): Promise<string> {
  const cached = assetCache.get(relPath)
  if (cached) return cached
  const file = join(root, relPath)
  if (!existsSync(file)) throw new Error(`Missing image: ${relPath}`)
  const asset = await client.assets.upload('image', createReadStream(file), {
    filename: basename(file),
    source: {name: 'legacy-site', id: relPath},
  })
  assetCache.set(relPath, asset._id)
  return asset._id
}

const photo = (assetId: string) => ({
  _type: 'photo',
  asset: {_type: 'reference', _ref: assetId},
})

// Upload with limited concurrency
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(
    Array.from({length: limit}, async () => {
      while (i < items.length) {
        const idx = i++
        out[idx] = await fn(items[idx])
      }
    }),
  )
  return out
}

async function run() {
  const allPaths = [
    ...new Set(projects.flatMap((p) => [p.mainImage, ...p.slides.flatMap((s) => s.images)])),
  ]
  console.log(`Uploading ${allPaths.length} images…`)
  let done = 0
  await mapLimit(allPaths, 6, async (p) => {
    await upload(p)
    if (++done % 25 === 0 || done === allPaths.length) console.log(`  ${done}/${allPaths.length}`)
  })

  let rank = LexoRank.min()
  for (const p of projects) {
    rank = rank.genNext().genNext()
    const doc = {
      _type: 'project',
      title: p.title.replace(/\s{2,}/g, ' ').trim(),
      slug: {_type: 'slug', current: slugify(p.title)},
      client: p.client,
      year: String(p.year),
      cover: photo(await upload(p.mainImage)),
      slides: await Promise.all(
        p.slides.map(async (s) => ({
          _type: 'slide',
          _key: key(),
          layout: s.layout,
          images: await Promise.all(s.images.map(async (img) => ({...photo(await upload(img)), _key: key()}))),
        })),
      ),
      legacyId: p.id,
      orderRank: rank.toString(),
    }

    const existing = await client.fetch<string | null>(
      `*[_type == "project" && legacyId == $id && !(_id in path("drafts.**"))][0]._id`,
      {id: p.id},
    )
    if (existing) {
      await client.patch(existing).set(doc).commit()
      console.log(`updated  ${p.id} ${doc.title}`)
    } else {
      await client.create(doc)
      console.log(`created  ${p.id} ${doc.title}`)
    }
  }

  // Information panel (from components/information.html)
  await client.createOrReplace({
    _id: 'siteSettings',
    _type: 'siteSettings',
    bio: 'Natàlia Cornudella (1996) is a fashion photographer based in Barcelona. Her work combines digital and film photography to suit the demands of each project. She works for fashion brands, and commercials, and also as a still photographer for the music industry. Although she navigates various formats, her style as a photographer has mainly centered on portraiture. She graduated from the Faculty of Fine Arts at the University of Barcelona in 2018 and complemented her degree with monographic courses at IEFC and a postgraduate course in photography and editorial design at Eina.',
    clients: [
      'Nike',
      'Adidas',
      'Estrella Damm',
      'Cupra',
      'Netflix',
      'Bad Gyal',
      'Mushka',
      'Belén Aguilera',
      'Nude Project',
      'Time Out',
      'Soccerbible',
      'Acero',
      'Vanidad',
    ],
    email: 'natalia.cornudella@gmail.com',
    phone: '0034 644 473 772',
    instagram: 'https://www.instagram.com/natalia.cornudella/',
    seoDescription:
      'Natàlia Cornudella is a fashion photographer based in Barcelona, working in portraiture for fashion brands, commercials and the music industry.',
    shareImage: photo(await upload(projects[0].mainImage)),
  })
  console.log('Information saved')
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
