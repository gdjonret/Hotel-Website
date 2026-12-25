require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { rateLimit } = require('express-rate-limit');

// Import utilities
const env = require('./src/utils/env');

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
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com', 'https://www.googletagmanager.com', 'https://www.google.com', 'https://www.gstatic.com', 'https://va.vercel-scripts.com'],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net', 'https://cdnjs.cloudflare.com', 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://cdnjs.cloudflare.com', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", env.BACKEND_URL, 'https://www.google-analytics.com', 'https://region1.google-analytics.com', 'https://va.vercel-scripts.com', 'https://vitals.vercel-insights.com'],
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
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: env.isProduction() ? '7d' : 0,
  etag: true,
  immutable: false
}));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(express.json({ limit: '100kb' }));

const seoByPath = {
  '/': { title: "Hôtel Le Process N'Djamena | Réservation officielle", description: "Réservez votre séjour à l’Hôtel Le Process à N’Djamena : chambres confortables, restaurant, Wi-Fi et accueil personnalisé." },
  '/BookNow': { title: 'Réserver une chambre | Hôtel Le Process', description: 'Consultez les chambres et tarifs disponibles à l’Hôtel Le Process à N’Djamena.' },
  '/discover-chad': { title: 'Découvrir le Tchad | Hôtel Le Process', description: 'Préparez votre séjour et découvrez les sites, paysages et traditions du Tchad.' },
  '/restaurant-bar': { title: 'Restaurant et bar | Hôtel Le Process', description: 'Découvrez le restaurant et le bar de l’Hôtel Le Process à N’Djamena.' },
  '/privacy': { title: 'Confidentialité | Hôtel Le Process', description: 'Comment l’Hôtel Le Process utilise et protège vos informations personnelles.' },
  '/contact': { title: 'Contact | Hôtel Le Process', description: 'Contactez l’Hôtel Le Process à N’Djamena pour toute question sur votre séjour.' }
};
app.use((req, res, next) => {
  res.locals.siteUrl = env.SITE_URL;
  res.locals.currentPath = req.path;
  const publicSeo = seoByPath[req.path];
  res.locals.seo = publicSeo ? {
    ...publicSeo,
    canonical: `${env.SITE_URL}${req.path === '/' ? '/' : req.path}`,
    robots: 'index,follow'
  } : { title: 'Hôtel Le Process', description: '', canonical: '', robots: 'noindex,nofollow' };
  next();
});

app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const fetchSite = req.get('sec-fetch-site');
  const origin = req.get('origin');
  const allowedOrigins = new Set([env.FRONTEND_URL, ...env.CORS_ORIGINS]);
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
  legacyHeaders: false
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
