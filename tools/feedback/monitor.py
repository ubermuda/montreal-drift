"""Check publisher health. Only explicit maintainer flags can post real reports."""
import argparse
from datetime import datetime, timezone
from http.client import HTTPSConnection
import json
import subprocess
import sys

REPO = 'ubermuda/montreal-drift'


def delayed():
    conn = HTTPSConnection('montreal-drift.pages.dev', timeout=10)
    try:
        conn.request('GET', '/api/feedback/status')
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError('Status unavailable')
        data = json.loads(response.read(128))
        if not isinstance(data, dict) or type(data.get('delayed')) is not bool:
            raise ValueError('Invalid status')
        return data['delayed']
    finally:
        conn.close()


def busy():
    result = subprocess.run(['gh', 'run', 'list', '--repo', REPO, '--workflow', 'feedback.yml',
                             '--branch', 'main', '--limit', '5', '--json', 'status,createdAt'],
                            capture_output=True, check=True, timeout=30)
    now = datetime.now(timezone.utc)
    for run in json.loads(result.stdout):
        start = datetime.fromisoformat(run['createdAt'].replace('Z', '+00:00'))
        if run['status'] != 'completed' or (now - start).total_seconds() < 900:
            return True
    return False


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--dispatch', action='store_true', help='publish approved reports now')
    group.add_argument('--dispatch-if-stale', action='store_true', help='publish only when delayed and idle')
    args = parser.parse_args(argv)
    if not args.dispatch:
        if not delayed():
            print('Publisher healthy.')
            return 0
        print('Publishing is delayed.')
        if not args.dispatch_if_stale or busy():
            return 1
    subprocess.run(['gh', 'workflow', 'run', 'feedback.yml', '--repo', REPO, '--ref', 'main'],
                   check=True, timeout=30)
    print('Requested publication. Check the workflow result before retrying.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
