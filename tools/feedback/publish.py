"""Scheduled handoff from the consent-gated outbox to public GitHub issues."""
import base64
import binascii
import hashlib
from http.client import HTTPSConnection
import json
import os
from pathlib import Path
import re
import subprocess
import sys

REPO = 'ubermuda/montreal-drift'
BRANCH = 'feedback-images'
UUID = r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
PREFIX = 'data:image/jpeg;base64,'


def request(host, path, token, method, data=None, *, missing=False):
    # No redirects, proxy lookup, user-controlled URLs, or automatic POST retries.
    conn = HTTPSConnection(host, timeout=20)
    try:
        conn.request(method, path, body=json.dumps(data).encode() if data is not None else None,
                     headers={'Authorization': 'Bearer ' + token, 'User-Agent': 'Montreal-Drift-Feedback',
                              'Content-Type': 'application/json', 'Accept': 'application/json'})
        response = conn.getresponse()
        if response.status == 204 or (missing and response.status == 404):
            return None
        if response.status not in (200, 201):
            raise RuntimeError('Unexpected HTTP status')
        return json.loads(response.read(12 * 1024 * 1024))
    finally:
        conn.close()


def decode(url, digest):
    if not isinstance(url, str) or not url.startswith(PREFIX) or len(url) > len(PREFIX) + 128 * 1024:
        return None
    try:
        raw = base64.b64decode(url[len(PREFIX):], validate=True)
    except (binascii.Error, ValueError):
        return None
    if hashlib.sha256(raw).hexdigest() != digest:
        return None
    # Do not pass tokens, input filenames or command strings to the decoder.
    result = subprocess.run([sys.executable, '-I', str(Path(__file__).with_name('jpeg.py'))],
                            input=raw, capture_output=True, env={}, timeout=8)
    if result.returncode == 2:
        return None
    result.check_returncode()
    if not result.stdout.startswith(b'\xff\xd8'):
        raise RuntimeError('Missing JPEG output')
    return result.stdout


def verify_image(file, path, image):
    if (file['type'] != 'file' or file['path'] != path or file['encoding'] != 'base64'
            or base64.b64decode(file['content']) != image):
        raise RuntimeError('Image verification failed')


def put_image(github, digest, image):
    path = digest + '.jpg'
    contents = '/contents/' + path + '?ref=' + BRANCH
    head = github('GET', '/git/ref/heads/' + BRANCH, missing=True)
    tree = {}
    if head:
        parent = head['object']['sha']
        tree['base_tree'] = github('GET', '/git/commits/' + parent)['tree']['sha']
        existing = github('GET', contents, missing=True)
        if existing:
            verify_image(existing, path, image)
            return
    blob = github('POST', '/git/blobs', {'encoding': 'base64', 'content': base64.b64encode(image).decode()})
    tree['tree'] = [{'path': path, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']}]
    tree_id = github('POST', '/git/trees', tree)['sha']
    commit = github('POST', '/git/commits', {'message': 'Add approved gameplay screenshot',
                    'tree': tree_id, 'parents': [parent] if head else []})
    if head:
        github('PATCH', '/git/refs/heads/' + BRANCH, {'sha': commit['sha'], 'force': False})
    else:
        github('POST', '/git/refs', {'ref': 'refs/heads/' + BRANCH, 'sha': commit['sha']})
    verify_image(github('GET', contents), path, image)


def previous_issues(github):
    # A timed-out create or lost acknowledgement can leave a published issue.
    # Read all states directly, avoiding the search index and user-authored copies.
    known = {}
    page = 1
    while True:
        rows = github('GET', '/issues?state=all&creator=github-actions%5Bbot%5D&per_page=100&page=' + str(page))
        for issue in rows:
            if 'pull_request' in issue or issue['user']['login'] != 'github-actions[bot]':
                continue
            match = re.search(r'<!-- mtl-feedback: (' + UUID + r') -->\Z', issue.get('body') or '')
            if match:
                known[match[1]] = issue['number']
        if len(rows) < 100:
            return known
        page += 1


def publish(outbox, github):
    known = None
    for _ in range(10):
        report = outbox({'action': 'claim'})
        if report is None:
            return
        key = report['id']
        lease = report['lease']
        body, title = report['body'], report['title']
        digest, screenshot = report['imageDigest'], report['screenshot']
        if (report.get('publicConsent') is not True or not re.fullmatch(UUID, key)
                or not re.fullmatch(UUID, lease) or not 0 < len(title.encode('utf-16-le')) <= 280
                or len(body.encode()) > 49152 or not body.endswith('<!-- mtl-feedback: ' + key + ' -->')):
            raise ValueError('Unapproved report')
        receipt = {'id': key, 'lease': lease}
        if known is None:
            known = previous_issues(github)
        if key not in known:
            if screenshot is not None or digest is not None:
                if (not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{64}', digest)
                        or f'https://raw.githubusercontent.com/{REPO}/{BRANCH}/{digest}.jpg' not in body):
                    raise ValueError('Unexpected screenshot reference')
                image = decode(screenshot, digest)
                if image is None:
                    outbox({'action': 'reject', **receipt})
                    continue
                put_image(github, digest, image)
            number = github('POST', '/issues', {'title': title, 'body': body})['number']
            if type(number) is not int or number < 1:
                raise RuntimeError('Missing issue number')
            saved = github('GET', f'/issues/{number}')
            if saved['body'] != body or saved['user']['login'] != 'github-actions[bot]':
                raise RuntimeError('Issue verification failed')
            known[key] = number
        outbox({'action': 'ack', **receipt, 'issue': known[key]})


def main():
    secret, token = os.getenv('FEEDBACK_OUTBOX_SECRET'), os.getenv('GITHUB_TOKEN')
    if not secret or not token:
        sys.exit('Feedback publishing disabled. Missing credentials.')

    def outbox(data):
        return request('montreal-drift.pages.dev', '/api/feedback/outbox', secret, 'POST', data)

    def github(method, path, data=None, **options):
        return request('api.github.com', '/repos/' + REPO + path, token, method, data, **options)

    try:
        publish(outbox, github)
    except Exception:
        # Never print exception details, report text, leases or image bytes in CI.
        sys.exit('Publishing stopped. The next run will reconcile any unacknowledged issue.')


if __name__ == '__main__':
    main()
