/**
 * Text edits behind `yarn setup` (scripts/setup.ts): turns the demo's config and data files into
 * the ones a new site starts from. Pure (no file access), so it can be unit-tested.
 */
import ts from 'typescript';

export interface Answers {
  name: string;
  email: string;
  /** Site origin, e.g. https://jane-doe.org */
  url: string;
  jobTitle: string;
  affiliation: string;
  location: string;
  researchSummary: string;
  github: string;
  scholar: string;
  orcid: string;
  linkedin: string;
}

/** A site address as an origin without a slash at the end; null when it isn't one. */
export function cleanUrl(input: string): string | null {
  const match = /^(https?:\/\/)?([^\s/:?#@]+\.[^\s/:?#@.]+|localhost)(:\d+)?\/?$/i.exec(
    input.trim(),
  );
  return match && `${match[1] ?? 'https://'}${match[2]}${match[3] ?? ''}`;
}

/**
 * A username typed as `jane`, `@jane` or a profile link. `before` is what precedes it in the link,
 * e.g. `github.com/`. Null when it can't be one.
 */
export function usernameFrom(input: string, before: string): string | null {
  const text = input.trim();
  const at = text.toLowerCase().indexOf(before);
  const name = at === -1 ? text.replace(/^@/, '') : text.slice(at + before.length);
  const username = at === -1 ? name : name.replace(/[/?&#].*$/, '');
  return /^[^\s/@:?&#=]+$/.test(username) ? username : null;
}

type Literal = string | undefined;

/** A TypeScript string literal, or `undefined` for an empty value. */
const literal = (value: Literal): string =>
  value === undefined
    ? 'undefined'
    : `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The value itself, without the `as …` that follows it in site.ts. */
function unwrap(node: ts.Expression): ts.Expression {
  return ts.isAsExpression(node) || ts.isParenthesizedExpression(node)
    ? unwrap(node.expression)
    : node;
}

function findProperty(object: ts.Expression, name: string): ts.PropertyAssignment | undefined {
  const target = unwrap(object);
  if (!ts.isObjectLiteralExpression(target)) return undefined;
  return target.properties.find(
    (p): p is ts.PropertyAssignment =>
      ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === name,
  );
}

/** The value at a dotted path inside `export const site = { … }`. */
function findValue(file: ts.SourceFile, path: string): ts.Expression {
  let value: ts.Expression | undefined;
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    const site = statement.declarationList.declarations.find(
      (d) => d.name.getText(file) === 'site',
    );
    if (site?.initializer) value = site.initializer;
  }
  for (const name of path.split('.')) value = value && findProperty(value, name)?.initializer;
  if (!value) throw new Error(`src/config/site.ts has no "${path}" setting.`);
  return unwrap(value);
}

const parse = (source: string): ts.SourceFile =>
  ts.createSourceFile('site.ts', source, ts.ScriptTarget.Latest, true);

/** Replace settings in site.ts by dotted path. Comments and types stay as they are. */
export function setSiteValues(source: string, values: Record<string, Literal>): string {
  const file = parse(source);
  const edits = Object.entries(values)
    .map(([path, value]) => ({ node: findValue(file, path), text: literal(value) }))
    .sort((a, b) => b.node.getStart(file) - a.node.getStart(file));
  let result = source;
  for (const { node, text } of edits) {
    result = result.slice(0, node.getStart(file)) + text + result.slice(node.getEnd());
  }
  return result;
}

const labelOf = (item: ts.Expression): string => {
  const label = findProperty(item, 'label')?.initializer;
  return label && ts.isStringLiteral(label) ? label.text : '';
};

const childrenOf = (item: ts.Expression): ts.ArrayLiteralExpression | undefined => {
  const children = findProperty(item, 'children')?.initializer;
  return children && ts.isArrayLiteralExpression(children) ? children : undefined;
};

const navItems = (file: ts.SourceFile): ts.ArrayLiteralExpression => {
  const items = findValue(file, 'navbar.items');
  if (!ts.isArrayLiteralExpression(items)) throw new Error('navbar.items is not a list.');
  return items;
};

/** Labels of every page in the menu, including those inside dropdowns. */
export function menuLabels(source: string): string[] {
  return navItems(parse(source)).elements.flatMap((item) => {
    const children = childrenOf(item);
    return children ? children.elements.map(labelOf) : [labelOf(item)];
  });
}

/** Take pages out of the menu. A dropdown that ends up empty goes too. */
export function hideFromMenu(source: string, hidden: string[]): string {
  const file = parse(source);
  const items = navItems(file);
  const drop = new Set(hidden.map((label) => label.toLowerCase()));
  const keep = (item: ts.Expression) => !drop.has(labelOf(item).toLowerCase());

  const kept = items.elements.flatMap((item) => {
    const children = childrenOf(item);
    if (!children) return keep(item) ? [item.getText(file)] : [];
    const inside = children.elements.filter(keep).map((child) => child.getText(file));
    if (inside.length === 0) return [];
    return [`{ label: ${literal(labelOf(item))}, children: [${inside.join(', ')}] }`];
  });
  return `${source.slice(0, items.getStart(file))}[${kept.join(', ')}]${source.slice(items.getEnd())}`;
}

/** What the answers change in site.ts. Empty social links are switched off. */
export function siteValues(answers: Answers): Record<string, Literal> {
  const { name, jobTitle, affiliation, location } = answers;
  const about = [jobTitle, affiliation].filter(Boolean);
  return {
    title: name,
    description: [`Personal website of ${name}`, about.join(' at ')].filter(Boolean).join(', '),
    'author.name': name,
    'author.email': answers.email,
    'author.jobTitle': jobTitle,
    'author.affiliation': affiliation,
    'author.location': location,
    'author.researchSummary': answers.researchSummary,
    'author.subtitle': about.map(escapeHtml).join(' &nbsp;·&nbsp; '),
    'author.moreInfo': [affiliation, location]
      .filter(Boolean)
      .map((line) => `<p>${escapeHtml(line)}</p>`)
      .join(''),
    'socials.email': answers.email || undefined,
    'socials.github_username': answers.github || undefined,
    'socials.scholar_userid': answers.scholar || undefined,
    'socials.orcid_id': answers.orcid || undefined,
    'socials.linkedin_username': answers.linkedin || undefined,
    'publications.authorLastName': undefined,
    'blog.description': '',
    'og.image': '/og/site.png',
    'og.title': '',
    'og.cardLabel': '',
  };
}

/** The comment block at the top of a data file, which documents its format. */
export function leadingComment(source: string, marker: '#' | '%'): string {
  const lines = source.split('\n');
  const end = lines.findIndex((line) => !line.startsWith(marker));
  return lines.slice(0, end === -1 ? lines.length : end).join('\n');
}

const quote = (value: string): string => JSON.stringify(value);

/** src/data/cv.yml with the answers filled in and one commented example per main section. */
export function starterCv(answers: Answers): string {
  const field = (key: string, value: string) => (value ? [`  ${key}: ${quote(value)}`] : []);
  return `${[
    '# RenderCV YAML format: https://docs.rendercv.com/',
    "# Used by the CV page when site.cv.format is 'rendercv'. Remove the # to use an example.",
    '',
    'cv:',
    ...field('name', answers.name),
    ...field('location', answers.location),
    ...field('email', answers.email),
    ...field('website', answers.url),
    ...field('summary', answers.researchSummary),
    '',
    '  sections:',
    '    education: []',
    '    #  - institution: Example University',
    '    #    area: Physics',
    '    #    degree: PhD',
    '    #    start_date: 2020-09',
    '    #    end_date: 2024-06',
    '',
    '    experience: []',
    '    #  - company: Example Institute',
    '    #    position: Postdoctoral Researcher',
    '    #    location: Example City',
    '    #    start_date: 2024-09',
    '    #    end_date: present',
    '    #    highlights:',
    '    #      - What you work on',
  ].join('\n')}\n`;
}

/** src/data/resume.json (JSON Resume) with the answers filled in. */
export function starterResume(answers: Answers): string {
  const { name, jobTitle, email, url, researchSummary } = answers;
  return `${JSON.stringify(
    {
      basics: { name, label: jobTitle, email, url, summary: researchSummary },
      work: [],
      education: [],
      publications: [],
      awards: [],
      skills: [],
      languages: [],
      interests: [],
    },
    null,
    2,
  )}\n`;
}
