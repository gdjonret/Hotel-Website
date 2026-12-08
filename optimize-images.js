const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');

const imageRoot = path.join(__dirname, 'public', 'images');
const supported = new Set(['.jpg', '.jpeg', '.png']);

async function walk(directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  }));
  return nested.flat();
}

async function optimize(file) {
  if (!supported.has(path.extname(file).toLowerCase()) || file.endsWith('.backup')) return null;
  const before = (await fs.stat(file)).size;
  if (before < 300 * 1024) return null;
  const temporary = `${file}.optimized`;
  let pipeline = sharp(file).rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true });
  if (path.extname(file).toLowerCase() === '.png') pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 85 });
  else pipeline = pipeline.jpeg({ quality: 82, progressive: true, mozjpeg: true });
  await pipeline.toFile(temporary);
  const after = (await fs.stat(temporary)).size;
  if (after < before) await fs.rename(temporary, file);
  else await fs.unlink(temporary);
  return { file: path.relative(__dirname, file), before, after: Math.min(before, after) };
}

(async () => {
  const results = (await Promise.all((await walk(imageRoot)).map(optimize))).filter(Boolean);
  const before = results.reduce((sum, item) => sum + item.before, 0);
  const after = results.reduce((sum, item) => sum + item.after, 0);
  console.log(`Optimized ${results.length} images: ${(before / 1048576).toFixed(1)} MB -> ${(after / 1048576).toFixed(1)} MB`);
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
