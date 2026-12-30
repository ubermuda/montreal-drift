"""Download public source records to a scratch directory outside the repository."""
import json
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlencode

RESOURCES = {
    'occupancy': ('01ded48e-f982-4703-975e-4be0769ef3ee',
                  'ID,T_COMMERCE,ADRESSE,SUITE,ETAGE,NOM_ETAB,USAGE1,SCIAN,VACANT_A_LOUER,ARRONDISSEMENT,MULTIOCCUPANT,LAT,LONG'),
    'food': ('28a4957d-732e-48f9-8adb-0624867d9bb0',
             'business_id,name,address,type,statut,date_statut,latitude,longitude'),
}


def download(folder):
    if folder.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
        raise ValueError('Keep raw records outside the repository')
    folder.mkdir(parents=True, exist_ok=True)
    curl = ['curl', '-fsSL', '--max-time', '240', '-A', 'MontrealDrift/1.0 public map inventory']
    query = Path(__file__).with_name('businesses.ql')
    osm = json.loads(subprocess.check_output(curl + ['--data-urlencode', f'data@{query}',
                     'https://overpass-api.de/api/interpreter']))
    if osm.get('remark') or not osm['elements']:
        raise ValueError(osm.get('remark', 'Empty OSM response'))
    (folder / 'businesses.raw.json').write_text(json.dumps(osm))
    api = 'https://donnees.montreal.ca/api/3/action/'
    def request(action, **params):
        return json.loads(subprocess.check_output(curl + [api + action + '?' + urlencode(params)]))['result']
    stamps = {}
    for kind, (resource, fields) in RESOURCES.items():
        stamps[kind] = request('resource_show', id=resource)['last_modified']
        rows = []
        while True:
            page = request('datastore_search', resource_id=resource, fields=fields,
                           sort='_id', limit=5000, offset=len(rows))
            rows.extend(page['records'])
            if len(rows) == page['total']:
                break
            if not page['records'] or len(rows) > page['total']:
                raise ValueError('Incomplete register')
        if stamps[kind] != request('resource_show', id=resource)['last_modified']:
            raise ValueError('Register changed during download')
        (folder / (kind + '.json')).write_text(json.dumps(rows))
    (folder / 'stamps.json').write_text(json.dumps(stamps))


if __name__ == '__main__':
    download(Path(sys.argv[1]))
