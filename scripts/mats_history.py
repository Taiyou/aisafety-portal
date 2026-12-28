"""MATSの回ごとの研究領域の割合と、地図上の重心を計算して data/mats_history.json に書く。

使い方: python3 scripts/mats_history.py
入力: data/mats_history.csv（冬2023〜冬2027のメンター）、data/mats_summer2027.json（夏2027）、data/papers.csv（MATSの研究リスト）
"""
import csv, json, math
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"

# 回, 表記, 公式ページなどに書かれた人数（なければ None）, 名簿のそろい方
TERMS = [
    ("W23", "冬2023", 17, "full"), ("S23", "夏2023", 15, "full"), ("W24", "冬2024", 23, "full"),
    ("S24", "夏2024", 40, "partial"), ("W25", "冬2025", 38, "partial"), ("S25", "夏2025", 57, "partial"),
    ("W26", "冬2026", None, "unknown"), ("S26", "夏2026", 100, "full"), ("A26", "秋2026", None, "unknown"),
    ("W27", "冬2027", None, "unknown"), ("S27", "夏2027", None, "open"),
]
GROUPS = [
    ("inside", "モデルの内部・理論", ["Interpretability", "Theoretical Alignment and Formal Methods", "Agent Foundations"], ["INT", "THEO"]),
    ("train", "訓練・ミスアライメント", ["Alignment Training Methods", "Misalignment Science"], ["TRAIN", "MIS"]),
    ("eval", "評価・制御・防御", ["Capability and Propensity Evaluations", "AI Control and Monitoring", "Adversarial Robustness and Safeguards"], ["EVAL", "CTRL", "ROB"]),
    ("security", "セキュリティ・バイオ", ["AI Systems Security", "Biosecurity"], ["SEC"]),
    ("society", "ガバナンス・戦略・社会", ["Policy and Governance", "Technical AI Governance", "Forecasting and Strategy", "Structural Risk and Societal Dynamics"], ["GOV", "STRAT", "SOC", "FAIR"]),
]
# 研究領域を2軸に置いた値（解釈）。x: 0＝モデルの内部・理論 → 1＝社会・ガバナンス、y: 0＝単一のモデル → 1＝複数のエージェント・集団。
# AI Welfare は軸に置けないので、重心の計算では使わない。
AREA_XY = {
    "Interpretability": (.10, .10), "Theoretical Alignment and Formal Methods": (.15, .20), "Agent Foundations": (.15, .35),
    "Alignment Training Methods": (.25, .20), "Misalignment Science": (.30, .25), "Adversarial Robustness and Safeguards": (.35, .20),
    "AI Control and Monitoring": (.35, .30), "Capability and Propensity Evaluations": (.40, .30), "AI Systems Security": (.50, .35),
    "Biosecurity": (.60, .45), "Technical AI Governance": (.70, .55), "Founding and Field-Building": (.75, .60),
    "Forecasting and Strategy": (.80, .70), "Policy and Governance": (.85, .70), "Structural Risk and Societal Dynamics": (.75, .90),
}


def position(areas):
    """研究領域の平均の位置。係数は、以前に個別に付けた147人の位置に合わせた直線（2026-12-17）。"""
    pts = [AREA_XY[a] for a in areas if a in AREA_XY]
    if not pts:
        return None
    x, y = (sum(p[i] for p in pts) / len(pts) for i in (0, 1))
    return min(1, max(0, 1.13 * x - .10)), min(1, max(0, 1.08 * y + .04))


def center(people):
    pts = [p for p in (position(m["areas"]) for m in people) if p]
    out = {"n": len(pts)}
    for i, k in enumerate("xy"):
        mean = sum(p[i] for p in pts) / len(pts)
        sd = math.sqrt(sum((p[i] - mean) ** 2 for p in pts) / (len(pts) - 1))
        out[k], out[k + "_half90"] = round(mean, 4), round(1.645 * sd / math.sqrt(len(pts)), 3)
    return out


def rosters():
    """回 → メンターの一覧。研究領域は1人1組で、夏2027にもいる人は夏2027のページの値を全部の回に使う。"""
    now = json.loads((DATA / "mats_summer2027.json").read_text(encoding="utf-8"))["mentors"]
    # 公式ページに研究領域が載っていない人は、募集文と経歴から推定した areas_estimated を使う
    latest = {m["slug"]: m["areas"] or m.get("areas_estimated", []) for m in now}
    out = {t[0]: [] for t in TERMS}
    with open(DATA / "mats_history.csv", encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            areas = latest.get(r["slug"]) or [a for a in r["areas"].split("; ") if a]
            out[r["term"]].append({"slug": r["slug"], "name": r["name"], "affiliation": r["affiliation"], "track": r["track"], "areas": areas, "basis": r["basis"]})
    out["S27"] = [{"slug": m["slug"], "name": m["name"], "affiliation": m["affiliation"], "track": m["track"], "areas": latest[m["slug"]],
                   "basis": "estimated" if m.get("areas_estimated") else "official"} for m in now]
    return out


def terms():
    result = []
    for (code, label, stated, coverage), people in zip(TERMS, rosters().values()):
        known = [m for m in people if m["areas"]]
        # 挙げる領域の数は人によって違うので、1人を1票として領域に等分する
        share = {k: round(100 * sum(sum(a in areas for a in m["areas"]) / len(m["areas"]) for m in known) / len(known), 1)
                 for k, _, areas, _ in GROUPS}
        empirical = [m for m in people if m["track"] == "Empirical"]
        result.append({
            "code": code, "label": label, "mentors": len(people), "roster": [m["slug"] for m in people], "stated": stated, "coverage": coverage,
            "estimated": sum(m["basis"] == "estimated" for m in people), "center": center(people),
            "empirical": {"n": len(empirical), "center": center(empirical)}, "share": share,
            "welfare": sorted(m["name"] for m in people if "AI Welfare" in m["areas"]),
        })
    return result


def people():
    """地図の点とメンター一覧の中身。1人の研究領域は全部の回で同じなので、位置も1つ。領域を軸に置けない人は x・y がない。"""
    out = {}
    for members in rosters().values():
        for m in members:
            pos = position(m["areas"])
            out[m["slug"]] = {"name": m["name"], "affiliation": m["affiliation"], "track": m["track"], "areas": m["areas"],
                              **({"estimated": True} if m["basis"] == "estimated" else {}), **({"x": round(pos[0], 3), "y": round(pos[1], 3)} if pos else {})}
    return out


def papers():
    with open(DATA / "papers.csv", encoding="utf-8-sig", newline="") as f:
        rows = [r for r in csv.DictReader(f) if r["collection"] == "mats" and r["mats_category"]]
    out = []
    for y in sorted({r["year"] for r in rows}):
        rs = [r for r in rows if r["year"] == y]
        out.append({"year": int(y), "n": len(rs),
                    "share": {k: round(100 * sum(r["mats_category"] in cats for r in rs) / len(rs), 1) for k, _, _, cats in GROUPS},
                    "interpretability": sum(r["mats_category"] == "INT" for r in rs),
                    "multiagent": sum("MULTIAGENT" in r["tags"].split(";") for r in rs),
                    "values": sum("PLURAL" in r["tags"].split(";") for r in rs)})
    return out


def build():
    return {"groups": [{"key": k, "label": label} for k, label, _, _ in GROUPS], "terms": terms(), "people": people(), "papers": papers()}


if __name__ == "__main__":
    data = build()
    (DATA / "mats_history.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for t in data["terms"]:
        print(t["label"], t["mentors"], t["center"], t["empirical"]["n"], t["empirical"]["center"]["x"], t["share"], len(t["welfare"]))
    for p in data["papers"]:
        print(p)
