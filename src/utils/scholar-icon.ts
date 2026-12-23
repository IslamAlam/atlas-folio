import academicons from '@iconify-json/academicons/icons.json';

export interface BadgeIcon {
  /** SVG markup inside the <svg> element. */
  body: string;
  width: number;
  height: number;
}

const { body, width } = academicons.icons['google-scholar'] as { body: string; width?: number };

/**
 * The site's Google Scholar icon for the React badges, which can't use astro-icon.
 * Import it only in page frontmatter and pass it down as a prop: a browser script that
 * imports this file would ship the whole icon set.
 */
export const scholarIcon: BadgeIcon = {
  body,
  width: width ?? academicons.width,
  height: academicons.height,
};
