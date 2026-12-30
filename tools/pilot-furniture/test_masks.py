"""Exercise geometric rejection independently of the generated rows."""
import unittest

from shapely import Point
from build import START, END, corridor, masks


class Masks(unittest.TestCase):
    def test_corridor_ends(self):
        area = corridor([dict(tags=dict(name='Rue Saint-Denis', highway='secondary'),
                              nodes=[0, START, END, 1], line=[(120,0),(100,0),(0,0),(-20,0)])])
        self.assertTrue(area.contains(Point(50,149)))
        for point in [(50,151), (101,0), (-1,0)]:
            self.assertFalse(area.contains(Point(point)))

    def test_clearances(self):
        roads = [
            dict(type='way', tags=dict(highway='cycleway'), line=[(0,0),(10,0)]),
            dict(type='way', tags=dict(highway='service', service='driveway'), line=[(0,10),(10,10)]),
            dict(type='way', tags=dict(highway='residential'), nodes=[0,1,2], line=[(0,40),(10,40),(20,40)]),
            dict(type='way', tags=dict(highway='secondary'), nodes=[3,1], line=[(10,0),(10,40)]),
        ]
        signs = [dict(LATITUDE=2,LONGITUDE=20)]
        tests = masks(roads,signs,[],lambda lat,lon:(lon,lat))
        for key, x, z, r in [('cycle',5,0,1.85),('access',5,10,2.1),('sign',20,2,1.25),('junction',10,40,9)]:
            self.assertTrue(tests[key](Point(x,z+r-0.01)))
            self.assertFalse(tests[key](Point(x,z+r+0.01)))


if __name__ == '__main__':
    unittest.main()
