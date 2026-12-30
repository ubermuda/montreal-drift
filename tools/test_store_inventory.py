"""Offline import regression tests. Run with the dependencies in docs/store-inventory.md."""
import json
import tempfile
import unittest
from pathlib import Path

from store_inventory import compile_rows, eligible, municipal, public_name


class Inventory(unittest.TestCase):
    def test_exclusions(self):
        for tags in [{'shop': 'vacant'}, {'shop': 'bakery', 'closed': 'yes'},
                     {'disused:shop': 'clothes'}, {'shop': 'bakery', 'opening_hours': 'off'},
                     {'amenity': 'bank', 'end_date': '2024-02-01'},
                     {'shop': 'tea', 'opening_date': '2027'}, {'amenity': 'school'}]:
            self.assertFalse(eligible(tags, '2026-12-28'), tags)
        self.assertEqual(eligible({'shop':'clothes', 'disused:shop':'shoes'}, '2026-12-28'), 'clothes')

    def test_workplaces_and_privacy(self):
        for key, value in [('industrial', 'factory'), ('office', 'company'), ('craft', 'carpenter')]:
            self.assertTrue(eligible({key:value}, '2026-12-28'))
            self.assertFalse(eligible({key:value, 'access':'private'}, '2026-12-28'))
        for name in ('Dr Test', 'test@example.org', '514-555-0199', 'À louer'):
            self.assertFalse(public_name(name))
        self.assertTrue(public_name('Le Maître Barbier Latino'))

    def test_municipal_closures_and_noncommercial_records(self):
        survey = dict(ID='{abc}', NOM_ETAB='Café Test', ADRESSE='123 rue Test O', LAT='45.5', LONG='-73.5',
                      USAGE1='Restauration', VACANT_A_LOUER='Non', SUITE=None, ETAGE='RC')
        food = dict(business_id='1', name='CAFE TEST', address='123 rue Test Ouest',
                    latitude='45.5', longitude='-73.5', type='Restaurant', statut='Fermé')
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder/'stamps.json').write_text(json.dumps(dict(occupancy='2025-12-15', food='2026-12-28')))
            (folder/'occupancy.json').write_text(json.dumps([survey, dict(survey, USAGE1='VACANT', NOM_ETAB='Vide')]))
            (folder/'food.json').write_text(json.dumps([food, dict(food, statut='Ouvert', type='Restaurant mobile')]))
            self.assertFalse(list(municipal(folder)))
            (folder/'food.json').write_text(json.dumps([food, dict(food, statut='Ouvert')]))
            self.assertEqual(len(list(municipal(folder))), 2)

    def test_overlaps_closures_and_separate_branches(self):
        def pin(key, lon=-73.57125, **tags):
            return dict(type='node', id=key, lon=lon, lat=45.50125,
                        tags={'name': 'Café Test', 'amenity':'cafe', **tags})
        with tempfile.TemporaryDirectory() as folder:
            def extract(name, stamp, items):
                p = Path(folder) / name
                p.write_text(json.dumps(dict(osm3s={'timestamp_osm_base':stamp}, elements=items)))
                return p
            old = extract('z', '2026-01-01', [pin(1), pin(3)])
            new = extract('a', '2026-01-02', [pin(1), pin(2, **{'addr:street':'Rue Peel'}),
                pin(3, disused='yes'), pin(4, -73.572), pin(5, -74), pin(6, level='1', ref='A', **{'addr:unit':'A'}),
                pin(7, level='2', ref='B', **{'addr:unit':'B'})])
            area = dict(centre=[45.50125, -73.57125], epsg=2950)
            manifest = dict(tileSize=250, tiles=[dict(x=x,z=z) for x in (-125,125) for z in (-125,125)],
                            labels=[['Centre-ville',0,0]])
            rows = compile_rows([old,new], manifest, area)
            self.assertEqual([r['id'] for r in rows], [1,4,6,7])
            self.assertEqual(rows[0]['addressSource'], 'node:2')
            self.assertEqual(rows[0]['stamp'], '2026-01-02')


if __name__ == '__main__':
    unittest.main()
