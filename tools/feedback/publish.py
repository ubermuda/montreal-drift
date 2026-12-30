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
from urllib.parse import quote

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
        # The older deployed outbox rejects unknown actions. Leave the
        # optional actions alone until the matching backend is active.
        if response.status == 400 and data in ({'action': 'claimImage'}, {'action': 'heartbeat'}):
            return None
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


def previous_issues(github, login='github-actions[bot]'):
    # A timed-out create or lost acknowledgement can leave a published issue.
    # Read all states directly, avoiding the search index and user-authored copies.
    known = {}
    page = 1
    while True:
        rows = github('GET', f'/issues?state=all&creator={quote(login)}&per_page=100&page={page}')
        for issue in rows:
            if 'pull_request' in issue or issue['user']['login'] != login:
                continue
            match = re.search(r'<!-- mtl-feedback: (' + UUID + r') -->\Z', issue.get('body') or '')
            if match:
                known[match[1]] = issue['number']
        if len(rows) < 100:
            return known
        page += 1


def validate_claim(report):
    key = report['id']
    lease = report['lease']
    body, title = report['body'], report['title']
    if (report.get('publicConsent') is not True or not re.fullmatch(UUID, key)
            or not re.fullmatch(UUID, lease) or not 0 < len(title.encode('utf-16-le')) <= 280
            or len(body.encode()) > 49152 or not body.endswith('<!-- mtl-feedback: ' + key + ' -->')):
        raise ValueError('Unapproved report')
    return {'id': key, 'lease': lease}


def attach(report, github):
    digest, screenshot = report['imageDigest'], report['screenshot']
    body = report['body']
    if screenshot is not None or digest is not None:
        urls = [f'https://raw.githubusercontent.com/{REPO}/{BRANCH}/{digest}.jpg']
        if report.get('imageOnly') is True:
            urls.append(f"https://montreal-drift.pages.dev/api/feedback/image/{report['id']}/{digest}.jpg")
        if (not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{64}', digest)
                or not any(f'![Game screenshot]({url})' in body for url in urls)):
            raise ValueError('Unexpected screenshot reference')
        image = decode(screenshot, digest)
        if image is None:
            return False
        put_image(github, digest, image)
    return True


def publish_images(outbox, github):
    # A signed claim only grants permission to publish its screenshot. Even a
    # lost response from the user's issue POST must never cause a bot issue.
    for _ in range(10):
        report = outbox({'action': 'claimImage'})
        if report is None:
            return
        receipt = validate_claim(report)
        login, number = report['githubLogin'], report['issue']
        if (report.get('imageOnly') is not True or not re.fullmatch('[a-zA-Z0-9-]{1,39}', login)
                or type(number) is not int or number < 0 or not report['screenshot']):
            raise ValueError('Invalid image claim')
        if not number:
            number = previous_issues(github, login).get(receipt['id'])
            if not number:
                continue  # Lease expiry permits later reconciliation, never another POST.
        issue = github('GET', f'/issues/{number}', missing=True)
        if (not issue or 'pull_request' in issue or issue['user']['login'] != login
                or issue.get('body') != report['body']):
            continue
        if attach(report, github):
            outbox({'action': 'ack', **receipt, 'issue': number})
        else:
            outbox({'action': 'reject', **receipt})


def publish(outbox, github):
    known = None
    for _ in range(10):
        report = outbox({'action': 'claim'})
        if report is None:
            return
        if any(field in report for field in ('githubLogin', 'issue', 'imageOnly')):
            raise ValueError('Signed report in anonymous queue')
        receipt = validate_claim(report)
        key, title, body = receipt['id'], report['title'], report['body']
        if known is None:
            known = previous_issues(github)
        if key not in known:
            if not attach(report, github):
                outbox({'action': 'reject', **receipt})
                continue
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
        publish_images(outbox, github)
        outbox({'action': 'heartbeat'})
    except Exception:
        # Never print exception details, report text, leases or image bytes in CI.
        sys.exit('Publishing stopped. The next run will reconcile any unacknowledged issue.')


if __name__ == '__main__':
    main()
