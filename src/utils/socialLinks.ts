import { site } from '@config/site';
import { withBase } from '@utils/base';

export interface SocialLink {
  href: string;
  /** Short label — used for the compact icon row (aria-label/title). */
  label: string;
  icon: string;
  /** Full descriptive sentence — used for the expanded, accessible list (e.g. the Contact page). */
  text: string;
  /**
   * True only for the CV entry. `href` still points at /cv/ as a no-JS
   * fallback, but consumers should intercept the click and call
   * openCVPdf() (see utils/cv-pdf-client.ts) to generate the PDF directly
   * instead of navigating to the CV page.
   */
  generatesPdf?: boolean;
  /**
   * True for the small subset shown in space-constrained surfaces (the
   * identity sidebar on inner pages). The homepage sidebar and the Contact
   * page still show the full set — this doesn't hide anything, it just
   * flags which ones are also appropriate for a 5-6-icon row.
   */
  primary?: boolean;
}

/**
 * Builds the list of configured social/contact links from site.socials.
 * Single source of truth for both the compact icon row (SocialLinks.astro)
 * and the expanded descriptive list (contact.astro) — add a new platform
 * here once and both surfaces pick it up automatically.
 */
export function getSocialLinks(): SocialLink[] {
  const s = site.socials;
  const name = site.author.name;
  const links: SocialLink[] = [];

  if (s.email) {
    links.push({
      href: `mailto:${s.email}`,
      label: 'Email',
      icon: 'fa-solid:envelope',
      text: `Send an email to ${name}`,
      primary: true,
    });
  }
  if (s.x_username) {
    links.push({
      href: `https://x.com/${s.x_username}`,
      label: 'X (Twitter)',
      icon: 'fa-brands:twitter',
      text: `Follow ${name} on X (Twitter)`,
    });
  }
  if (s.linkedin_username) {
    links.push({
      href: `https://www.linkedin.com/in/${s.linkedin_username}`,
      label: 'LinkedIn',
      icon: 'fa-brands:linkedin',
      text: `${name} on LinkedIn`,
      primary: true,
    });
  }
  if (s.github_username) {
    links.push({
      href: `https://github.com/${s.github_username}`,
      label: 'GitHub',
      icon: 'fa-brands:github',
      text: `Follow ${name} on GitHub`,
      primary: true,
    });
  }
  if (s.gitlab_username) {
    links.push({
      href: `https://gitlab.com/${s.gitlab_username}`,
      label: 'GitLab',
      icon: 'fa-brands:gitlab',
      text: `Follow ${name} on GitLab`,
    });
  }
  if (s.scholar_userid !== undefined) {
    links.push({
      href: s.scholar_userid
        ? `https://scholar.google.com/citations?user=${s.scholar_userid}`
        : 'https://scholar.google.com/',
      label: 'Google Scholar',
      icon: 'academicons:google-scholar',
      text: `${name} on Google Scholar`,
      primary: true,
    });
  }
  if (s.orcid_id) {
    links.push({
      href: `https://orcid.org/${s.orcid_id}`,
      label: 'ORCID',
      icon: 'academicons:orcid',
      text: `${name} on ORCID`,
      primary: true,
    });
  }
  if (s.inspire_id) {
    links.push({
      href: `https://inspirehep.net/authors/${s.inspire_id}`,
      label: 'InspireHEP',
      icon: 'academicons:inspire',
      text: `${name} on InspireHEP`,
    });
  }
  if (s.researchgate_username) {
    links.push({
      href: `https://www.researchgate.net/profile/${s.researchgate_username}`,
      label: 'ResearchGate',
      icon: 'academicons:researchgate',
      text: `${name} on ResearchGate`,
    });
  }
  if (s.arxiv_id) {
    links.push({
      href: `https://arxiv.org/a/${s.arxiv_id}.html`,
      label: 'arXiv',
      icon: 'academicons:arxiv',
      text: `${name}'s papers on arXiv`,
    });
  }
  if (s.webofscience_id) {
    links.push({
      href: `https://www.webofscience.com/wos/author/record/${s.webofscience_id}`,
      label: 'Web of Science',
      icon: 'academicons:clarivate',
      text: `${name} on Web of Science`,
    });
  }
  if (s.researcherid_id) {
    links.push({
      href: `https://www.researcherid.com/rid/${s.researcherid_id}`,
      label: 'ResearcherID',
      icon: 'academicons:researcherid',
      text: `${name} on ResearcherID`,
    });
  }
  if (s.scopus_id) {
    links.push({
      href: `https://www.scopus.com/authid/detail.uri?authorId=${s.scopus_id}`,
      label: 'Scopus',
      icon: 'academicons:scopus',
      text: `${name} on Scopus`,
    });
  }
  if (s.semantic_scholar_id) {
    // Semantic Scholar routes by the trailing numeric ID — the name-slug
    // segment just needs to be present and URL-safe, it isn't validated.
    const slug = name.replace(/\s+/g, '-');
    links.push({
      href: `https://www.semanticscholar.org/author/${slug}/${s.semantic_scholar_id}`,
      label: 'Semantic Scholar',
      icon: 'academicons:semantic-scholar',
      text: `${name} on Semantic Scholar`,
    });
  }
  if (s.youtube_id) {
    links.push({
      href: `https://www.youtube.com/@${s.youtube_id}`,
      label: 'YouTube',
      icon: 'fa-brands:youtube',
      text: `Subscribe to ${name} on YouTube`,
    });
  }
  if (s.instagram_username) {
    links.push({
      href: `https://www.instagram.com/${s.instagram_username}`,
      label: 'Instagram',
      icon: 'fa-brands:instagram',
      text: `Follow ${name} on Instagram`,
    });
  }
  if (s.mastodon_url) {
    links.push({
      href: s.mastodon_url,
      label: 'Mastodon',
      icon: 'fa-brands:mastodon',
      text: `Follow ${name} on Mastodon`,
    });
  }
  if (s.bluesky_handle) {
    links.push({
      href: `https://bsky.app/profile/${s.bluesky_handle}`,
      label: 'Bluesky',
      icon: 'fa-brands:twitter',
      text: `Follow ${name} on Bluesky`,
    });
  }
  if (s.medium_username) {
    links.push({
      href: `https://medium.com/@${s.medium_username}`,
      label: 'Medium',
      icon: 'fa-brands:medium',
      text: `Read ${name} on Medium`,
    });
  }
  if (s.cv_pdf) {
    links.push({
      href: withBase('/cv/'),
      label: 'CV',
      icon: 'fa-solid:file-pdf',
      text: `View ${name}'s CV`,
      generatesPdf: true,
    });
  }
  if (s.rss_icon) {
    links.push({
      href: `${site.base}/rss.xml`,
      label: 'RSS',
      icon: 'fa-solid:rss',
      text: `Subscribe to ${name}'s RSS feed`,
    });
  }

  return links;
}
