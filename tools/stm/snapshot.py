"""Produce one public, credential-free snapshot from the STM VehiclePositions API."""
import csv
import io
import json
import math
import os
from pathlib import Path
import sys
import urllib.request
from zipfile import ZipFile

from google.transit import gtfs_realtime_pb2 as gtfs
from pyproj import Transformer

area = json.loads((Path(__file__).parent.parent / 'map/areas/central.json').read_text())
project = Transformer.from_crs(4326, area['epsg'], always_xy=True).transform
east, north = map(round, project(*area['centre'][::-1]))


def schedule(path):
    with ZipFile(path) as archive:
        def records(name):
            with archive.open(name + '.txt') as file:
                yield from csv.DictReader(io.TextIOWrapper(file, encoding='utf-8-sig'))
        routes = {r['route_id']: r['route_short_name'] for r in records('routes')}
        return {t['trip_id']: (t['route_id'], routes.get(t['route_id']), t.get('trip_headsign'))
                for t in records('trips')}


def snapshot(data, trips):
    feed = gtfs.FeedMessage.FromString(data)
    if feed.header.incrementality != gtfs.FeedHeader.FULL_DATASET or not feed.header.timestamp:
        raise ValueError('Expected timestamped full snapshot')
    buses = []
    for entity in feed.entity:
        v = entity.vehicle
        p = v.position
        if entity.is_deleted or not v.vehicle.id or not p.IsInitialized():
            continue
        if not (45.35 < p.latitude < 45.8 and -74.05 < p.longitude < -73.4):
            continue
        route, number, destination = trips.get(v.trip.trip_id, (None, None, None))
        if v.trip.route_id and v.trip.route_id != route:
            route, number, destination = v.trip.route_id, None, None
        if not route:
            continue
        x, y = project(p.longitude, p.latitude)
        row = dict(id='stm:' + v.vehicle.id, route=number or route, destination=destination,
                   x=round(x-east, 2), z=round(north-y, 2), timestamp=v.timestamp or feed.header.timestamp)
        for key in ('bearing', 'speed'):
            if p.HasField(key) and math.isfinite(getattr(p, key)):
                row[key] = round(getattr(p, key), 2)
        buses.append(row)
    return dict(timestamp=feed.header.timestamp, buses=buses,
                source='Société de transport de Montréal (STM), GTFS + GTFS-Realtime, CC BY 4.0, adapted')


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def publish(target):
    request = urllib.request.Request(os.environ['STM_URL'])
    if request.type != 'https' or not request.host.endswith('.stm.info'):
        raise ValueError('Invalid source')
    request.add_unredirected_header(os.environ['STM_KEY_HEADER'], os.environ['STM_API_KEY'])
    with urllib.request.build_opener(NoRedirect).open(request, timeout=10) as response:
        data = response.read(8_000_001)
    if len(data) > 8_000_000:
        raise ValueError('Oversized response')
    result = snapshot(data, schedule(os.environ['STM_GTFS_ZIP']))
    tmp = target.with_suffix('.tmp')
    tmp.write_text(json.dumps(result, allow_nan=False, separators=(',', ':')))
    tmp.replace(target)


if __name__ == '__main__':
    try:
        publish(Path(sys.argv[1]))
    except Exception:
        sys.exit('STM snapshot failed. Check server configuration, credentials and feeds.')
