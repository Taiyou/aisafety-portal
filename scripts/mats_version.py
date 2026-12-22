"""MATSのページ（mats*.html）が読むCSSとJSのURLに、中身から作った番号（?v=…）を付ける。
中身が変わるとURLも変わるので、ブラウザに残った古いファイルと新しいページが混ざらない。
mats*.css か mats*.js を変えたら `python3 scripts/mats_version.py` を実行する。"""
import hashlib, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSET = re.compile(r'((?:href|src)=")(mats[\w-]*\.(?:css|js))(?:\?v=\w+)?(")')


def stamp(html):
    return ASSET.sub(lambda m: f"{m[1]}{m[2]}?v={hashlib.sha256((ROOT / m[2]).read_bytes()).hexdigest()[:8]}{m[3]}", html)


if __name__ == "__main__":
    for page in sorted(ROOT.glob("mats*.html")):
        old = page.read_text(encoding="utf-8")
        if stamp(old) != old:
            page.write_text(stamp(old), encoding="utf-8")
            print(page.name)
