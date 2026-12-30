"""Pipe the publisher through a local Pages test instance with fake GitHub."""
import json
import os
from unittest.mock import Mock, patch

import publish
from test_publish import jpeg, with_image

print(json.dumps(with_image(jpeg((32, 16)))['screenshot']), flush=True)
issue = None
image = None


def offline(host, path, token, method, data=None, **options):
    global issue, image
    if host == 'montreal-drift.pages.dev':
        assert path == '/api/feedback/outbox' and method == 'POST'
        print(json.dumps(data), flush=True)
        return json.loads(input())

    assert host == 'api.github.com'
    path = path.removeprefix('/repos/' + publish.REPO)
    if method == 'GET' and path.startswith('/issues?'):
        return []
    if method == 'POST' and path == '/issues':
        assert issue is None and image
        issue = dict(data, number=123, user={'login': 'github-actions[bot]'})
        return issue
    if method == 'GET' and path == '/issues/123':
        return issue
    if method == 'GET' and path == '/git/ref/heads/feedback-images':
        return None
    if method == 'POST' and path == '/git/blobs':
        image = data
        return {'sha': 'blob'}
    if method == 'POST' and path in ('/git/trees', '/git/commits', '/git/refs'):
        return {'sha': 'tree-or-commit'}
    if method == 'GET' and path.startswith('/contents/'):
        return dict(image, type='file', path=path.split('/')[-1].split('?')[0])
    raise AssertionError('Unexpected request')


with patch.dict(os.environ, {'FEEDBACK_OUTBOX_SECRET': 'fake', 'GITHUB_TOKEN': 'fake'}, clear=True), \
        patch.object(publish, 'request', offline), patch.object(publish, 'HTTPSConnection', Mock(side_effect=AssertionError)):
    publish.main()
assert issue
print(json.dumps({'published': issue}), flush=True)
