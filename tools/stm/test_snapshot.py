import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from snapshot import gtfs, publish, schedule, snapshot, ZipFile


class SnapshotTest(unittest.TestCase):
    def test_route_and_destination(self):
        feed = gtfs.FeedMessage()
        feed.header.gtfs_realtime_version = '2.0'
        feed.header.timestamp = 1700000000
        v = feed.entity.add(id='run').vehicle
        v.vehicle.id = '001'
        v.position.latitude, v.position.longitude = 45.50125, -73.57125
        v.position.bearing = 90
        v.trip.trip_id = 't'
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'schedule.zip'
            with ZipFile(path, 'w') as archive:
                archive.writestr('routes.txt', 'route_id,route_short_name\nr,80\n')
                archive.writestr('trips.txt', 'trip_id,route_id,trip_headsign\nt,r,Parc\n')
            trips = schedule(path)
        row, = snapshot(feed.SerializeToString(), trips)['buses']
        self.assertEqual((row['id'], row['route'], row['destination'], row['bearing']), ('stm:001', '80', 'Parc', 90))
        self.assertLess(max(abs(row['x']), abs(row['z'])), 1)
        v.trip.route_id = '24'
        self.assertIsNone(snapshot(feed.SerializeToString(), trips)['buses'][0]['destination'])
        feed.header.incrementality = gtfs.FeedHeader.DIFFERENTIAL
        with self.assertRaises(ValueError):
            snapshot(feed.SerializeToString(), trips)

    @patch.dict('os.environ', STM_URL='https://invalid.example/')
    def test_reject_other_hosts(self):
        with self.assertRaises(ValueError):
            publish(None)


if __name__ == '__main__':
    unittest.main()
