/**
 * Sitemap: every public page in both languages, each pointing to its translation
 */
const env = require('./env');
const pages = require('../content/pages');

function generateSitemap() {
  const site = env.SITE_URL;
  const links = page => [['fr', page.fr], ['en', page.en], ['x-default', page.fr]]
    .map(([lang, path]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${site}${path}"/>\n`).join('');
  const urls = pages.flatMap(page => [page.fr, page.en].map(path =>
    `  <url>\n    <loc>${site}${path}</loc>\n${links(page)}  </url>\n`)).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}</urlset>`;
}

module.exports = { generateSitemap };
