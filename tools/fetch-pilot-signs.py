"""Fetch panel and attached pole fields from Montréal CKAN. Use an empty cache for a new snapshot."""
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

root = Path('data/pilot-signs')
root.mkdir(parents=True, exist_ok=True)
for term in ['TOPONYME', 'ARRET']:
    offset = 0
    while True:
        path = root / f'{term}{offset}.json'
        if not path.exists():
            params = urlencode(dict(resource_id='1f610cd7-c85d-46d8-9c98-86e3f550ee4c',
                                    q=term, sort='_id asc', limit=5000, offset=offset))
            url = 'https://donnees.montreal.ca/api/3/action/datastore_search?' + params
            data = subprocess.check_output(['curl', '--max-time', '90', '--retry', '2', '-fsSL', url])
            assert json.loads(data)['success']
            path.write_bytes(data)
        result = json.loads(path.read_text())['result']
        assert result['records']
        offset += len(result['records'])
        if offset >= result['total']:
            break
