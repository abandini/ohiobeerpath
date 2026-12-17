import type { Glass } from '../data/glasses';

interface RecordBook {
  best: number;
  streak: number;
  lastDay: string;
}

// The page embeds this function verbatim. Keep it self-contained so the browser
// and the unit tests use the same rules without a second build or an R2 asset.
export function glassGameRules(glasses: readonly Glass[]) {
  return {
    todayInNewYork(now = new Date()) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
      }).formatToParts(now);
      const date = Object.fromEntries(parts.map(p => [p.type, p.value]));
      return [date.year, date.month, date.day].join('-');
    },

    buildRounds(day: string, replay = 0) {
      // Mulberry32 gives both shuffles a reproducible stream from the YYYYMMDD seed.
      let seed = Number(day.replaceAll('-', '')) ^ Math.imul(replay, 0x9e3779b9);
      const deck = {
        random() {
          seed = (seed + 0x6d2b79f5) | 0;
          let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
          return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
        },
        shuffle<T>(items: readonly T[]): T[] {
          const shuffled = [...items];
          for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(deck.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
          }
          return shuffled;
        },
      };

      const styles = glasses.map(g => g.prototypeStyle);
      return deck.shuffle(glasses).map(glass => {
        const valid = new Set<string>(glass.rightStyles);
        const candidates = new Set<string>([...styles, ...glass.wrongStyles]);
        const wrong = [...candidates].filter(style => !valid.has(style) && !/tripel/i.test(style));
        return { glass, choices: deck.shuffle([glass.prototypeStyle, ...deck.shuffle(wrong).slice(0, 3)]) };
      });
    },

    styleLabel(style: string) {
      return style.replace(' (Kwak Amber)', '');
    },

    scoreGame(answers: readonly boolean[]) {
      return answers.filter(Boolean).length;
    },

    rankFor(score: number) {
      if (score === 10) return 'Glassware Grandmaster';
      if (score >= 8) return 'Taproom Expert';
      if (score >= 6) return 'Cellar Keeper';
      if (score >= 3) return 'Malt Explorer';
      return 'Hop Scout';
    },

    daysBetween(a: string, b: string) {
      // ISO dates parse at UTC midnight, independent of daylight saving time.
      return (Date.parse(b) - Date.parse(a)) / 86_400_000;
    },

    recordGame(previous: RecordBook, day: string, score: number): RecordBook {
      const gap = this.daysBetween(previous.lastDay, day);
      return {
        best: Math.max(previous.best, score),
        streak: gap === 0 ? previous.streak : gap === 1 ? previous.streak + 1 : 1,
        lastDay: day,
      };
    },
  };
}
