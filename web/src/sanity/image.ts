import {createImageUrlBuilder} from '@sanity/image-url'
import type {Photo} from './queries'

const builder = createImageUrlBuilder({projectId: 'xwugtj19', dataset: 'production'})

/** Largest edge we ever pull from Sanity before Astro re-encodes it locally. */
const MAX_EDGE = 2400

/**
 * Source URL (cropped by the editor, capped at MAX_EDGE) plus its real pixel size,
 * which Astro needs to emit width/height and avoid layout shift.
 */
export function photoSource(photo: Photo, maxEdge = MAX_EDGE) {
  const {width: w0, height: h0} = photo.asset.metadata.dimensions
  const c = photo.crop ?? {top: 0, bottom: 0, left: 0, right: 0}
  const cw = Math.round(w0 * (1 - c.left - c.right))
  const ch = Math.round(h0 * (1 - c.top - c.bottom))
  const scale = Math.min(1, maxEdge / Math.max(cw, ch))
  const width = Math.round(cw * scale)
  const height = Math.round(ch * scale)
  const src = builder.image(photo).width(width).height(height).fit('max').quality(92).url()
  return {src, width, height}
}

export const ogImageUrl = (photo: Photo) =>
  builder.image(photo).width(1200).height(630).fit('crop').auto('format').url()
