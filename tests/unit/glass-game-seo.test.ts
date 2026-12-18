import { describe, expect, it } from 'vitest';
import { glasses } from '../../src/data/glasses';
import worker from '../../src/index';
import { glassGameRules } from '../../src/lib/glass-game';
import { glassGamePage } from '../../src/templates/glass-game';
import { homePage } from '../../src/templates/home';
import type { Env } from '../../src/types';

const site = 'https://brewerytrip.com';
const page = glassGamePage();
const guide = page.match(/<details class="gg-guide">([\s\S]*?)<\/details>/)?.[1] ?? '';
const entries = [...guide.matchAll(/<section>([\s\S]*?)<\/section>/g)].map(match => match[1]);
const { styleLabel } = glassGameRules(glasses);

describe('Glass game discovery', () => {
  it('serves all ten pairings and explanations inside a closed guide', () => {
    expect(guide).toContain('<summary>');
    expect(guide).not.toMatch(/Westmalle|Spiegelau|DeuS|Kwak|—/i);
    expect(entries).toHaveLength(10);
    glasses.forEach((glass, i) => {
      const entry = entries[i];
      expect(entry).toContain(`<h3>${glass.name}</h3>`);
      expect(entry).toContain(styleLabel(glass.prototypeStyle));
      expect(entry).toContain(glass.shape);
      expect(entry).toContain(glass.reason.split(/Westmalle Dubbel’s| like DeuS|Kwak Amber’s/).at(-1));
    });
  });

  it('publishes ten questions with answers from the guide and the page breadcrumb', () => {
    const blocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(match => JSON.parse(match[1]));
    expect(blocks.map(block => block['@type'])).toEqual(['WebSite', 'Quiz', 'BreadcrumbList']);
    const [, quiz, breadcrumbs] = blocks;
    expect(quiz.name).toBe('Match the glass');
    expect(quiz.url).toBe(site + '/glass-game');
    expect(guide).toContain(quiz.description);
    expect(quiz.hasPart).toHaveLength(10);
    glasses.forEach((glass, i) => {
      const style = styleLabel(glass.prototypeStyle);
      const item = quiz.hasPart[i];
      expect(item).toMatchObject({
        '@type': 'Question', name: glass.name, text: expect.stringContaining(glass.shape),
        acceptedAnswer: { '@type': 'Answer', name: style, text: expect.stringContaining(style) },
      });
      const [answer, reason] = item.acceptedAnswer.text.split('. ');
      expect(answer).toBe(style);
      expect(entries[i]).toContain(reason);
    });
    expect(breadcrumbs.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: site + '/' },
      { '@type': 'ListItem', position: 2, name: quiz.name, item: quiz.url },
    ]);
  });

  it('uses the shelf image only on the game page', () => {
    const home = homePage([], { total: 0, regions: 0 });
    for (const tag of ['property="og:image"', 'name="twitter:image"']) {
      expect(page).toContain(`<meta ${tag} content="${site}/images/glass-game/share-v1.jpg">`);
      expect(home).toContain(`<meta ${tag} content="${site}/assets/images/og-image.png">`);
    }
    expect(page).toContain('property="og:image:width" content="1200"');
    expect(page).toContain('property="og:image:height" content="630"');
    expect(page).toMatch(/property="og:image:alt" content="[^"]+"/);
    expect(home).not.toContain('og:image:alt');
  });

  it('lists the game in llms.txt and dates it in the sitemap', async () => {
    const env = { DB: { prepare: () => ({ all: async () => ({ results: [] }) }) } } as unknown as Env;
    const read = async (path: string) => {
      const response = await worker.fetch(new Request(site + path, { headers: { host: 'brewerytrip.com' } }), env);
      expect(response.status).toBe(200);
      return response.text();
    };
    expect(await read('/llms.txt')).toMatch(/https:\/\/brewerytrip\.com\/glass-game .*daily quiz.*ten glasses.*guide/);
    expect(await read('/sitemap.xml')).toMatch(/\/glass-game<\/loc>\s*<lastmod>2026-12-18<\/lastmod>/);
  });
});
