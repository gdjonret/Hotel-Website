// Renders the English pages on the server, so search engines and visitors get real English pages.
// Templates hold French text; every data-i18n element is filled from public/locales/en here.
const pages = require('../content/pages');
const texts = { fr: require('../../public/locales/fr/translation.json'), en: require('../../public/locales/en/translation.json') };

const byAddress = new Map();
pages.forEach(page => ['fr', 'en'].forEach(lang => byAddress.set(page[lang].toLowerCase(), { page, lang })));

// Public page at this address, ignoring capitals and a final slash
const findPage = path => byAddress.get(path.toLowerCase().replace(/\/+$/, '') || '/');

const translate = (lang, key) => {
  const value = key.split('.').reduce((node, part) => node?.[part], texts[lang]);
  return typeof value === 'string' ? value : undefined;
};

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function lookup(key, count) {
  if (count === undefined) return translate('en', key);
  const form = Number(count) === 1 ? 'one' : 'other';
  return (translate('en', `${key}_${form}`) ?? translate('en', key))?.replaceAll('{{count}}', count);
}

const setAttribute = (tag, name, value) => {
  const attribute = `${name}="${escapeHtml(value)}"`;
  const existing = new RegExp(`(\\s)${name}="[^"]*"`);
  return existing.test(tag) ? tag.replace(existing, (_, space) => space + attribute) : tag.replace(/>$/, ` ${attribute}>`);
};

// French address on this site -> English address; other links stay as they are
function englishLink(link) {
  const [, path, rest] = link.match(/^([^?#]*)(.*)$/);
  const found = path.startsWith('/') && findPage(path);
  return found ? found.page.en + rest : link;
}

function toEnglish(html) {
  return html
    .replace(/<html lang="fr"/, '<html lang="en"')
    .replace(/(<([a-z][a-z0-9]*)\s[^<>]*?data-i18n="([^"]+)"[^<>]*>)([^<]*)/g, (whole, tag, name, key, content) => {
      const attribute = key.match(/^\[([^\]]+)\](.+)$/);
      const text = lookup(attribute ? attribute[2] : key, tag.match(/data-i18n-count="([^"]*)"/)?.[1]);
      if (text === undefined) return whole;
      if (attribute) return setAttribute(tag, attribute[1], text) + content;
      if (name === 'input' || name === 'textarea') return setAttribute(tag, 'placeholder', text) + content;
      return tag + escapeHtml(text);
    })
    .replace(/(<(?:a|form)\s[^<>]*?(?:href|action)=")([^"]*)"/g, (_, start, link) => `${start}${englishLink(link)}"`);
}

module.exports = { findPage, toEnglish, translate, englishLink };
