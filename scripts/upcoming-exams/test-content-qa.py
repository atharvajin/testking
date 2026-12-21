"""Regression cases for the independent content checker. No network or live DB."""
import importlib.util
from fractions import Fraction
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('content_qa',Path(__file__).with_name('content-qa.py'))
qa=importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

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
