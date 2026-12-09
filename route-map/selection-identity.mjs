// The full map contains geometry-only identities. Only IDs explicitly present
// in the reminder's compact catalog can cross the selection boundary.
export function selectableCatalog(catalog, lite) {
  if (lite?.schema !== 2 || !Array.isArray(lite.points)) throw new Error('invalid selectable catalog');
  const ids = new Set(lite.points.flatMap((point) => Array.isArray(point?.[5]) ? point[5] : []));
  return new Map(catalog.filter((row) => ids.has(row.id)).map((row) => [row.id, row]));
}

export function resolveSelection(point, route, catalog) {
  if (!point || typeof point.id !== 'string' || typeof point.name !== 'string'
    || !Array.isArray(point.ids) || !point.ids.includes(point.id)
    || !point.ids.length || point.ids.length > 100
    || !Number.isFinite(point.lat) || !Number.isFinite(point.lng)
    || Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) return null;
  const rows = point.ids.map((id) => catalog.get(id)).filter(Boolean);
  // Unknown companions are removed only here, from trusted, constructed map
  // points. The receiving host still rejects unknown IDs in incoming payloads.
  if (!rows.length || rows.some((row) => row.name !== point.name)) return null;
  const row = route
    ? rows.find((row) => row.pathId === route.id && row.company === route.company && row.line === route.line)
    : rows.find((row) => row.id === point.id);
  if (!row) return null; // Do not replace a geometry-only route by another line.
  return { id: row.id, name: point.name, lat: point.lat, lng: point.lng,
    ids: [...new Set(rows.map((row) => row.id))], company: row.company, line: row.line };
}

export function exactContext(points, name, rawIds, catalog, preferredId, company, line) {
  let ids;
  try { ids = JSON.parse(rawIds || 'null'); } catch { return null; }
  if (!name || !Array.isArray(ids) || !ids.length || ids.length > 100
    || ids.some((id) => typeof id !== 'string' || catalog.get(id)?.name !== name)) return null;
  const id = preferredId || ids[0];
  if (!ids.includes(id)) return null;
  const row = catalog.get(id);
  if (!row || ((company !== null || line !== null) && (row.company !== company || row.line !== line))) return null;
  const point = points.find((point) => point.name === name && ids.every((id) => point.ids.includes(id)));
  if (!point) return null;
  return { id, name, lat: point.lat, lng: point.lng, ids: [...new Set(ids)], company: row.company, line: row.line };
}
