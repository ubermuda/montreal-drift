"""Offline checks. No GitHub or production credentials are used."""
import base64
import hashlib
import io
import os
import unittest
from unittest.mock import Mock, patch

from PIL import Image

import monitor
import publish as worker


def report():
    key = '00000000-0000-4000-8000-000000000001'
    return dict(id=key, lease='00000000-0000-4000-8000-000000000002',
                title='Bug: $(not-a-command)', publicConsent=True,
                body='    text\n\n<!-- mtl-feedback: ' + key + ' -->',
                screenshot=None, imageDigest=None)


def with_image(raw):
    item = report()
    digest = hashlib.sha256(raw).hexdigest()
    item.update(imageDigest=digest, screenshot=worker.PREFIX + base64.b64encode(raw).decode(),
                body=f'![Game screenshot](https://raw.githubusercontent.com/{worker.REPO}/'
                     f'{worker.BRANCH}/{digest}.jpg)\n\n' + item['body'])
    return item


def jpeg(size=(960, 540)):
    buffer = io.BytesIO()
    Image.new('RGB', size, 'pink').save(buffer, 'JPEG', exif=b'Exif\0\0PRIVATE-INFO')
    return buffer.getvalue()


def stored(digest, image):
    return {'type': 'file', 'path': digest + '.jpg', 'encoding': 'base64',
            'content': base64.encodebytes(image).decode()}


class Publisher(unittest.TestCase):
    def test_health_only_after_both_queues_succeed(self):
        with patch.dict(os.environ, {'FEEDBACK_OUTBOX_SECRET': 'fake', 'GITHUB_TOKEN': 'fake'}):
            with patch.object(worker, 'request', return_value=None) as request:
                worker.main()
                self.assertEqual([c.args[4]['action'] for c in request.call_args_list],
                                 ['claim', 'claimImage', 'heartbeat'])
            with patch.object(worker, 'request', side_effect=[None, RuntimeError()]) as request:
                with self.assertRaises(SystemExit):
                    worker.main()
                self.assertEqual(request.call_count, 2)

    def test_monitor_requires_explicit_dispatch_and_checks_recent_runs(self):
        with patch.object(monitor, 'delayed', return_value=True) as delayed, patch.object(monitor.subprocess, 'run') as run:
            self.assertEqual(monitor.main([]), 1)
            run.assert_not_called()
            run.return_value.stdout = '[{"status":"queued","createdAt":"2025-01-01T00:00:00Z"}]'
            self.assertEqual(monitor.main(['--dispatch-if-stale']), 1)
            self.assertEqual(run.call_count, 1)
            run.return_value.stdout = '[]'
            self.assertEqual(monitor.main(['--dispatch-if-stale']), 0)
            self.assertEqual(run.call_args.args[0], ['gh','workflow','run','feedback.yml','--repo',worker.REPO,'--ref','main'])
            delayed.return_value = False
            run.reset_mock()
            self.assertEqual(monitor.main(['--dispatch-if-stale']), 0)
            run.assert_not_called()
            self.assertEqual(monitor.main(['--dispatch']), 0)
            self.assertEqual(run.call_count, 1)


    def test_empty_queue_and_auth_failures_do_not_touch_github(self):
        github = Mock()
        worker.publish(Mock(return_value=None), github)
        for status in [401, 403, 404, 500]:
            with patch.object(worker, 'HTTPSConnection') as conn:
                conn.return_value.getresponse.return_value.status = status
                with self.assertRaises(RuntimeError):
                    worker.publish(lambda data: worker.request('mock', '/outbox', 'fake', 'POST', data), github)
        github.assert_not_called()

    def test_image_mismatch_stops_before_issue_even_after_upload(self):
        item = with_image(jpeg())
        github = Mock(side_effect=[[], None, {'sha': 'blob'}, {'sha': 'tree'}, {'sha': 'root'},
                                   {}, stored(item['imageDigest'], b'unexpected')])
        outbox = Mock(return_value=item)
        with self.assertRaises(RuntimeError):
            worker.publish(outbox, github)
        self.assertEqual(outbox.call_count, 1)
        self.assertFalse(any(call.args[:2] == ('POST', '/issues') for call in github.call_args_list))

    def test_changed_issue_is_not_acknowledged(self):
        github = Mock(side_effect=[[], {'number': 27}, {'body': 'wrong'}])
        outbox = Mock(return_value=report())
        with self.assertRaises(RuntimeError):
            worker.publish(outbox, github)
        self.assertEqual(outbox.call_count, 1)

    def test_no_secret_no_request(self):
        with patch.dict(os.environ, {}, clear=True), patch.object(worker, 'request') as request:
            with self.assertRaises(SystemExit):
                worker.main()
            request.assert_not_called()

    def test_unapproved_or_malformed_records_do_not_publish(self):
        for entry in [dict(publicConsent=False), dict(publicConsent=1), dict(body='no marker'),
                      dict(lease='bad'), dict(imageDigest='../other', screenshot='not an image')]:
            github = Mock(return_value=[])
            with self.assertRaises(ValueError):
                worker.publish(Mock(return_value={**report(), **entry}), github)
            self.assertTrue(all(call.args[0] == 'GET' for call in github.call_args_list))

    def test_lost_response_and_lost_ack_reconcile_against_closed_issue(self):
        item = report()
        old = dict(number=51, body=item['body'], user={'login': 'github-actions[bot]'}, state='closed')
        forged = {**old, 'user': {'login': 'other-user'}}
        github = Mock(side_effect=[[forged], TimeoutError()])
        with self.assertRaises(TimeoutError):
            worker.publish(Mock(return_value=item), github)
        github.assert_called_with('POST', '/issues', {'title': item['title'], 'body': item['body']})
        for failed in [True, False]:
            github = Mock(side_effect=[[forged] * 100, [old]])
            outbox = Mock(side_effect=[item, TimeoutError() if failed else None, None])
            if failed:
                with self.assertRaises(TimeoutError):
                    worker.publish(outbox, github)
            else:
                worker.publish(outbox, github)
            self.assertTrue(all(call.args[0] == 'GET' for call in github.call_args_list))
            self.assertEqual(outbox.call_args_list[1].args[0],
                             dict(action='ack', id=item['id'], lease=item['lease'], issue=51))

    def test_invalid_jpeg_and_wrong_checksum_are_rejected_without_writes(self):
        changed = with_image(jpeg())
        changed['screenshot'] = worker.PREFIX + 'ABCD'
        for item in [changed, with_image(b'not jpeg'), with_image(jpeg((541, 541))),
                     with_image(jpeg((1, 961))), with_image(jpeg()[:300]), with_image(b'a' * 98305)]:
            outbox = Mock(side_effect=[item, None, None])
            github = Mock(return_value=[])
            worker.publish(outbox, github)
            self.assertEqual(outbox.call_args_list[1].args[0]['action'], 'reject')
            self.assertEqual(github.call_count, 1)

    def test_metadata_removed_and_only_digest_path_published_on_root_commit(self):
        item = with_image(jpeg((540, 960)))
        image = worker.decode(item['screenshot'], item['imageDigest'])
        saved = {'user': {'login': 'github-actions[bot]'}, 'body': item['body']}
        github = Mock(side_effect=[[], None, {'sha': 'blob'}, {'sha': 'tree'}, {'sha': 'root'},
                                   {}, stored(item['imageDigest'], image), {'number': 27}, saved])
        outbox = Mock(side_effect=[item, None, None])
        worker.publish(outbox, github)
        calls = [call.args for call in github.call_args_list]
        self.assertEqual(calls[1], ('GET', '/git/ref/heads/feedback-images'))
        raw = base64.b64decode(calls[2][2]['content'])
        self.assertNotIn(b'PRIVATE-INFO', raw)
        with Image.open(io.BytesIO(raw)) as clean:
            self.assertEqual(clean.size, (540, 960))
        self.assertEqual(calls[3][2], {'tree': [{'path': item['imageDigest'] + '.jpg', 'mode': '100644',
                                                'type': 'blob', 'sha': 'blob'}]})
        self.assertEqual(calls[4][2]['parents'], [])
        self.assertEqual(calls[5], ('POST', '/git/refs', {'ref': 'refs/heads/feedback-images', 'sha': 'root'}))
        self.assertEqual(calls[7][2]['body'], item['body'])
        self.assertEqual(calls[8], ('GET', '/issues/27'))
        self.assertEqual(outbox.call_args_list[1].args[0]['issue'], 27)

    def test_legacy_backend_cannot_trigger_signed_publication(self):
        with patch.object(worker, 'HTTPSConnection') as conn:
            conn.return_value.getresponse.return_value.status = 400
            self.assertIsNone(worker.request('mock', '/outbox', 'fake', 'POST', {'action': 'claimImage'}))
            with self.assertRaises(RuntimeError):
                worker.request('mock', '/outbox', 'fake', 'POST', {'action': 'ack'})

    def test_signed_images_never_enter_the_bot_creation_path(self):
        report = dict(with_image(jpeg()), githubLogin='Player', issue=42, imageOnly=True)
        gh = Mock()
        with self.assertRaises(ValueError):
            worker.publish(Mock(return_value=report), gh)
        gh.assert_not_called()
        with self.assertRaises(ValueError):
            worker.publish_images(Mock(return_value={**report, 'imageOnly': False}), gh)
        gh.assert_not_called()

    def test_signed_images_require_exact_issue_and_recover_an_uncertain_number(self):
        for number in (0, 42):
            item = dict(with_image(jpeg()), githubLogin='Player', issue=number, imageOnly=True)
            if number:
                item['body'] = item['body'].replace(
                    f'https://raw.githubusercontent.com/{worker.REPO}/{worker.BRANCH}/',
                    'https://montreal-drift.pages.dev/api/feedback/image/' + item['id'] + '/')
            saved = dict(number=42, user={'login': 'Player'}, body=item['body'])
            outbox = Mock(side_effect=[item, None, None])
            github = Mock(side_effect=[saved] if number else [[saved], saved])
            with patch.object(worker, 'put_image') as put:
                worker.publish_images(outbox, github)
                put.assert_called_once()
                self.assertEqual(put.call_args.args[1], item['imageDigest'])
            github.assert_called_with('GET', '/issues/42', missing=True)
            self.assertTrue(all(call.args[0] == 'GET' for call in github.call_args_list))
            self.assertEqual(outbox.call_args_list[0].args[0], {'action': 'claimImage'})
            self.assertEqual(outbox.call_args_list[1].args[0],
                             dict(action='ack', id=item['id'], lease=item['lease'], issue=42))

    def test_missing_edited_or_unrelated_issues_do_not_release_screenshots(self):
        item = dict(with_image(jpeg()), githubLogin='Player', issue=42, imageOnly=True)
        saved = dict(number=42, user={'login': 'Player'}, body=item['body'])
        for existing in [None, {**saved, 'pull_request': {}}, {**saved, 'body': 'edited'},
                         {**saved, 'user': {'login': 'somebody'}}]:
            outbox = Mock(side_effect=[item, None])
            github = Mock(return_value=existing)
            worker.publish_images(outbox, github)
            github.assert_called_once_with('GET', '/issues/42', missing=True)
            self.assertEqual(outbox.call_args_list[1].args[0], {'action': 'claimImage'})
        github = Mock(return_value=[])
        worker.publish_images(Mock(side_effect=[{**item, 'issue': 0}, None]), github)
        self.assertEqual(github.call_count, 1)
        self.assertEqual(github.call_args.args[0], 'GET')

    def test_append_without_force_and_reuse_an_existing_image(self):
        head = {'object': {'sha': 'old'}}
        parent = {'tree': {'sha': 'existing-tree'}}
        digest = 'a' * 64
        file = stored(digest, b'clean')
        github = Mock(side_effect=[head, parent, None, {'sha': 'blob'}, {'sha': 'tree'}, {'sha': 'new'}, {}, file])
        worker.put_image(github, digest, b'clean')
        self.assertEqual(github.call_args_list[4].args[2]['base_tree'], 'existing-tree')
        self.assertEqual(github.call_args_list[5].args[2]['parents'], ['old'])
        self.assertEqual(github.call_args_list[6].args, ('PATCH', '/git/refs/heads/feedback-images', {'sha': 'new', 'force': False}))
        github = Mock(side_effect=[head, parent, file])
        worker.put_image(github, digest, b'clean')
        self.assertEqual(github.call_count, 3)


if __name__ == '__main__':
    unittest.main()
