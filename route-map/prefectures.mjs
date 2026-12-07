// Approximate administrative extents. Overlaps use the nearer box center.
// The map view is the bounds of existing stations inside the chosen extent.
export const PREFECTURES = [
  { name: '北海道', south: 41.35, west: 139.30, north: 45.60, east: 145.95 },
  { name: '青森県', south: 40.22, west: 139.40, north: 41.56, east: 141.72 },
  { name: '岩手県', south: 38.74, west: 140.66, north: 40.46, east: 142.08 },
  { name: '宮城県', south: 37.77, west: 140.27, north: 38.98, east: 141.70 },
  { name: '秋田県', south: 37.85, west: 139.68, north: 40.51, east: 140.99 },
  { name: '山形県', south: 37.72, west: 139.50, north: 39.22, east: 140.64 },
  { name: '福島県', south: 36.78, west: 139.10, north: 37.98, east: 141.08 },
  { name: '茨城県', south: 35.74, west: 139.68, north: 36.95, east: 140.87 },
  { name: '栃木県', south: 36.20, west: 139.32, north: 37.16, east: 140.30 },
  { name: '群馬県', south: 36.04, west: 138.38, north: 37.00, east: 139.66 },
  { name: '埼玉県', south: 35.75, west: 138.70, north: 36.28, east: 139.90 },
  { name: '千葉県', south: 34.90, west: 139.74, north: 36.10, east: 140.90 },
  { name: '東京都', south: 35.50, west: 138.94, north: 35.90, east: 139.93 },
  { name: '神奈川県', south: 35.12, west: 138.90, north: 35.67, east: 139.80 },
  { name: '新潟県', south: 36.75, west: 137.60, north: 38.56, east: 139.90 },
  { name: '富山県', south: 36.27, west: 136.75, north: 36.99, east: 137.78 },
  { name: '石川県', south: 36.15, west: 136.20, north: 37.86, east: 137.37 },
  { name: '福井県', south: 35.40, west: 135.45, north: 36.30, east: 136.85 },
  { name: '山梨県', south: 35.17, west: 138.18, north: 35.98, east: 139.16 },
  { name: '長野県', south: 35.20, west: 137.30, north: 37.03, east: 138.75 },
  { name: '岐阜県', south: 35.13, west: 136.28, north: 36.47, east: 137.66 },
  { name: '静岡県', south: 34.58, west: 137.45, north: 35.65, east: 139.18 },
  { name: '愛知県', south: 34.57, west: 136.67, north: 35.43, east: 137.75 },
  { name: '三重県', south: 33.72, west: 135.85, north: 35.26, east: 136.99 },
  { name: '滋賀県', south: 34.79, west: 135.77, north: 35.70, east: 136.46 },
  { name: '京都府', south: 34.70, west: 134.85, north: 35.78, east: 136.05 },
  { name: '大阪府', south: 34.27, west: 135.32, north: 34.98, east: 135.75 },
  { name: '兵庫県', south: 34.15, west: 134.23, north: 35.67, east: 135.47 },
  { name: '奈良県', south: 33.86, west: 135.54, north: 34.78, east: 136.22 },
  { name: '和歌山県', south: 33.43, west: 135.00, north: 34.39, east: 136.00 },
  { name: '鳥取県', south: 35.05, west: 133.15, north: 35.62, east: 134.52 },
  { name: '島根県', south: 34.30, west: 131.66, north: 36.35, east: 133.40 },
  { name: '岡山県', south: 34.30, west: 133.25, north: 35.35, east: 134.45 },
  { name: '広島県', south: 34.00, west: 132.00, north: 35.10, east: 133.48 },
  { name: '山口県', south: 33.72, west: 130.80, north: 34.80, east: 132.20 },
  { name: '徳島県', south: 33.53, west: 133.65, north: 34.26, east: 134.82 },
  { name: '香川県', south: 34.00, west: 133.45, north: 34.56, east: 134.45 },
  { name: '愛媛県', south: 32.90, west: 132.00, north: 34.30, east: 133.70 },
  { name: '高知県', south: 32.70, west: 132.48, north: 33.90, east: 134.32 },
  { name: '福岡県', south: 33.00, west: 130.00, north: 33.98, east: 131.20 },
  { name: '佐賀県', south: 32.95, west: 129.75, north: 33.62, east: 130.45 },
  { name: '長崎県', south: 32.55, west: 128.60, north: 34.40, east: 130.20 },
  { name: '熊本県', south: 32.10, west: 130.15, north: 33.20, east: 131.32 },
  { name: '大分県', south: 32.72, west: 130.82, north: 33.75, east: 132.12 },
  { name: '宮崎県', south: 31.35, west: 130.70, north: 32.85, east: 131.90 },
  { name: '鹿児島県', south: 30.20, west: 129.40, north: 32.30, east: 131.20 },
  { name: '沖縄県', south: 26.05, west: 127.60, north: 26.95, east: 128.40 },
];

export function prefectureAt(lat, lng) {
  let best = null;
  let bestDistance = Infinity;
  for (const prefecture of PREFECTURES) {
    if (lat < prefecture.south || lat > prefecture.north || lng < prefecture.west || lng > prefecture.east) continue;
    const centerLat = (prefecture.south + prefecture.north) / 2;
    const centerLng = (prefecture.west + prefecture.east) / 2;
    const distance = (lat - centerLat) ** 2 + (lng - centerLng) ** 2;
    if (distance < bestDistance) {
      best = prefecture;
      bestDistance = distance;
    }
  }
  return best;
}
