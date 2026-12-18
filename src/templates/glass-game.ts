import { glasses } from '../data/glasses';
import { glassGameRules } from '../lib/glass-game';
import type { SubdomainContext } from '../types';
import { glassArt } from './components/glass-art';
import { glassGameStyles } from './components/glass-game-styles';
import { layout } from './layout';
import { escapeHtml, jsonLd } from './utils';

const title = 'Match the glass';
const description = 'This daily quiz pairs ten beer glasses with classic styles and explains why each match works.';
const question = 'Which beer is a classic match for this glass?';
const imageAlt = 'Ten beer glasses on a wooden shelf, from a nonic pint to a coachman’s glass in its wooden stand';
const { styleLabel } = glassGameRules(glasses);
const guide = glasses.map(({ name, prototypeStyle, shape, reason }) => ({
  name,
  style: styleLabel(prototypeStyle),
  shape,
  // Omit named examples in the guide without changing the game's sourced feedback.
  reason: reason.replace('Westmalle Dubbel’s', 'the beer’s')
    .replace(' like DeuS', '')
    .replace('Kwak Amber’s', 'the beer’s'),
}));

const barley = `
  <svg viewBox="0 0 85 34" aria-hidden="true" fill="currentColor">
    <path d="M4 7Q45 26 83 25" stroke="currentColor" stroke-width="2" fill="none" />
    ${[0, 1, 2, 3].map(i => `
      <g transform="translate(${25 + i * 13} ${15 + i * 4 - i * i / 2}) rotate(${22 - 6 * i})">
        <path d="M0 0Q-12 0 -16 -10Q-2 -9 0 0M0 0Q-12 0 -16 10Q-2 9 0 0" />
      </g>`).join('')}
  </svg>`;

export function glassGamePage(subdomain?: SubdomainContext): string {
  const baseUrl = subdomain?.baseUrl || 'https://brewerytrip.com';
  const url = baseUrl + '/glass-game';
  const content = String.raw`
  <style>${glassGameStyles}</style>
  <div class="gg">
    <p class="gg-label gg-day">Daily quiz</p>
    <h1>${barley}<span>Match the <em>glass</em></span>${barley}</h1>
    <img class="gg-banner" src="/images/glass-game/shelf-v1.webp" width="1376" height="768" alt="${imageAlt}" decoding="async">
    <noscript>Turn on JavaScript to match ten glasses to their classic beer styles.</noscript>
    <template id="gg-art">${glasses.map(glassArt).join('')}</template>
    <section class="gg-card gg-round" aria-labelledby="gg-round" hidden>
      <figure>
        <div class="gg-seal"></div>
        <figcaption id="gg-clue"></figcaption>
      </figure>
      <div class="gg-panel">
        <div class="gg-meter">
          <div class="gg-label"><span id="gg-round"></span><span id="gg-tally"></span></div>
          <div class="gg-track" aria-hidden="true">${'<span></span>'.repeat(glasses.length)}</div>
        </div>
        <div class="gg-question">
          <h2 id="gg-question">${question}</h2>
          <div class="gg-choices" role="group" aria-labelledby="gg-question">
            ${[...'ABCD'].map((letter, i) => `
              <button${i === 0 ? ' aria-describedby="gg-shape gg-clue"' : ''}><span aria-hidden="true">${letter}</span><span></span></button>`).join('')}
          </div>
          <span id="gg-shape" class="visually-hidden"></span>
        </div>
        <div class="gg-feedback" hidden>
          <div id="gg-answer">
            <p class="gg-label"></p>
            <h2></h2>
            <p id="gg-reason"></p>
            <p id="gg-fact" hidden></p>
          </div>
          <p class="gg-source"></p>
          <button class="btn btn-warning gg-next" aria-describedby="gg-clue gg-answer">
            <span></span><span aria-hidden="true">→</span>
          </button>
          <a class="gg-near" href="/nearby" target="_blank" rel="noopener">Find a brewery near you</a>
        </div>
      </div>
    </section>
    <section class="gg-card gg-results" aria-labelledby="gg-rank" hidden>
      <p class="gg-label">Your rank</p>
      <h2 id="gg-rank"></h2>
      <p id="gg-score" class="gg-score"><strong></strong> <span>/ 10</span></p>
      <ol class="gg-shelf" aria-label="Your answers"></ol>
      <div class="gg-actions">
        <button class="btn btn-warning gg-share" aria-describedby="gg-rank gg-score">Share your score</button>
        <button class="btn btn-outline-dark gg-replay">Play again</button>
      </div>
      <p role="status"></p>
      <input aria-label="Score to copy" readonly hidden>
    </section>
    <div class="gg-book" hidden>
      <span>Best <strong id="gg-best"></strong></span>
      <span aria-hidden="true">✦</span>
      <span>Streak <strong id="gg-streak"></strong></span>
    </div>
    <details class="gg-guide">
      <summary>Stuck? Read the guide to all ten glasses</summary>
      <h2>The ten glasses and what goes in them</h2>
      <p>${description}</p>
      <div class="gg-pairings">
        ${guide.map(({ name, style, shape, reason }) => `
          <section>
            <h3>${escapeHtml(name)}</h3>
            <p><strong>${escapeHtml(style)}</strong></p>
            <p>${escapeHtml(shape)} ${escapeHtml(reason)}</p>
          </section>`).join('')}
      </div>
    </details>
  </div>
  <script type="module">
    const glasses = ${jsonLd(glasses)};
    const rules = (${glassGameRules})(glasses);
    const day = rules.todayInNewYork();
    const date = new Date(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const storageKey = 'bt.glass-game';
    const get = selector => document.querySelector('.gg ' + selector);
    const buttons = [...get('.gg-choices').children];
    const track = [...get('.gg-track').children];
    // Move the same ten SVGs between the question and results so each paint server ID is unique.
    const art = [...get('#gg-art').content.children];
    const illustration = glass => art[glasses.indexOf(glass)];
    let book = readBook();
    let replay = 0;
    let rounds = rules.buildRounds(day);
    let index = 0;
    let answers = [];

    function readBook() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        if (saved && Number.isInteger(saved.best) && saved.best >= 0 && saved.best <= 10 &&
            Number.isSafeInteger(saved.streak) && saved.streak > 0 &&
            typeof saved.lastDay === 'string' && /^\d{4}-\d\d-\d\d$/.test(saved.lastDay)) {
          if (rules.daysBetween(saved.lastDay, day) > 1) saved.streak = 0;
          return saved;
        }
      } catch { /* Storage is optional. */ }
      return { best: 0, streak: 0, lastDay: '' };
    }

    function updateBook() {
      get('#gg-best').textContent = book.best + '/10';
      get('#gg-streak').textContent = book.streak + (book.streak === 1 ? ' day' : ' days');
      get('.gg-book').hidden = false;
    }

    function focusOn(target) {
      target.focus({ preventScroll: true });
      target.closest('.gg-card').scrollIntoView({ block: 'nearest', behavior: 'instant' });
      target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    }

    function updateMeter() {
      get('#gg-round').textContent = 'Round ' + (index + 1) + ' of 10';
      get('#gg-tally').textContent = 'Score ' + rules.scoreGame(answers) + '/10';
      track.forEach((mark, i) => {
        mark.className = i < answers.length ? (answers[i] ? 'hit' : 'miss') : i === index ? 'here' : '';
      });
    }

    function question() {
      const { glass, choices } = rounds[index];
      get('.gg-day').textContent = (replay ? 'Replay' : 'Daily quiz') + ' · ' + date;
      get('.gg-seal').replaceChildren(illustration(glass));
      get('#gg-clue').textContent = glass.clue;
      get('#gg-shape').textContent = glass.shape;
      buttons.forEach((button, i) => button.lastElementChild.textContent = rules.styleLabel(choices[i]));
      updateMeter();
      get('.gg-results').hidden = true;
      get('.gg-feedback').hidden = true;
      get('.gg-question').hidden = false;
      get('.gg-round').hidden = false;
      if (index || replay) focusOn(buttons[0]);
    }

    function choose(i) {
      if (answers.length !== index) return;
      const { glass, choices } = rounds[index];
      const correct = choices[i] === glass.prototypeStyle;
      answers.push(correct);
      updateMeter();
      const last = answers.length === rounds.length;
      if (last) {
        book = rules.recordGame(book, day, rules.scoreGame(answers));
        updateBook();
        try { localStorage.setItem(storageKey, JSON.stringify(book)); } catch { /* Keep the session score. */ }
      }
      get('#gg-clue').textContent = glass.name;
      const verdict = get('#gg-answer .gg-label');
      verdict.className = 'gg-label ' + (correct ? 'gg-right' : 'gg-wrong');
      verdict.textContent = correct ? '✓ Correct!' : '× Not quite';
      get('#gg-answer h2').textContent = rules.styleLabel(glass.prototypeStyle);
      get('#gg-reason').textContent = glass.reason;
      const fact = get('#gg-fact');
      fact.textContent = glass.funFact || '';
      fact.hidden = !glass.funFact;
      const sources = get('.gg-source');
      sources.textContent = glass.additionalSource ? 'Sources' : 'Source';
      for (const source of [glass.source, glass.additionalSource]) {
        if (!source) continue;
        const link = document.createElement('a');
        link.href = source.url;
        link.textContent = source.publisher;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        sources.append(' · ', link);
      }
      get('.gg-next span').textContent = last ? 'See your score' : 'Next glass';
      get('.gg-question').hidden = true;
      get('.gg-feedback').hidden = false;
      focusOn(get('.gg-next'));
    }

    function results() {
      const score = rules.scoreGame(answers);
      get('#gg-rank').textContent = rules.rankFor(score);
      get('#gg-score strong').textContent = score;
      get('.gg-shelf').replaceChildren(...rounds.map(({ glass }, i) => {
        const item = document.createElement('li');
        item.className = answers[i] ? 'gg-right' : 'gg-wrong';
        const mark = document.createElement('span');
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = answers[i] ? '✓' : '×';
        const label = document.createElement('span');
        label.className = 'visually-hidden';
        label.textContent = glass.name + ' · ' + rules.styleLabel(glass.prototypeStyle) +
          (answers[i] ? ' · Correct' : ' · Incorrect');
        item.append(illustration(glass), mark, label);
        return item;
      }));
      get('.gg-results [role=status]').textContent = '';
      get('.gg-results input').hidden = true;
      get('.gg-round').hidden = true;
      get('.gg-results').hidden = false;
      focusOn(get('.gg-share'));
    }

    get('.gg-share').onclick = async () => {
      const score = rules.scoreGame(answers);
      const line = 'Match the glass · ' + score + '/10 · ' + rules.rankFor(score) + ' · ' + location.origin + '/glass-game';
      const status = get('.gg-results [role=status]');
      const input = get('.gg-results input');
      try {
        await navigator.clipboard.writeText(line);
        status.textContent = 'Score copied!';
        input.hidden = true;
      } catch {
        status.textContent = 'Copy this line to share your score';
        input.value = line;
        input.hidden = false;
        input.select();
      }
    };
    buttons.forEach((button, i) => button.onclick = () => choose(i));
    get('.gg-next').onclick = () => {
      index++;
      if (index === rounds.length) results();
      else question();
    };
    get('.gg-replay').onclick = () => {
      rounds = rules.buildRounds(day, ++replay);
      answers = [];
      index = 0;
      get('.gg-shelf').replaceChildren();
      question();
    };
    updateBook();
    question();
  </script>`;

  return layout(title, content, {
    description,
    url,
    subdomain,
    image: 'https://brewerytrip.com/images/glass-game/share-v1.jpg',
    imageAlt,
    extraJsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Quiz',
        name: title,
        description,
        url,
        about: 'Beer glasses and classic beer styles',
        hasPart: guide.map(({ name, style, shape, reason }) => ({
          '@type': 'Question',
          name,
          text: `${shape} ${question}`,
          acceptedAnswer: { '@type': 'Answer', name: style, text: `${style}. ${reason}` },
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: baseUrl + '/' },
          { '@type': 'ListItem', position: 2, name: title, item: url },
        ],
      },
    ],
  });
}
