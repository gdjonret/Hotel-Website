const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../app');

test('homepage renders with hardened headers and one title', async () => {
  const response = await request(app).get('/').expect(200);
  assert.match(response.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(response.headers['x-powered-by'], undefined);
  assert.equal((response.text.match(/<title>/g) || []).length, 1);
  assert.match(response.text, /rel="canonical" href="https:\/\/www.hotel-leprocess.com\/"/);
});

test('unknown browser page renders a branded 404', async () => {
  const response = await request(app).get('/does-not-exist').set('Accept', 'text/html').expect(404);
  assert.match(response.text, /Page introuvable/);
});

test('booking proxy exposes create only', async () => {
  await request(app).get('/api/bookings').expect(404);
  await request(app).delete('/api/bookings/1').expect(404);
});

test('booking creation requires validated data and an idempotency key', async () => {
  const response = await request(app).post('/api/bookings').send({}).expect(400);
  assert.equal(response.body.error, 'Validation failed');
  assert.ok(response.body.details.some(item => item.field === 'idempotency-key'));
});

test('admin page is hidden when credentials are not configured', async () => {
  await request(app).get('/admin/room-types').expect(404);
});

test('cross-site mutations are rejected', async () => {
  await request(app).post('/contact').set('Origin', 'https://attacker.example').send({}).expect(403);
});

test('the site accepts bookings and messages from its own pages', async () => {
  const own = 'https://www.hotel-leprocess.com';
  await request(app).post('/api/bookings').set('Origin', own).send({}).expect(400); // reaches validation
  const page = await request(app).post('/contact').set('Origin', own).type('form').send({}).expect(200);
  // 'no-referrer' would make browsers send "Origin: null" with the contact form
  assert.equal(page.headers['referrer-policy'], 'same-origin');
});

const backendClient = require('../src/services/backendClient');
const addDays = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const validBooking = () => ({
  checkInDate: addDays(10), checkOutDate: addDays(12), adults: 2, roomType: 'Chambre Standard', roomTypeId: 2,
  guestName: 'Test & Co', guestEmail: 'test@example.com', guestPhone: '+235 66000000', currency: 'XAF'
});
const postBooking = key => request(app).post('/api/bookings').set('Idempotency-Key', key).send(validBooking());

test('a rejected booking can be retried, a successful one is replayed', async (t) => {
  const post = t.mock.method(backendClient, 'post', async () => { throw { status: 409, data: {} }; });
  const key = '11111111-1111-4111-8111-111111111111';
  const rejected = await postBooking(key).expect(409);
  assert.equal(rejected.body.code, 'ROOM_UNAVAILABLE');

  post.mock.mockImplementation(async (_url, payload) => ({ data: { ...payload, bookingReference: 'REF1' } }));
  const created = await postBooking(key).expect(201);
  assert.equal(created.body.guestName, 'Test & Co');
  await postBooking(key).expect(201);
  assert.equal(post.mock.callCount(), 2);
});

test('booking failures explain what happened', async (t) => {
  let failure = { status: 500, data: { error: 'Internal Server Error' } };
  let available = 0;
  t.mock.method(backendClient, 'post', async () => { throw failure; });
  t.mock.method(backendClient, 'get', async url => ({
    data: url.includes('availability') ? [{ roomType: 'STANDARD SINGLE ', available }] : [{ id: 2, name: 'STANDARD SINGLE ' }]
  }));

  const soldOut = await postBooking('22222222-2222-4222-8222-222222222222').expect(409);
  assert.equal(soldOut.body.code, 'ROOM_UNAVAILABLE');

  available = 3;
  const failed = await postBooking('33333333-3333-4333-8333-333333333333').expect(500);
  assert.equal(failed.body.code, 'BOOKING_FAILED');

  failure = { status: 500, message: 'timeout' };
  const unknown = await postBooking('44444444-4444-4444-8444-444444444444').expect(502);
  assert.equal(unknown.body.code, 'BOOKING_UNCONFIRMED');
});

const axios = require('axios');

test('health check reports whether the backend works', async (t) => {
  const get = t.mock.method(axios, 'get', async () => ({ data: [] }));
  await request(app).get('/health').expect(200);
  get.mock.mockImplementation(async () => { throw new Error('down'); });
  const response = await request(app).get('/health').expect(503);
  assert.equal(response.body.backend, 'unavailable');
});

test('booking page answers quickly when the backend hangs', async (t) => {
  const get = t.mock.method(axios, 'get', async () => { throw new Error('timeout'); });
  await request(app).get('/BookNow').expect(200);
  assert.ok(get.mock.calls[0].arguments[1].timeout <= 10000);
});

test('booking page only lets guests book rooms that are free for their dates', async (t) => {
  const rooms = [
    { id: 1, name: 'Deluxe Room', capacity: 2, baseRate: 25000, images: '[]' },
    { id: 2, name: 'STANDARD SINGLE ', capacity: 2, baseRate: 20000, images: 'broken' }
  ];
  let free = [{ roomType: 'Deluxe Room', available: 3 }];
  t.mock.method(axios, 'get', async (url) => {
    if (!url.endsWith('/availability')) return { data: rooms };
    if (!free) throw new Error('down');
    return { data: free };
  });
  const load = async (adults) => (await request(app).get(`/BookNow?checkIn=2030-01-04&checkOut=2030-01-07&adults=${adults}`).expect(200)).text;

  const page = await load(1);
  assert.equal(page.match(/data-book /g).length, 1);
  assert.equal(page.match(/disabled data-i18n="bookNow.unavailable"/g).length, 1);
  assert.match(page, /data-checked-for="2030-01-04\|2030-01-07\|1"/);

  assert.match(await load(5), /il vous faut 3 chambres/);

  free = [];
  assert.match(await load(1), /Aucune chambre libre du 4 au 7 janvier/);

  free = null; // availability unknown: nothing can be booked
  const unknown = await load(1);
  assert.doesNotMatch(unknown, /data-book /);
  assert.match(unknown, /data-checked-for=""/);
});

test('booking page texts exist in both languages', async (t) => {
  t.mock.method(axios, 'get', async () => ({ data: [] }));
  const fs = require('node:fs');
  const source = fs.readFileSync('views/pages/BookNow.ejs', 'utf8') + fs.readFileSync('public/js/pages/bookNow.js', 'utf8');
  const keys = new Set([...source.matchAll(/(?:bookNow|booking|a11y)\.[a-zA-Z]+(?=["'])/g)].map(match => match[0]));
  for (const lang of ['fr', 'en']) {
    const texts = JSON.parse(fs.readFileSync(`public/locales/${lang}/translation.json`, 'utf8'));
    for (const key of keys) {
      const [group, name] = key.split('.');
      assert.ok(texts[group][name] || texts[group][`${name}_other`], `${key} missing in ${lang}`);
    }
  }
});

test('booking steps keep the elements their scripts fill, in both languages', async () => {
  const fs = require('node:fs');
  const read = (file) => fs.readFileSync(file, 'utf8');
  const steps = { '/GuestDetails': 'guestDetails', '/Checkout': 'checkout', '/confirmation': 'confirmation' };
  const keys = new Set();
  for (const [address, name] of Object.entries(steps)) {
    const { text } = await request(app).get(address).expect(200);
    const script = read(`public/js/pages/${name}.js`) + read('public/js/lib/stay-card.js');
    for (const [, id] of script.matchAll(/(?:getElementById|setText|set)\('([a-zA-Z]+)'/g)) assert.ok(text.includes(`id="${id}"`), `${address} needs #${id}`);
    for (const [, id] of script.matchAll(/^\s+(review[A-Z][a-zA-Z]+):/gm)) assert.ok(text.includes(`id="${id}"`), `${address} needs #${id}`);
    assert.equal((text.match(/aria-current="step"/g) || []).length, 1);
    for (const [, key] of (text + script).matchAll(/['"\]]((?:bookingSteps|guestDetails|checkout|confirmation)\.[a-zA-Z.]+)(?=['"])/g)) keys.add(key);
  }
  for (const lang of ['fr', 'en']) {
    const texts = JSON.parse(read(`public/locales/${lang}/translation.json`));
    const lookup = (key) => key.split('.').reduce((node, part) => node?.[part], texts);
    for (const key of keys) assert.equal(typeof (lookup(key) ?? lookup(`${key}_other`)), 'string', `${key} missing in ${lang}`);
  }
});

test('booking bar gets the lowest price and guest limit, and copes without them', async (t) => {
  const get = t.mock.method(axios, 'get', async () => ({ data: [{ name: 'Deluxe Room', baseRate: 25000, capacity: 2 }, { name: 'STANDARD SINGLE ', baseRate: 20000, capacity: 3 }] }));
  const response = await request(app).get('/api/stay-options').expect(200);
  assert.deepEqual(response.body, { maxGuests: 3, fromRate: 20000, rates: { standard: 20000, deluxe: 25000 } });
  get.mock.mockImplementation(async () => { throw new Error('down'); });
  await request(app).get('/api/stay-options').expect(503);
});

test('guest details are never written to the logs', async (t) => {
  const lines = [];
  for (const method of ['log', 'error', 'warn']) t.mock.method(console, method, (...args) => lines.push(require('node:util').inspect(args, { depth: 9 })));
  t.mock.method(axios, 'post', async () => { throw new Error('down'); });
  t.mock.method(backendClient, 'get', async () => ({ data: [] }));
  t.mock.method(backendClient, 'post', async () => { throw { status: 500, data: {} }; });
  await request(app).post('/contact').type('form').send({ name: 'Secret Guest', email: 'secret@example.com', subject: 'x', message: 'private words' });
  await request(app).post('/api/bookings').set('Idempotency-Key', '22222222-2222-4222-8222-222222222222').send({ ...validBooking(), guestName: 'Secret Guest', guestEmail: 'secret@example.com' });
  await request(app).post('/api/bookings').type('json').send('{"guestName":"Secret Guest"');
  assert.doesNotMatch(lines.join('\n'), /Secret Guest|secret@example|private words/);
});

test('every page renders with files that exist', async () => {
  const fs = require('node:fs');
  for (const page of ['/', '/restaurant-bar', '/discover-chad', '/contact', '/privacy', '/GuestDetails', '/Checkout', '/confirmation']) {
    const { text } = await request(app).get(page).expect(200);
    for (const [, file] of text.matchAll(/["'(\s](\/(?:css|js|images)\/[^"'?)\s]+)/g)) {
      assert.ok(fs.existsSync(`public${decodeURI(file)}`), `${page} uses missing ${file}`);
    }
  }
});

test('restaurant page texts match the French translations and exist in English', async () => {
  const fr = require('../public/locales/fr/translation.json');
  const en = require('../public/locales/en/translation.json');
  const lookup = (texts, key) => key.split('.').reduce((node, part) => node?.[part], texts);
  const normalise = (text) => text.replace(/&amp;/g, '&').replace(/&#39;/g, "'").trim();
  const { text } = await request(app).get('/restaurant-bar').expect(200);
  const elements = [...text.matchAll(/data-i18n="(restaurant\.[^"]+)">([^<]*)</g)];
  assert.ok(elements.length > 70);
  for (const [, key, shown] of elements) {
    assert.equal(normalise(shown), lookup(fr, key), key);
    assert.equal(typeof lookup(en, key), 'string', `${key} is missing in English`);
  }
});


const publicPages = require('../src/content/pages');
const roomList = [
  { id: 1, name: 'Deluxe Room', capacity: 2, baseRate: 25000, images: '[]', amenitiesJson: '{"equipment":["Air conditioning"]}' },
  { id: 2, name: 'STANDARD SINGLE ', capacity: 2, baseRate: 20000, images: '[]' }
];
const plain = (text) => text.replace(/&#39;/g, "'").replace(/&#34;|&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

test('every public page is complete for search engines in both languages', async (t) => {
  t.mock.method(axios, 'get', async () => ({ data: roomList }));
  const site = 'https://www.hotel-leprocess.com';
  const seen = new Set();
  for (const page of publicPages) {
    for (const lang of ['fr', 'en']) {
      const address = page[lang];
      const { text } = await request(app).get(address).expect(200);
      const [title, description] = page.text[lang];
      assert.ok(title.length <= 60 && description.length <= 160, `${address} title or description too long`);
      assert.ok(!seen.has(title) && seen.add(title), `${address} repeats a title`);
      assert.match(text, new RegExp(`<html lang="${lang}"`));
      assert.equal(plain(text.match(/<title>([^<]*)/)[1]), title);
      for (const tag of [`rel="canonical" href="${site}${address}"`, `hreflang="fr" href="${site}${page.fr}"`, `hreflang="en" href="${site}${page.en}"`, `property="og:url" content="${site}${address}"`]) {
        assert.equal(text.split(tag).length, 2, `${address} needs ${tag} once`);
      }
      assert.equal((text.match(/<h1/g) || []).length, 1, `${address} needs one main title`);
      assert.equal((text.match(/id="main"/g) || []).length, 1, `${address} needs one main part`);
      const [data] = [...text.matchAll(/<script type="application\/ld\+json">([^<]*)</g)].map((match) => JSON.parse(match[1]));
      assert.equal(data['@graph'][0].geo.latitude, 12.1063747);
      for (const [, link] of text.matchAll(/<(?:a|form)\s[^<>]*?(?:href|action)="(\/[^"#?]*)/g)) {
        const target = publicPages.find((item) => item.fr === link || item.en === link);
        assert.equal(target?.[lang], link, `${address} links to ${link}`);
      }
    }
  }
});

test('English pages are sent in English', async (t) => {
  t.mock.method(axios, 'get', async () => ({ data: roomList }));
  const en = require('../public/locales/en/translation.json');
  for (const page of publicPages) {
    const { text } = await request(app).get(page.en).expect(200);
    for (const [, tag, key, shown] of text.matchAll(/(<[a-z0-9]+\s[^<>]*?data-i18n="([^"[]+)"[^<>]*>)([^<]*)/g)) {
      const count = tag.match(/data-i18n-count="(\d+)"/)?.[1];
      const lookup = (name) => name.split('.').reduce((node, part) => node?.[part], en);
      const expected = (count && lookup(`${key}_${count === '1' ? 'one' : 'other'}`)) || lookup(key);
      assert.equal(typeof expected, 'string', `${key} missing in English`);
      assert.equal(plain(/^<textarea/.test(tag) ? tag.match(/placeholder="([^"]*)"/)[1] : shown), expected.replaceAll('{{count}}', count).trim(), `${page.en} ${key}`);
    }
  }
  const missing = await request(app).get('/en/nothing').set('Accept', 'text/html').expect(404);
  assert.match(missing.text, /Page not found/);
});

test('old and mistyped addresses lead to the one right address', async () => {
  for (const [from, to] of [['/?lang=en', '/en'], ['/contact?lang=fr', '/contact'], ['/BookNow?lang=en&adults=2', '/en/BookNow?adults=2'], ['/contact/', '/contact'], ['/booknow', '/BookNow'], ['/en/', '/en']]) {
    await request(app).get(from).expect(301).expect('Location', to);
  }
  await request(app).get('/Signin').expect(404);
  const { text } = await request(app).get('/sitemap.xml').expect(200);
  assert.equal(text.match(/<loc>/g).length, publicPages.length * 2);
});

test('room pages still work when the booking system does not answer', async (t) => {
  t.mock.method(axios, 'get', async () => { throw new Error('down'); });
  await request(app).get('/chambres/deluxe').expect(200);
});

test('the hotel shows 4 stars and never offers airport transfers', async (t) => {
  t.mock.method(axios, 'get', async () => ({ data: roomList }));
  const home = (await request(app).get('/').expect(200)).text;
  assert.match(home, /"starRating":\{"@type":"Rating","ratingValue":4\}/);
  assert.match(home, /"@type":"WebSite"/);
  assert.match(home, /"@type":"ReserveAction"/);
  for (const page of publicPages) {
    for (const address of [page.fr, page.en]) {
      const { text } = await request(app).get(address).expect(200);
      const own = text.replace(/<p data-i18n="testimonials\.[^>]*>[^<]*/g, ''); // guests' own words stay
      for (const [sentence] of own.matchAll(/[^.<>"]*transfer[^.<>"]*/gi)) {
        assert.match(plain(sentence), /n’organise pas|does not arrange|Proposez-vous|Do you offer/, `${address}: ${sentence}`);
      }
    }
  }
});

test('the contact form refuses only spam and keeps what the guest typed', async (t) => {
  const post = t.mock.method(axios, 'post', async () => ({ data: {} }));
  const send = async (message, address = '/contact') => (await request(app).post(address).type('form').send({ name: 'Claire <b>', email: 'claire@example.test', subject: 'Réserver une chambre', message })).text;
  for (const message of ['Bonjour Monsieur, à quelle heure est le petit-déjeuner ?', 'Can I pay in EUR or USD please?']) {
    assert.match(await send(message), /Message envoyé/);
  }
  assert.equal(post.mock.callCount(), 2);
  assert.match(await send('Hello there, all good', '/en/contact'), /Thank you, Claire &lt;b&gt;\. We’ll reply to claire@example\.test/);
  const refused = await send('You are a <winner> today');
  assert.match(refused, /You are a &lt;winner&gt; today<\/textarea>/);
  assert.match(refused, /value="Claire &lt;b&gt;"/);
  assert.equal(post.mock.callCount(), 3);
  // The page keeps its own copy of the rules: it must not refuse more than the server
  assert.doesNotMatch(refused, /USD\|EUR/);
});

test('looking at the contact page is never limited, sending many messages is', async () => {
  for (let i = 0; i < 25; i++) await request(app).get('/contact').set('X-Forwarded-For', '203.0.113.9').expect(200);
  let last;
  for (let i = 0; i < 21; i++) last = await request(app).post('/en/contact').set('X-Forwarded-For', '203.0.113.9').type('form').send({});
  assert.equal(last.status, 429);
  assert.match(last.text, /One moment, please/);
});

test('the chosen room comes first and prices never mention taxes', async (t) => {
  t.mock.method(axios, 'get', async () => ({ data: roomList }));
  const { text } = await request(app).get('/en/BookNow?room=standard').expect(200);
  assert.ok(text.indexOf('data-label="Chambre Standard"') < text.indexOf('data-label="Chambre Deluxe"'));
  assert.match(text, /25,000 FCFA/);
  for (const page of publicPages) for (const address of [page.fr, page.en]) {
    assert.doesNotMatch((await request(app).get(address)).text, /\btax(e|es)?\b/i, address);
  }
});

test('search engines see the public pages and not the private ones', async () => {
  for (const page of publicPages) {
    const { headers } = await request(app).get(page.en).expect(200);
    assert.equal(headers['x-robots-tag'], undefined);
    assert.equal(headers['content-language'], 'en');
  }
  for (const address of ['/GuestDetails', '/Checkout', '/confirmation', '/nope', '/api/stay-options']) {
    assert.equal((await request(app).get(address)).headers['x-robots-tag'], 'noindex, nofollow', address);
  }
  await request(app).get('/rooms?room=deluxe').expect(301).expect('location', '/en/BookNow?room=deluxe');
  await request(app).get('/fr/').expect(301).expect('location', '/');
});

test('every photo copy named in the pages exists', () => {
  const pictures = require('../src/content/pictures.json');
  for (const [photo, { name, widths }] of Object.entries(pictures)) {
    for (const width of widths) assert.ok(require('node:fs').existsSync(`${__dirname}/../public/images/web/${name}-${width}.webp`), `${photo} ${width}`);
  }
});
