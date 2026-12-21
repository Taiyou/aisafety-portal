"""data/mats_summer2027.json の整合性のテスト（ネットワークを使わない）。"""
import json, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / "data/mats_summer2027.json").read_text(encoding="utf-8"))
TRACKS = {"Empirical", "Theory", "Strategy and Forecasting", "Policy and Governance", "Systems Security", "Biosecurity"}


class Mats(unittest.TestCase):
    def test_streams_reference_known_mentors(self):
        slugs = [m["slug"] for m in D["mentors"]]
        self.assertEqual(len(slugs), len(set(slugs)))
        seen = [m for s in D["streams"] for m in s["mentors"]]
        self.assertEqual(len(seen), len(set(seen)))
        self.assertLessEqual(set(seen), set(slugs))

    def test_stream_fields(self):
        for s in D["streams"]:
            self.assertTrue(0 <= s["x"] <= 1 and 0 <= s["y"] <= 1, s["slug"])
            self.assertTrue(s["tracks"] and set(s["tracks"]) <= TRACKS, s["slug"])
            self.assertIn(s["position"], ("carried", "estimated"))
            for k, t in s["themes"].items():
                self.assertIn(k, ("welfare", "values", "multiagent"))
                self.assertIn(t["level"], ("core", "near"))
                self.assertTrue(t["reason"])

    def test_page_text_matches_data(self):
        """mats.html と index.html に書いた数字がデータと合っているか。"""
        core = lambda k: [s for s in D["streams"] if s["themes"].get(k, {}).get("level") == "core"]
        page = (ROOT / "mats.html").read_text(encoding="utf-8")
        w = core("welfare")
        self.assertIn(f'は{len(w)}ストリーム、{sum(len(s["mentors"]) for s in w)}人です', page)
        self.assertIn(f'だけで{len(core("multiagent"))}ストリーム', page)
        self.assertEqual({m["slug"] for m in D["mentors"] if "AI Welfare" in m["areas"]}, {m for s in w for m in s["mentors"]})
        self.assertIn(f'{len(D["streams"])}ストリーム・メンター{len(D["mentors"])}人', (ROOT / "index.html").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
