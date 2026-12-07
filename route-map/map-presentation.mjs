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

function nameHash(name) {
  let hash = 2166136261;
  for (const char of name) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return hash >>> 0;
}

function fallbackCompanyColor(name) {
  return FALLBACK_COMPANY_COLORS[nameHash(name) % FALLBACK_COMPANY_COLORS.length];
}

/** Color comes from the company name alone, so a viewport change cannot recolor a line. */
export function assignCompanyColors(companyNames) {
  const names = [...new Set((companyNames || []).map((value) => String(value ?? '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'ja'));
  return new Map(names.map((name) => [name, PREFERRED_COMPANY_COLORS[name] || fallbackCompanyColor(name)]));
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
