"""
kipcb.py —— 用 KiCad 的 Python 接口(pcbnew) 摆放元件，再用 Freerouting 自动布线

流程：parts.json（原理图生成时导出的元件和网络）
      -> 按 placement 摆放封装 -> 画板框/安装孔 -> 导出 .dsn
      -> Freerouting 自动布线 -> 导回 .ses -> 铺 GND 铜 -> 保存 .kicad_pcb
需要用 KiCad 自带的 python 运行：/usr/bin/python3
"""
import json
import os
import re
import subprocess
import pcbnew

FP_DIR = "/usr/share/kicad/footprints"
FREEROUTING = "/home/user/tools/freerouting.jar"
mm = pcbnew.FromMM


LOCAL_FP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "drone.pretty")


def load_fp(fpid):
    lib, name = fpid.split(":")
    path = LOCAL_FP if lib == "drone" else f"{FP_DIR}/{lib}.pretty"   # drone: 是本项目自带的封装（电机焊盘）
    fp = pcbnew.FootprintLoad(path, name)
    if fp is None:
        raise RuntimeError("找不到封装 " + fpid)
    fp.SetFPID(pcbnew.LIB_ID(lib, name))
    return fp


def build(parts_json, placement, outline, out_pcb, power_nets=(), title="", holes_net=None, keepouts=()):
    parts = json.load(open(parts_json))
    board = pcbnew.BOARD()
    ds = board.GetDesignSettings()
    ds.SetCopperLayerCount(2)
    ds.m_TrackMinWidth = mm(0.15)
    ds.m_MinClearance = mm(0.15)
    ds.m_ViasMinSize = mm(0.5)
    ds.m_MinThroughDrill = mm(0.3)          # 嘉立创 2 层板最小孔 0.3mm
    ds.m_CopperEdgeClearance = mm(0.3)
    ds.m_NetSettings.m_DefaultNetClass.SetClearance(mm(0.15))   # 嘉立创普通工艺最小 0.1mm，留余量
    tb = board.GetTitleBlock()
    tb.SetTitle(title)
    tb.SetRevision("1.0")
    tb.SetDate("2026-11-30")

    nets = {}

    def net(name):
        if name not in nets:
            n = pcbnew.NETINFO_ITEM(board, name)
            board.Add(n)
            nets[name] = n
        return nets[name]

    fps = {}
    for p in parts:
        ref = p["ref"]
        if ref not in placement:
            raise KeyError("没有给 " + ref + " 指定位置")
        x, y, rot, *side = placement[ref]
        fp = load_fp(p["footprint"])
        fp.SetReference(ref)
        fp.SetValue(p["value"])
        board.Add(fp)
        fp.SetPosition(pcbnew.VECTOR2I(mm(x), mm(y)))
        fp.SetOrientationDegrees(rot)
        if side and side[0] == "B":
            fp.Flip(fp.GetPosition(), False)
        # 参考号字体小一点
        fp.Reference().SetTextSize(pcbnew.VECTOR2I(mm(0.8), mm(0.8)))
        fp.Reference().SetTextThickness(mm(0.12))
        fp.Value().SetVisible(False)
        for pad in fp.Pads():
            num = pad.GetNumber()
            if num in p["pins"]:
                pad.SetNet(net(p["pins"][num]))
            elif num == "" or num.startswith("MP") or (p["footprint"].startswith("Connector_JST") and num == "MP"):
                # 机械固定焊盘：连 GND（更牢、更好焊）
                if p["footprint"].startswith(("Connector_USB", "Connector_JST", "Connector_Molex")) and num != "":
                    pad.SetNet(net("GND"))
            elif num == "S1":
                pad.SetNet(net("GND"))
        fps[ref] = fp

    # USB 外壳焊盘（S1 可能有多个）
    for ref, fp in fps.items():
        for pad in fp.Pads():
            if pad.GetNumber() == "S1":
                pad.SetNet(net("GND"))
            if pad.GetNumber() == "" and fp.GetFPIDAsString().startswith("Connector_USB"):
                pass

    # 板框
    x0, y0, x1, y1, r = outline
    def seg(a, b):
        s = pcbnew.PCB_SHAPE(board)
        s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(pcbnew.VECTOR2I(mm(a[0]), mm(a[1])))
        s.SetEnd(pcbnew.VECTOR2I(mm(b[0]), mm(b[1])))
        s.SetLayer(pcbnew.Edge_Cuts)
        s.SetWidth(mm(0.1))
        board.Add(s)
    def arc(c, start, angle):
        s = pcbnew.PCB_SHAPE(board)
        s.SetShape(pcbnew.SHAPE_T_ARC)
        s.SetCenter(pcbnew.VECTOR2I(mm(c[0]), mm(c[1])))
        s.SetStart(pcbnew.VECTOR2I(mm(start[0]), mm(start[1])))
        s.SetArcAngleAndEnd(pcbnew.EDA_ANGLE(angle, pcbnew.DEGREES_T), True)
        s.SetLayer(pcbnew.Edge_Cuts)
        s.SetWidth(mm(0.1))
        board.Add(s)
    seg((x0 + r, y0), (x1 - r, y0)); seg((x1, y0 + r), (x1, y1 - r))
    seg((x1 - r, y1), (x0 + r, y1)); seg((x0, y1 - r), (x0, y0 + r))
    arc((x1 - r, y0 + r), (x1 - r, y0), 90); arc((x1 - r, y1 - r), (x1, y1 - r), 90)
    arc((x0 + r, y1 - r), (x0 + r, y1), 90); arc((x0 + r, y0 + r), (x0, y0 + r), 90)

    # 禁止布线区（天线下方）
    for (kx0, ky0, kx1, ky1) in keepouts:
        z = pcbnew.ZONE(board)
        z.SetIsRuleArea(True)
        z.SetDoNotAllowTracks(True); z.SetDoNotAllowVias(True); z.SetDoNotAllowCopperPour(True)
        z.SetDoNotAllowPads(False); z.SetDoNotAllowFootprints(False)
        ls = pcbnew.LSET(); ls.AddLayer(pcbnew.F_Cu); ls.AddLayer(pcbnew.B_Cu)
        z.SetLayerSet(ls)
        o = z.Outline(); o.NewOutline()
        for px, py in [(kx0, ky0), (kx1, ky0), (kx1, ky1), (kx0, ky1)]:
            o.Append(mm(px), mm(py))
        board.Add(z)

    board.BuildConnectivity()
    pcbnew.SaveBoard(out_pcb, board)
    return board, fps


def overlaps(board, margin=0.0):
    """粗略检查元件外形（courtyard）有没有重叠"""
    boxes = []
    for fp in board.GetFootprints():
        side = fp.GetLayer()
        cy = fp.GetCourtyard(pcbnew.F_CrtYd if side == pcbnew.F_Cu else pcbnew.B_CrtYd)
        bb = cy.BBox() if cy.OutlineCount() else fp.GetBoundingBox(False, False)
        boxes.append((fp.GetReference(), side, bb))
    bad = []
    for i in range(len(boxes)):
        for j in range(i + 1, len(boxes)):
            a, b = boxes[i], boxes[j]
            if a[1] != b[1]:
                continue
            if a[2].Intersects(b[2]):
                bad.append((a[0], b[0]))
    return bad


def autoroute(pcb_path, classes, signal_width=0.2, clearance=0.18, passes=30):
    """
    classes: {"类名": (线宽mm, [网络...])}，例如 {"bat": (1.5, ["VBAT"]), "pwr": (0.6, ["+3V3", ...])}
    v1.0 的 bug：KiCad 导出的 .dsn 里过孔名没有引号，旧代码按带引号去匹配，导致电源线宽规则整段没生效，
    所有电源线都被布成了 0.2mm。现在按两种写法都匹配，并且布完会检查线宽。
    """
    board = pcbnew.LoadBoard(pcb_path)
    dsn = pcb_path.replace(".kicad_pcb", ".dsn")
    ses = pcb_path.replace(".kicad_pcb", ".ses")
    if os.path.exists(ses):
        os.remove(ses)
    pcbnew.ExportSpecctraDSN(board, dsn)
    txt = open(dsn).read()
    um = lambda v: int(round(v * 1000))
    txt = re.sub(r"\(rule\s*\(width [\d.]+\)\s*\(clearance [\d.]+\)", f"(rule (width {um(signal_width)}) (clearance {um(clearance)})", txt, count=1)
    all_power = [n for _, nets in classes.values() for n in nets]
    q = lambda n: f'"{n}"' if re.search(r"[^\w]", n) else n

    def strip(m):
        body = m.group(0)
        for n in all_power:
            for form in {q(n), n}:
                body = re.sub(r"(?<=\s)" + re.escape(form) + r"(?=[\s)])", "", body)
        return body
    txt = re.sub(r"\(class kicad_default[\s\S]*?\(circuit", strip, txt, count=1)
    # 电源过孔 0.8/0.4mm（板子上过孔不小于嘉立创 2 层板 0.3mm 孔的要求）
    m = re.search(r'\(padstack "?(Via\[0-1\]_\d+:\d+_um)"?', txt)
    if not m:
        raise RuntimeError("DSN 里找不到过孔定义")
    pad = """(padstack "Via[0-1]_800:400_um"
      (shape (circle F.Cu 800 0 0))
      (shape (circle B.Cu 800 0 0))
      (attach off)
    )
    """
    txt = txt[:m.start()] + pad + txt[m.start():]
    txt = re.sub(r'\(via ("?Via\[0-1\]_\d+:\d+_um"?)\)', r'(via \1 "Via[0-1]_800:400_um")', txt, count=1)
    cls = ""
    for name, (w, nets) in classes.items():
        cls += f"""(class {name} {" ".join(q(n) for n in nets)}
      (circuit (use_via "Via[0-1]_800:400_um"))
      (rule (width {um(w)}) (clearance {um(max(clearance, 0.2) if w >= 0.6 else clearance)}))
    )
    """
    # 新类必须放在 (network ...) 里面：插在 network 的右括号前面
    m2 = re.search(r"\)\s*\(wiring", txt)
    txt = txt[:m2.start()] + cls + txt[m2.start():]
    txt = "".join(c if ord(c) < 128 else "_" for c in txt)   # Freerouting 不认中文
    open(dsn, "w").write(txt)
    r = subprocess.run(["timeout", "1500", "xvfb-run", "-a", "java", "-jar", FREEROUTING, "-de", dsn, "-do", ses, "-mp", str(passes), "-oit", "2", "-da"],
                       capture_output=True, text=True, timeout=1800, cwd="/tmp")
    if not os.path.exists(ses):
        print(r.stdout[-3000:], r.stderr[-3000:])
        raise RuntimeError("Freerouting 失败")
    import_ses(board, ses)
    # 检查：每个电源网络的实际线宽
    want = {n: w for w, nets in classes.values() for n in nets}
    got = {}
    for t in board.GetTracks():
        n = t.GetNetname()
        if n in want and t.GetClass() != "PCB_VIA":
            got.setdefault(n, set()).add(round(pcbnew.ToMM(t.GetWidth()), 2))
    for n, w in want.items():
        print(f"  线宽检查 {n:8s} 期望 {w}mm 实际 {sorted(got.get(n, []))}")
    return board


def fix_small_drills(board, min_drill=0.3, min_pad=0.5):
    """嘉立创 2 层板最小孔 0.3mm：ESP32 模块封装散热焊盘里自带的 0.2mm 孔放大到 0.3mm"""
    n = 0
    for fp in board.GetFootprints():
        for p in fp.Pads():
            d = p.GetDrillSize()
            if 0 < d.x < mm(min_drill):
                p.SetDrillSize(pcbnew.VECTOR2I(mm(min_drill), mm(min_drill)))
                sz = p.GetSize()
                if sz.x < mm(min_pad):
                    p.SetSize(pcbnew.VECTOR2I(mm(min_pad), mm(min_pad)))
                n += 1
    print(f"放大小孔 {n} 个 -> {min_drill}mm")


def import_ses(board, ses):
    """把 Freerouting 的 .ses 结果（走线 + 过孔）导回 KiCad（pcbnew 的导入函数只能在图形界面里用）"""
    from kisch import parse, find
    t = parse(open(ses).read())
    routes = find(t, "routes")[0]
    res = find(routes, "resolution")[0]
    scale = {"um": 1e-3, "mil": 0.0254, "mm": 1.0}[res[1]] / float(res[2])   # -> mm
    netout = find(routes, "network_out")
    n_tr = n_via = 0
    for netnode in (find(netout[0], "net") if netout else []):
        net = board.FindNet(str(netnode[1]))
        for w in find(netnode, "wire"):
            path = find(w, "path")[0]
            layer = board.GetLayerID(str(path[1]))
            width = float(path[2]) * scale
            pts = [float(v) * scale for v in path[3:]]
            xy = [(pts[i], -pts[i + 1]) for i in range(0, len(pts), 2)]
            for a, b in zip(xy, xy[1:]):
                tr = pcbnew.PCB_TRACK(board)
                tr.SetStart(pcbnew.VECTOR2I(mm(a[0]), mm(a[1])))
                tr.SetEnd(pcbnew.VECTOR2I(mm(b[0]), mm(b[1])))
                tr.SetWidth(mm(width))
                tr.SetLayer(layer)
                tr.SetNet(net)
                board.Add(tr)
                n_tr += 1
        for v in find(netnode, "via"):
            m = re.search(r"_(\d+):(\d+)_um", str(v[1]))
            dia, drill = (int(m.group(1)) / 1000, int(m.group(2)) / 1000) if m else (0.6, 0.3)
            via = pcbnew.PCB_VIA(board)
            via.SetPosition(pcbnew.VECTOR2I(mm(float(v[2]) * scale), mm(-float(v[3]) * scale)))
            via.SetWidth(mm(dia))
            via.SetDrill(mm(drill))
            via.SetNet(net)
            board.Add(via)
            n_via += 1
    print(f"导入走线 {n_tr} 段，过孔 {n_via} 个")


def add_gnd_pour(board, outline, gnd="GND", clearance=0.25, full=False):
    x0, y0, x1, y1, r = outline
    for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
        z = pcbnew.ZONE(board)
        z.SetLayer(layer)
        z.SetNet(board.FindNet(gnd))
        z.SetLocalClearance(mm(clearance))
        z.SetMinThickness(mm(0.2))
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)   # 孤立的小块铜直接删掉
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_FULL if full else pcbnew.ZONE_CONNECTION_THERMAL)
        z.SetThermalReliefGap(mm(0.3))
        z.SetThermalReliefSpokeWidth(mm(0.35))
        o = z.Outline(); o.NewOutline()
        for px, py in [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]:
            o.Append(mm(px), mm(py))
        board.Add(z)
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())


def stitch_vias(board, outline, pitch=5.0, gnd="GND", avoid=()):
    """在空地上打一些 GND 过孔，把上下两层地连起来"""
    x0, y0, x1, y1, r = outline
    net = board.FindNet(gnd)
    added = 0
    y = y0 + 2.5
    while y < y1 - 2:
        x = x0 + 2.5
        while x < x1 - 2:
            if any(ax0 <= x <= ax1 and ay0 <= y <= ay1 for ax0, ay0, ax1, ay1 in avoid):
                x += pitch
                continue
            pos = pcbnew.VECTOR2I(mm(x), mm(y))
            ok = True
            for t in board.GetTracks():
                if t.HitTest(pos, mm(0.7)):
                    ok = False
                    break
            if ok:
                # 离任何焊盘至少 0.75mm（不再用整个封装的外框判断，ESP32 模块的外框太大会把上半块板全挡掉）
                for fp in board.GetFootprints():
                    if not fp.GetBoundingBox(False, False).Contains(pos):
                        continue
                    for pad in fp.Pads():
                        if pad.HitTest(pos, mm(0.75)):
                            ok = False
                            break
                    if not ok:
                        break
            if ok and not any(z.GetIsRuleArea() and z.Outline().Contains(pos) for z in board.Zones()):
                pass
            elif ok:
                ok = False
            if ok:
                v = pcbnew.PCB_VIA(board)
                v.SetPosition(pos)
                v.SetDrill(mm(0.3))
                v.SetWidth(mm(0.6))
                v.SetNet(net)
                board.Add(v)
                added += 1
            x += pitch
        y += pitch
    return added


def report_unrouted(board):
    board.BuildConnectivity()
    conn = board.GetConnectivity()
    return conn.GetUnconnectedCount(True) if hasattr(conn, "GetUnconnectedCount") else None


# ---------------------------------------------------------------------------
# 布线后的加强：自动布线器只会用一种线宽、一个过孔，这里补两件事
def _collides(board, net, layer, shape, clearance):
    """shape 在 layer 上是否碰到别的网络的铜（走线/过孔/焊盘）"""
    bb = shape.BBox()
    bb.Inflate(mm(clearance + 2))
    for t in board.GetTracks():
        if t.GetNetCode() == net or not t.IsOnLayer(layer):
            continue
        if not bb.Intersects(t.GetBoundingBox()):
            continue
        if t.GetEffectiveShape(layer).Collide(shape, mm(clearance)):
            return True
    for fp in board.GetFootprints():
        if not bb.Intersects(fp.GetBoundingBox(False, False)):
            continue
        for p in fp.Pads():
            if p.GetNetCode() == net or not p.IsOnLayer(layer):
                continue
            if p.GetEffectiveShape(layer).Collide(shape, mm(clearance)):
                return True
            if p.GetDrillSize().x > 0 and p.GetEffectiveHoleShape().Collide(shape, mm(clearance)):
                return True
    for d in board.GetDrawings():          # 板框
        if d.GetLayer() == pcbnew.Edge_Cuts and d.GetEffectiveShape().Collide(shape, mm(0.3)):
            return True
    zones = list(board.Zones())            # 天线禁布区 + 封装自带的禁布区（例如 MPU6050 芯片底下不许走线）
    for fp in board.GetFootprints():
        zones += list(fp.Zones())
    for z in zones:
        if z.GetIsRuleArea() and z.IsOnLayer(layer) and bb.Intersects(z.GetBoundingBox()):
            poly = z.Outline()
            sb = shape.BBox()
            for pt in (sb.Centre(), sb.GetOrigin(), sb.GetEnd(),
                       pcbnew.VECTOR2I(sb.GetLeft(), sb.GetBottom()), pcbnew.VECTOR2I(sb.GetRight(), sb.GetTop())):
                if poly.Contains(pt):
                    return True
    return False


def widen(board, nets, width, clearance=0.2, keep_away=()):
    """把这些网络的走线尽量加宽到 width；会碰到别的网络的那一段保持原样。
    keep_away: [(x, y, 半径mm)]，这些区域里的线不动（比如 MPU6050 周围，细间距焊盘靠铺铜连接）"""
    n_ok = n_skip = 0
    for t in list(board.GetTracks()):
        if t.GetClass() == "PCB_VIA" or t.GetNetname() not in nets or t.GetWidth() >= mm(width):
            continue
        mid = (t.GetStart() + t.GetEnd()) / 2 if hasattr(t.GetStart(), "__add__") else t.GetStart()
        if any(((pcbnew.ToMM(t.GetStart().x) - x) ** 2 + (pcbnew.ToMM(t.GetStart().y) - y) ** 2) ** 0.5 < r or
               ((pcbnew.ToMM(t.GetEnd().x) - x) ** 2 + (pcbnew.ToMM(t.GetEnd().y) - y) ** 2) ** 0.5 < r for x, y, r in keep_away):
            continue
        old = t.GetWidth()
        t.SetWidth(mm(width))
        if _collides(board, t.GetNetCode(), t.GetLayer(), t.GetEffectiveShape(t.GetLayer()), clearance):
            t.SetWidth(old)
            n_skip += 1
        else:
            n_ok += 1
    print(f"加宽 {sorted(nets)} -> {width}mm：{n_ok} 段成功，{n_skip} 段旁边太挤保持原宽")


def reinforce_vias(board, nets, clearance=0.2):
    """大电流网络上的每个过孔旁边再并联最多 3 个过孔（一个 0.4mm 孔只能稳定过 1~1.5A）"""
    added = 0
    for v in [t for t in board.GetTracks() if t.GetClass() == "PCB_VIA" and t.GetNetname() in nets]:
        c = v.GetPosition()
        w = max(t.GetWidth() for t in board.GetTracks() if t.GetNetCode() == v.GetNetCode() and t.GetClass() != "PCB_VIA")
        n = 0
        for dx, dy in [(1.0, 0), (-1.0, 0), (0, 1.0), (0, -1.0), (0.75, 0.75), (-0.75, 0.75), (0.75, -0.75), (-0.75, -0.75)]:
            if n >= 3:
                break
            pos = pcbnew.VECTOR2I(c.x + mm(dx), c.y + mm(dy))
            nv = pcbnew.PCB_VIA(board)
            nv.SetPosition(pos); nv.SetWidth(mm(0.8)); nv.SetDrill(mm(0.4)); nv.SetNetCode(v.GetNetCode())
            segs = []
            for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
                s = pcbnew.PCB_TRACK(board)
                s.SetStart(c); s.SetEnd(pos); s.SetWidth(min(w, mm(0.8))); s.SetLayer(layer); s.SetNetCode(v.GetNetCode())
                segs.append(s)
            bad = any(_collides(board, v.GetNetCode(), L, nv.GetEffectiveShape(L), clearance) for L in (pcbnew.F_Cu, pcbnew.B_Cu)) or \
                any(_collides(board, v.GetNetCode(), s.GetLayer(), s.GetEffectiveShape(s.GetLayer()), clearance) for s in segs)
            # 新过孔也不能和已有过孔重叠
            bad = bad or any(t.GetClass() == "PCB_VIA" and (t.GetPosition() - pos).EuclideanNorm() < mm(0.9)
                             for t in board.GetTracks())
            if bad:
                continue
            board.Add(nv)
            for s in segs:
                board.Add(s)
            n += 1
            added += 1
    print(f"大电流过孔并联：新增 {added} 个")


def stub_via(board, ref, padnum, clearance=0.18, width=0.25):
    """从某个焊盘拉一小段线 + 过孔到背面地铜（自动布线漏掉、只靠一小块铜皮连着的地焊盘用）"""
    fp = board.FindFootprintByReference(ref)
    pad = [p for p in fp.Pads() if p.GetNumber() == padnum][0]
    c = pad.GetPosition()
    for L in (1.0, 1.3, 1.6, 2.0):
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            end = pcbnew.VECTOR2I(c.x + int(mm(L) * dx), c.y + int(mm(L) * dy))
            v = pcbnew.PCB_VIA(board); v.SetPosition(end); v.SetWidth(mm(0.6)); v.SetDrill(mm(0.3)); v.SetNetCode(pad.GetNetCode())
            t = pcbnew.PCB_TRACK(board); t.SetStart(c); t.SetEnd(end); t.SetWidth(mm(width)); t.SetLayer(pcbnew.F_Cu); t.SetNetCode(pad.GetNetCode())
            if _collides(board, pad.GetNetCode(), pcbnew.F_Cu, t.GetEffectiveShape(pcbnew.F_Cu), clearance):
                continue
            if any(_collides(board, pad.GetNetCode(), Ly, v.GetEffectiveShape(Ly), clearance) for Ly in (pcbnew.F_Cu, pcbnew.B_Cu)):
                continue
            board.Add(t); board.Add(v)
            print(f"{ref}.{padnum} 加过孔 @({pcbnew.ToMM(end.x):.2f},{pcbnew.ToMM(end.y):.2f})")
            return True
    print(f"{ref}.{padnum} 找不到地方打过孔")
    return False


def silk(board, items, layer=pcbnew.F_SilkS):
    """加丝印文字：items = [(文字, x, y, 字高mm, 角度)]"""
    for txt, x, y, h, rot in items:
        t = pcbnew.PCB_TEXT(board)
        t.SetText(txt)
        t.SetPosition(pcbnew.VECTOR2I(mm(x), mm(y)))
        t.SetLayer(layer)
        t.SetTextSize(pcbnew.VECTOR2I(mm(h), mm(h)))
        t.SetTextThickness(mm(h * 0.15))
        t.SetTextAngleDegrees(rot)
        if layer == pcbnew.B_SilkS:
            t.SetMirrored(True)
        board.Add(t)
