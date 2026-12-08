#!/usr/bin/env python3
"""Import names/order and JP coordinate references; no network or track geometry.

Run: python3 scripts/import-rail-data.py --source /tmp/legacy-rail
Stop identity is (route['id'], zero-based stop index), serialized as id:index
by consumers. Equal names never imply equal station identities.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess

COMMIT = '8c59af5f8bf602b6c0b9582ffd3cf5c00478598d'
OPERATORS = {
    '東日本旅客鉄道': 'JR East', '東海旅客鉄道': 'JR Central',
    '西日本旅客鉄道': 'JR West', '九州旅客鉄道': 'JR Kyushu',
    '北海道旅客鉄道': 'JR Hokkaido', '四国旅客鉄道': 'JR Shikoku',
    '東京地下鉄': 'Tokyo Metro', '大阪市高速電気軌道': 'Osaka Metro',
}
# Curated search synonyms, not replacements for source station names.
JP_STATIONS = {
    '東京': ['Tokyo'], '新宿': ['Shinjuku'], '渋谷': ['澀谷', 'Shibuya'],
    '池袋': ['Ikebukuro'], '品川': ['Shinagawa'], '上野': ['Ueno'],
    '秋葉原': ['Akihabara'], '神田': ['Kanda'], '有楽町': ['有樂町', 'Yurakucho'],
    '新橋': ['Shimbashi', 'Shinbashi'], '浜松町': ['濱松町', 'Hamamatsucho'],
    '田町': ['Tamachi'], '高輪ゲートウェイ': ['高輪Gateway', 'Takanawa Gateway'],
    '大崎': ['Osaki'], '五反田': ['Gotanda'], '目黒': ['目黑', 'Meguro'],
    '恵比寿': ['惠比壽', 'Ebisu'], '原宿': ['Harajuku'], '代々木': ['代代木', 'Yoyogi'],
    '新大久保': ['Shin-Okubo'], '高田馬場': ['Takadanobaba'], '目白': ['Mejiro'],
    '大塚': ['Otsuka'], '巣鴨': ['巢鴨', 'Sugamo'], '駒込': ['Komagome'],
    '田端': ['Tabata'], '西日暮里': ['Nishi-Nippori'], '日暮里': ['Nippori'],
    '鶯谷': ['Uguisudani'], '御徒町': ['Okachimachi'],
    '浅草': ['淺草', 'Asakusa'], '銀座': ['Ginza'], '表参道': ['表參道', 'Omotesando'],
    '田原町': ['Tawaramachi'], '稲荷町': ['稻荷町', 'Inaricho'],
    '上野広小路': ['上野廣小路', 'Ueno-hirokoji'], '末広町': ['末廣町', 'Suehirocho'],
    '三越前': ['Mitsukoshimae'], '日本橋': ['Nihombashi', 'Nipponbashi'],
    '京橋': ['Kyobashi'], '虎ノ門': ['虎之門', 'Toranomon'],
    '溜池山王': ['Tameike-sanno'], '赤坂見附': ['Akasaka-mitsuke'],
    '青山一丁目': ['Aoyama-itchome'], '外苑前': ['Gaienmae'],
    '新横浜': ['新橫濱', 'Shin-Yokohama'], '横浜': ['橫濱', 'Yokohama'],
    '小田原': ['Odawara'], '熱海': ['Atami'], '三島': ['Mishima'],
    '新富士': ['Shin-Fuji'], '静岡': ['靜岡', 'Shizuoka'], '掛川': ['Kakegawa'],
    '浜松': ['濱松', 'Hamamatsu'], '豊橋': ['豐橋', 'Toyohashi'],
    '三河安城': ['Mikawa-Anjo'], '名古屋': ['Nagoya'], '岐阜羽島': ['Gifu-Hashima'],
    '米原': ['Maibara'], '京都': ['Kyoto'], '新大阪': ['Shin-Osaka'], '大阪': ['Osaka'],
    '新神戸': ['新神戶', 'Shin-Kobe'], '神戸': ['神戶', 'Kobe'], '姫路': ['姬路', 'Himeji'],
    '岡山': ['Okayama'], '広島': ['廣島', 'Hiroshima'], '博多': ['Hakata'],
    '小倉': ['Kokura'], '熊本': ['Kumamoto'], '鹿児島中央': ['鹿兒島中央', 'Kagoshima-Chuo'],
    '大宮': ['Omiya'], '仙台': ['Sendai'], '盛岡': ['Morioka'], '新青森': ['Shin-Aomori'],
    '新函館北斗': ['Shin-Hakodate-Hokuto'], '長野': ['Nagano'], '金沢': ['金澤', 'Kanazawa'],
    '富山': ['Toyama'], '福井': ['Fukui'], '敦賀': ['Tsuruga'], '新潟': ['Niigata'],
    '梅田': ['Umeda'], '難波': ['難波', 'Namba'], '天王寺': ['Tennoji'],
    '心斎橋': ['心齋橋', 'Shinsaibashi'], '淀屋橋': ['Yodoyabashi'],
    '本町': ['Hommachi'], '中百舌鳥': ['Nakamozu'],
    '成田空港': ['成田機場', 'Narita Airport'], '関西空港': ['關西機場', 'Kansai Airport'],
    '那覇空港': ['那霸機場', 'Naha Airport'], '札幌': ['Sapporo'],
    '国会議事堂前': ['國會議事堂前', 'Kokkai-gijidomae'],
    '霞ヶ関': ['霞關', 'Kasumigaseki'], '六本木': ['Roppongi'],
    '中目黒': ['中目黑', 'Naka-Meguro'], '御茶ノ水': ['御茶之水', 'Ochanomizu'],
    '四ツ谷': ['四谷', 'Yotsuya'], '後楽園': ['後樂園', 'Korakuen'],
}
JP_LINES = {
    '山手線': ['山手線', 'JR山手線', 'JR Yamanote Line', 'Yamanote', 'JY'],
    '東海道新幹線': ['東海道新幹線', 'JR東海', 'Tokaido Shinkansen', 'bullet train', 'Nozomi', '希望號', 'Hikari', 'Kodama'],
    '山陽新幹線': ['山陽新幹線', 'Sanyo Shinkansen', 'JR西日本', 'Nozomi', '希望號'],
    '東北新幹線': ['東北新幹線', 'Tohoku Shinkansen', 'Hayabusa', '隼號'],
    '北陸新幹線': ['北陸新幹線', 'Hokuriku Shinkansen', 'Kagayaki'],
    '上越新幹線': ['上越新幹線', 'Joetsu Shinkansen'],
    '九州新幹線': ['九州新幹線', 'Kyushu Shinkansen', 'Sakura'],
    '西九州新幹線': ['西九州新幹線', 'Nishi Kyushu Shinkansen', 'Kamome'],
    '北海道新幹線': ['北海道新幹線', 'Hokkaido Shinkansen'],
    '大阪環状線': ['大阪環狀線', 'JR大阪環狀線', 'Osaka Loop Line'],
    '中央線': ['中央線', 'Chuo Line'],
    '3号線銀座線': ['銀座線', '東京地鐵銀座線', '東京地下鐵銀座線', 'Tokyo Metro Ginza Line', 'Ginza Line'],
    '2号線日比谷線': ['日比谷線', '東京地鐵日比谷線', 'Tokyo Metro Hibiya Line'],
    '4号線丸ノ内線': ['丸之內線', '丸ノ内線', 'Tokyo Metro Marunouchi Line'],
    '4号線丸ノ内線分岐線': ['丸之內線支線', 'Marunouchi Branch Line'],
    '5号線東西線': ['東西線', 'Tokyo Metro Tozai Line'],
    '9号線千代田線': ['千代田線', 'Tokyo Metro Chiyoda Line'],
    '1号線浅草線': ['淺草線', '都營淺草線', 'Toei Asakusa Line'],
    '1号線(御堂筋線)': ['御堂筋線', '大阪地鐵御堂筋線', 'Osaka Metro Midosuji Line'],
    '4号線(中央線)': ['大阪中央線', 'Osaka Metro Chuo Line'],
    '沖縄都市モノレール線': ['沖繩都市單軌電車', 'Yui Rail', 'Okinawa Monorail'],
}
COLORS = {'x9042': '#80c241', 'p1188': '#0072bc', 'x9022': '#f39700',
          'x9021': '#9caeb7', 'x9023': '#e60012', 'x9025': '#009bbf',
          'x9028': '#00bb85', 'x9008': '#e5171f'}
HK_LINES = {
    'EAL': ('East Rail Line', '東鐵線', '#5eb6e4'),
    'TML': ('Tuen Ma Line', '屯馬線', '#9a3b26'),
    'TWL': ('Tsuen Wan Line', '荃灣線', '#e2231a'),
    'KTL': ('Kwun Tong Line', '觀塘線', '#00ab4e'),
    'TKL': ('Tseung Kwan O Line', '將軍澳線', '#a35eb5'),
    'ISL': ('Island Line', '港島線', '#0075c2'),
    'TCL': ('Tung Chung Line', '東涌線', '#f7943e'),
    'AEL': ('Airport Express', '機場快線', '#00888a'),
    'SIL': ('South Island Line', '南港島線', '#b5bd00'),
    'DRL': ('Disneyland Resort Line', '迪士尼線', '#ed6ea7'),
}
HK_STATIONS = {
    'CEN': 'Central', 'ADM': 'Admiralty', 'TST': 'Tsim Sha Tsui', 'JOR': 'Jordan',
    'YMT': 'Yau Ma Tei', 'MOK': 'Mong Kok', 'PRE': 'Prince Edward',
    'SSP': 'Sham Shui Po', 'MEF': 'Mei Foo', 'LAK': 'Lai King', 'TSW': 'Tsuen Wan',
    'KET': 'Kennedy Town', 'HKU': 'HKU', 'SYP': 'Sai Ying Pun', 'SHW': 'Sheung Wan',
    'WAC': 'Wan Chai', 'CAB': 'Causeway Bay', 'TIH': 'Tin Hau', 'FOH': 'Fortress Hill',
    'NOP': 'North Point', 'QUB': 'Quarry Bay', 'TAK': 'Tai Koo', 'SWH': 'Sai Wan Ho',
    'SKW': 'Shau Kei Wan', 'HFC': 'Heng Fa Chuen', 'CHW': 'Chai Wan',
    'WKS': 'Wu Kai Sha', 'MOS': 'Ma On Shan', 'TAW': 'Tai Wai', 'SHT': 'Sha Tin',
    'TUM': 'Tuen Mun', 'HUH': 'Hung Hom', 'ETS': 'East Tsim Sha Tsui',
    'DIH': 'Diamond Hill', 'KOT': 'Kowloon Tong', 'SHS': 'Sheung Shui',
    'LOW': 'Lo Wu', 'LMC': 'Lok Ma Chau', 'EXC': 'Exhibition Centre',
    'TKO': 'Tseung Kwan O', 'LHP': 'LOHAS Park', 'HAH': 'Hang Hau', 'POA': 'Po Lam',
    'HOK': 'Hong Kong', 'KOW': 'Kowloon', 'TSY': 'Tsing Yi', 'SUN': 'Sunny Bay',
    'TUC': 'Tung Chung', 'AIR': 'Airport', 'AWE': 'AsiaWorld-Expo',
    'OCP': 'Ocean Park', 'DIS': 'Disneyland Resort', 'SOH': 'South Horizons',
}


def unique_aliases(name, aliases):
    return list(dict.fromkeys(a for a in aliases if a and a != name))


def station(name, aliases=()):
    result = {'name': name}
    synonyms = unique_aliases(name, aliases)
    if synonyms:
        result['aliases'] = synonyms
    return result


def japanese_station(source_stop, route_id):
    name = source_stop['name']
    curated = JP_STATIONS.get(name, [])
    result = station(name, curated)
    # Copy this exact occurrence, never a same-name station on another path.
    result.update(lat=source_stop['lat'], lng=source_stop['lng'])
    english = [a for a in curated if a.isascii() and any(c.isalpha() for c in a)
               and not a.isupper() and len(a) > 2]
    # The existing dictionary includes both Tokyo and Osaka readings. Select
    # only on these known paths; do not assign a generic name-only reading.
    if name == '日本橋':
        english = ({'x9012': ['Nipponbashi'], 'x9013': ['Nipponbashi'],
                    'x9022': ['Nihombashi'], 'x9025': ['Nihombashi'],
                    'x9031': ['Nihombashi']}).get(route_id, [])
    if english:
        result['english'] = english[0]
    # Only existing curated Chinese variants, excluding mixed Latin aliases
    # such as 高輪Gateway; unchanged kanji are not asserted as translations.
    chinese = [a for a in curated if a != name and not a.isascii()
               and not any(c.isascii() and c.isalpha() for c in a)]
    if chinese:
        result['zh'] = chinese[0]
    return result


def verify_source(source):
    actual = subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip()
    if actual != COMMIT:
        raise ValueError(f'Source revision {actual} is not pinned revision {COMMIT}')
    for relative in ('data/lines.json', 'hk/mtr-network.js'):
        committed = subprocess.check_output(['git', '-C', str(source), 'show', f'{COMMIT}:{relative}'])
        if committed != (source / relative).read_bytes():
            raise ValueError(f'Source file modified: {relative}')


def import_japan(source):
    raw = json.loads((source / 'data/lines.json').read_text(encoding='utf-8'))
    routes = []
    for entry in raw:
        stops = entry.get('stations', [])
        if len(stops) < 2 or not all(isinstance(s.get('name'), str) and s['name'].strip() for s in stops):
            continue
        route = {'id': str(entry['id']), 'region': 'jp', 'name': entry['line'],
                 'operator': entry['company'],
                 'stops': [japanese_station(s, str(entry['id'])) for s in stops]}
        aliases = list(JP_LINES.get(entry['line'], []))
        op = OPERATORS.get(entry['company'])
        if op:
            aliases.extend([op, f'{op} {entry["line"]}'])
        if entry['company'] in OPERATORS and OPERATORS[entry['company']].startswith('JR '):
            aliases.extend(['JR', f'JR {entry["line"]}'])
        if '新幹線' in entry['line']:
            aliases.extend(['Shinkansen', '新幹線', '日本高速鐵路'])
        aliases = unique_aliases(route['name'], aliases)
        if aliases:
            route['aliases'] = aliases
        route['subtitle'] = f'{stops[0]["name"]} → {stops[-1]["name"]}'
        if entry['id'] == 'x9042':
            assert len(stops) == 30 and stops[0]['name'] == '東京' and stops[1]['name'] == '有楽町' and stops[-1]['name'] == '神田'
            route['loop'] = True
            route['subtitle'] = '環狀路線 · 儲存站序為外回り（順時針）'
        if entry['id'] in COLORS:
            route['color'] = COLORS[entry['id']]
        routes.append(route)
    return routes


def import_hong_kong(source):
    text = (source / 'hk/mtr-network.js').read_text(encoding='utf-8')
    raw = json.loads(text.split('window.MTR_NETWORK=', 1)[1].strip().removesuffix(';'))
    assert set(raw['lineNames']) == set(HK_LINES), 'Expected exactly ten reference lines'
    routes = []
    for code, name in raw['lineNames'].items():
        codes = raw['lineStations'][code]
        variants = [(f'hk-{code}', codes, None)]
        if code == 'EAL':
            trunk = codes[:codes.index('LOW')]
            trunk = [s for s in trunk if s != 'RAC']
            variants = [('hk-EAL-LOW', trunk + ['LOW'], '羅湖支線'),
                        ('hk-EAL-LMC', trunk + ['LMC'], '落馬洲支線')]
        elif code == 'TKL':
            main = [s for s in codes if s != 'LHP']
            variants = [('hk-TKL', main, '寶琳主線'),
                        ('hk-TKL-LHP', ['TKO', 'LHP'], '康城支線')]
        english, traditional, color = HK_LINES[code]
        for route_id, sequence, branch in variants:
            assert len(sequence) >= 2
            route = {'id': route_id, 'region': 'hk', 'name': name, 'operator': '港鐵',
                     'stops': [station(raw['stationNames'][s], [s, HK_STATIONS.get(s, '')]) for s in sequence],
                     'aliases': unique_aliases(name, [code, traditional, english, f'MTR {english}', '港鐵', 'MTR']),
                     'color': color,
                     'subtitle': f'{raw["stationNames"][sequence[0]]} → {raw["stationNames"][sequence[-1]]}'}
            if branch:
                route['tag'] = branch
                route['aliases'].append(branch)
            routes.append(route)
    return routes


def validate(routes, source):
    assert len({r['id'] for r in routes}) == len(routes), 'Duplicate path ID'
    route_keys = {'id', 'region', 'name', 'operator', 'stops', 'aliases', 'loop', 'color', 'tag', 'subtitle'}
    for r in routes:
        assert set(r) <= route_keys and r['region'] in ('jp', 'hk')
        assert all(isinstance(r[k], str) and r[k] for k in ('id', 'name', 'operator'))
        assert len(r['stops']) >= 2
        for s in r['stops']:
            allowed = {'name', 'aliases', 'lat', 'lng', 'english', 'zh'} if r['region'] == 'jp' else {'name', 'aliases'}
            assert set(s) <= allowed and isinstance(s['name'], str) and s['name']
            for key in ('english', 'zh'):
                if key in s:
                    assert isinstance(s[key], str) and s[key].strip(), f'Invalid {key} label'
                    assert s[key] in JP_STATIONS.get(s['name'], []), 'Label not in curated dictionary'
            if r['region'] == 'jp':
                for key, limit in (('lat', 90), ('lng', 180)):
                    value = s.get(key)
                    assert type(value) in (int, float) and math.isfinite(value) and -limit <= value <= limit, f'Invalid {key} on {r["id"]}'
        if r['region'] == 'hk':
            names = [s['name'] for s in r['stops']]
            assert '馬場' not in names
            edges = {frozenset(pair) for pair in zip(names, names[1:])}
            assert frozenset(['羅湖', '落馬洲']) not in edges
            assert frozenset(['康城', '坑口']) not in edges
    assert [r['id'] for r in routes if r.get('loop')] == ['x9042']
    raw = json.loads((source / 'data/lines.json').read_text(encoding='utf-8'))
    expected = [r for r in raw if len(r.get('stations', [])) >= 2
                and all(isinstance(s.get('name'), str) and s['name'].strip() for s in r['stations'])]
    japanese = [r for r in routes if r['region'] == 'jp']
    assert [r['id'] for r in japanese] == [str(r['id']) for r in expected], 'Source path IDs/order changed'
    for route, original in zip(japanese, expected):
        assert len(route['stops']) == len(original['stations']), 'Source stop count changed'
        for index, (stop, original_stop) in enumerate(zip(route['stops'], original['stations'])):
            identity = f'{route["id"]}:{index}'
            assert stop['name'] == original_stop['name'], f'Source stop-name mismatch: {identity}'
            assert all(stop[k] == original_stop[k] for k in ('lat', 'lng')), f'Source coordinate mismatch: {identity}'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path('/tmp/legacy-rail'))
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1] / 'public/rail-data.json')
    args = parser.parse_args()
    verify_source(args.source)
    routes = import_japan(args.source) + import_hong_kong(args.source)
    validate(routes, args.source)
    payload = json.dumps(routes, ensure_ascii=False, separators=(',', ':')) + '\n'
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(payload, encoding='utf-8')
    print(json.dumps({'routes': len(routes), 'jp': sum(r['region'] == 'jp' for r in routes),
                      'hk': sum(r['region'] == 'hk' for r in routes),
                      'stops': sum(len(r['stops']) for r in routes),
                      'jp_stops': sum(len(r['stops']) for r in routes if r['region'] == 'jp'),
                      'hk_stops': sum(len(r['stops']) for r in routes if r['region'] == 'hk'),
                      'jp_coordinates': sum('lat' in s and 'lng' in s for r in routes if r['region'] == 'jp' for s in r['stops']),
                      'jp_english': sum('english' in s for r in routes if r['region'] == 'jp' for s in r['stops']),
                      'jp_zh': sum('zh' in s for r in routes if r['region'] == 'jp' for s in r['stops']),
                      'bytes': len(payload.encode('utf-8')),
                      'sha256': hashlib.sha256(payload.encode('utf-8')).hexdigest()}, indent=2))


if __name__ == '__main__':
    main()
