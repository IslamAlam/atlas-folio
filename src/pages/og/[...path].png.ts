/**
 * Dynamic OG image endpoint — generates a 1200×630 PNG for each blog post
 * and project at build time using Satori (SVG → rsvg → PNG).
 *
 * Generated URLs:
 *   /og/blog/<post-id>.png    (linked from Post.astro og:image)
 *   /og/project/<slug>.png   (linked from [slug].astro og:image)
 *   /og/site.png             (site-wide default: photo, name and research summary)
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { site } from '@config/site';
import { Resvg } from '@resvg/resvg-js';
import type { APIContext, GetStaticPathsResult } from 'astro';
import { getCollection } from 'astro:content';
import React from 'react';
import satori from 'satori';
import sharp from 'sharp';

// Load fonts once at module level (build-time only — never runs in the browser)
const fontRoot = resolve('node_modules/@fontsource/roboto/files');
const fontRegular = readFileSync(resolve(fontRoot, 'roboto-latin-400-normal.woff'));
const fontBold = readFileSync(resolve(fontRoot, 'roboto-latin-700-normal.woff'));

const FONTS = [
  {
    name: 'Roboto',
    data: fontRegular,
    weight: 400 as const,
    style: 'normal' as const,
  },
  {
    name: 'Roboto',
    data: fontBold,
    weight: 700 as const,
    style: 'normal' as const,
  },
];

const W = 1200;
const H = 630;
const AVATAR = 320;
const ACCENT = '#4e76a0'; // default accent; overridden below if theme.color is set

function accentColor(): string {
  const c = site.theme?.color?.light;
  return c && c !== 'auto' ? c : ACCENT;
}

/** Shorten to at most `max` characters, cutting at a word. */
function clip(value: string, max: number): string {
  if (value.length <= max) return value;
  return value.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

/** Build a satori element tree for the OG card of a post or project */
function ogCard(title: string, description: string | undefined, type: string) {
  const accent = accentColor();
  const authorLine = `${site.author.name}${type === 'post' ? ' · Blog' : type === 'project' ? ' · Projects' : ''}`;
  const desc = clip(description ?? '', 140);
  const hostname = site.url.replace(/^https?:\/\//, '');

  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        width: W,
        height: H,
        backgroundColor: '#ffffff',
        fontFamily: 'Roboto',
        position: 'relative',
        padding: '0',
      },
    },
    // Left accent bar
    React.createElement('div', {
      style: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        width: 12,
        backgroundColor: accent,
      },
    }),
    // Top stripe
    React.createElement('div', {
      style: {
        width: W,
        height: 8,
        backgroundColor: accent,
        flexShrink: 0,
      },
    }),
    // Main content
    React.createElement(
      'div',
      {
        style: {
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          padding: '52px 72px 44px 84px',
          justifyContent: 'space-between',
        },
      },
      // Author / section label
      React.createElement(
        'div',
        {
          style: {
            fontSize: 22,
            color: '#888888',
            fontWeight: 400,
            letterSpacing: '0.01em',
          },
        },
        authorLine,
      ),
      // Title block
      React.createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: 20 } },
        React.createElement(
          'div',
          {
            style: {
              fontSize: title.length > 60 ? 46 : title.length > 40 ? 52 : 60,
              fontWeight: 700,
              color: '#1a1a1a',
              lineHeight: 1.15,
            },
          },
          title,
        ),
        desc &&
          React.createElement(
            'div',
            {
              style: {
                fontSize: 26,
                color: '#555555',
                fontWeight: 400,
                lineHeight: 1.45,
              },
            },
            desc,
          ),
      ),
      // Footer
      React.createElement(
        'div',
        {
          style: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          },
        },
        React.createElement(
          'div',
          { style: { fontSize: 20, color: '#aaaaaa', fontWeight: 400 } },
          hostname,
        ),
        site.og.cardLabel &&
          React.createElement(
            'div',
            {
              style: {
                fontSize: 16,
                color: accent,
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              },
            },
            site.og.cardLabel,
          ),
      ),
    ),
  );
}

/** The profile photo as a PNG data URI (satori can't read WebP), or undefined without a local photo. */
async function avatarDataUri(): Promise<string | undefined> {
  const avatar = site.author.avatar;
  if (!avatar?.startsWith('/')) return undefined;
  const file = resolve('public', avatar.slice(1));
  if (!existsSync(file)) return undefined;
  const png = await sharp(file)
    .resize(AVATAR * 2, AVATAR * 2, { fit: 'cover' })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString('base64')}`;
}

/** Site-wide card: large type on a dark background, so it stays readable as a small thumbnail. */
function siteCard(avatar: string | undefined) {
  const { name, jobTitle, affiliation, researchSummary } = site.author;
  const text = (value: string, style: React.CSSProperties) =>
    value ? React.createElement('div', { style }, value) : null;

  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: W,
        height: H,
        padding: '0 72px',
        boxSizing: 'border-box',
        backgroundImage: 'linear-gradient(120deg, #0b1a26 0%, #0f2b42 60%, #12486b 100%)',
        color: '#ffffff',
        fontFamily: 'Roboto',
      },
    },
    React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'column', width: avatar ? 680 : 1056 } },
      text(name, { fontSize: 84, fontWeight: 700, lineHeight: 1.05, letterSpacing: '-0.02em' }),
      text([jobTitle, affiliation].filter(Boolean).join(' · '), {
        fontSize: 30,
        lineHeight: 1.35,
        color: '#8fd0f5',
        marginTop: 24,
      }),
      text(clip(researchSummary || site.description, 170), {
        fontSize: 32,
        lineHeight: 1.4,
        color: '#e3eef6',
        marginTop: 28,
      }),
    ),
    avatar &&
      React.createElement('img', {
        src: avatar,
        width: AVATAR,
        height: AVATAR,
        style: { borderRadius: AVATAR / 2, border: '6px solid #ffffff' },
      }),
  );
}

export async function getStaticPaths(): Promise<GetStaticPathsResult> {
  const posts = await getCollection('posts', (p) => !p.data.hidden && !p.data.draft);
  const projects = await getCollection('projects');

  return [
    // Default site-wide card — used as the OG/Twitter image fallback for
    // any page that doesn't have its own (site.og.image in site.ts).
    { params: { path: 'site' }, props: { type: 'website' } },
    ...posts.map((post) => ({
      params: { path: `blog/${post.id}` },
      props: {
        title: post.data.title,
        description: post.data.description,
        type: 'post',
      },
    })),
    ...projects.map((project) => ({
      params: { path: `project/${project.id}` },
      props: {
        title: project.data.title,
        description: project.data.description,
        type: 'project',
      },
    })),
  ];
}

export async function GET({ props }: APIContext) {
  const { title, description, type } = props as {
    title: string;
    description?: string;
    type: string;
  };

  const card =
    type === 'website' ? siteCard(await avatarDataUri()) : ogCard(title, description, type);
  const svg = await satori(card, {
    width: W,
    height: H,
    fonts: FONTS,
  });

  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: W } });
  const pngData = resvg.render().asPng();

  return new Response(new Uint8Array(pngData), {
    headers: { 'Content-Type': 'image/png' },
  });
}
