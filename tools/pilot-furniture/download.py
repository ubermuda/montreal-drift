"""Save only pilot-area records. Run from repo root with a scratch directory argument."""
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlencode

API = 'https://donnees.montreal.ca/api/3/action/'
HERE = Path(__file__).parent
SOURCES = {
    'trees': ('64e28fe6-ef37-437a-972d-d1d3f1f7d891', 'ARROND,EMP_NO,INV_TYPE,Essence_fr,Essence_latin,DHP,Date_Releve,Rue,Longitude,Latitude'),
    'supports': ('091a3d3a-716c-44d7-b1c0-3144d6953f66', 'POTEAU_ID_POT,DESCRIPTION_RTP,LONGITUDE,LATITUDE'),
}


def fetch(*args):
    return json.loads(subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '180',
                                               '-A', 'MontrealDrift/1.0', *args]))


def download(folder):
    folder.mkdir(parents=True, exist_ok=True)
    dates = {}
    for name, (uid, fields) in SOURCES.items():
        url = API + 'resource_show?id=' + uid
        stamp = fetch(url)['result']['last_modified']
        dates[name] = stamp[:10]
        offset, rows = 0, []
        while True:
            page = fetch(API + 'datastore_search?' + urlencode(dict(resource_id=uid, fields=fields,
                         offset=offset, limit=10000, sort='_id')))['result']
            for row in page['records']:
                lat = float(row.get('Latitude') or row.get('LATITUDE') or 0)
                lon = float(row.get('Longitude') or row.get('LONGITUDE') or 0)
                if 45.510 <= lat <= 45.547 and -73.623 <= lon <= -73.562:
                    rows.append(row)
            offset += len(page['records'])
            print(name, offset, len(rows), flush=True)
            if offset == page['total']:
                break
            if not page['records']:
                raise ValueError('incomplete data')
        if not rows or fetch(url)['result']['last_modified'] != stamp:
            raise ValueError('empty or changing dataset: '+name)
        (folder / (name+'.json')).write_text(json.dumps(rows))
    (folder/'dates.json').write_text(json.dumps(dates))
    for name in ('roads', 'water'):
        result = fetch('--data-urlencode', 'data@'+str(HERE/(name+'.ql')), 'https://overpass-api.de/api/interpreter')
        if result.get('remark') or not result['elements']:
            raise ValueError('incomplete OSM data')
        (folder/(name+'.json')).write_text(json.dumps(result))


if __name__ == '__main__':
    download(Path(sys.argv[1]))
