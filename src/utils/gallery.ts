import type { ImageMetadata } from 'astro';

/**
 * Eagerly import every gallery photo as a processed Astro asset module.
 *
 * The glob pattern must be a static string literal (a Vite requirement — it's
 * analyzed at build time, not evaluated at runtime), so this scans the whole
 * gallery tree once; collectAlbumImages() below filters it per album.
 *
 * `eager: true` resolves each entry to `{ default: ImageMetadata }` directly
 * (width/height/format included) instead of a lazy import() thunk — fine for
 * ~100 images, and needed since these are read at build time in .astro
 * frontmatter, not lazily on the client.
 */
const galleryModules = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/img/gallery/**/*.{jpg,jpeg,png,gif,webp}',
  { eager: true },
);

const GALLERY_ROOT = '/src/assets/img/gallery/';

export interface AlbumImage {
  /** Path relative to the album's own folder, e.g. "sub/foo.jpg". Used for cover matching. */
  relPath: string;
  /** Processed image module — pass directly to <Image> or use .src/.width/.height. */
  image: ImageMetadata;
}

/**
 * List an album's images, relative to its own folder.
 * `folder` is relative to src/assets/img/gallery/ (e.g. "SSDW", "SSTL/Rover"),
 * or "." for loose files sitting directly in the gallery root.
 * When `recursive` is false, only files directly inside `folder` are
 * returned — used for albums that intentionally exclude a sibling
 * sub-album's own subfolder (e.g. SSTL's "Lab Life" vs. its Rover/CanSat
 * subfolders).
 */
export function collectAlbumImages(folder: string, recursive: boolean): AlbumImage[] {
  const prefix = folder === '.' ? GALLERY_ROOT : `${GALLERY_ROOT}${folder}/`;

  const results: AlbumImage[] = [];
  for (const [path, mod] of Object.entries(galleryModules)) {
    if (!path.startsWith(prefix)) continue;
    const relPath = path.slice(prefix.length);
    if (!recursive && relPath.includes('/')) continue;
    results.push({ relPath, image: mod.default });
  }

  results.sort((a, b) => a.relPath.localeCompare(b.relPath));
  return results;
}

/** Picks the cover image for an album: the named `cover` file if set, else the first alphabetically. */
export function findCoverImage(images: AlbumImage[], cover?: string): ImageMetadata | null {
  if (images.length === 0) return null;
  if (cover) {
    const match = images.find((i) => i.relPath === cover);
    if (match) return match.image;
  }
  return images[0].image;
}
