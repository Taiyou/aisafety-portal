"""data/mats_summer2027.json の整合性のテスト（ネットワークを使わない）。"""
import json, re, sys, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import mats_history, mats_version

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
                self.assertIn(k, ("welfare", "values", "multiagent", "reward"))
                self.assertIn(t["level"], ("core", "near"))
                self.assertEqual(k == "reward", bool(t.get("kinds")), s["slug"])
                self.assertLessEqual(set(t.get("kinds", [])), {"human", "reward", "model"}, s["slug"])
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

    def test_reward_text_matches_data(self):
        """「報酬・選好など価値システム」の文章に書いた数字がデータと合っているか。"""
        r = [s for s in D["streams"] if "reward" in s["themes"]]
        core = sum(s["themes"]["reward"]["level"] == "core" for s in r)
        page = (ROOT / "mats-map.html").read_text(encoding="utf-8")
        self.assertIn(f"ストリームは{len(r)}あり、そのうち{core}つが主題", page)
        self.assertIn(f'{len(r)}のうち{sum(s["x"] < .5 for s in r)}が左半分', page)
        self.assertIn(f'両方に入るストリームは{sum("values" in s["themes"] for s in r)}つ', page)
        self.assertEqual([s["name"] for s in r if "reward" in s["themes"]["reward"]["kinds"] and not (s["x"] < .5 and s["y"] < .5)], ["Peter Henderson"])
        self.assertIn(f"扱うのは{len(r)}ストリームで、主題か柱の1つにしているのは{core}つ", (ROOT / "mats.html").read_text(encoding="utf-8"))

    def test_history_is_up_to_date(self):
        """mats_history.json を作り直し忘れていないか。"""
        saved = json.loads((ROOT / "data/mats_history.json").read_text(encoding="utf-8"))
        self.assertEqual(saved["terms"], mats_history.terms())
        self.assertEqual(saved["people"], mats_history.people())

    def test_history_rosters(self):
        known = set(mats_history.AREA_XY) | {"AI Welfare"}
        for term, people in mats_history.rosters().items():
            slugs = [m["slug"] for m in people]
            self.assertEqual(len(slugs), len(set(slugs)), term)
            for m in people:
                self.assertLessEqual(set(m["areas"]), known, m["slug"])
                self.assertTrue(m["affiliation"], m["slug"])
                self.assertIn(m["track"], TRACKS | {"Founding and Field-Building"}, m["slug"])

    def test_history_text_matches_data(self):
        """「話題の重心の動き」の文章に書いた数字がデータと合っているか。"""
        h = json.loads((ROOT / "data/mats_history.json").read_text(encoding="utf-8"))
        page = (ROOT / "mats-trend.html").read_text(encoding="utf-8")
        w24, s26, s27 = ({t["code"]: t for t in h["terms"]}[c] for c in ("W24", "S26", "S27"))
        x = [f'{t["center"]["x"]:.2f}' for t in (w24, s26, s27)]
        self.assertIn(f"冬2024の{x[0]}から夏2026の{x[1]}、夏2027の{x[2]}へ", page)
        self.assertIn("、".join(f'{t["empirical"]["center"]["x"]:.2f}' for t in (w24, s26, s27)) + "で、", page)
        self.assertIn("、".join(f'{100 * t["empirical"]["n"] / t["mentors"]:.0f}%' for t in (w24, s26, s27)) + "と下がり", page)
        p = {y["year"]: y for y in h["papers"]}
        pct = lambda y, k: f'{100 * p[y][k] / p[y]["n"]:.0f}%'
        self.assertIn(f'2024年の{pct(2024, "interpretability")}から2026年の{pct(2026, "interpretability")}に下がり', page)
        self.assertIn(f'{p[2024]["share"]["society"]:.0f}%から{p[2026]["share"]["society"]:.0f}%に増え', page)
        self.assertIn("、".join(f'{y}年{p[y]["multiagent"]}件' for y in (2024, 2025, 2026)), page)
        self.assertIn("、".join(pct(y, "multiagent") for y in (2024, 2025, 2026)) + "で、", page)

    def test_past_streams(self):
        """過去の回のストリームの件数・位置・テーマと、ページの文章。"""
        past = json.loads((ROOT / "data/mats_streams_past.json").read_text(encoding="utf-8"))
        counts = {}
        for s in past["streams"]:
            counts[s["term"]] = counts.get(s["term"], 0) + 1
            self.assertTrue(0 <= s["x"] <= 1 and 0 <= s["y"] <= 1, s["slug"])
            self.assertLessEqual(set(s["tracks"]), TRACKS | {"Founding and Field-Building"}, s["slug"])
            self.assertTrue(s["summary"], s["slug"])
            for k, t in s["themes"].items():
                self.assertIn(k, ("welfare", "values", "multiagent", "reward"))
                self.assertIn(t["level"], ("core", "near"))
                self.assertEqual(k == "reward", bool(t.get("kinds")), s["slug"])
                self.assertLessEqual(set(t.get("kinds", [])), {"human", "reward", "model"}, s["slug"])
        self.assertEqual(counts, past["meta"]["counts"])
        self.assertEqual(len({s["slug"] for s in past["streams"]}), len(past["streams"]))
        multi = lambda t: sum(s["term"] == t and s["themes"].get("multiagent", {}).get("level") == "core" for s in past["streams"])
        self.assertEqual((multi("S26"), multi("A26"), multi("W27")), (2, 0, 2))
        seen = {m["slug"] for t, people in mats_history.rosters().items() if t != "S27" for m in people}
        core = [s for s in D["streams"] if s["themes"].get("multiagent", {}).get("level") == "core"]
        new = sum(not set(s["mentors"]) & seen for s in core)
        self.assertIn(f"{len(core)}ストリームのうち{new}つは", (ROOT / "mats.html").read_text(encoding="utf-8"))

    def test_links_between_pages(self):
        """分けたページどうしのリンクと、以前の #… の転送先があるか（theme-* は mats.js が付ける）。"""
        pages = {p.name: p.read_text(encoding="utf-8") for p in ROOT.glob("mats*.html")}
        self.assertEqual(len(pages), 6)
        ids = {n: re.findall(r'\bid="([^"]+)"', s) for n, s in pages.items()}
        ids["mats-themes.html"] += ["theme-" + k for k in ("welfare", "values", "multiagent", "reward")]
        for n, s in pages.items():
            self.assertEqual(len(ids[n]), len(set(ids[n])), n)
            self.assertEqual(s.count('aria-current="page"'), 1, n)
            for f, anchor in re.findall(r'href="(mats[\w-]*\.html)?(?:#([^"]+))?"', s):
                self.assertIn(f or n, pages)
                if anchor:
                    self.assertIn(anchor, ids[f or n], n)
        moved = re.findall(r"'?([\w-]+)'?: '(map|trend|themes|mentors)'", pages["mats.html"])
        self.assertEqual(len(moved), 14)
        for anchor, page in moved:
            self.assertIn(anchor, ids[f"mats-{page}.html"])

    def test_slides_match_data(self):
        """スライドの枚数と、主な数字がデータと合っているか。"""
        page = (ROOT / "mats-slides.html").read_text(encoding="utf-8")
        n = page.count('<div class="slide">')
        self.assertEqual(re.findall(r'id="slide-(\d+)"', page), [str(i + 1) for i in range(n)])
        self.assertEqual(page.count("<option "), n)
        apply = page.count('data-deck="apply"')
        overview = (ROOT / "mats.html").read_text(encoding="utf-8")
        for k in (n - apply, apply):
            self.assertIn(f"{k}枚", overview)
            self.assertIn(f"（{k}枚）", page)
        self.assertIn(f'data-first="{n - apply + 1}"', page)
        self.assertIn(f"mats-slides.html#slide-{n - apply + 1}", overview)
        self.assertIn(f'{len(D["streams"])}ストリーム・{len(D["mentors"])}人', page)
        core = sum(s["themes"].get("multiagent", {}).get("level") == "core" for s in D["streams"])
        self.assertIn(f"マルチエージェント：{core}<", page)
        for t in mats_history.terms():
            if t["code"] in ("W24", "S26", "S27"):
                self.assertIn(f'{t["label"]}　{t["center"]["x"]:.2f}<', page)
                self.assertIn(f'>{t["empirical"]["center"]["x"]:.2f}</p>', page)

    def test_selection_terms(self):
        """選考の流れの各回がそろっているか。先頭の回は mats.html の控えと同じ文章か。"""
        page = (ROOT / "mats.html").read_text(encoding="utf-8")
        terms = json.loads((ROOT / "data/mats_selection.json").read_text(encoding="utf-8"))["terms"]
        known = {t["code"]: t["label"] for t in mats_history.terms()}
        self.assertEqual(len({t["code"] for t in terms}), len(terms))
        for t in terms:
            self.assertEqual(t["label"], known.get(t["code"], t["label"]))
            self.assertRegex(t["checked_on"], r"^\d{4}-\d{2}-\d{2}$")
            self.assertTrue(t["lead"] and t["stages"] and t["sources"], t["code"])
            for s in t["stages"]:
                self.assertTrue(s["name"] and s["when"] and s["text"], t["code"])
            if "slides" in t:
                f, anchor = t["slides"].split("#")
                self.assertIn(f'id="{anchor}"', (ROOT / f).read_text(encoding="utf-8"))
        first = terms[0]
        self.assertIn(first["lead"], page)
        self.assertEqual(re.findall(r'<li><h3>(.*?)</h3><p class="when">(.*?)</p><p>(.*?)</p></li>', page),
                         [(s["name"], s["when"], s["text"]) for s in first["stages"]])
        self.assertIn(f'{first["label"]}の内容は', page)

    def test_asset_versions(self):
        """CSSとJSのURLの番号が、今の中身と合っているか（合わなければ scripts/mats_version.py を実行）。"""
        for p in ROOT.glob("mats*.html"):
            page = p.read_text(encoding="utf-8")
            self.assertIn("?v=", page, p.name)
            self.assertEqual(mats_version.stamp(page), page, p.name)

    def test_unverified_term(self):
        """回を確かめられていない人が、確かめた名簿と重なっていないか。"""
        known = json.loads((ROOT / "data/mats_history.json").read_text(encoding="utf-8"))
        for m in json.loads((ROOT / "data/mats_term_unverified.json").read_text(encoding="utf-8"))["mentors"]:
            self.assertNotIn(m["slug"], known["people"])
            self.assertIn(m["term"], [t["code"] for t in known["terms"]])


if __name__ == "__main__":
    unittest.main()
