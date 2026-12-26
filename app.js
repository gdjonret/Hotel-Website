require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');

// Import utilities
const env = require('./src/utils/env');
const { findPage, toEnglish, translate } = require('./src/utils/localize');
const structured = require('./src/utils/structuredData');
const pictures = require('./src/utils/pictures');

// Import middleware
const { requestLogger, errorLogger, morganLogger } = require('./src/middleware/requestLogger');
const { errorHandler, notFoundHandler } = require('./src/middleware/errorHandler');

// Import routes
const pagesRouter = require('./src/routes/pages');
const publicBookingsRouter = require('./src/routes/publicBookings');

// Import CORS configuration
const corsConfig = require('./src/config/cors');

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(helmet({
  // With 'no-referrer', browsers send "Origin: null" and the check below refuses our own contact form
  referrerPolicy: { policy: 'same-origin' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://www.googletagmanager.com', 'https://www.google.com', 'https://www.gstatic.com', 'https://va.vercel-scripts.com'],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", env.BACKEND_URL, 'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com', 'https://va.vercel-scripts.com', 'https://vitals.vercel-insights.com'],
      frameSrc: ["'self'", 'https://www.google.com'],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: env.isProduction() ? [] : null
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(compression());

// CORS configuration
app.use(cors(corsConfig));

// Logging middleware
app.use(morganLogger);
app.use(requestLogger);

app.set("view engine", "ejs");
Object.assign(app.locals, pictures);
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: env.isProduction() ? '7d' : 0,
  etag: true,
  immutable: false
}));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));

// Addresses people and other websites may try, sent to the page they mean
const otherAddresses = {
  '/fr': '/', '/index.html': '/', '/home': '/', '/accueil': '/',
  '/chambres': '/BookNow', '/reservation': '/BookNow', '/rooms': '/en/BookNow', '/en/rooms': '/en/BookNow',
  '/restaurant': '/restaurant-bar', '/en/restaurant': '/en/restaurant-bar', '/faq': '/questions-frequentes'
};
app.use((req, res, next) => {
  const wanted = otherAddresses[req.path.toLowerCase().replace(/\/+$/, '')];
  if (wanted && ['GET', 'HEAD'].includes(req.method)) return res.redirect(301, wanted + req.url.slice(req.path.length));
  next();
});

// Each public page has a French address and an English one under /en. Requests for the English
// address use the same route as the French page; toEnglish() then fills in the English texts.
app.use((req, res, next) => {
  const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  const found = findPage(req.path);
  let lang = found ? found.lang : /^\/en(\/|$)/i.test(req.path) ? 'en' : 'fr';

  if (found && ['GET', 'HEAD'].includes(req.method)) {
    // One address per page: old ?lang= links, other capitals and a final slash all lead to it
    const asked = new URLSearchParams(query);
    if (['fr', 'en'].includes(asked.get('lang'))) lang = asked.get('lang');
    asked.delete('lang');
    if (req.path !== found.page[lang] || /[?&]lang=/.test(query)) {
      return res.redirect(301, found.page[lang] + (asked.size ? `?${asked}` : ''));
    }
  }

  const { page } = found || {};
  if (page) req.url = page.fr + query;
  const site = env.SITE_URL;
  res.set('Content-Language', lang);
  // Booking steps, data addresses and unknown pages stay out of search results
  if (!page && !['/sitemap.xml', '/robots.txt'].includes(req.path)) res.set('X-Robots-Tag', 'noindex, nofollow');
  const [title, description] = page ? page.text[lang] : ['Hôtel Le Process', ''];
  Object.assign(res.locals, {
    siteUrl: site,
    lang,
    currentPath: page ? page.fr : req.path,
    addresses: page ? { fr: page.fr, en: page.en } : null,
    followSavedLanguage: Boolean(page) && req.method === 'GET',
    tr: key => translate(lang, key),
    structured,
    seo: { title, description, canonical: page ? site + page[lang] : '', robots: page ? 'index,follow,max-image-preview:large' : 'noindex,nofollow' },
    structuredData: page ? [
      structured.hotel(site, lang),
      ...(page.fr === '/' ? [structured.website(site)] : []),
      ...(page.fr === '/' ? [] : [structured.breadcrumb(site + (lang === 'en' ? '/en' : '/'), title.split(' | ')[0], site + page[lang])])
    ] : []
  });

  if (lang === 'en') {
    const render = res.render.bind(res);
    res.render = (view, options) => render(view, options, (error, html) => (error ? next(error) : res.send(toEnglish(html))));
  }
  next();
});

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const fetchSite = req.get('sec-fetch-site');
  const origin = req.get('origin');
  const allowedOrigins = new Set([env.SITE_URL, env.FRONTEND_URL, ...env.CORS_ORIGINS]);
  if (fetchSite === 'cross-site' || (origin && !allowedOrigins.has(origin))) {
    return res.status(403).json({ error: 'Cross-site request rejected' });
  }
  next();
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});
const formLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  // Only messages sent count: guests on the hotel's Wi-Fi share one address
  skip: req => req.method !== 'POST',
  handler: (req, res) => res.status(429).render('pages/too-many')
});
app.use('/api', apiLimiter);
app.use('/contact', formLimiter);

// Use route modules
app.use('/', pagesRouter);
app.use('/api/bookings', publicBookingsRouter);

// Error handling middleware (must be last)
app.use(errorLogger);
app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  const PORT = env.PORT;
  app.listen(PORT, env.HOST, () => {
    console.log(`Server running at http://${env.HOST}:${PORT}`);
    if (env.isDevelopment()) env.logConfiguration();
  });
}

module.exports = app;
