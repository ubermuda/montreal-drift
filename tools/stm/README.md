# Optional STM bus snapshots

Source credited to Société de transport de Montréal (STM). Adapted from
[VehiclePositions](https://donnees.artm.quebec/catalogue/dataset/stm-bus-temps-reel-gtfs-realtime)
and the [STM scheduled GTFS archive](https://www.stm.info/a-propos/documents-donnees/donnees-ouvertes)
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
This unofficial game projects, filters and snaps reported locations to game lanes.
Motion, turns and heading when bearing is absent are estimates. The destination
comes from the scheduled trip headsign, shortened on the vehicle display.
Unmatched trips show only the supplied route ID. No transit advice is implied.

## Operator setup

Use a private server with Python 3.12+ and a virtual environment. Install
`pip install -r tools/stm/requirements.txt` and run `python -B tools/stm/test_snapshot.py`.
Register with the [STM developer portal](https://portail.developpeurs.stm.info/apihub/).
Confirm the VehiclePositions HTTPS URL, authentication header, account quota
and refresh interval there. ARTM describes continuous updates and multiple GPS
reports per minute. That does not guarantee any particular API cadence.

Supply these variables to the server job only, outside the game and build environment.

- `STM_URL` is the portal's full VehiclePositions protobuf URL on an STM subdomain.
- `STM_KEY_HEADER` names the credential header required by the subscription.
- `STM_API_KEY` is its full secret value. Redirects are refused.
- `STM_GTFS_ZIP` points to a local current STM scheduled GTFS zip. Refresh it
  when service changes to keep trip IDs aligned.

Run `python -B tools/stm/snapshot.py /srv/www/feeds/stm.json` on one timer
without overlapping runs. Start with 30 seconds only if permitted by the quota.
Each run makes one upstream request regardless of player count. Serve only the
resulting JSON on the game's origin with revalidation. Failed updates leave the
previous snapshot in place until clients reject it. No server job is installed by this PR.

## Game integration

Set `VITE_STM_SNAPSHOT=/feeds/stm.json` at build time. This public path must
contain no credentials. The common switches controller creates
`createLiveBuses({ traffic, scale, report })`, calls `setEnabled(boolean)` and
`update(car, dt)` every frame, then `dispose()` at teardown. The default is off.
Reports use off, simulated or live and updatedAt in milliseconds. Counts cover
all fresh vehicle reports, including buses outside the player's streamed area.

The client polls every 30 seconds after completion, times out after 8 seconds
and expires observations after 90 seconds. Missing configuration, request
failures, invalid data and expired feeds restore simulated buses. A healthy
feed with no buses nearby means no buses nearby. Vehicle IDs use the stm:
prefix. Local x and z are unscaled metres, time is Unix seconds, bearing is
clockwise from north and speed is m/s. A fix must be within 18 m of a loaded
lane and within 60 degrees when bearing is known. Unsafe spawns are skipped.
Vehicles obey game physics between fixes and can reposition on a new fix.

Collisions stay local. Visible buses steer back onto their lane after a bump,
choose legal turns toward newer reports and catch up within traffic limits.
If a severe crash leaves a bus too far from a safe lane or pointing the wrong
way, normal wreck handling applies. An out-of-sight correction can reposition
a vehicle when both locations are hidden.
