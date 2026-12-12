import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from collect_names import extract, FOLDER


class NameExamples(unittest.TestCase):
    def test_new_example_and_unavailable_release(self):
        name = 'Example extra'
        release = {'license': 'cc by', 'title': 'Catalogue of Life', 'key': 123,
                   'version': 'Test', 'issued': '2026-01-01', 'doi': '10.48580/fake'}
        hit = {'usage': {'id': 'XYZ', 'datasetKey': 123, 'name': {'scientificName': name},
                         'status': 'accepted', 'labelHtml': '<i>ignore</i>'}, 'classification': []}
        def fetch(url):
            if url.endswith('/3LR'):
                return release
            self.assertIn('123/nameusage/search?q=Example+extra', url)
            return {'result': [hit], 'total': 1}
        data = extract([name], fetch, 0)
        self.assertEqual(data['examples'][0]['query'], name)
        self.assertNotIn('labelHtml', data['examples'][0]['hit']['usage'])
        hit['usage']['datasetKey'] += 1
        with self.assertRaises(ValueError):
            extract([name], fetch, 0)
        release['license'] = 'unknown'
        with self.assertRaises(ValueError):
            extract([name], fetch, 0)

    def test_opening_capture_matches_config(self):
        config = json.loads((FOLDER / 'config.json').read_text())
        saved = json.loads((FOLDER / 'opening.json').read_text())
        self.assertEqual(config['examples'], [item['query'] for item in saved['examples']])
        self.assertTrue(1 <= config['pageSize'] <= 25)
        self.assertTrue(1000 <= config['timeoutMs'] <= 60000)
