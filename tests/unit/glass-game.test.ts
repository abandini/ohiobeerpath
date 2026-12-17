import { describe, expect, it } from 'vitest';
import research from '../../docs/glass-game/glassware.json';
import { glasses } from '../../src/data/glasses';
import { glassGameRules } from '../../src/lib/glass-game';

const rules = glassGameRules(glasses);
const { todayInNewYork, buildRounds, rankFor, scoreGame, styleLabel } = rules;

describe('Match the glass', () => {
  const day = '2026-12-17';

  it('uses the ten researched serves, reasons and publishers', () => {
    expect(glasses.map(g => g.id)).toEqual(['nonic', 'mass', 'stange', 'pilsner', 'weizen', 'snifter', 'goblet', 'ipa', 'flute', 'kwak']);
    for (const glass of glasses) {
      const original = research.find(g => g.id === glass.id)!;
      expect(original.contested).toBe(false);
      expect(original.confidence).not.toBe('low');
      expect(original).toMatchObject({
        prototypeStyle: glass.prototypeStyle, reason: glass.reason,
        rightStyles: glass.rightStyles, wrongStyles: glass.wrongStyles,
      });
      expect(original.sources).toContainEqual(expect.objectContaining(glass.source));
      expect([original.name, ...original.otherNames]).toContain(glass.name);
    }
  });

  it('changes at Ohio midnight, independently of player timezone, and reshuffles replays', () => {
    const before = todayInNewYork(new Date('2026-12-18T04:59:59Z'));
    const after = todayInNewYork(new Date('2026-12-18T05:00:00Z'));
    expect(before).toBe(day);
    expect(after).toBe('2026-12-18');
    expect(buildRounds(before)).toEqual(buildRounds(day));
    const order = (date: string, replay = 0) => buildRounds(date, replay).map(r => r.glass.id);
    expect(order(day)).not.toEqual(order(after));
    expect(order(day, 1)).not.toEqual(order(day));
    expect(order(day, 2)).not.toEqual(order(day, 1));
  });

  it('offers four distinct choices with exactly one accepted style in every round', () => {
    for (let i = 0; i < 60; i++) {
      const rounds = buildRounds(new Date(Date.parse(day) + i * 86_400_000).toISOString().slice(0, 10));
      expect(new Set(rounds.map(r => r.glass.id)).size).toBe(10);
      for (const { glass, choices } of rounds) {
        const allowed = new Set<string>([...glasses.map(g => g.prototypeStyle), ...glass.wrongStyles]);
        const right = new Set<string>(glass.rightStyles);
        expect(choices).toHaveLength(4);
        expect(new Set(choices.map(styleLabel)).size).toBe(4);
        expect(choices.every(c => allowed.has(c))).toBe(true);
        expect(choices.filter(c => right.has(c))).toEqual([glass.prototypeStyle]);
        expect(choices.join(' ')).not.toMatch(/blonde|tripel/i);
        expect(choices.map(styleLabel).join(' ')).not.toMatch(/kwak/i);
      }
    }
  });

  it('counts only matches and awards five increasing ranks', () => {
    expect(scoreGame([])).toBe(0);
    expect(scoreGame([true, false, true])).toBe(2);
    expect(scoreGame(Array(10).fill(true))).toBe(10);
    expect(Array.from({ length: 11 }, (_, i) => rankFor(i))).toEqual([
      'Hop Scout', 'Hop Scout', 'Hop Scout', 'Malt Explorer', 'Malt Explorer', 'Malt Explorer',
      'Cellar Keeper', 'Cellar Keeper', 'Taproom Expert', 'Taproom Expert', 'Glassware Grandmaster',
    ]);
  });

  it('counts completed days once, permits improving a best, and resets after a gap', () => {
    const start = rules.recordGame({ lastDay: '', best: 0, streak: 0 }, day, 4);
    expect(start).toEqual({ lastDay: day, best: 4, streak: 1 });
    const replay = rules.recordGame(start, day, 9);
    expect(replay).toEqual({ lastDay: day, best: 9, streak: 1 });
    const next = rules.recordGame(replay, '2026-12-18', 3);
    expect(next).toEqual({ lastDay: '2026-12-18', best: 9, streak: 2 });
    expect(rules.recordGame(next, '2026-12-20', 0).streak).toBe(1);
  });
});
