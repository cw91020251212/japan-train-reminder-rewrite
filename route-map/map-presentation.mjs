const PREFERRED_COMPANY_COLORS = Object.freeze({
  'ゆりかもめ': '#2E9E4B', '京成電鉄': '#2878D5', '京浜急行電鉄': '#D63284',
  '東京モノレール': '#008F9B', '東京地下鉄': '#F07816', '東京臨海高速鉄道': '#00A0C6',
  '東京都': '#D43D3D', '東日本旅客鉄道': '#7650B8', '東海旅客鉄道': '#F0CB12',
  '首都圏新都市鉄道': '#1B8F5A', '東急電鉄': '#E34F76', '東武鉄道': '#4B55C6',
  '西武鉄道': '#B75A2A',
});

const FALLBACK_COMPANY_COLORS = [
  '#2876C8', '#D74749', '#238B50', '#7650B5', '#E27424', '#078E9C', '#B28B08', '#D13F8B',
  '#3B879A', '#A34EAF', '#D95175', '#5C8A35', '#C35A2C', '#3971C7', '#1A9277', '#9A6840',
  '#815DAA', '#B13B69',
];

const MIN_COLOR_DISTANCE = 72;

function nameHash(name) {
  let hash = 2166136261;
  for (const char of name) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return hash >>> 0;
}

function rgb(color) {
  const match = /^#([\da-f]{6})$/i.exec(color);
  if (!match) return null;
  return [0, 2, 4].map((offset) => parseInt(match[1].slice(offset, offset + 2), 16));
}

function colorDistance(a, b) {
  const first = rgb(a);
  const second = rgb(b);
  if (!first || !second) return Infinity;
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);
}

function hslColor(hue, saturation, lightness) {
  const h = ((hue % 360) + 360) % 360 / 360;
  const s = saturation / 100;
  const l = lightness / 100;
  const channel = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return `#${[channel(0), channel(8), channel(4)].map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

const GENERATED_COLORS = Object.freeze((() => {
  const colors = [];
  for (const lightness of [35, 43, 51]) {
    for (const saturation of [72, 84]) {
      for (let hue = 0; hue < 360; hue += 10) colors.push(hslColor(hue, saturation, lightness));
    }
  }
  return [...new Set(colors)];
})());

function fallbackCompanyColor(name) {
  return FALLBACK_COMPANY_COLORS[nameHash(name) % FALLBACK_COMPANY_COLORS.length];
}

/** Keep existing palette choices where possible, resolving exact and near collisions per viewport. */
export function assignCompanyColors(companyNames) {
  const names = [...new Set((companyNames || []).map((value) => String(value ?? '').trim()).filter(Boolean))]
    .sort((a, b) => Number(!Object.hasOwn(PREFERRED_COMPANY_COLORS, a))
      - Number(!Object.hasOwn(PREFERRED_COMPANY_COLORS, b)) || a.localeCompare(b, 'ja'));
  const colors = new Map();
  const pending = [];

  for (const name of names) {
    const preferred = PREFERRED_COMPANY_COLORS[name] || fallbackCompanyColor(name);
    const distinct = [...colors.values()].every((used) => colorDistance(preferred, used) >= MIN_COLOR_DISTANCE);
    if (distinct) colors.set(name, preferred);
    else pending.push(name);
  }

  const palette = [...new Set([...FALLBACK_COMPANY_COLORS, ...GENERATED_COLORS])];
  for (const name of pending) {
    const start = nameHash(name) % palette.length;
    let best = palette[start];
    let bestDistance = -1;
    for (let offset = 0; offset < palette.length; offset += 1) {
      const candidate = palette[(start + offset) % palette.length];
      const nearest = colors.size
        ? Math.min(...[...colors.values()].map((used) => colorDistance(candidate, used)))
        : Infinity;
      if (nearest > bestDistance) {
        best = candidate;
        bestDistance = nearest;
      }
    }
    colors.set(name, best);
  }
  return colors;
}

/** Return only missing routes whose selectable station identities are in the viewport. */
export function visibleMissingRoutes(routes, points, routeIndex, bounds) {
  if (!bounds || ![bounds.west, bounds.south, bounds.east, bounds.north].every(Number.isFinite)
    || bounds.west > bounds.east || bounds.south > bounds.north) return [];
  const pointsById = new Map((points || []).map((point) => [point.id, point]));
  return (routes || []).filter((route) => routeIndex?.[route.id]?.confidence !== 'verified'
    && (route.pointIds || []).some((id) => {
      const point = pointsById.get(id);
      return point && point.lng >= bounds.west && point.lng <= bounds.east
        && point.lat >= bounds.south && point.lat <= bounds.north;
    }));
}
