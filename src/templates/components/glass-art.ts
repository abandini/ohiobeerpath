import { escapeAttr } from '../utils';
import type { Glass } from '../../data/glasses';

interface Drawing {
  bowl: string;
  rim: number; // y position
  width: number;
  head: number;
  beer: string;
  light: string;
  shine: string;
  foot?: string;
  accent?: string;
}

// Original outlines in a shared 160 × 220 frame. The bowl paths also mask the beer.
const drawings: Record<Glass['id'], Drawing> = {
  nonic: {
    bowl: 'M31 37H129L127 65C139 71 137 85 125 89L114 200Q113 205 108 205H52Q47 205 46 200L35 89C23 85 21 71 33 65Z',
    rim: 37, width: 98, head: 22, beer: '#9a390d', light: '#e68b23',
    shine: 'M43 48L42 68Q33 75 43 82L53 181',
    accent: 'M33 65Q80 71 127 65M35 89Q80 94 125 89',
  },
  mass: {
    bowl: 'M11 49H113V195Q113 205 104 205H20Q11 205 11 195Z',
    rim: 49, width: 102, head: 33, beer: '#bf5909', light: '#ffca35',
    shine: 'M21 57V178',
    foot: 'M109 72H134Q154 72 154 95V143Q154 167 132 171L109 175V157L130 154Q137 153 137 144V98Q137 89 129 89H109Z',
    accent: 'M117 79H132Q146 79 146 94V139M13 186H111',
  },
  stange: {
    bowl: 'M53 38H107V200Q107 205 102 205H58Q53 205 53 200Z',
    rim: 38, width: 54, head: 23, beer: '#d3870e', light: '#ffe572',
    shine: 'M64 46V183',
  },
  pilsner: {
    bowl: 'M35 24H125L96 191Q80 197 64 191Z',
    rim: 24, width: 90, head: 29, beer: '#ce7900', light: '#ffdd41',
    shine: 'M48 40L70 168',
    foot: 'M65 186H95Q95 196 111 198L113 205H47L49 198Q65 196 65 186Z',
  },
  weizen: {
    bowl: 'M40 26H120C144 88 96 118 103 173L109 199Q110 205 104 205H56Q50 205 51 199L57 173C64 118 16 88 40 26Z',
    rim: 26, width: 80, head: 43, beer: '#d26607', light: '#ffc441',
    shine: 'M49 34C34 80 71 116 67 172',
    accent: 'M54 190Q80 194 106 190',
  },
  snifter: {
    bowl: 'M40 78H120C137 111 171 166 80 173C-11 166 23 111 40 78Z',
    rim: 78, width: 80, head: 16, beer: '#501d10', light: '#ae4116',
    shine: 'M46 89Q14 143 52 155',
    foot: 'M73 165Q80 192 63 195L42 200V205H118V200L97 195Q80 192 87 165Z',
  },
  goblet: {
    bowl: 'M12 58H148C144 126 128 139 80 148C32 139 16 126 12 58Z',
    rim: 58, width: 136, head: 27, beer: '#401915', light: '#8c3019',
    shine: 'M24 72Q30 119 53 126',
    foot: 'M65 140H95L90 153Q104 163 90 171V183Q91 192 121 197L124 205H36L39 197Q69 192 70 183V171Q56 163 70 153Z',
    accent: 'M70 153H90M70 171H90M80 175V188',
  },
  ipa: {
    bowl: 'M38 36H122C137 104 121 117 105 135Q116 143 105 151Q116 159 105 167Q116 175 105 183Q116 192 105 204H55Q44 192 55 183Q44 175 55 167Q44 159 55 151Q44 143 55 135C39 117 23 104 38 36Z',
    rim: 36, width: 84, head: 27, beer: '#bd4907', light: '#ffa81e',
    shine: 'M47 50Q36 103 64 129M63 144H70M63 160H70M63 176H70M63 192H70',
    accent: 'M55 135Q80 141 105 135M55 151Q80 157 105 151M55 167Q80 173 105 167M55 183Q80 189 105 183',
  },
  flute: {
    bowl: 'M58 22H102Q108 134 80 143Q52 134 58 22Z',
    rim: 22, width: 44, head: 18, beer: '#dea029', light: '#fff092',
    shine: 'M67 34Q65 89 73 114',
    foot: 'M75 135H85L84 182Q84 194 108 199V205H52V199Q76 194 76 182Z',
  },
  kwak: {
    bowl: 'M42 23H118C123 70 95 86 95 124C95 131 116 136 116 158A36 36 0 1 1 44 158C44 136 65 131 65 124C65 86 37 70 42 23Z',
    rim: 23, width: 76, head: 27, beer: '#88280d', light: '#e67613',
    shine: 'M53 42C55 70 75 95 75 127M64 141Q46 159 65 173',
  },
};

export function glassArt(glass: Glass): string {
  const { bowl, rim, width, head, beer, light, shine, foot, accent } = drawings[glass.id];
  const center = glass.id === 'mass' ? 62 : 80;
  const id = `gg-art-${glass.id}`;
  return `
    <svg viewBox="0 0 160 220" role="img" aria-label="${escapeAttr(glass.shape)}" class="glass-art"
      stroke="#302014" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="#fff9e5">
      <defs>
        <clipPath id="${id}"><path d="${bowl}" /></clipPath>
        <linearGradient id="${id}-ale">
          <stop stop-color="${beer}" />
          <stop offset=".29" stop-color="${light}" />
          <stop offset=".68" stop-color="${light}" />
          <stop offset="1" stop-color="${beer}" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="206" rx="59" ry="5" fill="#693b18" opacity=".2" stroke="none" />
      ${foot ? `<path d="${foot}" fill="#f9edd0" />` : ''}
      ${glass.id === 'kwak' ? `
        <g fill="#ba6e36">
          <path d="M21 193V78Q21 68 31 68H54L59 87H37V193Z" />
          <path d="M15 191H134L140 205H9Z" />
          <path d="M28 89V180M20 197H95" stroke-width="1.4" />
        </g>
      ` : ''}
      <g clip-path="url(#${id})">
        <path d="${bowl}" fill="url(#${id}-ale)" stroke="#fff8dd" stroke-width="12" />
        <path d="${bowl}" fill="none" stroke="#663b18" opacity=".25" stroke-width="17" />
        <g stroke="none" fill="#fff6bd" opacity=".78">
          ${Array.from({ length: 16 }, (_, i) => `
            <circle cx="${center + ((i * 19) % 33) - 16}" cy="${rim + head + 6 + i * 7}" r="${i % 3 === 0 ? 2.1 : 1.1}" />
          `).join('')}
        </g>
        <path d="M0 ${rim + head} q10 -4 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V0H0Z"
          fill="#fff8de" stroke="#b7813a" stroke-width="1.6" />
        <path d="${shine}" stroke="white" opacity=".67" stroke-width="5" fill="none" />
        ${glass.id === 'mass' ? Array.from({ length: 12 }, (_, i) => `
          <ellipse cx="${31 + (i % 3) * 31}" cy="${96 + Math.floor(i / 3) * 25}" rx="10" ry="10"
            stroke="#9a450d" fill="#ffdc74" opacity=".55" stroke-width="2" />
        `).join('') : ''}
      </g>
      <path d="${bowl}" fill="none" />
      ${accent ? `<path d="${accent}" fill="none" stroke-width="2" />` : ''}
      <g transform="translate(${center - width / 2} ${rim}) scale(${width / 100} 1)">
        <path d="M0 0Q1 -10 16 -9Q26 -18 42 -13Q61 -24 76 -11Q97 -13 100 0" vector-effect="non-scaling-stroke" stroke-width="2" />
        <path d="M22 8h2m6 -4h1m39 4h4m-14 4h1" stroke="#ceab64" stroke-width="2.5" />
      </g>
      ${glass.id === 'kwak' ? `
        <g fill="#d18b47">
          <path d="M29 73H109L105 87H29Z" />
          <path d="M34 80H94" stroke-width="1.4" />
        </g>
      ` : ''}
    </svg>`;
}
