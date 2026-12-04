"""check_netlist.py —— 用 KiCad 导出的网表反查：原理图里的连线是否和设计意图（parts.json）完全一致"""
import sys, json, subprocess
import kisch

def check(sch, parts_json):
    subprocess.run(["kicad-cli", "sch", "export", "netlist", "-o", "/tmp/_chk.net", sch], check=True,
                   capture_output=True)
    t = kisch.parse(open("/tmp/_chk.net").read())
    got = {}
    for n in kisch.find(kisch.find(t, "nets")[0], "net"):
        name = str(kisch.find(n, "name")[0][1]).lstrip("/")
        got[name] = {(str(kisch.find(x, "ref")[0][1]), str(kisch.find(x, "pin")[0][1])) for x in kisch.find(n, "node")}
    want = {}
    for p in json.load(open(parts_json)):
        for pin, net in p["pins"].items():
            want.setdefault(net, set()).add((p["ref"], pin))
    bad = 0
    for net, nodes in want.items():
        key = "+BATT" if net == "VBAT" else net
        g = got.get(key, set())
        if nodes != g:
            bad += 1
            print("不一致:", net, "缺少", sorted(nodes - g)[:6], "多出", sorted(g - nodes)[:6])
    extra = [k for k in got if (k.replace("+BATT", "VBAT")) not in want]
    print(f"期望网络 {len(want)} 个，实际 {len(got)} 个，不一致 {bad} 个，额外网络 {extra[:10]}")
    return bad == 0

if __name__ == "__main__":
    ok = check(sys.argv[1], sys.argv[2])
    sys.exit(0 if ok else 1)
