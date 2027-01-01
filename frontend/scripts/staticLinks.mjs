// Cleans up the rendered HTML that snapshot-pages.mjs saves for crawlers. The
// running app replaces this markup on mount, so visitors are not affected.

// GitHub Pages serves a page at /path/ and 301-redirects /path, so static links
// need the slash. Links to screens with no HTML file would be a 404 to a
// crawler, so they lose their href.
export function fixStaticLinks(html, pages) {
  const dropped = [];
  const linked = html.replace(/(<a\b[^>]*?) href="(\/(?!\/)[^"]*)"/g, (match, tag, href) => {
    const [, path, rest] = href.match(/^([^?#]*)(.*)$/s);
    // Home, already-slashed links and real files (anything with an extension).
    if (path.endsWith('/') || /\.[a-z0-9]+$/i.test(path)) return match;
    if (pages.has(path)) return `${tag} href="${path}/${rest}"`;
    dropped.push(href);
    return tag;
  });
  // Cloudflare rewrites email addresses into /cdn-cgi/l/email-protection, which
  // crawlers report as a broken page. These comments switch that off.
  const safe = linked.includes('mailto:') ? `<!--email_off-->${linked}<!--/email_off-->` : linked;
  return { html: safe, dropped };
}
