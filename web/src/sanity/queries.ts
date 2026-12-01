import {sanityClient} from 'sanity:client'
import {defineQuery} from 'groq'

export type Photo = {
  alt?: string
  crop?: {top: number; bottom: number; left: number; right: number}
  hotspot?: {x: number; y: number; width: number; height: number}
  asset: {
    _id: string
    url: string
    metadata: {dimensions: {width: number; height: number}; lqip?: string}
  }
}

export type SlideLayout =
  | 'single-contain'
  | 'single-contain-with-margin'
  | 'single-cover'
  | 'double-split-left-cover'
  | 'double-split-right-cover'

export type Slide = {_key: string; layout: SlideLayout; images: (Photo & {_key: string})[]}

export type Project = {
  _id: string
  title: string
  slug: string
  client: string
  year: string
  description?: string
  legacyId?: number
  cover: Photo
  slides: Slide[]
}

export type Settings = {
  bio: string
  clients?: string[]
  email?: string
  phone?: string
  instagram?: string
  seoDescription?: string
  shareImage?: Photo
}

const PHOTO = /* groq */ `
  alt, crop, hotspot,
  asset->{ _id, url, metadata { dimensions { width, height }, lqip } }
`

const PROJECTS_QUERY = defineQuery(`
  *[_type == "project" && defined(slug.current) && defined(cover.asset)] | order(orderRank) {
    _id, title, "slug": slug.current, client, year, description, legacyId,
    cover { ${PHOTO} },
    "slides": slides[count(images[defined(asset)]) > 0] {
      _key, layout,
      "images": images[defined(asset)] { _key, ${PHOTO} }
    }
  }
`)

const SETTINGS_QUERY = defineQuery(`
  *[_id == "siteSettings"][0] {
    bio, clients, email, phone, instagram, seoDescription,
    shareImage { ${PHOTO} }
  }
`)

// One fetch per build, shared by every page.
let projectsPromise: Promise<Project[]> | undefined
let settingsPromise: Promise<Settings> | undefined

export const getProjects = () =>
  (projectsPromise ??= sanityClient.fetch<Project[]>(PROJECTS_QUERY))

export const getSettings = () =>
  (settingsPromise ??= sanityClient.fetch<Settings | null>(SETTINGS_QUERY).then((s) => {
    if (!s) throw new Error('Missing "Information" document (siteSettings) in Sanity')
    return s
  }))
