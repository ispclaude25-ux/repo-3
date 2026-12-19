import sys, unittest
sys.path.insert(0, "rules")
from engine import PlannedTrade, check


class Engine(unittest.TestCase):
    def test_ok_trade(self):
        r = check(PlannedTrade(max_loss=8000, capital=500000, trades_today=0))
        self.assertEqual((r["verdict"], r["risk_pct"], r["rules_broken"]), ("OK", 1.6, []))

    def test_revenge_demo_case_breaks_rules(self):
        # 4th trade after losses, 6% at risk (the demo case)
        r = check(PlannedTrade(max_loss=30000, capital=500000, trades_today=3, loss_today=18000))
        self.assertEqual(r["verdict"], "Breaks a rule")
        self.assertEqual(r["risk_pct"], 6.0)
        self.assertEqual(len(r["rules_broken"]), 3)

    def test_exactly_at_limit_is_ok(self):
        r = check(PlannedTrade(max_loss=10000, capital=500000, trades_today=2))
        self.assertEqual(r["verdict"], "OK")

    def test_bad_input_rejected(self):
        with self.assertRaises(ValueError):
            check(PlannedTrade(max_loss=1, capital=0, trades_today=0))


if __name__ == "__main__":
    unittest.main()


class Patterns(unittest.TestCase):
    def test_revenge_warning_without_broken_rule(self):
        r = check(PlannedTrade(max_loss=5000, capital=500000, trades_today=1, consecutive_losses=2, minutes_since_last_loss=10))
        self.assertEqual(r["verdict"], "OK")
        self.assertTrue(r["warnings"][0].startswith("Revenge"))

    def test_bigger_than_last_loss_is_revenge(self):
        r = check(PlannedTrade(max_loss=6000, capital=500000, trades_today=0, last_loss=4000))
        self.assertEqual(len(r["warnings"]), 1)

    def test_last_allowed_trade_warns_overtrading(self):
        r = check(PlannedTrade(max_loss=1000, capital=500000, trades_today=2))
        self.assertTrue(r["warnings"][0].startswith("Overtrading"))


class Card(unittest.TestCase):
    def test_card_and_refusal(self):
        from card import card, refuses
        c = card(check(PlannedTrade(max_loss=30000, capital=500000, trades_today=3, loss_today=18000)))
        self.assertIn("Breaks a rule", c)
        self.assertTrue(c.endswith("This page is not advice. You decide."))
        self.assertTrue(refuses("Which stock should I buy?"))
        self.assertFalse(refuses("Check my plan"))
