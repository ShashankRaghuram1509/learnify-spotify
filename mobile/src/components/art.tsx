import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { type World, worlds } from '@/theme';

import { useReducedMotion } from './brand';

/**
 * Every course has a printed cover, like the illustrated textbooks of the 1960s: flat shapes in one set of inks. The
 * scene comes from words in the title, the inks and small variations from the id, so a course looks the same everywhere
 * and nobody has to upload a picture.
 */

export function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const worldFor = (id: string): World => worlds[hash(id) % worlds.length];

export type SceneName =
  | 'cup'
  | 'browser'
  | 'phones'
  | 'cloud'
  | 'chart'
  | 'network'
  | 'shapes'
  | 'stairs'
  | 'orbit'
  | 'bubbles'
  | 'coins'
  | 'lock'
  | 'papers'
  | 'tiles';

// The first match wins, so the narrower subjects stand above the broader ones.
const SUBJECTS: [RegExp, SceneName][] = [
  [/\b(machine learning|deep learning|neural|ai|llm|artificial|genai|chatbots?)\b/i, 'network'],
  [/\b(react native|mobile|android|ios|iphone|flutter|kotlin|swift|apps?)\b/i, 'phones'],
  [/\b(cloud|aws|azure|gcp|devops|docker|kubernetes|terraform|linux|networking)\b/i, 'cloud'],
  [/\b(security|cyber|hacking|encryption|owasp)\b/i, 'lock'],
  [/\b(ui|ux|design|figma|graphics?|illustration|photoshop|drawing|art)\b/i, 'shapes'],
  [/\b(data|python|analysis|analytics|statistics|sql|excel|pandas|tableau|power bi|r programming)\b/i, 'chart'],
  [/\b(java|spring|back-?end|api|apis|microservices|node|go|golang|c\+\+|c#|php|ruby|programming)\b/i, 'cup'],
  [/\b(web|html|css|javascript|typescript|react|angular|vue|front-?end|full-?stack)\b/i, 'browser'],
  [/\b(career|placements?|interviews?|resumes?|cv|jobs?|leadership|aptitude|soft skills)\b/i, 'stairs'],
  [/\b(maths?|mathematics|algebra|calculus|physics|chemistry|biology|science|geometry|electronics)\b/i, 'orbit'],
  [/\b(english|kannada|hindi|language|writing|communication|speaking|grammar|marketing|social)\b/i, 'bubbles'],
  [/\b(finance|accounting|business|commerce|economics|tally|tax|gst|startup|entrepreneurship)\b/i, 'coins'],
];

export function sceneFor(...words: (string | null | undefined)[]): SceneName {
  for (const text of words) {
    const hit = text ? SUBJECTS.find(([words_]) => words_.test(text)) : undefined;
    if (hit) return hit[1];
  }
  return 'tiles';
}

/** Repeatable "random" numbers, so a cover never changes between two visits. */
function dice(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** What a scene is made of, from far to near. The layers move against each other. */
type Layers = [back: ReactNode, middle: ReactNode, front: ReactNode];

// Every scene is drawn on a sheet of 400 by 400 and stands on its lower edge.
const SCENES: Record<SceneName, (w: World, r: () => number, count: number) => Layers> = {
  cup: (w) => [
    <G key="b">
      <Circle cx={205} cy={205} r={168} fill={w.deep} />
      <Path d="M150 170 C118 138 184 116 152 78 C142 64 146 54 152 46" stroke={w.soft} strokeWidth={17} strokeLinecap="round" fill="none" />
      <Path d="M205 160 C173 124 241 104 207 62 C196 46 202 36 208 28" stroke={w.pale} strokeWidth={17} strokeLinecap="round" fill="none" />
      <Path d="M260 170 C228 138 294 116 262 78 C252 64 256 54 262 46" stroke={w.soft} strokeWidth={17} strokeLinecap="round" fill="none" />
    </G>,
    <G key="m">
      <Path d="M296 226 h16 a48 48 0 0 1 0 96 h-30" stroke={w.pale} strokeWidth={24} fill="none" />
      <Path d="M94 192 H304 V268 A92 92 0 0 1 212 360 H186 A92 92 0 0 1 94 268 Z" fill={w.pale} />
      <Path d="M94 192 H304 V216 H94 Z" fill={w.hot} />
      <Path d="M94 216 H128 V276 A84 84 0 0 0 170 346 A92 92 0 0 1 94 268 Z" fill={w.soft} opacity={0.45} />
    </G>,
    <G key="f">
      <Rect x={44} y={360} width={312} height={22} rx={11} fill={w.hot} />
      <Path d="M196 330 C150 318 138 276 152 246 C194 250 214 288 196 330 Z" fill={w.alt} />
      <Path d="M196 330 C196 292 220 268 252 266 C260 300 236 328 196 330 Z" fill={w.deep} />
    </G>,
  ],

  browser: (w) => [
    <G key="b">
      <Circle cx={296} cy={150} r={112} fill={w.hot} />
      <Rect x={26} y={84} width={270} height={210} rx={16} fill={w.deep} />
      <Circle cx={52} cy={106} r={7} fill={w.hot} />
      <Circle cx={74} cy={106} r={7} fill={w.soft} />
      <Circle cx={96} cy={106} r={7} fill={w.alt} />
      <Path d="M52 146 H200 M52 172 H160 M52 198 H184" stroke={w.soft} strokeWidth={9} strokeLinecap="round" />
    </G>,
    <G key="m">
      <Rect x={98} y={156} width={276} height={228} rx={16} fill={w.pale} />
      <Path d="M98 172 a16 16 0 0 1 16 -16 H358 a16 16 0 0 1 16 16 V194 H98 Z" fill={w.soft} />
      <Path
        d="M204 224 C176 224 190 262 186 276 C184 284 176 286 170 286 C176 286 184 288 186 296 C190 310 176 348 204 348"
        stroke={w.base}
        strokeWidth={15}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d="M268 224 C296 224 282 262 286 276 C288 284 296 286 302 286 C296 286 288 288 286 296 C282 310 296 348 268 348"
        stroke={w.base}
        strokeWidth={15}
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx={236} cy={286} r={17} fill={w.hot} />
    </G>,
    <Polygon key="f" points="300,268 300,378 326,354 344,394 366,384 348,345 384,342" fill={w.deep} stroke={w.pale} strokeWidth={7} strokeLinejoin="round" />,
  ],

  phones: (w) => [
    <G key="b">
      <Circle cx={208} cy={206} r={170} fill={w.hot} />
      <Path d="M38 206 a170 170 0 0 1 340 0 Z" fill={w.deep} opacity={0.24} />
    </G>,
    <G key="m" transform="rotate(-13 140 260)">
      <Rect x={62} y={92} width={164} height={330} rx={26} fill={w.deep} />
      <Rect x={74} y={104} width={140} height={320} rx={16} fill={w.pale} />
      <Rect x={74} y={104} width={140} height={124} rx={16} fill={w.soft} />
      <Path d="M74 206 L112 164 L146 196 L172 172 L214 210 V228 H74 Z" fill={w.base} />
      <Circle cx={182} cy={138} r={14} fill={w.pale} />
      <Path d="M92 252 H190 M92 274 H160" stroke={w.base} strokeWidth={10} strokeLinecap="round" />
      <Rect x={92} y={294} width={104} height={30} rx={15} fill={w.hot} />
    </G>,
    <G key="f" transform="rotate(11 290 280)">
      <Rect x={208} y={122} width={160} height={320} rx={26} fill={w.pale} />
      <Rect x={220} y={134} width={136} height={320} rx={16} fill={w.base} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <Rect
          key={i}
          x={232 + (i % 3) * 39}
          y={152 + Math.floor(i / 3) * 42}
          width={33}
          height={33}
          rx={9}
          fill={[w.pale, w.hot, w.soft, w.alt, w.pale, w.hot, w.soft, w.alt, w.pale][i]}
        />
      ))}
      <Path d="M240 300 H336 M240 322 H304" stroke={w.soft} strokeWidth={9} strokeLinecap="round" />
    </G>,
  ],

  cloud: (w) => [
    <G key="b">
      <Circle cx={292} cy={112} r={86} fill={w.hot} />
      <Path d="M-30 404 C20 330 96 322 150 334 C214 348 262 300 318 304 C376 308 410 350 430 404 Z" fill={w.deep} />
    </G>,
    <G key="m">
      <Circle cx={112} cy={166} r={56} fill={w.pale} />
      <Circle cx={186} cy={128} r={76} fill={w.pale} />
      <Circle cx={268} cy={170} r={56} fill={w.pale} />
      <Rect x={56} y={166} width={268} height={56} rx={28} fill={w.pale} />
      <Path d="M74 194 H306" stroke={w.soft} strokeWidth={9} strokeLinecap="round" />
    </G>,
    <G key="f">
      <Path d="M106 222 V286 M190 222 V318 M274 222 V270" stroke={w.pale} strokeWidth={4} />
      {(
        [
          [70, 286, w.hot],
          [154, 318, w.soft],
          [238, 270, w.alt],
        ] as const
      ).map(([x, y, fill]) => (
        <G key={x}>
          <Rect x={x} y={y} width={72} height={54} rx={5} fill={fill} />
          <Path d={`M${x + 15} ${y + 10} V${y + 44} M${x + 29} ${y + 10} V${y + 44} M${x + 43} ${y + 10} V${y + 44} M${x + 57} ${y + 10} V${y + 44}`} stroke={w.deep} strokeWidth={5} strokeLinecap="round" />
        </G>
      ))}
    </G>,
  ],

  chart: (w, r) => {
    const heights = [120, 176, 140, 232, 286].map((h) => h + Math.round((r() - 0.5) * 36));
    const fills = [w.soft, w.deep, w.soft, w.deep, w.soft];
    return [
      <G key="b">
        <Circle cx={118} cy={120} r={88} fill={w.hot} />
        <Path d="M0 90 H400 M0 170 H400 M0 250 H400 M0 330 H400" stroke={w.pale} strokeWidth={2} opacity={0.28} />
      </G>,
      <G key="m">
        {heights.map((h, i) => (
          <Rect key={i} x={24 + i * 74} y={400 - h} width={56} height={h + 10} fill={fills[i]} />
        ))}
      </G>,
      // The curve through the bars is a snake: the one from Python.
      <G key="f">
        <Path d="M22 352 C78 356 66 250 134 258 C206 266 170 346 240 322 C316 296 240 176 318 146" stroke={w.pale} strokeWidth={34} strokeLinecap="round" fill="none" />
        <Path d="M22 352 C78 356 66 250 134 258 C206 266 170 346 240 322 C316 296 240 176 318 146" stroke={w.alt} strokeWidth={8} strokeDasharray="2 26" strokeLinecap="round" fill="none" />
        <Path d="M352 130 l30 -16 M352 130 l33 2" stroke={w.hot} strokeWidth={6} strokeLinecap="round" />
        <Ellipse cx={326} cy={140} rx={34} ry={25} fill={w.pale} transform="rotate(-20 326 140)" />
        <Circle cx={332} cy={130} r={6} fill={w.deep} />
      </G>,
    ];
  },

  network: (w) => {
    const nodes: [number, number, number, string][] = [
      [70, 120, 24, w.soft],
      [70, 220, 30, w.hot],
      [70, 320, 22, w.pale],
      [200, 80, 22, w.pale],
      [200, 320, 26, w.soft],
      [330, 130, 28, w.hot],
      [330, 260, 34, w.alt],
    ];
    const links = [
      [70, 120, 200, 80],
      [70, 120, 200, 200],
      [70, 220, 200, 80],
      [70, 220, 200, 200],
      [70, 220, 200, 320],
      [70, 320, 200, 200],
      [70, 320, 200, 320],
      [200, 80, 330, 130],
      [200, 200, 330, 130],
      [200, 200, 330, 260],
      [200, 320, 330, 260],
    ];
    return [
      <G key="b">
        <Circle cx={200} cy={200} r={176} fill={w.deep} />
        <Circle cx={200} cy={200} r={132} fill="none" stroke={w.soft} strokeWidth={3} opacity={0.5} />
      </G>,
      <G key="m">
        {links.map(([x1, y1, x2, y2], i) => (
          <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={w.pale} strokeWidth={4} />
        ))}
      </G>,
      <G key="f">
        {nodes.map(([x, y, size, fill], i) => (
          <Circle key={i} cx={x} cy={y} r={size} fill={fill} />
        ))}
        <Path d="M136 200 C162 158 238 158 264 200 C238 242 162 242 136 200 Z" fill={w.pale} />
        <Circle cx={200} cy={200} r={26} fill={w.base} />
        <Circle cx={208} cy={192} r={8} fill={w.pale} />
      </G>,
    ];
  },

  shapes: (w) => [
    <G key="b">
      <Rect x={28} y={150} width={164} height={164} fill={w.hot} />
      <Circle cx={282} cy={130} r={92} fill={w.soft} />
      <Path d="M192 400 A208 208 0 0 1 400 192 V400 Z" fill={w.deep} />
    </G>,
    <G key="m">
      <Path d="M60 356 C60 200 220 330 236 196" stroke={w.pale} strokeWidth={13} strokeLinecap="round" fill="none" />
      <Path d="M60 356 L60 224 M236 196 L330 250" stroke={w.pale} strokeWidth={4} />
      <Rect x={46} y={342} width={28} height={28} fill={w.pale} />
      <Circle cx={60} cy={224} r={12} fill={w.pale} />
      <Circle cx={330} cy={250} r={12} fill={w.pale} />
    </G>,
    // The nib of a drawing pen, about to go on with the curve.
    <G key="f" transform="rotate(38 236 196)">
      <Path d="M236 196 L204 118 C204 92 214 74 218 52 H254 C258 74 268 92 268 118 Z" fill={w.pale} />
      <Path d="M236 196 V130" stroke={w.deep} strokeWidth={5} />
      <Circle cx={236} cy={122} r={10} fill={w.deep} />
      <Rect x={210} y={-14} width={52} height={60} rx={6} fill={w.alt} />
      <Rect x={210} y={32} width={52} height={20} fill={w.deep} />
    </G>,
  ],

  stairs: (w) => [
    <G key="b">
      <Circle cx={286} cy={140} r={126} fill={w.hot} />
      <Path d="M20 96 h84 M56 124 h72 M8 152 h56" stroke={w.soft} strokeWidth={10} strokeLinecap="round" />
    </G>,
    <G key="m">
      <Path d="M264 214 V78 a46 46 0 0 1 92 0 V214 Z" fill={w.deep} />
      <Path d="M264 214 V78 a46 46 0 0 1 46 -46 V214 Z" fill={w.pale} />
      <Circle cx={298} cy={128} r={6} fill={w.base} />
      <Path d="M0 410 V372 H64 V332 H128 V292 H192 V252 H248 V212 H410 V410 Z" fill={w.deep} />
      <Path d="M0 372 H64 V332 H128 V292 H192 V252 H248 V212 H410" stroke={w.soft} strokeWidth={8} fill="none" />
    </G>,
    <G key="f">
      <Path d="M150 288 L146 238 M168 252 L176 252 L178 210" stroke={w.pale} strokeWidth={15} strokeLinecap="round" fill="none" strokeLinejoin="round" />
      <Path d="M140 236 C138 196 146 172 166 172 C184 172 190 198 184 240 Z" fill={w.alt} />
      <Path d="M178 190 L208 214" stroke={w.alt} strokeWidth={13} strokeLinecap="round" />
      <Circle cx={168} cy={148} r={20} fill={w.pale} />
      <Rect x={196} y={212} width={40} height={30} rx={5} fill={w.hot} stroke={w.deep} strokeWidth={5} />
    </G>,
  ],

  orbit: (w) => [
    <G key="b">
      <Polygon points="30,360 200,60 370,360" fill={w.deep} />
      <Circle cx={318} cy={96} r={58} fill={w.hot} />
    </G>,
    <G key="m">
      {[0, 60, 120].map((angle) => (
        <Ellipse key={angle} cx={200} cy={238} rx={168} ry={58} stroke={w.pale} strokeWidth={8} fill="none" transform={`rotate(${angle} 200 238)`} />
      ))}
    </G>,
    <G key="f">
      <Circle cx={200} cy={238} r={38} fill={w.hot} />
      <Circle cx={368} cy={238} r={17} fill={w.alt} />
      <Circle cx={116} cy={92} r={17} fill={w.soft} />
      <Circle cx={116} cy={384} r={17} fill={w.pale} />
    </G>,
  ],

  bubbles: (w) => [
    <Path key="b" d="M70 60 H300 a40 40 0 0 1 40 40 V206 a40 40 0 0 1 -40 40 H170 L104 306 V246 H70 a40 40 0 0 1 -40 -40 V100 a40 40 0 0 1 40 -40 Z" fill={w.deep} />,
    <Path key="m" d="M150 152 H336 a40 40 0 0 1 40 40 V288 a40 40 0 0 1 -40 40 H324 V386 L256 328 H150 a40 40 0 0 1 -40 -40 V192 a40 40 0 0 1 40 -40 Z" fill={w.pale} />,
    <G key="f">
      <Path d="M68 172 V136 a34 34 0 0 1 30 -34 V118 a18 18 0 0 0 -14 18 H102 V172 Z M116 172 V136 a34 34 0 0 1 30 -34 V118 a18 18 0 0 0 -14 18 H150 V172 Z" fill={w.hot} />
      <Path d="M156 214 H316 M156 246 H330 M156 278 H262" stroke={w.base} strokeWidth={13} strokeLinecap="round" />
      <Circle cx={336} cy={76} r={36} fill={w.soft} />
    </G>,
  ],

  coins: (w) => [
    <G key="b">
      <Circle cx={282} cy={130} r={104} fill={w.deep} />
      <Path d="M20 300 C110 290 190 240 268 106" stroke={w.hot} strokeWidth={20} strokeLinecap="round" fill="none" />
      <Path d="M222 116 L276 90 L286 150" stroke={w.hot} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>,
    <G key="m">
      {[
        [40, 2],
        [152, 4],
        [264, 7],
      ].map(([x, n]) =>
        Array.from({ length: n }, (_, i) => <Rect key={`${x}-${i}`} x={x + (i % 2) * 5} y={366 - i * 30} width={96} height={25} rx={12.5} fill={i % 2 ? w.soft : w.pale} />),
      )}
    </G>,
    <G key="f">
      <Circle cx={92} cy={262} r={42} fill={w.pale} />
      <Circle cx={92} cy={262} r={31} fill="none" stroke={w.base} strokeWidth={4} />
      <Path d="M78 246 H108 M78 258 H108 M80 246 C104 244 104 268 80 268 L100 284" stroke={w.base} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>,
  ],

  lock: (w) => [
    <G key="b">
      <Path d="M200 18 L356 74 V206 C356 300 286 364 200 396 C114 364 44 300 44 206 V74 Z" fill={w.deep} />
      <Path d="M200 18 V396 C114 364 44 300 44 206 V74 Z" fill={w.soft} opacity={0.35} />
    </G>,
    <G key="m">
      <Path d="M144 190 V146 a56 56 0 0 1 112 0 V190" stroke={w.pale} strokeWidth={24} fill="none" />
      <Rect x={112} y={184} width={176} height={138} rx={18} fill={w.hot} />
    </G>,
    <G key="f">
      <Circle cx={200} cy={238} r={20} fill={w.deep} />
      <Path d="M200 246 L188 292 H212 Z" fill={w.deep} />
    </G>,
  ],

  // Answers waiting for a teacher: as many sheets as there are, up to a full pile.
  papers: (w, r, count) => {
    const sheets = Math.max(1, Math.min(9, count));
    return [
      <Circle key="b" cx={214} cy={196} r={172} fill={w.deep} />,
      <G key="m">
        {Array.from({ length: sheets }, (_, i) => {
          const top = i === sheets - 1;
          const turn = top ? -4 : (r() - 0.5) * 22;
          const y = 118 - i * 7;
          return (
            <G key={i} transform={`rotate(${turn.toFixed(1)} 200 230)`}>
              <Rect x={96} y={y} width={206} height={262} rx={4} fill={top ? '#FFFFFF' : i % 2 ? w.pale : w.soft} />
              {top ? (
                <Path
                  d={[0, 1, 2, 3, 4, 5, 6].map((n) => `M124 ${y + 62 + n * 26} H${[274, 262, 276, 226, 270, 258, 204][n]}`).join(' ')}
                  stroke={w.soft}
                  strokeWidth={7}
                  strokeLinecap="round"
                />
              ) : null}
            </G>
          );
        })}
      </G>,
      <G key="f">
        <Path d="M196 286 L222 318 L292 214" stroke="#E5304C" strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <G transform="rotate(38 300 200)">
          <Rect x={284} y={20} width={32} height={146} rx={5} fill="#E5304C" />
          <Rect x={284} y={140} width={32} height={14} fill={w.pale} />
          <Path d="M284 166 H316 L303 204 H297 Z" fill={w.deep} />
        </G>
      </G>,
    ];
  },

  // For a subject without a scene of its own: a pattern of printed blocks, different for every course.
  tiles: (w, r) => {
    const inks = [w.deep, w.hot, w.soft, w.pale, w.alt];
    const back: ReactNode[] = [];
    const middle: ReactNode[] = [];
    const front: ReactNode[] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x = col * 100;
        const y = row * 100;
        const key = `${row}${col}`;
        const ground = Math.floor(r() * 5);
        const ink = inks[(ground + 1 + Math.floor(r() * 4)) % 5];
        const kind = Math.floor(r() * 6);
        const turn = Math.floor(r() * 4) * 90;
        if (r() > 0.3) back.push(<Rect key={key} x={x} y={y} width={101} height={101} fill={inks[ground]} />);
        const spin = `rotate(${turn} ${x + 50} ${y + 50})`;
        if (kind === 0) front.push(<Circle key={key} cx={x + 50} cy={y + 50} r={50} fill={ink} />);
        if (kind === 1 || kind === 5) middle.push(<Path key={key} d={`M${x} ${y} H${x + 100} A100 100 0 0 1 ${x} ${y + 100} Z`} fill={ink} transform={spin} />);
        if (kind === 2) middle.push(<Path key={key} d={`M${x} ${y} H${x + 100} A50 50 0 0 1 ${x} ${y} Z M${x} ${y + 50} H${x + 100} A50 50 0 0 1 ${x} ${y + 50} Z`} fill={ink} transform={spin} />);
        if (kind === 3) middle.push(<Path key={key} d={`M${x} ${y} L${x + 100} ${y + 100} H${x} Z`} fill={ink} transform={spin} />);
        if (kind === 4) front.push(<Circle key={key} cx={x + 50} cy={y + 50} r={24} fill={ink} />);
      }
    }
    return [<G key="b">{back}</G>, <G key="m">{middle}</G>, <G key="f">{front}</G>];
  },
};

interface SceneProps {
  scene: SceneName;
  world: World;
  seed?: number;
  /** How many sheets lie on the pile of 'papers'. */
  count?: number;
}

/** A scene in one piece, for covers and tiles. It fills its parent and stands on the lower edge, with room for a title in the `sky`. */
export function Scene({ scene, world, seed = 1, count = 1, sky = 0 }: SceneProps & { sky?: number }) {
  const layers = useMemo(() => SCENES[scene](world, dice(seed), count), [scene, world, seed, count]);
  // Half of the covers are printed the other way round, so two courses on one subject still differ.
  const flip = scene !== 'papers' && scene !== 'chart' && seed % 2 === 1;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 ${-sky} 400 ${400 + sky}`} preserveAspectRatio="xMidYMax slice" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
        {layers}
      </Svg>
    </View>
  );
}

const DEPTH = [6, 14, 26];
const native = Platform.OS !== 'web';

/**
 * The same scene in three layers that build up as the screen opens and then shift against each other with the pointer.
 * `lean` runs from -1 to 1. Without motion the scene simply stands there.
 */
export function LivingScene({ scene, world, seed = 1, count = 1, lean }: SceneProps & { lean?: { x: Animated.Value; y: Animated.Value } }) {
  const reduced = useReducedMotion();
  const layers = useMemo(() => SCENES[scene](world, dice(seed), count), [scene, world, seed, count]);
  const [rise] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  useEffect(() => {
    if (reduced) {
      rise.forEach((v) => v.setValue(1));
      return;
    }
    rise.forEach((v) => v.setValue(0));
    const animation = Animated.stagger(
      110,
      rise.map((v) => Animated.spring(v, { toValue: 1, speed: 7, bounciness: 7, useNativeDriver: native })),
    );
    animation.start();
    return () => animation.stop();
  }, [reduced, rise, scene]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      {layers.map((layer, i) => (
        <Animated.View
          key={i}
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: rise[i].interpolate({ inputRange: [0, 0.35], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [
                { translateY: rise[i].interpolate({ inputRange: [0, 1], outputRange: [70 + i * 40, 0] }) },
                ...(lean
                  ? [
                      { translateX: lean.x.interpolate({ inputRange: [-1, 1], outputRange: [DEPTH[i], -DEPTH[i]] }) },
                      { translateY: lean.y.interpolate({ inputRange: [-1, 1], outputRange: [DEPTH[i] * 0.5, -DEPTH[i] * 0.5] }) },
                    ]
                  : []),
              ],
            },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet">
            {layer}
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}

/** Follows the pointer over a block, for its LivingScene. Touch screens have no pointer to follow, so nothing moves there. */
export function useLean() {
  const reduced = useReducedMotion();
  const [lean] = useState(() => ({ x: new Animated.Value(0), y: new Animated.Value(0) }));
  const [box, setBox] = useState({ width: 1, height: 1 });
  const to = (x: number, y: number) => {
    Animated.timing(lean.x, { toValue: x, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    Animated.timing(lean.y, { toValue: y, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  };
  const handlers =
    native || reduced
      ? {}
      : {
          onLayout: (e: { nativeEvent: { layout: { width: number; height: number } } }) => setBox(e.nativeEvent.layout),
          onPointerMove: (e: { nativeEvent: { offsetX: number; offsetY: number; pageX: number; pageY: number }; currentTarget: unknown }) => {
            const rect = (e.currentTarget as { getBoundingClientRect?: () => { left: number; top: number } }).getBoundingClientRect?.();
            const { clientX, clientY } = e.nativeEvent as unknown as { clientX: number; clientY: number };
            if (rect) to(((clientX - rect.left) / box.width) * 2 - 1, ((clientY - rect.top) / box.height) * 2 - 1);
          },
          onPointerLeave: () => to(0, 0),
        };
  return { lean, handlers };
}

/** Which scene and inks each square of the wall has, so that no two neighbours are alike. */
const WALL: SceneName[] = ['browser', 'orbit', 'cup', 'chart', 'stairs', 'bubbles', 'network', 'tiles', 'cloud', 'shapes', 'phones', 'lock', 'coins', 'tiles'];

/** One square of a wall of posters. The squares turn up one after another when the wall is first seen. */
export function WallTile({ index, size }: { index: number; size: number }) {
  const reduced = useReducedMotion();
  const world = worlds[(index * 3 + Math.floor(index / 7)) % worlds.length];
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      shown.setValue(1);
      return;
    }
    const animation = Animated.spring(shown, { toValue: 1, delay: 60 + ((index * 7) % 12) * 55, speed: 9, bounciness: 5, useNativeDriver: native });
    animation.start();
    return () => animation.stop();
  }, [index, reduced, shown]);
  return (
    <View style={{ width: size, height: size, overflow: 'hidden', backgroundColor: world.deep }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: world.base, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [size, 0] }) }] }]}>
        <Scene scene={WALL[index % WALL.length]} world={world} seed={index * 2 + 4} />
      </Animated.View>
    </View>
  );
}
