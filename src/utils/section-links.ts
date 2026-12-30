interface SectionLinksOptions {
  /** Distance from the top of the window, in px, that a section must reach to be marked. */
  line: number;
  /** Mark the first link while the page is still above the first section. */
  markFirst?: boolean;
}

/** Scrolls the list just enough to show the link, without moving the page. */
function showInList(link: HTMLElement): void {
  let box = link.parentElement;
  while (
    box &&
    (box.scrollHeight <= box.clientHeight || getComputedStyle(box).overflowY !== 'auto')
  )
    box = box.parentElement;
  if (!box) return;

  const { top, bottom } = link.getBoundingClientRect();
  const area = box.getBoundingClientRect();
  if (top < area.top) box.scrollTop -= area.top - top;
  else if (bottom > area.bottom) box.scrollTop += bottom - area.bottom;
}

/**
 * Marks the link of the section being read with `aria-current`, for in-page link lists such
 * as a table of contents. Call it once per list: it keeps working across View Transitions.
 */
export function markCurrentSection(
  selector: string,
  { line, markFirst = false }: SectionLinksOptions,
): void {
  /** Section last asked for, by the page's URL or a click in the list. */
  let targetHash = '';

  const top = (link: HTMLAnchorElement): number =>
    document.getElementById(decodeURIComponent(link.hash.slice(1)))?.getBoundingClientRect().top ??
    Infinity;

  function update(): void {
    // Looked up on every call, because each View Transition replaces the list
    const links = [...document.querySelectorAll<HTMLAnchorElement>(selector)];
    let current = links.filter((link) => top(link) <= line).pop();
    if (markFirst) current ??= links[0];

    // The last sections can't scroll up to the line, so at the end of the page mark the
    // one that was asked for if it is still in view, or else the last one.
    const { scrollHeight } = document.documentElement;
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= scrollHeight - 2) {
      const target = links.find((link) => link.hash === targetHash);
      current = target && top(target) >= -1 ? target : links[links.length - 1];
    }

    const marked = links.find((link) => link.hasAttribute('aria-current'));
    if (marked === current) return;

    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
    showInList(current ?? links[0]);
  }

  function start(): void {
    targetHash = window.location.hash;
    update();
  }

  start();
  document.addEventListener('astro:page-load', start);
  document.addEventListener('scroll', update, { passive: true });
  document.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(selector);
    if (!link) return;
    targetHash = link.hash;
    update();
  });
}
