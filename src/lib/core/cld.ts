// Resolves a RASTER image path (png/jpg/…) to Cloudinary's CDN when configured,
// or keeps the local /public path as a fallback. SVGs and any non-raster asset
// are always kept local (they are tiny and some are referenced from shipped JS).
//
// Only the (public) cloud name is needed to deliver images — the API key/secret
// live only in the upload script. Keep FOLDER in sync with
// scripts/upload-cloudinary.mjs (CLOUDINARY_FOLDER).

const CLOUD = import.meta.env.PUBLIC_CLOUDINARY_CLOUD_NAME
const FOLDER = 'mypage'
const TRANSFORM = 'f_auto,q_auto'
const RASTER = /\.(png|jpe?g|gif|webp|avif|ico)$/i

// `transform` replaces the default delivery transform (e.g. a crop or width).
export function cld(path: string, transform: string = TRANSFORM): string {
  if (!CLOUD || !path.startsWith('/img/') || !RASTER.test(path)) return path

  const noExt = path.replace(/^\/img\//, '').replace(/\.[^./]+$/, '')
  return `https://res.cloudinary.com/${CLOUD}/image/upload/${transform}/${FOLDER}/${noExt}`
}

// Responsive srcset for a Cloudinary image: one URL per width, same transform otherwise.
export function cldSrcset(path: string, widths: number[], transform: string): string {
  return widths.map(w => `${cld(path, `${transform},w_${w}`)} ${w}w`).join(', ')
}
