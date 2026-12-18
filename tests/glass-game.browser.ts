// With Wrangler running locally and Playwright available on NODE_PATH:
// npx tsx tests/glass-game.browser.ts [port]   (set GLASS_SCREENSHOTS=1 to refresh proofs)
import assert from 'node:assert/strict';
import { chromium, type Browser } from 'playwright';
import { glasses } from '../src/data/glasses';
import { glassGameRules } from '../src/lib/glass-game';

const rules = glassGameRules(glasses);
const day = '2026-12-17';
const baseURL = 'http://127.0.0.1:' + Number(process.argv[2] || 8787);
const screens = 'docs/glass-game/screens/';

async function play(browser: Browser, name: string, width: number, height: number, blocked = false) {
  const context = await browser.newContext({
    baseURL, viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block',
    permissions: blocked ? [] : ['clipboard-read', 'clipboard-write'],
  });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL || url.hostname === 'cdn.jsdelivr.net') return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', msg => { if (/Content Security Policy/i.test(msg.text())) errors.push(msg.text()); });
  if (blocked) await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw Error('Storage blocked'); } });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await page.clock.setFixedTime(new Date(day + 'T17:00:00Z'));
  const response = await page.goto('/glass-game');
  assert.equal(response?.status(), 200);
  assert.ok(response.headers()['content-security-policy']);
  assert.equal(await page.title(), 'Match the glass | Brewery Trip');
  assert.equal((await page.locator('.navbar-brand').innerText()).trim(), 'Brewery Trip');
  assert.equal(await page.locator('script[src*="adsbygoogle"]').count(), 0);
  assert.equal(await page.locator('footer a[href="/glass-game"]').count(), 1);
  const guide = page.locator('.gg-guide');
  assert.equal(await guide.evaluate(el => el.hasAttribute('open')), false);
  assert.equal(await guide.locator('h3').count(), 10);
  await page.evaluate(() => document.fonts.ready);
  const capture = async (state: string) => {
    if (process.env.GLASS_SCREENSHOTS && !blocked) {
      await page.screenshot({ path: screens + name + '-' + state + '.png' });
    }
  };
  const fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const key = (key: string) => page.keyboard.press(key);
  const buttons = page.getByRole('group').getByRole('button');
  const focused = async () => {
    assert.ok(await page.evaluate(() => {
      const el = document.activeElement!;
      const r = el.getBoundingClientRect();
      return getComputedStyle(el).outlineStyle !== 'none' &&
        el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), 'Keyboard focus must be visible');
  };
  const rounds = rules.buildRounds(day);
  for (const [i, { glass, choices }] of rounds.entries()) {
    await page.getByRole('img', { name: glass.shape }).waitFor();
    assert.equal(await buttons.count(), 4);
    assert.deepEqual(await buttons.locator('span:last-child').allTextContents(), choices.map(rules.styleLabel));
    await fits();
    if (!i) {
      await capture('question');
      await key('Tab'); // skip link
      await key('Enter');
      await key('Tab');
    }
    assert.ok(await buttons.first().evaluate(b => document.activeElement === b));
    const hit = i % 5 !== 0;
    const pick = choices.findIndex(c => (c === glass.prototypeStyle) === hit);
    for (let j = 0; j < pick; j++) await key('Tab');
    await focused();
    await key('Enter');
    await page.getByText(hit ? '✓ Correct!' : '× Not quite').waitFor();
    assert.ok(await page.getByRole('heading', { name: rules.styleLabel(glass.prototypeStyle) }).isVisible());
    assert.ok(await page.locator('.gg-feedback').getByText(glass.reason).isVisible());
    const fact = page.locator('#gg-fact');
    assert.equal(await fact.isVisible(), 'funFact' in glass);
    if ('funFact' in glass) {
      assert.equal(await fact.textContent(), glass.funFact);
      assert.ok(await fact.evaluate(el => parseFloat(getComputedStyle(el).fontSize) <
        parseFloat(getComputedStyle(document.querySelector('#gg-reason')!).fontSize)));
    }
    const sources = [glass.source, ...('additionalSource' in glass ? [glass.additionalSource] : [])];
    const links = page.locator('.gg-source a');
    assert.deepEqual(await links.allTextContents(), sources.map(s => s.publisher));
    assert.deepEqual(await links.evaluateAll(els => els.map(el => el.getAttribute('href'))), sources.map(s => s.url));
    const onward = page.getByRole('link', { name: 'Find a brewery near you' });
    assert.equal(await onward.getAttribute('href'), '/nearby');
    assert.ok(await page.locator('.gg-next:focus').isVisible());
    await focused();
    await fits();
    if (i < 2) await capture(hit ? 'correct' : 'miss');
    if (!i && name === 'desktop') {
      const [finder] = await Promise.all([page.waitForEvent('popup'), onward.click()]);
      await finder.locator('#enable-location').waitFor();
      await finder.close();
      await page.locator('.gg-next').focus();
    }
    await key('Enter');
  }
  await page.getByText('Taproom Expert').waitFor();
  assert.equal(await page.locator('.gg-shelf').getByRole('img').count(), 10);
  assert.equal(new Set(await page.locator('.gg-shelf clipPath path').evaluateAll(paths => paths.map(p => p.getAttribute('d')))).size, 10);
  await fits();
  await capture('results');
  if (process.env.GLASS_SCREENSHOTS && name === 'desktop') {
    const style = await page.addStyleTag({ content: '.gg .gg-shelf { grid-template-columns: repeat(5, 160px); width: 800px; }' });
    await page.locator('.gg-shelf').screenshot({ path: screens + 'glasses-160.png' });
    await style.evaluate(s => s.remove());
  }
  await page.getByRole('button', { name: 'Share your score' }).click();
  const line = 'Match the glass · 8/10 · Taproom Expert · ' + baseURL + '/glass-game';
  if (blocked) assert.equal(await page.getByLabel('Score to copy').inputValue(), line);
  else {
    await page.getByText('Score copied!').waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), line);
  }
  await page.getByRole('button', { name: 'Play again' }).click();
  await page.getByRole('img', { name: rules.buildRounds(day, 1)[0].glass.shape }).waitFor();
  assert.ok(await page.getByText('Score 0/10').isVisible());
  if (!blocked) {
    await page.reload();
    await page.getByRole('img', { name: rounds[0].glass.shape }).waitFor();
  }
  assert.ok(await page.getByText('Best 8/10').isVisible());
  assert.ok(await page.getByText('Streak 1 day').isVisible());
  assert.deepEqual(errors, []);
  await context.close();
  console.log(name + ' passed');
}

async function main() {
  const browser = await chromium.launch();
  try {
    await play(browser, 'desktop', 1366, 900);
    await play(browser, 'mobile', 390, 844);
    await play(browser, 'narrow', 320, 568, true);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
