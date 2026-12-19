"""Cross-check the downloadable field exercises with all three editions. No live DB required."""
from pathlib import Path
import argparse
import csv
import zipfile
import json
import re

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'static/assets/industrial'
LANGUAGES = ('kr', 'en', 'ja')
EXAMPLES = {
    'neo/getting-started/first-dashboard': ['pump-preview.sql'],
    'neo/ingestion': ['pump-create.sql'],
    'neo/processing': ['pump-events.tql', 'pump.js'],
    'neo/analysis': ['pump-spectrum.tql'],
    'neo/applications': ['pump-api.tql', 'pump-client.py'],
    'neo/automation': ['pump-summary.tql'],
    'neo/cookbook/pump': ['pump-peak.sql'],
    'neo/cookbook/power': ['power.tql'],
    'neo/cookbook/motor': ['motor.tql'],
    'neo/cookbook/stops': ['stops.tql'],
    'dbms/getting-started/pump': ['pump.sql', 'pump-check.sql'],
}


def read(name):
    return (ASSETS / name).read_text(encoding='utf-8').strip()


def verify():
    for path, files in EXAMPLES.items():
        reference = None
        for lang in LANGUAGES:
            page = (ROOT / 'content' / f'{path}.{lang}.md').read_text(encoding='utf-8')
            code = [s.strip() for s in re.findall(r'(?ms)^\x60{3}\w+\n(.*?)^\x60{3}', page)]
            if reference is not None and code != reference:
                raise ValueError(f'{path}.{lang}: examples differ between translations')
            reference = code
            for name in files:
                if read(name) not in code or f'(/assets/industrial/{name})' not in page:
                    raise ValueError(f'{path}.{lang}: missing or changed example {name}')

    data = list(csv.DictReader(read('pump.csv').splitlines()))
    if len(data) != 8:
        raise ValueError('The dashboard expects eight readings')
    values = [float(row['VALUE']) for row in data]
    if values != [2.1, 2.4, 2.3, 7.8, 4.1, 2.5, 2.2, 2.6]:
        raise ValueError('Unexpected vibration values')
    for i, row in enumerate(data):
        ms, value = int(row['TIME']), row['VALUE']
        if row['NAME'] != 'PUMP_07' or ms != 1767225600000 + i * 1000:
            raise ValueError(f'Unexpected tag or date on CSV row {i + 2}')
        if f"('PUMP_07', FROM_TIMESTAMP({ms * 1000000}), {value})" not in read('pump.sql'):
            raise ValueError(f'Nanosecond SQL differs from CSV row {i + 2}')
        if f'SELECT {ms} AS TIME, {value} AS VIBRATION' not in read('pump-preview.sql'):
            raise ValueError(f'Preview SQL differs from CSV row {i + 2}')
    if not read('pump.sql').startswith(read('pump-create.sql')):
        raise ValueError('The HTTP and SQL schema definitions differ')
    board = json.loads(read('pump-preview.dsh'))['dashboard']
    query = board['panels'][0]['blockList'][0]['customFullTyping']
    if not query['use'] or query['text'].strip() != read('pump-preview.sql'):
        raise ValueError('The ready-to-open dashboard must use the published read-only SQL')
    if board['timeRange'] != {'start': 1767225600000, 'end': 1767225608000, 'refresh': 'Off'}:
        raise ValueError('Incorrect time range or automatic refresh')
    return {'pump.csv', 'pump-preview.dsh'} | {f for names in EXAMPLES.values() for f in names}


def bundle(refresh=False):
    files = {name: (ASSETS / name).read_bytes() for name in sorted(verify())}
    files['README.md'] = Path(__file__).with_name('examples.md').read_bytes()
    path = ASSETS / 'field-guide.zip'
    if refresh:
        with zipfile.ZipFile(path, 'w') as archive:
            for name, content in files.items():
                archive.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(path) as archive:
        if archive.namelist() != list(files) or any(archive.read(name) != data for name, data in files.items()):
            raise ValueError('Rebuild the exercise archive with --bundle')
    print(f'{len(files) - 1} assets, {len(EXAMPLES)} lessons, three languages and ZIP verified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bundle', action='store_true', help='rebuild the downloadable ZIP')
    bundle(parser.parse_args().bundle)
