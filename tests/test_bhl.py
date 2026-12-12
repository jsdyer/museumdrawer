import unittest
from datetime import date
from scripts.bhl_names import candidate_names, extract


class BHLTests(unittest.TestCase):
    def test_names_are_based_on_the_records(self):
        row = dict(name='Poecile atricapillus', era='historic', region='langley', rank='SPECIES')
        self.assertEqual(candidate_names([row,dict(row,region='edmonton'),dict(row,rank='FAMILY',name='Invalid name')],
                                         date.today()), {row['name']:['edmonton','langley']})

    def test_metadata_only_and_exact_canonical_name(self):
        page = dict(PageID=3, ThumbnailUrl='image', Ocr='text')
        title = dict(TitleID=5, ShortTitle='Flora', Items=[dict(ItemID=7, Pages=[page,page])])
        response = dict(Status='ok', Result=[dict(NameCanonical='Poa annua', Titles=[title])])
        self.assertEqual(extract(response,'Poa annua'),[dict(id=5,title='Flora',date='',count=1,pages=[[3,7,'']])])
        self.assertEqual(extract(response,'Poa pratensis'),[])
        page['PageID']='bad'
        with self.assertRaises(ValueError):
            extract(response,'Poa annua')
