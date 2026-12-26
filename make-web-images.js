// Makes the smaller WebP copies of the photos shown on the pages, in the sizes phones and computers need.
// The original photos are never changed. Run "npm run web-images" after adding a photo to the list,
// then the pages use the copies through src/utils/pictures.js.
const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');

const images = path.join(__dirname, 'public', 'images');
const WIDTHS = [480, 800, 1200];

// photo -> name of its copies (the name tells search engines what the photo shows)
const photos = {
  'Homepage15.png': 'reception-hotel-le-process-ndjamena',
  'reception.webp': 'salon-accueil-hotel-le-process-ndjamena',
  'services-banquet.webp': 'table-dressee-restaurant-hotel-le-process',
  'dining-room.webp': 'salle-a-manger-hotel-le-process',
  'Hotel.webp': 'salon-hotel-le-process-ndjamena',
  'barr.webp': 'bar-hotel-le-process-ndjamena',
  'gallery/dining-room.jpg': 'restaurant-buffet-hotel-le-process-ndjamena',
  'gallery/bar.jpg': 'bar-restaurant-hotel-le-process-ndjamena',
  'gallery/deluxe-room.jpg': 'chambre-deluxe-lit-ndjamena',
  'gallery/standard-room.jpg': 'chambre-standard-lit-ndjamena',
  'gallery/standard-bed.jpg': 'lit-chambre-standard-hotel-le-process',
  'Dessert.webp': 'dessert-restaurant-hotel-le-process',
  'chad/Ennedi.jpg': 'massif-ennedi-tchad',
  'chad/Zakouma.jpg': 'elephants-parc-zakouma-tchad',
  'chad/Lake-Chad.jpg': 'pirogue-lac-tchad',
  'chad/Traditional-Dance.jpg': 'danse-traditionnelle-tchad',
  'chad/Gum-arabic.jpg': 'gomme-arabique-tchad',
  'chebe.jpg': 'poudre-chebe-tchad'
};
for (const [folder, names] of Object.entries({ Deluxe: ['room', 'room1', 'room2', 'room3', 'room4', 'room5', 'room6'], Standard: ['room1', 'room2', 'room3', 'room4'] })) {
  names.forEach((name) => { photos[`rooms/${folder}/${name}.jpg`] = `chambre-${folder.toLowerCase()}-ndjamena-${name.replace('room', '') || '0'}`; });
}

(async () => {
  await fs.mkdir(path.join(images, 'web'), { recursive: true });
  const sizes = {};
  for (const [photo, name] of Object.entries(photos)) {
    const { width, height } = await sharp(path.join(images, photo)).metadata();
    const widths = [...new Set([...WIDTHS.filter(size => size < width), Math.min(width, photo === 'Homepage15.png' ? 1920 : 1200)])];
    for (const size of widths) {
      await sharp(path.join(images, photo)).resize({ width: size }).webp({ quality: 80, effort: 6 }).toFile(path.join(images, 'web', `${name}-${size}.webp`));
    }
    sizes[`/images/${photo.replace('Homepage15.png', 'Homepage15.webp')}`] = { name, width, height, widths };
  }
  await fs.writeFile(path.join(__dirname, 'src', 'content', 'pictures.json'), `${JSON.stringify(sizes, null, 2)}\n`);
  console.log(`${Object.keys(sizes).length} photos ready`);
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
