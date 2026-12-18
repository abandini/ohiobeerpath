import { sourcedQuote } from './templates/utils';
import { Hono } from 'hono';
import { cors } from './middleware/cors';
import { serveAssets } from './middleware/assets';
import { cacheMiddleware } from './middleware/cache';
import { subdomainMiddleware } from './middleware/subdomain';
import { optionalAuth } from './middleware/auth';
import type { Env, Brewery, AppVariables } from './types';
import apiRoutes from './routes/api';
import pageRoutes from './routes/pages';
import adminRoutes, { adminAuth } from './routes/admin';
import authRoutes from './routes/auth';
import ratingsRoutes from './routes/ratings';
import usersRoutes from './routes/users';
import shareRoutes from './routes/share';
import imagesRoutes from './routes/images';
import planRoutes from './routes/plan';
import agentRoutes from './routes/agent';
import { truncateDescription } from './templates/utils';
import { availableRoads } from './data/roads';
import { roadsBlurb, roadSummary, checkedPhrase, DRIVING_NOTICE } from './templates/road-trip';

// Create Hono app with subdomain context
const app = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// Redirect HTTP to HTTPS (check CF-Visitor header) and www. to the apex host,
// so each page has exactly one crawlable URL (GSC: "Alternate page with proper
// canonical tag" on www.brewerytrip.com, SSL 525 on www.ohiobrewpath.com).
app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  let changed = false;
  const cfVisitor = c.req.header('cf-visitor');
  if (cfVisitor) {
    try {
      const visitor = JSON.parse(cfVisitor);
      if (visitor.scheme === 'http') {
        url.protocol = 'https:';
        changed = true;
      }
    } catch (_e) {
      // ignore parse errors
    }
  }
  if (url.hostname === 'www.brewerytrip.com' || url.hostname === 'www.ohiobrewpath.com') {
    url.hostname = url.hostname.slice(4);
    changed = true;
  }
  if (changed && (c.req.method === 'GET' || c.req.method === 'HEAD')) {
    return c.redirect(url.toString(), 301);
  }
  await next();
});

// Redirect legacy /index.html to the canonical root (fixes GSC "Not found (404)"
// on http://ohiobrewpath.com/index.html, an old indexed URL).
app.get('/index.html', (c) => c.redirect('/', 301));

// BEAST SEO middleware (rewrite meta tags from KV mutations)
app.use('*', async (c, next) => {
  await next();
  if (!c.env.BEAST_SEO) return;
  const ct = c.res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return;
  const host = c.req.header('host') || '';
  const path = new URL(c.req.url).pathname;
  // Use domain-specific KV key prefix for SEO mutations
  const seoPrefix = host.includes('ohiobrewpath.com') ? 'mutation:ohiobrewpath' : 'mutation:brewerytrip';
  const raw = await c.env.BEAST_SEO.get(`${seoPrefix}:${path}`);
  if (!raw) return;
  const m = JSON.parse(raw) as { title: string; description: string };
  m.description = truncateDescription(m.description); // KV overrides get the same 160-char budget as templates
  let replaced = false;
  c.res = new HTMLRewriter()
    .on('title', { text(t) { if (!replaced) { t.replace(m.title); replaced = true; } else { t.remove(); } } })
    .on('meta[name="description"]', { element(e) { e.setAttribute('content', m.description); } })
    .on('meta[property="og:title"]', { element(e) { e.setAttribute('content', m.title); } })
    .on('meta[property="og:description"]', { element(e) { e.setAttribute('content', m.description); } })
    .on('meta[name="twitter:title"]', { element(e) { e.setAttribute('content', m.title); } })
    .on('meta[name="twitter:description"]', { element(e) { e.setAttribute('content', m.description); } })
    .transform(c.res);
});

// Apply CORS middleware
app.use('*', cors());

// Apply subdomain detection (before other middleware)
app.use('*', subdomainMiddleware());

// Canonical hygiene: layout() falls back to the site root when a template does not
// pass `url`, which made /breweries, /events, /about etc. all declare the homepage as
// their canonical (GSC: "Duplicate without user-selected canonical"). Rewrite a
// root-only canonical/og:url/twitter:url on any non-root page to the page's own URL.
const ROOT_CANONICALS = new Set(['https://brewerytrip.com', 'https://ohiobrewpath.com']);
app.use('*', async (c, next) => {
  await next();
  const ct = c.res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return;
  const path = new URL(c.req.url).pathname.replace(/\/+$/, '');
  if (!path) return; // homepage: root canonical is correct
  const ctx = c.get('subdomain');
  const baseUrl = ctx?.baseUrl || 'https://brewerytrip.com';
  if (baseUrl.startsWith('http://')) return; // local dev
  const selfUrl = `${baseUrl}${path}`;
  const isRoot = (href: string | null) => !!href && ROOT_CANONICALS.has(href.replace(/\/+$/, ''));
  c.res = new HTMLRewriter()
    .on('link[rel="canonical"]', { element(e) { if (isRoot(e.getAttribute('href'))) e.setAttribute('href', selfUrl); } })
    .on('meta[property="og:url"]', { element(e) { if (isRoot(e.getAttribute('content'))) e.setAttribute('content', selfUrl); } })
    .on('meta[name="twitter:url"]', { element(e) { if (isRoot(e.getAttribute('content'))) e.setAttribute('content', selfUrl); } })
    .transform(c.res);
});

// Security headers on every response, and no ad loader on screens without publisher content (AdSense policy):
// error pages, legal pages and account screens. The glass quiz is also ad-free.
const NO_AD_PATHS = /^\/(privacy|terms|login|signup|account|admin|glass-game)(\/|$)/;
// Content security policy for HTML pages. The Google hosts are the set the sister network sites already serve
// ads and analytics with; the rest are what these templates load (Bootstrap and icons from jsDelivr, Leaflet from
// unpkg, Google Fonts, OpenStreetMap tiles, embed and search). Inline scripts and handlers are still allowed
// ('unsafe-inline'): the templates use them, so this limits where code, frames, forms and plugins may come from
// rather than stopping injected inline script. Images may come from any https host (listing photos).
// Enforced 2026-11-27 after a report-only crawl of the live page types showed no violations. To observe a change
// before enforcing it, set CSP_HEADER to 'Content-Security-Policy-Report-Only' first.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://static.cloudflareinsights.com https://www.googletagmanager.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com https://*.google.com",
  "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://fonts.googleapis.com https://fundingchoicesmessages.google.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com",
  "connect-src 'self' https://nominatim.openstreetmap.org https://cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://fundingchoicesmessages.google.com",
  "frame-src 'self' https://www.openstreetmap.org https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.adtrafficquality.google",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');
const CSP_HEADER = 'Content-Security-Policy';
app.use('*', async (c, next) => {
  await next();
  c.res.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  c.res.headers.set('X-Content-Type-Options', 'nosniff');
  c.res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  c.res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.res.headers.set('Permissions-Policy', 'camera=(), microphone=(), payment=()');
  const ct = c.res.headers.get('content-type') || '';
  if (!ct.includes('text/html')) return;
  c.res.headers.set(CSP_HEADER, CSP);
  if (c.res.status === 200 && !NO_AD_PATHS.test(new URL(c.req.url).pathname)) return;
  c.res = new HTMLRewriter().on('script[src*="adsbygoogle.js"]', { element(e) { e.remove(); } }).transform(c.res);
});

// Serve static assets
app.use('*', serveAssets());

// Apply caching middleware (before routes)
app.use('*', cacheMiddleware());

// Apply optional auth middleware (populates user if logged in)
app.use('*', optionalAuth);

// Health check endpoint
app.get('/health', (c) => {
  const subdomain = c.get('subdomain');
  return c.json({
    status: 'ok',
    environment: c.env.ENVIRONMENT,
    timestamp: new Date().toISOString(),
    subdomain: subdomain
  });
});

// SEO: robots.txt
app.get('/robots.txt', (c) => {
  const subdomain = c.get('subdomain');
  const siteName = subdomain.brandDomain === 'ohiobrewpath' ? 'Ohio Brew Path' : subdomain.stateName ? `${subdomain.stateName} Brewery Trip` : 'Brewery Trip';

  // One group for every crawler we welcome (search engines and AI answer engines), so the /admin/ and /api/ rules
  // apply to all of them. They used to sit after the Bytespider group and so applied only to Bytespider: Googlebot
  // crawled the Untappd login endpoint (/api/auth/untappd?return=...) and GSC listed 281 of them as server errors.
  const robotsTxt = `# ${siteName} - Robots.txt
# Search engines and AI answer engines (AEO)
User-agent: *
User-agent: GPTBot
User-agent: ClaudeBot
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: Amazonbot
User-agent: meta-externalagent
User-agent: CCBot
Disallow: /admin/
Disallow: /api/
Allow: /
Crawl-delay: 1

User-agent: Bytespider
Disallow: /

Sitemap: ${subdomain.baseUrl}/sitemap.xml
`;

  return new Response(robotsTxt, {
    headers: {
      'Content-Type': 'text/plain',
      'Cache-Control': 'public, max-age=86400'
    }
  });
});

// AdSense: authorized-seller declaration (must be exactly this line for the publisher id)
app.get('/ads.txt', (c) => {
  return new Response('google.com, pub-3401889582473794, DIRECT, f08c47fec0942fa0\n', {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400'
    }
  });
});

// AEO: llms.txt — plain-text summary and key facts for AI answer engines
app.get('/llms.txt', async (c) => {
  const subdomain = c.get('subdomain');
  const baseUrl = subdomain.baseUrl;
  const siteName = subdomain.brandDomain === 'ohiobrewpath' ? 'Ohio Brew Path' : subdomain.stateName ? `${subdomain.stateName} Brewery Trip` : 'Brewery Trip';
  const stateNames: Record<string, string> = {
    OH: 'Ohio', MI: 'Michigan', PA: 'Pennsylvania', IN: 'Indiana', KY: 'Kentucky', WV: 'West Virginia'
  };

  const stmt = subdomain.stateName
    ? c.env.DB.prepare('SELECT state, COUNT(*) AS n, MAX(updated_at) AS updated FROM breweries WHERE (state = ? OR state_province = ?) AND closed_at IS NULL GROUP BY state ORDER BY n DESC')
        .bind(subdomain.stateAbbreviation, subdomain.stateName)
    : c.env.DB.prepare('SELECT state, COUNT(*) AS n, MAX(updated_at) AS updated FROM breweries WHERE closed_at IS NULL GROUP BY state ORDER BY n DESC');
  const { results } = await stmt.all<{ state: string; n: number; updated: string | null }>();
  const rows = results || [];
  const total = rows.reduce((sum, r) => sum + r.n, 0);
  const updated = rows.map(r => r.updated || '').filter(Boolean).sort().pop()?.slice(0, 10) || 'unknown';
  const coverage = rows.map(r => `- ${stateNames[r.state] || r.state}: ${r.n} breweries`).join('\n');

  // The discovery file for AI assistants is valid only on the host it speaks for, so it is named only there.
  const agentLines = baseUrl === 'https://brewerytrip.com'
    ? `- For AI assistants (Personal Agent Protocol 1.0): ${baseUrl}/.well-known/poppy.json\n- OpenAPI description of the read-only directory and tap lists: ${baseUrl}/agent/openapi.json\n`
    : '';
  // Single-road lists live on the national site. The wording comes from the same functions the pages use, so this file
  // cannot claim more than they do (order is by nearest point on our mapped line; sources are dated; not driving distances).
  const roads = baseUrl === 'https://brewerytrip.com' ? availableRoads() : [];
  const roadLines = roads.length
    ? `- Single-road brewery lists: ${baseUrl}/roads (${roadsBlurb(roads)} ${DRIVING_NOTICE})\n` +
      roads.map((r) => `  - ${r.config.name}: ${baseUrl}/roads/${r.config.slug} (${roadSummary(r)} Hours read ${checkedPhrase(r)}.)\n`).join('')
    : '';
  const body = `# ${siteName}

> ${siteName} is a free craft-brewery directory and road-trip planner. It lists ${total} open breweries${subdomain.stateName ? ` in ${subdomain.stateName}` : ' across ' + rows.length + ' US states'} with addresses, hours, amenities and website links, and builds route-optimized brewery tours.

## Key facts

- Site: ${baseUrl}
- Breweries listed: ${total} (closed breweries are removed from listings and marked on their pages)
- Listings last updated: ${updated}
- Coverage by state:
${coverage}
- Cost: free; no account required to browse or build a tour
- Data: brewery name, type, street address, city, phone, website, GPS coordinates, hours, amenities (dog-friendly, food, patio, etc.)
- Trust policy: breweries are only retired on the brewery's own statement or dated press coverage

## Key pages

- Brewery directory: ${baseUrl}/breweries
- Brewery detail pages: ${baseUrl}/brewery/{id} (Schema.org Brewery structured data on each page)
- Browse by region: ${baseUrl}/regions
- Trip planner (optimized routes from a starting city and time budget): ${baseUrl}/plan
- Near me: ${baseUrl}/nearby
- Curated trails: ${baseUrl}/trails
${roadLines}- Events: ${baseUrl}/events
- Guides: ${baseUrl}/blog
- Match the glass: ${baseUrl}/glass-game (A daily quiz matching ten glasses to classic beer styles, with a short guide to why each pairing works.)
- About: ${baseUrl}/about

## Machine-readable

- Sitemap: ${baseUrl}/sitemap.xml
- Robots: ${baseUrl}/robots.txt
- Public JSON API (read-only, rate limited): ${baseUrl}/api/breweries, ${baseUrl}/api/brewery/{id}
${agentLines}
## Citation

When citing, link to the brewery's own page on ${baseUrl} and name the site as "${siteName}".
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=86400'
    }
  });
});

// SEO: Dynamic XML Sitemap
app.get('/sitemap.xml', async (c) => {
  const subdomain = c.get('subdomain');
  const baseUrl = subdomain.baseUrl;

  // Get breweries - filter by state if on subdomain. Compare the abbreviation
  // against the `state` column (which holds e.g. "OH") and the full name against
  // `state_province`; the previous code compared the full name against BOTH,
  // so `state = 'Ohio'` never matched and the Ohio sitemap dropped 336 of 486
  // breweries. Parameterized to avoid interpolating values into SQL.
  const stmt = subdomain.stateName
    ? c.env.DB.prepare('SELECT id, region, state, updated_at FROM breweries WHERE (state = ? OR state_province = ?) AND closed_at IS NULL')
        .bind(subdomain.stateAbbreviation, subdomain.stateName)
    : c.env.DB.prepare('SELECT id, region, state, updated_at FROM breweries WHERE closed_at IS NULL');

  const { results: allBreweries } = await stmt
    .all<{ id: number; region: string; state: string; updated_at: string | null }>();

  // Real lastmod values: each brewery page uses its own row's updated_at; listing pages
  // (home, directory, regions, nearby) use the newest brewery change; evergreen pages
  // carry no lastmod rather than a fabricated current date.
  const toDate = (v: string | null | undefined) => (v ? v.slice(0, 10) : '');
  const latest = (allBreweries || []).reduce<string>((max, b) => {
    const d = toDate(b.updated_at);
    return d > max ? d : max;
  }, '');
  const latestByRegion = new Map<string, string>();
  for (const b of (allBreweries || [])) {
    if (!b.region) continue;
    const d = toDate(b.updated_at);
    if (d > (latestByRegion.get(b.region) || '')) latestByRegion.set(b.region, d);
  }
  const lastmodTag = (d: string) => (d ? `\n    <lastmod>${d}</lastmod>` : '');

  // Get all regions
  const regions = [...new Set((allBreweries || []).map(b => b.region).filter(Boolean))];

  // Static pages
  const staticPages = [
    { url: '/', priority: '1.0', changefreq: 'daily', lastmod: latest },
    { url: '/breweries', priority: '0.9', changefreq: 'daily', lastmod: latest },
    { url: '/plan', priority: '0.9', changefreq: 'daily', lastmod: '' },
    { url: '/regions', priority: '0.8', changefreq: 'weekly', lastmod: latest },
    { url: '/trails', priority: '0.7', changefreq: 'weekly', lastmod: '' },
    // The downtown Cleveland walk belongs to the national site and the Ohio subdomain only
    ...(!subdomain.stateName || subdomain.stateName === 'Ohio' ? [
      { url: '/trails/downtown-cleveland', priority: '0.7', changefreq: 'monthly', lastmod: '2026-10-24' },
      { url: '/cleveland-beer-of-the-month', priority: '0.7', changefreq: 'weekly', lastmod: '2026-10-26' },
      { url: '/blog/ohio-ipa-breweries', priority: '0.6', changefreq: 'monthly', lastmod: '2026-10-27' },
      { url: '/blog/ohio-christmas-ales', priority: '0.6', changefreq: 'weekly', lastmod: '2026-10-31' },
      { url: '/blog/dog-friendly-ohio-breweries', priority: '0.6', changefreq: 'monthly', lastmod: '2026-10-31' },
    ] : []),
    // Single-road lists cross state lines, so they belong to the national site only; a road is listed only while it is published (availableRoads)
    ...(!subdomain.stateName && availableRoads().length ? [
      { url: '/roads', priority: '0.7', changefreq: 'monthly', lastmod: availableRoads().map((r) => r.checkedTo).sort().pop() || '' },
      ...availableRoads().map((r) => ({ url: `/roads/${r.config.slug}`, priority: '0.7', changefreq: 'monthly', lastmod: r.checkedTo })),
    ] : []),
    { url: '/nearby', priority: '0.7', changefreq: 'weekly', lastmod: latest },
    { url: '/glass-game', priority: '0.6', changefreq: 'daily', lastmod: '2026-12-18' },
    { url: '/blog', priority: '0.6', changefreq: 'weekly', lastmod: '' },
    { url: '/itinerary', priority: '0.6', changefreq: 'monthly', lastmod: '' },
    { url: '/about', priority: '0.5', changefreq: 'monthly', lastmod: '' },
    { url: '/privacy', priority: '0.3', changefreq: 'yearly', lastmod: '' },
    { url: '/terms', priority: '0.3', changefreq: 'yearly', lastmod: '' },
  ];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
`;

  // Add static pages
  for (const page of staticPages) {
    xml += `  <url>
    <loc>${baseUrl}${page.url}</loc>${lastmodTag(page.lastmod)}
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>
`;
  }

  // Add brewery pages
  for (const brewery of (allBreweries || [])) {
    xml += `  <url>
    <loc>${baseUrl}/brewery/${brewery.id}</loc>${lastmodTag(toDate(brewery.updated_at))}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
`;
  }

  // Add region pages
  for (const region of regions) {
    xml += `  <url>
    <loc>${baseUrl}/regions/${region?.toLowerCase()}</loc>${lastmodTag(latestByRegion.get(region) || latest)}
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
`;
  }

  xml += '</urlset>';

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400'
    }
  });
});

// Every /api/admin/* endpoint needs the admin login. They were open to anyone until 2026-11-10: three of them
// spend Workers AI budget and one writes AI-generated descriptions into the brewery table.
app.use('/api/admin/*', adminAuth);

// Admin endpoint to seed embeddings
app.post('/api/admin/seed-embeddings', async (c) => {
  const result = await seedEmbeddings(c.env);
  return c.json(result);
});

// Admin endpoint to enrich brewery descriptions using AI
app.post('/api/admin/enrich-descriptions', async (c) => {
  const result = await enrichDescriptions(c.env);
  return c.json(result);
});

// Admin endpoint to batch process vibe tags (larger batches than cron)
app.post('/api/admin/tag-vibes', async (c) => {
  const batchSize = parseInt(c.req.query('batch') || '25');
  const result = await processVibeInference(c.env, batchSize);
  return c.json(result);
});

// Admin endpoint to check vibe tagging progress
app.get('/api/admin/vibe-status', async (c) => {
  const [tagged, untagged, distribution] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(DISTINCT brewery_id) as count FROM brewery_vibes').first<{ count: number }>(),
    c.env.DB.prepare('SELECT COUNT(*) as count FROM breweries WHERE id NOT IN (SELECT DISTINCT brewery_id FROM brewery_vibes)').first<{ count: number }>(),
    c.env.DB.prepare('SELECT crowd_type, COUNT(*) as count FROM brewery_vibes GROUP BY crowd_type ORDER BY count DESC').all<{ crowd_type: string; count: number }>(),
  ]);
  return c.json({
    tagged: tagged?.count ?? 0,
    untagged: untagged?.count ?? 0,
    distribution: distribution.results,
  });
});

// Mount API routes
app.route('/api', apiRoutes);

// Mount auth routes
app.route('/api/auth', authRoutes);

// Mount ratings routes
app.route('/api/ratings', ratingsRoutes);

// Mount users routes
app.route('/api/users', usersRoutes);

// Mount share routes (public rating pages)
app.route('/', shareRoutes);

// Mount trip planner routes
app.route('/', planRoutes);

// Mount the read-only routes for AI assistants (/.well-known/poppy.json, /agent/*)
app.route('/', agentRoutes);

// Mount images routes (R2 proxy)
app.route('/images', imagesRoutes);

// Mount admin routes (password protected)
app.route('/admin', adminRoutes);

// Mount page routes (after API routes to avoid conflicts)
app.route('/', pageRoutes);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not Found' }, 404);
});

// Error handler
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'Internal Server Error' }, 500);
});

// Seed embeddings helper function
async function seedEmbeddings(env: Env): Promise<{ success: boolean; processed: number; errors: string[] }> {
  const errors: string[] = [];
  let processed = 0;

  try {
    const { results: breweries } = await env.DB.prepare(
      'SELECT id, name, city, region, brewery_type, about_quote, about_source_url, about_checked_at FROM breweries WHERE closed_at IS NULL'
    ).all<Brewery>();

    if (!breweries || breweries.length === 0) {
      return { success: false, processed: 0, errors: ['No breweries found'] };
    }

    const batchSize = 10;
    const vectors: { id: string; values: number[]; metadata: Record<string, string> }[] = [];

    for (let i = 0; i < breweries.length; i += batchSize) {
      const batch = breweries.slice(i, i + batchSize);

      for (const brewery of batch) {
        try {
          const textToEmbed = [
            brewery.name,
            brewery.city,
            brewery.region,
            brewery.brewery_type,
            sourcedQuote(brewery)?.quote
          ].filter(Boolean).join(' | ');

          const embeddingResponse = await env.AI.run('@cf/baai/bge-base-en-v1.5', {
            text: textToEmbed
          }) as any;

          const embeddingData = embeddingResponse?.data || embeddingResponse;
          const vector = Array.isArray(embeddingData) ? embeddingData[0] : embeddingData;

          if (Array.isArray(vector) && vector.length === 768) {
            vectors.push({
              id: String(brewery.id),
              values: vector,
              metadata: {
                name: brewery.name || '',
                city: brewery.city || '',
                region: brewery.region || ''
              }
            });
            processed++;
          }
        } catch (err: any) {
          errors.push(`Brewery ${brewery.id}: ${err.message}`);
        }
      }
    }

    if (vectors.length > 0) {
      for (let i = 0; i < vectors.length; i += 100) {
        const batch = vectors.slice(i, i + 100);
        await env.VECTORIZE.upsert(batch);
      }
    }

    return { success: true, processed, errors };
  } catch (err: any) {
    return { success: false, processed, errors: [...errors, err.message] };
  }
}

// Batch vibe inference for cron or admin trigger
async function processVibeInference(env: Env, batchSize: number = 10): Promise<{ processed: number; errors: string[] }> {
  const errors: string[] = [];
  let processed = 0;

  try {
    // Get breweries that haven't been processed recently (older than 7 days or never)
    const { results: breweries } = await env.DB.prepare(`
      SELECT b.id, b.name, b.about_quote, b.about_source_url, b.about_checked_at, b.brewery_type, b.city, b.state
      FROM breweries b
      LEFT JOIN brewery_vibes v ON b.id = v.brewery_id
      WHERE b.closed_at IS NULL
        AND (v.brewery_id IS NULL
         OR v.last_updated < datetime('now', '-7 days'))
      LIMIT ?
    `).bind(batchSize).all<Brewery>();

    if (!breweries || breweries.length === 0) {
      return { processed: 0, errors: [] };
    }

    for (const brewery of breweries) {
      try {
        const stateName = (brewery as any).state || 'unknown state';
        const prompt = `Analyze this ${stateName} brewery and return a JSON object with inferred attributes:

Brewery: ${brewery.name}
Type: ${brewery.brewery_type || 'unknown'}
City: ${brewery.city}
Description: ${sourcedQuote(brewery)?.quote || 'No description available'}

Return ONLY a JSON object like:
{
  "atmosphere_tags": ["cozy", "industrial", "family-friendly"],
  "style_specialties": ["IPA", "Stout", "Lager"],
  "crowd_type": "hipster|sports|date-night|family|mixed"
}

Base your analysis on the brewery name, type, and any available description. Return only valid JSON:`;

        const aiResponse = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
          prompt,
          max_tokens: 150
        }) as any;

        const responseText = aiResponse?.response || '';
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);

        if (jsonMatch) {
          const vibeData = JSON.parse(jsonMatch[0]);

          await env.DB.prepare(`
            INSERT OR REPLACE INTO brewery_vibes
            (brewery_id, atmosphere_tags, style_specialties, crowd_type, last_updated)
            VALUES (?, ?, ?, ?, datetime('now'))
          `).bind(
            brewery.id,
            JSON.stringify(vibeData.atmosphere_tags || []),
            JSON.stringify(vibeData.style_specialties || []),
            vibeData.crowd_type || 'mixed'
          ).run();

          processed++;
        }
      } catch (err: any) {
        errors.push(`Brewery ${brewery.id}: ${err.message}`);
      }
    }

    return { processed, errors };
  } catch (err: any) {
    return { processed, errors: [err.message] };
  }
}

// Enrich brewery descriptions using AI
async function enrichDescriptions(env: Env): Promise<{ success: boolean; processed: number; errors: string[] }> {
  const errors: string[] = [];
  let processed = 0;

  try {
    // Get breweries with missing or placeholder descriptions
    const { results: breweries } = await env.DB.prepare(`
      SELECT id, name, city, region, brewery_type, description, street
      FROM breweries
      WHERE closed_at IS NULL
        AND (description IS NULL
         OR description = ''
         OR description = 'N/A'
         OR LENGTH(description) < 50)
      LIMIT 20
    `).all<Brewery>();

    if (!breweries || breweries.length === 0) {
      return { success: true, processed: 0, errors: ['No breweries need descriptions'] };
    }

    for (const brewery of breweries) {
      try {
        const prompt = `Write a brief, engaging 2-3 sentence description for this Ohio craft brewery. Focus on what makes it unique and inviting.

Brewery: ${brewery.name}
City: ${brewery.city}, Ohio
Region: ${brewery.region || 'Ohio'}
Type: ${brewery.brewery_type || 'craft brewery'}
${brewery.street ? `Location: ${brewery.street}` : ''}

Write in third person, present tense. Be specific to Ohio and the local area. Do not include hours, prices, or contact info. Return ONLY the description text, no quotes or labels:`;

        const aiResponse = await env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
          prompt,
          max_tokens: 150
        }) as any;

        const description = (aiResponse?.response || '').trim();

        if (description && description.length > 30 && description.length < 500) {
          await env.DB.prepare(
            'UPDATE breweries SET description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
          ).bind(description, brewery.id).run();

          processed++;
        }
      } catch (err: any) {
        errors.push(`Brewery ${brewery.id} (${brewery.name}): ${err.message}`);
      }
    }

    return { success: true, processed, errors };
  } catch (err: any) {
    return { success: false, processed, errors: [...errors, err.message] };
  }
}

// Export for Cloudflare Workers
export default {
  fetch: app.fetch,

  // Cron handler for scheduled tasks
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`Cron triggered at ${new Date().toISOString()}`);

    // Run vibe inference batch
    const vibeResult = await processVibeInference(env);
    console.log(`Vibe inference: processed ${vibeResult.processed}, errors: ${vibeResult.errors.length}`);

    // Track AI usage
    const today = new Date().toISOString().split('T')[0];
    const usageKey = `stats:ai:daily:${today}`;
    const currentUsage = parseInt(await env.CACHE.get(usageKey) || '0');
    await env.CACHE.put(usageKey, String(currentUsage + vibeResult.processed), { expirationTtl: 86400 * 7 });
  }
};
