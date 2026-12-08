const icons = import.meta.glob<string>('/node_modules/lucide-static/icons/{alarm-clock,arrow-down,arrow-down-up,arrow-left,arrow-right,arrow-up-right,bell,bell-ring,check,check-circle-2,chevron-down,chevron-right,circle-help,clock-3,clock-4,compass,history,info,locate-fixed,map,map-pin,minus,plus,search,settings-2,smartphone,timer,train-front,volume-2,x,zap}.svg', {query:'?raw',import:'default',eager:true});
export function icon(name: string, cls = '') {
  const raw = icons[`/node_modules/lucide-static/icons/${name}.svg`] || '';
  return raw.replace(/<!--[\s\S]*?-->/g,'').replace(/<svg\b/, `<svg aria-hidden="true" focusable="false" class="icon ${cls}"`);
}
