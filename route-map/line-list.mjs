export function stationListVisible(query, lineListOpen, hasRoute) {
  return Boolean(String(query || '').trim()) || (lineListOpen && hasRoute);
}
