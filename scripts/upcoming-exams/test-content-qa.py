"""Regression cases for the independent content checker. No network or live DB."""
import importlib.util
from fractions import Fraction
from pathlib import Path
import unittest
import copy
import json

spec=importlib.util.spec_from_file_location('content_qa',Path(__file__).with_name('content-qa.py'))
qa=importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)
publication_spec=importlib.util.spec_from_file_location('prepare_publication',Path(__file__).with_name('prepare-publication.py'))
publication=importlib.util.module_from_spec(publication_spec)
publication_spec.loader.exec_module(publication)

class PublicationPlanTests(unittest.TestCase):
    def setUp(self):
        self.manifest=json.loads((publication.ROOT/'data/upcoming-exams/manifest.json').read_text(encoding='utf-8'))
        self.drafts={'drafts':[{'bank_id':b['id'],'draft_id':f'00000000-0000-4000-8000-{i:012d}','status':'parsed','published':False,'exam_slug':b['exam_slug'],'difficulty':b['difficulty'],'questions':b['question_count']} for i,b in enumerate(self.manifest['banks'],1)]}

    def test_exact_reviewed_collection_has_readable_names_and_correct_metadata(self):
        plan=publication.prepare(self.manifest,self.drafts)
        self.assertEqual((plan['banks'],plan['questions']),(31,740))
        self.assertEqual(len({b['details']['test_slug'] for b in plan['mocks']}),31)
        self.assertIn('CMAT 2027 Original Full-Length Mock 1',[b['details']['test_name'] for b in plan['mocks']])
        self.assertTrue(all('pyq'!=b['details']['mock_type'] and b['details']['difficulty_filter']=='all' for b in plan['mocks']))

    def test_already_published_or_mislabelled_drafts_are_rejected(self):
        for field,value in [('published',True),('status','imported'),('difficulty','invalid'),('questions',999),('draft_id','not-a-uuid')]:
            changed=copy.deepcopy(self.drafts);changed['drafts'][0][field]=value
            with self.assertRaises(ValueError):publication.prepare(self.manifest,changed)

    def test_duplicate_draft_ids_and_changed_reviewed_files_are_rejected(self):
        changed=copy.deepcopy(self.drafts);changed['drafts'][0]['draft_id']=changed['drafts'][1]['draft_id']
        with self.assertRaises(ValueError):publication.prepare(self.manifest,changed)
        changed=copy.deepcopy(self.manifest);changed['banks'][0]['sha256']='changed'
        with self.assertRaises(ValueError):publication.prepare(changed,self.drafts)

class ContentCheckerTests(unittest.TestCase):
    def test_thousands_separators_do_not_split_amounts(self):
        self.assertEqual(qa.numeric('A bicycle bought for Rs 800 is sold for Rs 1,000. What is the profit percentage on cost?','Profit and loss'),25)
        self.assertEqual(qa.scalar('Rs 1,000'),1000)

    def test_exact_fraction_calculation(self):
        self.assertEqual(qa.numeric('Calculate 3/7 + 2/9 in simplest form.','Fraction addition'),Fraction(41,63))

    def test_inconsistent_real_number_premise_is_rejected(self):
        with self.assertRaises(AssertionError):qa.numeric('Real numbers x and y satisfy x+y=2 and xy=9. Find x²+y².','Algebraic identities')

    def test_impossible_set_data_is_rejected(self):
        with self.assertRaises(AssertionError):qa.numeric('In a group of 10 people, 9 study French, 9 study German and 1 study both. How many study neither language?','Two-set inclusion-exclusion')

    def test_rotation_and_reflection_are_distinct(self):
        prefix='Rows of a 3×3 grid are separated by /. Starting with X../.X./..X, apply '
        self.assertEqual(qa.grid(prefix+'a 90-degree clockwise rotation about the grid centre.'),'..X/.X./X..')
        self.assertEqual(qa.grid(prefix+'a reflection across the top-left to bottom-right diagonal about the grid centre.'),'X../.X./..X')

    def test_missing_arrangement_constraints_are_rejected(self):
        stem='Six books (A, B, C, D, E, F) are placed in a row from left to right, one per position. A is earlier in the stated order than B. Which item occupies position 1?'
        with self.assertRaises(AssertionError):qa.arrangement(stem)

    def test_neighbour_explicitly_given_by_one_clue(self):
        stem='Six books (A, B, C, D, E, F) are placed in a row from left to right, one per position. B is immediately after A in that order. C is immediately after B in that order. D is immediately after C in that order. E is immediately after D in that order. F is immediately after E in that order. Which item is immediately after B?'
        answer,order,direct=qa.arrangement(stem)
        self.assertEqual(answer,'C');self.assertEqual(order,tuple('ABCDEF'));self.assertTrue(direct)

if __name__=='__main__':unittest.main()
