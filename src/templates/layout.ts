// Base HTML layout using template literals
import type { SubdomainContext } from '../types';
import { animationStyles, animationScripts } from './components/animations';
import { jsonLd, escapeAttr, truncateDescription } from './utils';
import { availableRoads } from '../data/roads';

// Google AdSense publisher account. The meta tag verifies site ownership; the loader
// script runs Auto ads (no manual ad units). ads.txt is served from src/index.ts.
export const ADSENSE_CLIENT = 'ca-pub-3401889582473794';

// Outbound-click tracking, same event and parameters as the domain-hub Worker sites (OUTBOUND_CLICK_JS in
// domain-hub src/worker.js), so the cross-site link report counts clicks from here. GA4's enhanced-measurement
// click never showed up in this property, so the page sends its own "outbound_click": link_domain and link_url
// (origin + path only, no query or fragment, max 100 chars). Links within the same registrable domain
// (brewerytrip.com and its state subdomains, www) are internal and send nothing. Installs once per page; it only
// calls the page's gtag(), so it loads nothing and follows whatever consent state gtag already has.
export const OUTBOUND_CLICK_JS = `<script>if(!window.__btOC){window.__btOC=1;document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(!a||!window.gtag)return;var u;try{u=new URL(a.href,location.href)}catch(x){return}var b=function(h){return h.replace(/^www\\./,"").split(".").slice(-2).join(".")};if(!/^https?:$/.test(u.protocol)||b(u.hostname)===b(location.hostname))return;gtag("event","outbound_click",{link_domain:u.hostname,link_url:(u.origin+u.pathname).slice(0,100),outbound:true,transport_type:"beacon"})},true)}</script>`;

interface LayoutOptions {
  description?: string;
  image?: string;
  imageAlt?: string;
  extraJsonLd?: Record<string, unknown>[];
  url?: string;
  subdomain?: SubdomainContext;
  extraCss?: string[];
  extraJs?: string[];
  noindex?: boolean; // closed breweries: keep the page reachable, keep it out of search results
}

// Site branding based on subdomain and brand domain - exported for use by other templates
export function getSiteBranding(subdomain?: SubdomainContext) {
  if (!subdomain || subdomain.isMultiState) {
    return {
      siteName: 'Brewery Trip',
      tagline: 'Plan Your Ultimate Brewery Tour',
      heroTitle: "Discover America's Craft Beer Scene",
      stateBadge: null,
      geoRegion: 'US',
      geoPlace: 'United States',
      crossPromo: null as { text: string; url: string; cta: string } | null
    };
  }
  // Ohio Brew Path — dedicated Ohio brand
  if (subdomain.brandDomain === 'ohiobrewpath') {
    return {
      siteName: 'Ohio Brew Path',
      tagline: "Your Guide to Ohio's Craft Breweries",
      heroTitle: "Explore Ohio's Craft Beer Scene",
      stateBadge: 'OHIO',
      geoRegion: 'US-OH',
      geoPlace: 'Ohio',
      crossPromo: {
        text: 'Planning a multi-state brewery trip?',
        url: 'https://brewerytrip.com',
        cta: 'Explore BreweryTrip.com'
      }
    };
  }
  return {
    siteName: `${subdomain.stateName} Brewery Trip`,
    tagline: `Explore ${subdomain.stateName}'s Best Craft Breweries`,
    heroTitle: `Discover ${subdomain.stateName}'s Craft Beer Scene`,
    stateBadge: subdomain.stateName?.toUpperCase() || null,
    geoRegion: `US-${getStateAbbr(subdomain.stateName || '')}`,
    geoPlace: subdomain.stateName || '',
    crossPromo: null as { text: string; url: string; cta: string } | null
  };
}

// State name to abbreviation
function getStateAbbr(state: string): string {
  const abbrs: Record<string, string> = {
    'Ohio': 'OH', 'Michigan': 'MI', 'Indiana': 'IN', 'Kentucky': 'KY',
    'Pennsylvania': 'PA', 'West Virginia': 'WV', 'New York': 'NY',
    'Illinois': 'IL', 'Wisconsin': 'WI', 'Minnesota': 'MN', 'Iowa': 'IA',
    'Missouri': 'MO', 'Tennessee': 'TN', 'North Carolina': 'NC',
    'Virginia': 'VA', 'Maryland': 'MD', 'California': 'CA', 'Colorado': 'CO',
    'Oregon': 'OR', 'Washington': 'WA', 'Texas': 'TX', 'Florida': 'FL',
    'Georgia': 'GA', 'Arizona': 'AZ', 'Nevada': 'NV'
  };
  return abbrs[state] || 'US';
}

export function layout(title: string, content: string, options: LayoutOptions = {}): string {
  const subdomain = options.subdomain;
  const branding = getSiteBranding(subdomain);
  const baseUrl = subdomain?.baseUrl || 'https://brewerytrip.com';

  const description = truncateDescription(options.description || `Discover craft breweries across ${subdomain?.stateName || 'America'}. Plan your ultimate brewery tour with AI-powered recommendations.`);
  const image = options.image || `${baseUrl}/assets/images/og-image.png`;
  // Root canonical carries a trailing slash so it matches the sitemap's <loc> exactly
  const url = options.url || `${baseUrl}/`;
  const fullTitle = escapeAttr(`${title} | ${branding.siteName}`);
  const metaDescription = escapeAttr(description);
  const websiteJsonLd = jsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: branding.siteName,
    alternateName: `${branding.geoPlace} Brewery Guide`,
    url: baseUrl,
    description,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/breweries?search={search_term_string}`
      },
      'query-input': 'required name=search_term_string'
    }
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${metaDescription}">
  <meta name="theme-color" content="#2a1d17">
  <title>${fullTitle}</title>

  <!-- Google AdSense (site verification + Auto ads) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-05G0EVSWWR"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-05G0EVSWWR");</script>${OUTBOUND_CLICK_JS}<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>

  <!-- SEO Meta Tags -->
  <meta name="robots" content="${options.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'}">
  <meta name="author" content="${branding.siteName}">
  <meta name="geo.region" content="${branding.geoRegion}">
  <meta name="geo.placename" content="${branding.geoPlace}">
  <link rel="canonical" href="${url}">

  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${branding.siteName}">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${fullTitle}">
  <meta property="og:description" content="${metaDescription}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">${options.imageAlt ? `
  <meta property="og:image:alt" content="${escapeAttr(options.imageAlt)}">` : ''}

  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${url}">
  <meta name="twitter:title" content="${fullTitle}">
  <meta name="twitter:description" content="${metaDescription}">
  <meta name="twitter:image" content="${image}">

  <!-- Schema.org WebSite Structured Data -->
  <script type="application/ld+json">${websiteJsonLd}</script>${(options.extraJsonLd || []).map(data => `
  <script type="application/ld+json">${jsonLd(data)}</script>`).join('')}

  <!-- Self-hosted fonts (OFL): Fraunces (headings) + Work Sans (body); @font-face lives in theme-2026-11.css -->
  <link rel="preload" href="/assets/fonts/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/fonts/work-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>

  <!-- Bootstrap CSS -->
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">

  <!-- Bootstrap Icons -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.0/font/bootstrap-icons.css">

  <!-- Custom CSS -->
  <link rel="stylesheet" href="/assets/css/styles.css">
  <link rel="stylesheet" href="/assets/css/mobile.css">
  <link rel="stylesheet" href="/assets/css/pages/pages.css">
  ${(options.extraCss || []).map(href => `<link rel="stylesheet" href="${href}">`).join('\n  ')}
  <!-- Site theme: loaded last so it restyles every page (docs/design-playbook in domain-hub) -->
  <link rel="stylesheet" href="/assets/css/theme-2026-11.css?v=10">

  <!-- Animation Utilities -->
  <style>${animationStyles}</style>

  <!-- PWA Manifest -->
  <link rel="manifest" href="/site.webmanifest">

  <!-- Favicon (inline base64 for instant load) -->
  <link rel="icon" type="image/png" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAw0lEQVRYhe2XQRKCMAxFU4eRm9Qj4hHgiHgT2OiqjtW2Jk3SFMe/67TwH/kMJADGcjUXrdP5ntu7LDvpnujDJVMODAqgxhwLUdzkGGNBsgCS5iWIJICGeQ7iA0DTPAVx0jb7pqgCLZ4+KFThCdDS/BXCPIKBctjPW7S+XUc2gAPAl9/PW2T6vq7RsSIAiGOQiIAM8HMRmAOYvwP/L6E5QD9/w5YQ/TYkQaY9oSYEuivWgCDPBVIgrMmICyE2G1JgqNPxAxe0XeKSPO89AAAAAElFTkSuQmCC">
  <link rel="apple-touch-icon" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAw0lEQVRYhe2XQRKCMAxFU4eRm9Qj4hHgiHgT2OiqjtW2Jk3SFMe/67TwH/kMJADGcjUXrdP5ntu7LDvpnujDJVMODAqgxhwLUdzkGGNBsgCS5iWIJICGeQ7iA0DTPAVx0jb7pqgCLZ4+KFThCdDS/BXCPIKBctjPW7S+XUc2gAPAl9/PW2T6vq7RsSIAiGOQiIAM8HMRmAOYvwP/L6E5QD9/w5YQ/TYkQaY9oSYEuivWgCDPBVIgrMmICyE2G1JgqNPxAxe0XeKSPO89AAAAAElFTkSuQmCC">
</head>
<body>
  <a href="#main-content" class="skip-to-content">Skip to main content</a>
  ${navigation(branding)}

  <main id="main-content">
  ${content}
  </main>

  ${footer(branding)}

  <!-- Mobile Bottom Navigation -->
  <nav class="mobile-bottom-nav d-lg-none" aria-label="Mobile navigation">
    <a href="/" class="bottom-nav-item">
      <i class="bi bi-house"></i>
      <span>Home</span>
    </a>
    <a href="/breweries" class="bottom-nav-item">
      <i class="bi bi-cup-straw"></i>
      <span>Breweries</span>
    </a>
    <a href="/nearby" class="bottom-nav-item">
      <i class="bi bi-geo-alt"></i>
      <span>Nearby</span>
    </a>
    <a href="/trails" class="bottom-nav-item">
      <i class="bi bi-signpost-2"></i>
      <span>Trails</span>
    </a>
    <a href="/plan" class="bottom-nav-item">
      <i class="bi bi-signpost-split"></i>
      <span>Plan</span>
    </a>
    <a href="/itinerary" class="bottom-nav-item">
      <i class="bi bi-map"></i>
      <span>My Tour</span>
    </a>
  </nav>

  <!-- Bootstrap JS -->
  <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js"></script>

  <!-- Global Tour & Utilities -->
  <script>
    // Update tour badge count
    function updateTourBadge() {
      let tour;
      try {
        tour = JSON.parse(localStorage.getItem('brewery_tour') || '[]');
      } catch { return; } // The page still works when storage is blocked.
      if (!Array.isArray(tour)) return;
      const badge = document.getElementById('tour-badge');
      if (badge) {
        badge.textContent = tour.length;
        badge.style.display = tour.length > 0 ? 'inline-block' : 'none';
      }
    }

    // Add to tour function (global)
    window.addToTour = function(breweryId) {
      let tour = JSON.parse(localStorage.getItem('brewery_tour') || '[]');
      if (!tour.includes(breweryId)) {
        tour.push(breweryId);
        localStorage.setItem('brewery_tour', JSON.stringify(tour));
        updateTourBadge();
        if (typeof showToast === 'function') showToast('Added to your tour!', 'success');
        return true;
      }
      if (typeof showToast === 'function') showToast('Already in your tour', 'info');
      return false;
    };

    // Remove from tour function (global)
    window.removeFromTour = function(breweryId) {
      let tour = JSON.parse(localStorage.getItem('brewery_tour') || '[]');
      tour = tour.filter(id => id !== breweryId);
      localStorage.setItem('brewery_tour', JSON.stringify(tour));
      updateTourBadge();
    };

    // Check if brewery is in tour
    window.isInTour = function(breweryId) {
      const tour = JSON.parse(localStorage.getItem('brewery_tour') || '[]');
      return tour.includes(breweryId);
    };

    // Initialize on page load
    document.addEventListener('DOMContentLoaded', updateTourBadge);

    // Service Worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js');
    }

    // First-party human pageview beacon (real browsers only -> filters bots).
    // sendBeacon is non-blocking and survives page unload; failures are ignored.
    try {
      var __pv = JSON.stringify({ path: location.pathname + location.search, ref: document.referrer || '' });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/pageview', new Blob([__pv], { type: 'application/json' }));
      } else {
        fetch('/api/pageview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: __pv, keepalive: true }).catch(function(){});
      }
    } catch (e) {}

    // Animation utilities
    ${animationScripts}
  </script>
  ${(options.extraJs || []).map(src => `<script src="${src}"></script>`).join('\n  ')}
</body>
</html>`;
}

interface Branding {
  siteName: string;
  tagline: string;
  heroTitle: string;
  stateBadge: string | null;
  geoRegion: string;
  geoPlace: string;
  crossPromo: { text: string; url: string; cta: string } | null;
}

// Custom pint glass SVG icon
const pintGlassIcon = `<svg class="pint-icon" viewBox="0 0 24 24" fill="currentColor" width="28" height="28" aria-hidden="true">
  <path d="M5 2C4.45 2 4 2.45 4 3v1.5c0 .28.11.53.29.71L6 7v12c0 1.66 1.34 3 3 3h6c1.66 0 3-1.34 3-3V7l1.71-1.79c.18-.18.29-.43.29-.71V3c0-.55-.45-1-1-1H5zm1 2h12v.5l-2 2.1V19c0 .55-.45 1-1 1H9c-.55 0-1-.45-1-1V6.6L6 4.5V4zm2 3v2h8V7H8zm0 4v1.5h8V11H8z" opacity="0.9"/>
  <path d="M8 7h8v2H8zM8 11h8v1.5H8z" fill="#fbbf24" opacity="0.6"/>
</svg>`;

function navigation(branding: Branding): string {
  const stateBadgeHtml = branding.stateBadge
    ? `<span class="state-badge">${branding.stateBadge}</span>`
    : '';

  return `
  <nav class="navbar navbar-expand-lg sticky-top">
    <div class="container">
      <a class="navbar-brand" href="/">
        ${pintGlassIcon} ${branding.siteName}
        ${stateBadgeHtml}
      </a>
      <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon"></span>
      </button>
      <div class="collapse navbar-collapse" id="navbarNav">
        <ul class="navbar-nav ms-auto">
          <li class="nav-item">
            <a class="nav-link" href="/">
              <i class="bi bi-house-door"></i> Home
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/breweries">
              <i class="bi bi-building"></i> Breweries
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/regions">
              <i class="bi bi-map"></i> Regions
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/nearby">
              <i class="bi bi-geo-alt"></i> Nearby
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/trails">
              <i class="bi bi-signpost-2"></i> Trails
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/blog">
              <i class="bi bi-newspaper"></i> Blog
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/plan">
              <i class="bi bi-signpost-split"></i> Plan Trip
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link" href="/itinerary">
              <i class="bi bi-compass"></i> My Tour
              <span id="tour-badge" class="badge" style="display: none;" aria-label="Tour stops count">0</span>
            </a>
          </li>
        </ul>
      </div>
    </div>
  </nav>`;
}

function footer(branding: Branding): string {
  return `
  <!-- PWA Install Banner -->
  <div id="pwa-install-banner" class="pwa-banner d-none">
    <div class="container d-flex align-items-center justify-content-between">
      <div>
        <strong><i class="bi bi-phone"></i> Install ${branding.siteName}</strong>
        <span class="d-none d-md-inline"> - Quick access to brewery tours!</span>
      </div>
      <div>
        <button id="pwa-install-btn" class="btn btn-warning btn-sm me-2">Install</button>
        <button id="pwa-dismiss-btn" class="btn btn-outline-light btn-sm">Not Now</button>
      </div>
    </div>
  </div>

  <!-- Email Signup Banner -->
  <div class="email-signup-section py-5" style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);">
    <div class="container">
      <div class="row justify-content-center">
        <div class="col-md-8 col-lg-6 text-center">
          <h4 class="text-white mb-3"><i class="bi bi-envelope-heart"></i> Get the Weekly Brewery Pick</h4>
          <p class="text-white-50 mb-4">One hand-picked brewery each week + new openings, events, and insider tips. Free forever.</p>
          <form id="email-signup-form" class="d-flex gap-2 justify-content-center">
            <input type="email" id="signup-email" class="form-control" placeholder="your@email.com" style="max-width: 300px;" required>
            <button type="submit" class="btn btn-warning">
              <i class="bi bi-send"></i> Subscribe
            </button>
          </form>
          <div id="signup-message" class="mt-2"></div>
        </div>
      </div>
    </div>
  </div>

  <footer class="site-footer">
    <div class="container">
      <div class="row g-4">
        <div class="col-md-4">
          <h5 class="footer-heading">${pintGlassIcon} ${branding.siteName}</h5>
          <p class="footer-text">Discover craft breweries across ${branding.geoPlace}. Plan your ultimate brewery tour.</p>
        </div>
        <div class="col-md-4">
          <h5 class="footer-heading">Quick Links</h5>
          <ul class="footer-links">
            <li><a href="/breweries">Breweries</a></li>
            <li><a href="/regions">Regions</a></li>
            <li><a href="/trails">Trails</a></li>${availableRoads().length ? '\n            <li><a href="/roads">Road trips</a></li>' : ''}
            <li><a href="/glass-game">Match the glass</a></li>
            <li><a href="/about">About</a></li>
            <li><a href="/privacy">Privacy policy</a></li>
          </ul>
        </div>
        <div class="col-md-4">
          <h5 class="footer-heading">Connect</h5>
          <p class="footer-text">Have a brewery to suggest or feedback to share? We'd love to hear from you.</p>
          <div class="footer-social">
            <a href="mailto:hello@brewerytrip.com" class="footer-social-link" aria-label="Email us">
              <i class="bi bi-envelope-fill"></i>
            </a>
            <a href="/blog" class="footer-social-link" aria-label="Read our blog">
              <i class="bi bi-newspaper"></i>
            </a>
          </div>
        </div>
      </div>
      ${branding.crossPromo ? `
      <div class="cross-promo" style="margin-top: 1.5rem; padding: 1rem 1.25rem; background: linear-gradient(135deg, rgba(251, 191, 36, 0.1), rgba(217, 119, 6, 0.08)); border: 1px solid rgba(251, 191, 36, 0.2); border-radius: 0.75rem; text-align: center;">
        <span style="color: #d4d4d8; font-size: 0.9rem;">${branding.crossPromo.text}</span>
        <a href="${branding.crossPromo.url}" style="color: #fbbf24; font-weight: 600; margin-left: 0.5rem; text-decoration: none;" rel="noopener">${branding.crossPromo.cta} &rarr;</a>
      </div>
      ` : ''}
      <div class="footer-bottom">
        <small>&copy; ${new Date().getFullYear()} ${branding.siteName}. All rights reserved.</small>
      </div>
    </div>
  </footer>

  <script>
    // PWA Install Prompt
    let deferredPrompt;
    const pwaBanner = document.getElementById('pwa-install-banner');
    const pwaInstallBtn = document.getElementById('pwa-install-btn');
    const pwaDismissBtn = document.getElementById('pwa-dismiss-btn');

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (!localStorage.getItem('pwa-dismissed')) {
        pwaBanner.classList.remove('d-none');
      }
    });

    pwaInstallBtn?.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        deferredPrompt = null;
        pwaBanner.classList.add('d-none');
      }
    });

    pwaDismissBtn?.addEventListener('click', () => {
      pwaBanner.classList.add('d-none');
      localStorage.setItem('pwa-dismissed', 'true');
    });

    // Email Signup
    document.getElementById('email-signup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('signup-email').value;
      const messageDiv = document.getElementById('signup-message');

      try {
        const response = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await response.json();

        if (data.success) {
          messageDiv.innerHTML = '<span class="text-success">Thanks for subscribing!</span>';
          document.getElementById('signup-email').value = '';
        } else {
          messageDiv.innerHTML = '<span class="text-warning">' + (data.error || 'Error subscribing') + '</span>';
        }
      } catch (err) {
        messageDiv.innerHTML = '<span class="text-warning">Error. Please try again.</span>';
      }
    });
  </script>`;
}
