"""Resolve scientific names in current GBIF samples to published BHL page identifiers."""
import json
import os
import re
import time
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
API = 'https://www.biodiversitylibrary.org/api3'
TARGET = ROOT / 'web/library/names.json'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def candidate_names(records, today):
    groups = defaultdict(Counter)
    for row in records:
        name = row['name']
        if row['rank'] == 'SPECIES' and re.fullmatch(r'[A-Z][a-z-]+ [a-z-]+', name):
            groups[row['region'], row['era']][name] += 1
    selected = {}
    for group in sorted(groups):
        names = sorted(groups[group], key=lambda name: (-groups[group][name], name))
        # Try frequent labels and a rotating name, so smaller cohorts also get a turn.
        for name in names[:2] + [names[(today.year * 12 + today.month) % len(names)]]:
            selected.setdefault(name, []).append(group[0])
    return {name: sorted(set(places)) for name, places in selected.items()}


def fetch(name, key):
    query = urlencode({'op': 'GetNameMetadata', 'format': 'json', 'name': name, 'apikey':key})
    req = Request(API+'?'+query, headers={'User-Agent':'CoolCode Museum Drawer (+https://coolcode.ca/museumdrawer/)'})
    with build_opener(NoRedirect).open(req, timeout=30) as response:
        payload = response.read(20_000_001)
    if len(payload) > 20_000_000:
        raise ValueError('unexpected length')
    data = json.loads(payload)
    if str(data.get('Status')).lower() == 'unauthorized':
        raise PermissionError('authorization failed')
    return data


def positive(value):
    if not re.fullmatch(r'[1-9]\d{0,11}',str(value)):
        raise ValueError('unexpected identifier')
    return int(value)


def clean(value):
    return ' '.join(str(value or '').split())[:220]


def extract(data, name):
    if str(data.get('Status')).lower() != 'ok' or not isinstance(data.get('Result'),list):
        raise ValueError('invalid response')
    titles = {}
    for item in data['Result']:
        if clean(item.get('NameCanonical') or item.get('NameConfirmed')).casefold() != name.casefold():
            continue
        for title in item.get('Titles') or []:
            tid = positive(title['TitleID'])
            for volume in title.get('Items') or []:
                for page in volume.get('Pages') or []:
                    pid = positive(page['PageID'])
                    if tid not in titles:
                        titles[tid] = {'id':tid, 'title':clean(title.get('ShortTitle')) or f'BHL title {tid}',
                                       'date':clean(title.get('PublicationDate')), 'pages':{}}
                    titles[tid]['pages'][pid] = [pid, positive(volume['ItemID']), clean(volume.get('Volume'))]
    hits = []
    for title in titles.values():
        pages = title['pages']
        title.update(count=len(pages), pages=list(pages.values())[:3])
        hits.append(title)
    return sorted(hits, key=lambda t:(-t['count'],t['id']))


def main():
    key = os.environ.get('BHL_API_KEY','').strip()
    if not key:
        print('::warning::BHL_API_KEY unavailable, retaining saved links.')
        return
    names = json.loads(TARGET.read_text()) if TARGET.exists() else {}
    selected = candidate_names(json.loads((ROOT/'data/current.json').read_text())['records'], date.today())
    refreshed = 0
    attempts = 0
    for name, places in selected.items():
        saved = names.get(name)
        if saved and date.fromisoformat(saved['date']) > date.today()-timedelta(days=120):
            continue
        if attempts:
            time.sleep(1.5)
        attempts += 1
        try:
            hits = extract(fetch(name, key), name)
            if not hits and saved:
                continue
            entry = {'date':date.today().isoformat(), 'regions':places, 'titles':hits[:25], 'total':len(hits)}
            if key in json.dumps(entry):
                raise ValueError('unexpected output')
            names[name] = entry
            refreshed += 1
        except HTTPError as err:
            print(f'::warning::BHL HTTP {err.code}. Existing matches retained.')
            if err.code in (401,403,429) or err.code >= 500:
                break
        except (OSError, ValueError, KeyError, TypeError, AttributeError) as err:
            print(f'::warning::BHL request unavailable ({type(err).__name__}).')
            if isinstance(err, PermissionError) or (attempts >= 3 and not refreshed):
                break
    if refreshed:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        temp = TARGET.with_suffix('.tmp')
        temp.write_text(json.dumps(names, ensure_ascii=False, sort_keys=True, separators=(',',':'))+'\n')
        temp.replace(TARGET)
    print(f'BHL API checked {refreshed} names. Saved links for {sum(bool(v["total"]) for v in names.values())} species.')


if __name__ == '__main__':
    main()
