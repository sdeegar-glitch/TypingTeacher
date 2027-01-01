import { describe, it, expect } from 'vitest';
import { fixStaticLinks } from './staticLinks.mjs';

const pages = new Set(['/', '/tests', '/login', '/typing-drills', '/blog/a']);
const fix = (html) => fixStaticLinks(html, pages).html;

describe('fixStaticLinks', () => {
  it('adds the trailing slash GitHub Pages would otherwise redirect to', () => {
    expect(fix('<a class="x" href="/tests">T</a>')).toBe('<a class="x" href="/tests/">T</a>');
    expect(fix('<a href="/blog/a">A</a>')).toBe('<a href="/blog/a/">A</a>');
  });

  it('keeps the query and hash after the slash', () => {
    expect(fix('<a href="/typing-drills?keys=a%2Cs#top">D</a>')).toBe('<a href="/typing-drills/?keys=a%2Cs#top">D</a>');
  });

  it('leaves home, external, mailto, asset and already-correct links alone', () => {
    const html = '<a href="/">h</a><a href="https://x.com/a">x</a><a href="//cdn.x/a">c</a><a href="mailto:a@b.co">m</a><a href="/sitemap.xml">s</a><a href="/tests/">t</a>';
    expect(fix(html)).toContain(html);
  });

  it('drops the href of links to pages that do not exist as files, and reports them', () => {
    const out = fixStaticLinks('<a class="x" href="/dashboard">D</a>', pages);
    expect(out.html).toBe('<a class="x">D</a>');
    expect(out.dropped).toEqual(['/dashboard']);
  });

  it('stops Cloudflare rewriting email addresses into a 404 link', () => {
    expect(fix('<p><a href="mailto:a@b.co">a@b.co</a></p>'))
      .toBe('<!--email_off--><p><a href="mailto:a@b.co">a@b.co</a></p><!--/email_off-->');
  });
});
