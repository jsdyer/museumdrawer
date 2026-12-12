"""Keep a CC0 subset of the BHL RIS export and build a static search index."""
from collections import defaultdict
from datetime import date
from email.utils import parsedate_to_datetime
import gzip
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import sys
import unicodedata
from urllib.request import urlopen
import zipfile

URL = 'https://www.biodiversitylibrary.org/Data/RIS/bhltitle.ris.zip'
ROOT = Path(__file__).resolve().parents[1]
TARGET = Path('data/bhl/titles.json.gz')
BLOCK_SIZE, BUCKETS = 512, 128


def records(lines):
    """Group repeated RIS entries by bibliography ID. Track precise years only."""
    fields, titles = defaultdict(list), {}
    for line in lines:
        key = line[:2]
        if key == 'ER':
            ident = int(fields['UR'][0].rstrip('/').split('/')[-1])
            raw = next(iter(fields['PY']), '')
            year = int(raw) if re.fullmatch('[12][0-9]{3}', raw) and int(raw) <= date.today().year else 0
            title = fields['TI'][0]
            entry = titles.setdefault(ident, [ident, year, title, {}, {}])
            for i, field in [(3,'AU'), (4,'KW')]:
                entry[i].update(dict.fromkeys(fields[field]))
            fields.clear()
        elif key in ('UR','PY','TI','AU','KW') and line[2:6] == '  - ':
            value = ' '.join(line[6:].split())
            if value:
                fields[key].append(value)
    return sorted(([i,y,t,list(a),list(k)] for i,y,t,a,k in titles.values()), key=lambda r: (r[1],r[0]))


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',',':')).encode()


def refresh(filepath=None, stamp=None):
    if filepath:
        data = Path(filepath).read_bytes()
    else:
        with urlopen(URL, timeout=90) as resp:
            data = resp.read(50_000_000)
            stamp = parsedate_to_datetime(resp.headers['Last-Modified']).date().isoformat()
    date.fromisoformat(stamp)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        member, = z.infolist()
        if member.file_size > 300_000_000:
            raise ValueError('Unexpected export size')
        with io.TextIOWrapper(z.open(member), encoding='utf-8-sig') as lines:
            rows = records(lines)
    target = ROOT / TARGET
    if len(rows) < 190_000 or (target.exists() and len(rows) < 0.97 * len(json.loads(gzip.decompress(target.read_bytes()))['rows'])):
        raise ValueError('Incomplete export')
    packed = gzip.compress(compact({'date':stamp, 'rows':rows}), compresslevel=6, mtime=0)
    target.parent.mkdir(exist_ok=True, parents=True)
    temp = target.with_suffix('.tmp')
    temp.write_bytes(packed)
    temp.replace(target)
    print(f'BHL catalogue {stamp}, {len(rows):,} titles, {len(packed):,} bytes')


def words(text):
    folded = ''.join(c for c in unicodedata.normalize('NFKD',text).lower() if not unicodedata.category(c).startswith('M'))
    return set(re.findall(r'[^\W_]{2,}',folded))


def assemble(root, stage):
    data = (root / TARGET).read_bytes()
    version = sha256(data).hexdigest()[:12]
    directory = stage / 'library' / version
    directory.mkdir(parents=True, exist_ok=True)
    snapshot = json.loads(gzip.decompress(data))
    rows = snapshot.pop('rows')
    years = {}
    index = [defaultdict(list) for _ in range(BUCKETS)]
    for pos, (_,year,title,authors,keywords) in enumerate(rows):
        years.setdefault(year, pos)
        for word in words(' '.join((title,*authors,*keywords))):
            bucket = (31 * ord(word[0]) + ord(word[1])) % BUCKETS
            index[bucket][word].append(pos)
        if pos % BLOCK_SIZE == 0:
            (directory/f'b{pos//BLOCK_SIZE}.json').write_bytes(compact(rows[pos:pos+BLOCK_SIZE]))
    for bucket, terms in enumerate(index):
        (directory/f'w{bucket}.json').write_bytes(compact(dict(sorted(terms.items()))))
    snapshot.update(size=len(rows), version=version, years=list(years.items()), block=BLOCK_SIZE, buckets=BUCKETS)
    (directory.parent/'catalogue.json').write_bytes(compact(snapshot))


if __name__ == '__main__':
    try:
        refresh(*sys.argv[1:])
    except Exception as error:
        if not (ROOT / TARGET).exists() or len(sys.argv) > 1:
            raise
        print(f'::warning::Using earlier BHL title catalogue ({type(error).__name__}).')
