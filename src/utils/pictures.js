// Lets phones download a small copy of a photo. The copies are made by make-web-images.js.
const pictures = require('../content/pictures.json');

const copies = src => pictures[src]?.widths.map(width => `/images/web/${pictures[src].name}-${width}.webp ${width}w`).join(', ') || '';

// src, srcset, sizes and dimensions for an <img>. `sizes` says how wide the photo is on the page.
function picture(src, sizes) {
  const found = pictures[src];
  if (!found) return `src="${String(src).replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`;
  const usual = found.widths.find(width => width >= 800) || found.widths.at(-1);
  return `src="/images/web/${found.name}-${usual}.webp" srcset="${copies(src)}" sizes="${sizes}" width="${found.width}" height="${found.height}"`;
}

module.exports = { picture, copies };
