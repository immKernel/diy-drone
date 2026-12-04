"""
export.py —— 导出打样文件（嘉立创可直接用）+ 预览图 + BOM
用法： python3 export.py drone_fc     或     python3 export.py remote
输出： ../<板名>/production/  里的 gerber zip、BOM.csv、坐标文件 CPL.csv
       ../<板名>/<板名>_pcb_front.png / _back.png
"""
import csv
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def run(*a):
    subprocess.run(a, check=True, capture_output=True)


def main(name):
    d = os.path.join(HERE, "..", name)
    pcb = os.path.join(d, f"{name}.kicad_pcb")
    prod = os.path.join(d, "production")
    gdir = os.path.join(prod, "gerber")
    shutil.rmtree(prod, ignore_errors=True)
    os.makedirs(gdir)
    layers = "F.Cu,B.Cu,F.Paste,B.Paste,F.SilkS,B.SilkS,F.Mask,B.Mask,Edge.Cuts"
    run("kicad-cli", "pcb", "export", "gerbers", "--layers", layers, "--subtract-soldermask", "-o", gdir + "/", pcb)
    run("kicad-cli", "pcb", "export", "drill", "--format", "excellon", "--excellon-separate-th", "-o", gdir + "/", pcb)
    shutil.make_archive(os.path.join(prod, f"{name}_gerber"), "zip", gdir)
    # 不贴片的：安装孔 H*、测试点 TP*、电机焊盘（drone: 自制封装）
    parts = json.load(open(os.path.join(d, "parts.json")))
    skip = {p["ref"] for p in parts if p["footprint"].startswith("drone:")}
    # 贴片坐标（嘉立创 SMT 用）
    pos = os.path.join(prod, "pos_raw.csv")
    run("kicad-cli", "pcb", "export", "pos", "--format", "csv", "--units", "mm", "--side", "both", "-o", pos, pcb)
    with open(pos) as f, open(os.path.join(prod, "CPL.csv"), "w", newline="") as g:
        r = csv.DictReader(f)
        w = csv.writer(g)
        w.writerow(["Designator", "Mid X", "Mid Y", "Layer", "Rotation"])
        for row in r:
            if row["Ref"].startswith(("H", "TP")) or row["Ref"] in skip:
                continue
            w.writerow([row["Ref"], row["PosX"] + "mm", row["PosY"] + "mm",
                        "Top" if row["Side"] == "top" else "Bottom", row["Rot"]])
    os.remove(pos)
    # BOM
    rows = {}
    for p in parts:
        if p["ref"].startswith(("H", "TP")) or p["ref"] in skip:
            continue
        k = (p["value"], p["footprint"].split(":")[-1], p.get("lcsc", ""))
        rows.setdefault(k, []).append(p["ref"])
    with open(os.path.join(prod, "BOM.csv"), "w", newline="", encoding="utf-8-sig") as g:
        w = csv.writer(g)
        w.writerow(["Comment", "Designator", "Footprint", "LCSC Part #", "数量"])
        for (val, fp, lc), refs in sorted(rows.items(), key=lambda kv: kv[1][0]):
            w.writerow([val, ",".join(sorted(refs)), fp, lc, len(refs)])
    # 预览图
    for side, lay in [("front", "F.Cu,F.SilkS,F.Mask,Edge.Cuts"), ("back", "B.Cu,B.SilkS,B.Mask,Edge.Cuts")]:
        svg = f"/tmp/{name}_{side}.svg"
        args = ["kicad-cli", "pcb", "export", "svg", "--layers", lay, "--page-size-mode", "2",
                "--exclude-drawing-sheet", "-o", svg, pcb]
        if side == "back":
            args.insert(4, "--mirror")
        run(*args)
        run("rsvg-convert", "-z", "5", "-b", "white", svg, "-o", os.path.join(d, f"{name}_pcb_{side}.png"))
    print("done", prod)


if __name__ == "__main__":
    main(sys.argv[1])
