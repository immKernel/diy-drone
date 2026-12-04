"""drc.py —— 跑 KiCad 设计规则检查，按类别统计。用法：/usr/bin/python3 drc.py ../drone_fc/drone_fc.kicad_pcb"""
import sys, re, collections
import pcbnew

pcb = sys.argv[1]
b = pcbnew.LoadBoard(pcb)
pcbnew.ZONE_FILLER(b).Fill(b.Zones())
rpt = pcb.replace(".kicad_pcb", "_drc.rpt")
pcbnew.WriteDRCReport(b, rpt, pcbnew.EDA_UNITS_MILLIMETRES, True)
txt = open(rpt, encoding="utf-8").read()
cats = collections.Counter(re.findall(r"^\[(\w+)\]", txt, re.M))
print(rpt)
for k, v in cats.most_common():
    print(f"  {k:28s} {v}")
if "-v" in sys.argv:
    for blk in re.split(r"\n(?=\[)", txt):
        if not re.match(r"\[(silk|text|lib_footprint)", blk) and blk.startswith("["):
            print(blk[:400])
