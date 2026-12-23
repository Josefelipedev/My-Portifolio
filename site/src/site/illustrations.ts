import type { Language } from '../config.js';
import { html, type Markup } from './html.js';

const plate = 'M-158 -10 L-22 -80 Q0 -91 22 -80 L158 -10 Q178 0 158 10 L22 80 Q0 91 -22 80 L-158 10 Q-178 0 -158 -10 Z';
const rim =
  'M-168 0 Q-168 5 -158 10 L-22 80 Q0 91 22 80 L158 10 Q168 5 168 0 V27 Q168 32 158 37 L22 107 Q0 118 -22 107 L-158 37 Q-168 32 -168 27 Z';

function layer(y: number, tone: string, top: Markup) {
  return html`<g class="stack-layer layer-${tone}" transform="translate(296 ${y})">
    <path d="${rim}" fill="url(#${tone}-edge)" stroke="#123f37" stroke-width="1.5" />
    <path d="${plate}" fill="url(#${tone})" stroke="#123f37" stroke-width="1.5" />
    <path d="${plate}" transform="scale(.947)" fill="none" stroke="#e2fff4" stroke-opacity=".65" />
    <g transform="matrix(1 .514 0 1 -143 18)">
      <rect x="0" y="0" width="56" height="13" rx="6.5" fill="#082d28" stroke="#c7ffe6" stroke-opacity=".45" />
      ${[9, 21, 33, 45].map((x, i) => html`<circle cx="${x}" cy="6.5" r="3" fill="${i === 3 ? '#3f7868' : '#8dffbb'}" />`)}
      <rect x="93" y="4" width="25" height="4" rx="2" fill="#082e26" />
    </g>
    <g transform="matrix(1 -.514 0 1 36 76)" stroke="#072d28" stroke-linecap="round" stroke-width="3">
      ${Array.from({ length: 13 }, (_, i) => html`<path d="M${i * 6} 0v9" />`)}
      <path d="M92 5h16" stroke="#91ffc3" />
    </g>
    ${top}
  </g>`;
}

function cube(x: number, y: number, scale: number, active = false) {
  return html`<g
    class="node"
    transform="translate(${x} ${y}) scale(${scale})"
    stroke="#164e43"
    stroke-width="1.5"
    stroke-linejoin="round"
  >
    <path d="M-19 0l19 -10 19 10 -19 10Z" fill="${active ? '#84f6bb' : '#f6fff8'}" />
    <path d="M-19 0v21l19 10V10Z" fill="${active ? '#30c58a' : '#d6f7e9'}" />
    <path d="M19 0v21L0 31V10Z" fill="${active ? '#00865f' : '#9fd6c1'}" />
  </g>`;
}

/** All the drawing geometry is local. Labels never come from repository text. */
export function stackArt(lang: Language) {
  return html`<svg class="stack-art" aria-hidden="true" focusable="false" viewBox="0 0 594 468" fill="none">
    <defs>
      <linearGradient id="forest" x2="1" y2="1">
        <stop stop-color="#446d60" />
        <stop offset="1" stop-color="#163e37" />
      </linearGradient>
      <linearGradient id="forest-edge">
        <stop stop-color="#1b544a" />
        <stop offset=".48" stop-color="#103e36" />
        <stop offset=".56" stop-color="#092b28" />
        <stop offset="1" stop-color="#063931" />
      </linearGradient>
      <linearGradient id="mint" x1="0" y1="0" x2=".8" y2="1">
        <stop stop-color="#f4fff8" />
        <stop offset="1" stop-color="#a8eacc" />
      </linearGradient>
      <linearGradient id="mint-edge">
        <stop stop-color="#a5efcb" />
        <stop offset=".46" stop-color="#84dbb8" />
        <stop offset=".54" stop-color="#46af8b" />
        <stop offset="1" stop-color="#6ac69d" />
      </linearGradient>
      <linearGradient id="jade" x1="0" y1=".1" x2=".85" y2=".84">
        <stop stop-color="#56e8a7" />
        <stop offset="1" stop-color="#06ad79" />
      </linearGradient>
      <linearGradient id="jade-edge">
        <stop stop-color="#11ae7d" />
        <stop offset=".46" stop-color="#079667" />
        <stop offset=".54" stop-color="#00714e" />
        <stop offset="1" stop-color="#008a61" />
      </linearGradient>
      <pattern id="grid" width="40" height="20" patternUnits="userSpaceOnUse">
        <path d="M0 10 20 0 40 10 20 20Z" stroke="#498c74" stroke-width=".6" />
        <circle cx="20" cy="0" r="1" fill="#32715c" />
      </pattern>
      <radialGradient id="fade">
        <stop stop-color="white" />
        <stop offset=".7" stop-color="white" stop-opacity=".85" />
        <stop offset="1" stop-color="white" stop-opacity="0" />
      </radialGradient>
      <mask id="haze"><ellipse cx="296" cy="242" rx="301" ry="232" fill="url(#fade)" /></mask>
      <filter id="shade" x="-.5" y="-.5" width="2" height="2"><feGaussianBlur stdDeviation="12" /></filter>
    </defs>
    <path fill="url(#grid)" opacity=".34" mask="url(#haze)" d="M0 0H594V468H0Z" />
    <g stroke="#47997c" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
      <path
        d="M158 328 84 290v-49l-47-24m186 144-60 31-53-27m279-11 60 31 76-39v-46l36-19M433 210l67-35v-44l45-23M164 151 97 116v-29l-43-22M302 102l101-52 32 16"
      />
      <path
        class="circuit"
        d="M102 164 180 204M64 313l66 34 85-44M345 394l76 39 64-33m-49-133 121-62M246 74l-60-31"
        stroke-dasharray="4 5"
      />
      ${[
        [37, 217],
        [110, 365],
        [561, 281],
        [545, 108],
        [54, 65],
        [435, 66],
        [64, 313],
        [485, 400],
        [186, 43],
      ].map(([x, y]) => html`<circle cx="${x}" cy="${y}" r="4" fill="#f3fcf4" />`)}
    </g>
    ${cube(96, 90, 0.98, true)}${cube(502, 124, 0.78)}${cube(524, 310, 1.05, true)}${cube(98, 288, 0.7)}
    <path d="${plate}" transform="translate(296 351) scale(1.05)" filter="url(#shade)" fill="#005739" opacity=".19" />
    <path d="${plate}" transform="translate(296 347) scale(1.07)" stroke="#5d9c85" stroke-dasharray="5 5" />
    ${layer(
      306,
      'forest',
      html`<path d="${plate}" transform="scale(.78)" fill="none" stroke="#6dffb4" stroke-dasharray="3 4" />
        <g stroke="#91d8b8" stroke-width="2"
          >${[-76, -48, 48, 76].map((x) => html`<path d="M${x} 33l40-20v-25l33-17" />`)}</g
        >`,
    )}
    <g fill="#eafff6" stroke="#457967" stroke-width="1.4">
      ${[-137, 137, -92, 92].map((x) => html`<path d="M${x + 296} 224v78" stroke-dasharray="4 3" />`)}
    </g>
    ${layer(
      218,
      'mint',
      html`<path d="${plate}" transform="scale(.82)" stroke="#449c77" />
        <g fill="#13895e">${[-130, 130].map((x) => html`<ellipse cx="${x}" cy="0" rx="6" ry="3.3" />`)}</g>
        <path d="M-106 5l72 37h30l20 10 88-45 M-98-3l62 32h58l67-34" stroke="#209469" stroke-width="2" />`,
    )}
    <path d="M159 136v76m274-76v76M202 169v68m188-68v68" stroke="#257960" stroke-width="1.6" stroke-dasharray="4 4" />
    ${layer(
      127,
      'jade',
      html`<path
          class="code-mark"
          pathLength="1"
          d="M-47 -17l-26 17 26 17M47 -17l26 17-26 17M22 -32l-44 64"
          stroke="#f4fff7"
          stroke-width="11"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        ${[
          [0, -68],
          [0, 68],
          [-132, 0],
          [132, 0],
        ].map(([x, y]) => html`<ellipse cx="${x}" cy="${y}" rx="4" ry="2.4" stroke="#087e59" fill="#83f5c2" />`)}`,
    )}
    <g stroke="#276954" stroke-width="1.4" stroke-linejoin="round">
      <path d="M391 98l42-22h66M190 245l-40-21H62M406 338l54 27h51" />
      ${[
        [391, 98],
        [190, 245],
        [406, 338],
      ].map(([x, y]) => html`<circle cx="${x}" cy="${y}" r="4" fill="#f7fffb" />`)}
    </g>
    <g fill="#174c3e" font-size="12" font-weight="600" font-family="monospace" letter-spacing="1.1">
      <text x="442" y="68">UI</text>
      <text x="64" y="215">API</text>
      <text x="469" y="358">${lang === 'en' ? 'DATA' : 'DADOS'}</text>
    </g>
  </svg>`;
}

export function previewArt(repo: string) {
  const name = repo.split('/')[1]?.toLowerCase();
  if (name === 'mini-sentry')
    return html`<svg viewBox="0 0 360 172" class="trace" aria-hidden="true">
      <g stroke="#89a2ad" opacity=".24">
        ${Array.from({ length: 14 }, (_, i) => html`<path d="M${12 + 26 * i} 0v172" />`)}${[20, 46, 72, 98, 124, 150].map((y) => html`<path d="M0 ${y}h360" />`)}
      </g>
      <path
        fill="#075956"
        opacity=".48"
        d="M0 115h48l12-16 8 16h31l13-21 7 21 24-1 16-40 12 61 19-98 17 79h27l13-24 13 24h100v56H0Z"
      />
      <path
        class="trace-line"
        pathLength="1"
        d="M0 115h48l12-16 8 16h31l13-21 7 21 24-1 16-40 12 61 19-98 17 79h27l13-24 13 24h100"
        fill="none"
        stroke="#73f5bd"
        stroke-width="2.8"
        stroke-linejoin="round"
      />
      <circle class="peak" cx="190" cy="37" r="14" fill="#6bf7ba" opacity=".27" />
      <circle cx="190" cy="37" r="5" fill="#c6ffeb" />
      <path d="M190 37h33" stroke="#c6ffeb" stroke-dasharray="3 3" />
      <rect x="223" y="24" rx="6" width="81" height="26" fill="#c6ffeb" />
      <text x="235" y="41" font-family="monospace" font-size="12" font-weight="bold" fill="#103f33">HTTP 500</text>
    </svg>`;
  if (name === 'cleancast')
    return html`<svg viewBox="0 0 360 172" class="sound" aria-hidden="true">
      ${Array.from({ length: 61 }, (_, i) => {
        const h =
          3 +
          Math.round(
            Math.pow(Math.sin(i * 0.27), 2) * (0.6 + 0.4 * Math.sin(i * 2.7)) * Math.sin((i * Math.PI) / 60) * 62,
          );
        return html`<path
          class="sample"
          d="M${i * 6} ${86 - h}v${2 * h}"
          stroke="${i < 31 ? '#213f3d' : '#068660'}"
          stroke-linecap="round"
          stroke-width="3.3"
        />`;
      })}
      <path d="M183 20v132" stroke="#095140" stroke-dasharray="2 3" />
      <circle cx="183" cy="20" r="4" fill="#095140" />
    </svg>`;
  return html`<svg viewBox="0 0 360 172" class="network" aria-hidden="true" fill="none">
    <g stroke="#55789d" stroke-width="1.6">
      <path
        class="circuit"
        d="m-20 126 86-44 80 40 122-61 106 54M-10 38l94 48 94-48 103 52 100-50"
        stroke-dasharray="5 4"
      />
      <path d="m36 139 142-72 146 74M179 67v83" />
    </g>
    ${cube(178, 51, 1.8, true)}${cube(78, 100, 0.88)}${cube(276, 100, 0.88)}${cube(178, 132, 0.65)}
    <g stroke="#173d52" stroke-width="2.5" stroke-linecap="round">
      <path class="signal" d="M167 35q11-10 22 0" />
      <path class="signal" d="M161 28q17-15 34 0" />
      <circle cx="178" cy="41" r="1" />
    </g>
  </svg>`;
}
