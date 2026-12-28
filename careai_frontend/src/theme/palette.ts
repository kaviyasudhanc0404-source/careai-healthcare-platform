import plugin from 'tailwindcss/plugin';

/**
 * Nalvia colour ramps. Every Tailwind colour name used in the app points at one of these six,
 * so the whole product shares one palette and dark mode is a change of variables, not of classes.
 * Each step is "hue saturation% lightness%".
 */
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
type Ramp = string[];

const LIGHT: Record<string, Ramp> = {
  mist: ['225 50% 97%', '226 36% 94%', '226 30% 88%', '226 22% 78%', '227 13% 54%', '228 13% 43%', '229 16% 34%', '230 22% 25%', '231 30% 17%', '232 45% 11%', '232 50% 7%'],
  cobalt: ['228 100% 97%', '228 100% 94%', '228 96% 87%', '229 94% 77%', '230 92% 67%', '231 86% 57%', '232 78% 48%', '233 74% 39%', '233 68% 30%', '233 60% 21%', '232 55% 13%'],
  aqua: ['190 90% 96%', '189 86% 90%', '189 82% 79%', '190 80% 64%', '191 84% 48%', '194 90% 38%', '197 92% 30%', '199 88% 24%', '201 82% 18%', '203 75% 13%', '204 70% 9%'],
  mint: ['158 70% 95%', '157 64% 88%', '157 56% 77%', '158 52% 60%', '160 62% 42%', '162 78% 31%', '164 84% 25%', '165 80% 20%', '166 74% 15%', '167 68% 11%', '168 66% 7%'],
  honey: ['45 96% 94%', '44 96% 86%', '43 95% 74%', '41 95% 62%', '39 94% 50%', '35 90% 42%', '31 88% 34%', '28 80% 28%', '26 72% 21%', '24 64% 15%', '24 64% 10%'],
  ruby: ['348 90% 97%', '348 88% 94%', '348 84% 87%', '348 82% 76%', '349 82% 64%', '350 74% 51%', '350 74% 43%', '349 70% 35%', '348 64% 27%', '347 58% 19%', '346 56% 12%'],
};

/** Dark surfaces: light tints become deep tints; the mid steps stay as they carry white text */
const darkSurface = (hue: number, sat: number): Ramp => [
  `${hue} ${sat}% 11%`, `${hue} ${sat}% 15%`, `${hue} ${sat}% 21%`, `${hue} ${sat}% 29%`, `${hue} ${sat}% 38%`,
];
/** Dark text: the darker the class name, the lighter the text */
const darkText = (hue: number, sat: number): Ramp =>
  [96, 92, 80, 38, 58, 66, 73, 81, 88, 94, 97].map((l) => `${hue} ${sat}% ${l}%`);

const DARK_TONES: Record<string, { surface: [number, number]; text: [number, number] }> = {
  mist: { surface: [231, 24], text: [226, 18] },
  cobalt: { surface: [231, 48], text: [228, 94] },
  aqua: { surface: [200, 46], text: [190, 78] },
  mint: { surface: [164, 40], text: [157, 60] },
  honey: { surface: [34, 44], text: [42, 90] },
  ruby: { surface: [347, 42], text: [349, 90] },
};

const toVars = (prefix: string, ramp: Ramp) =>
  Object.fromEntries(ramp.map((value, i) => [`--${prefix}-${STEPS[i]}`, value]));

/** Writes the ramps as CSS variables: `--cobalt-500` for surfaces, `--cobalt-t-500` for text */
export const rampPlugin = plugin(({ addBase }) => {
  const root: Record<string, string> = {};
  const dark: Record<string, string> = {};
  for (const [name, ramp] of Object.entries(LIGHT)) {
    const { surface, text } = DARK_TONES[name];
    Object.assign(root, toVars(name, ramp), toVars(`${name}-t`, ramp));
    Object.assign(dark, toVars(name, darkSurface(...surface)), toVars(`${name}-t`, darkText(...text)));
  }
  addBase({ ':root': root, '.dark': dark });
});

const scale = (prefix: string) =>
  Object.fromEntries(STEPS.map((step) => [step, `hsl(var(--${prefix}-${step}) / <alpha-value>)`]));

const build = (suffix = '') => Object.fromEntries(Object.keys(LIGHT).map((name) => [name, scale(`${name}${suffix}`)]));

export const surfaceColors = build();
export const textColors = build('-t');
