# Publishing feedback

The scheduled workflow runs on the upstream main branch at minutes 8, 23, 38 and 53 of each hour. A maintainer can also run **Publish approved feedback** on main. Each run handles up to ten anonymous reports and ten signed screenshot claims. Both triggers publish real, public reports.

Deploy the consent-gated outbox first. Configure the same private `FEEDBACK_OUTBOX_SECRET` on the server and as a repository Actions secret. Keep it out of the browser and repository. The job uses its short-lived `GITHUB_TOKEN` for issue and image writes. No personal token is needed.

Only a fresh public submission returned by the outbox with explicit consent, an ID, a lease and the reviewed issue body is eligible. There is no migration or backlog import. An empty queue ends successfully. Missing credentials, authentication errors and unexpected responses stop the job. The worker never logs report text, credentials or image data.

The worker re-encodes bounded JPEGs, reads back the result on the separate `feedback-images` branch and verifies its bytes before publishing the issue. Invalid JPEGs are rejected. Each path is the SHA-256 digest of the original submission plus `.jpg`. Public images can remain in repository history even if an issue is deleted.

A failed request can still have reached GitHub. Let the 15-minute lease expire. The next run looks through open and closed bot issues for the exact trailing report marker before retrying. Leave the marker intact. Deleting the issue, editing its marker or moving it to another repository before acknowledgement can defeat duplicate detection. If an image verification fails, investigate the file and decoder version instead of overwriting it.

## Signed-in reports

Apply the additive `0002_feedback_github.sql` migration before deploying the signed API and switching the workflow. Existing anonymous rows have a null login. A signed request reserves its UUID with issue number zero, so even an older publisher cannot create a second issue. Only the server handling that request uses the signed-in account to create an issue. The publisher receives no user access tokens.

The separate `claimImage` operation authorizes a screenshot upload only. The workflow verifies the existing issue author and full reviewed body before uploading. A signed report without a screenshot needs no worker. If GitHub's response was lost, the worker can reconcile a screenshot against the existing author and receipt marker after two minutes. An absent, transferred or edited issue leaves the image unpublished. The worker never creates an issue to resolve a missing signed report.

## Monitoring and recovery

Apply `0003_feedback_health.sql` after `0002` before deploying the health endpoint. [Scheduled Actions can be delayed or dropped](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Check for the first scheduled run on main after release. A manual success alone does not confirm the schedule.

- `python3 -B tools/feedback/monitor.py` checks the public boolean only. Exit 0 means healthy. A nonzero exit means delayed or unavailable. The status can be cached for one minute.
- For an authorized recovery, `python3 -B tools/feedback/monitor.py --dispatch-if-stale` uses your existing GitHub CLI login only if posting is delayed. It skips dispatch when a recent run is pending or started less than 15 minutes ago. An unavailable status endpoint stops recovery.
- `python3 -B tools/feedback/monitor.py --dispatch` explicitly runs the publisher on main immediately, bypassing these checks. Both dispatch modes can publish real approved reports. Check `gh run list --repo ubermuda/montreal-drift --workflow feedback.yml` for completion. Recheck health after a minute. A backlog may require multiple batches.

The monitor does not run automatically. A maintainer can poll it from a trusted machine independently of GitHub scheduling. No additional secrets are required.

## Offline tests

With Python 3 and Pillow installed, run `python3 -B tools/feedback/test_publish.py`. Run `FEEDBACK_TEST_PYTHON=python3 node --test test/feedback-api.test.js` with Node 24 to check the complete local handoff from a synthetic city bug through SQLite, image processing, a fake GitHub issue and acknowledgement. The tests use mock GitHub and outbox responses, require no secrets and never post. CI runs them separately from the write-enabled job.
