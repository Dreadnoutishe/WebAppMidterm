"""Run without third-party dependencies: python -m unittest tests.test_policy -v"""
import unittest
from app.services.policy import transition, recharge, require_planned, RuleViolation

class MissionPolicyTests(unittest.TestCase):
    def test_launch_deducts_energy_only(self):
        self.assertEqual(transition("planned", "launch", 100, 7, 30, 50), ("active", 70, 7))
    def test_exact_energy_is_allowed(self):
        self.assertEqual(transition("planned", "launch", 30, 0, 30, 50), ("active", 0, 0))
    def test_insufficient_energy(self):
        with self.assertRaises(RuleViolation): transition("planned", "launch", 29, 0, 30, 50)
    def test_completion_awards_credits_only(self):
        self.assertEqual(transition("active", "complete", 70, 7, 30, 50), ("completed", 70, 57))
    def test_reward_cannot_be_claimed_twice(self):
        with self.assertRaises(RuleViolation): transition("completed", "complete", 70, 50, 30, 50)
    def test_cancel_does_not_change_resources(self):
        self.assertEqual(transition("planned", "cancel", 100, 7, 30, 50), ("cancelled", 100, 7))
    def test_all_illegal_transitions(self):
        allowed = {("planned", "launch"), ("planned", "cancel"), ("active", "complete")}
        for status in ["planned", "active", "completed", "cancelled"]:
            for action in ["launch", "complete", "cancel"]:
                if (status, action) not in allowed:
                    with self.subTest(status=status, action=action):
                        with self.assertRaises(RuleViolation): transition(status, action, 100, 0, 30, 50)
    def test_only_planned_can_be_edited_or_deleted(self):
        require_planned("planned")
        for status in ["active", "completed", "cancelled"]:
            with self.subTest(status=status):
                with self.assertRaises(RuleViolation): require_planned(status)
    def test_recharge_limit(self):
        self.assertEqual(recharge(900, 100), 1000)
        with self.assertRaises(RuleViolation): recharge(950, 100)
    def test_recharge_rejects_invalid_amounts(self):
        for amount in [0, -1, 1.5, True]:
            with self.subTest(amount=amount):
                with self.assertRaises(RuleViolation): recharge(0, amount)
    def test_unknown_action(self):
        with self.assertRaises(RuleViolation): transition("planned", "teleport", 100, 0, 30, 50)
    def test_zero_reward_is_valid(self):
        self.assertEqual(transition("active", "complete", 1, 3, 1, 0), ("completed", 1, 3))

if __name__ == "__main__": unittest.main()
