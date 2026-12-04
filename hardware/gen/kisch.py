"""
kisch.py —— 用 Python 生成 KiCad 7 原理图（.kicad_sch）的小工具

为什么用代码画原理图？
  * 每个元件、每根网络都写在 Python 里，一目了然，改起来方便（改一行重新生成）
  * 生成的 .kicad_sch 用 KiCad 打开后和手画的一样，可以继续手动美化/修改

画法：每个引脚引出一小段导线，末端放“网络标签”。名字相同的标签在电气上是连通的。
这种“标签式”原理图在开源硬件里很常见，好处是不会出现密密麻麻的交叉连线。
"""
import math
import re
import uuid as _uuid

KICAD_SYM_DIR = "/usr/share/kicad/symbols"


# ----------------------------------------------------------------------------
# S 表达式解析 / 输出
# ----------------------------------------------------------------------------
class Q(str):
    """带引号的字符串"""


def parse(text):
    tokens = re.findall(r'\(|\)|"(?:\\.|[^"\\])*"|[^\s()"]+', text)
    stack = [[]]
    for t in tokens:
        if t == "(":
            stack.append([])
        elif t == ")":
            x = stack.pop()
            stack[-1].append(x)
        elif t.startswith('"'):
            stack[-1].append(Q(t[1:-1].replace('\\"', '"').replace("\\\\", "\\")))
        else:
            stack[-1].append(t)
    return stack[0][0]


def dump(x, indent=0):
    if isinstance(x, list):
        if all(not isinstance(i, list) for i in x):
            return "(" + " ".join(dump(i) for i in x) + ")"
        out = "("
        for k, i in enumerate(x):
            if isinstance(i, list):
                out += "\n" + "  " * (indent + 1) + dump(i, indent + 1)
            else:
                out += ("" if k == 0 else " ") + dump(i)
        return out + ")"
    if isinstance(x, Q):
        return '"' + x.replace("\\", "\\\\").replace('"', '\\"') + '"'
    if isinstance(x, float):
        return f"{x:.4f}".rstrip("0").rstrip(".")
    return str(x)


def uid():
    return Q(str(_uuid.uuid4()))


def find(node, key):
    return [c for c in node if isinstance(c, list) and c and c[0] == key]


# ----------------------------------------------------------------------------
# 元件库读取（支持 extends 继承）
# ----------------------------------------------------------------------------
_lib_cache = {}


def _lib(libname):
    if libname not in _lib_cache:
        tree = parse(open(f"{KICAD_SYM_DIR}/{libname}.kicad_sym", encoding="utf-8").read())
        _lib_cache[libname] = {c[1]: c for c in find(tree, "symbol")}
    return _lib_cache[libname]


def _rename_units(sym, old, new):
    for c in sym:
        if isinstance(c, list) and c and c[0] == "symbol" and isinstance(c[1], str):
            c[1] = Q(c[1].replace(old, new, 1))


def load_symbol(lib_id):
    """返回扁平化（已展开 extends）的符号定义，名字为 Lib:Name"""
    import copy
    libname, name = lib_id.split(":")
    lib = _lib(libname)
    sym = copy.deepcopy(lib[name])
    ext = find(sym, "extends")
    if ext:
        parent = copy.deepcopy(load_symbol(f"{libname}:{ext[0][1]}"))
        pname = ext[0][1]
        # 子符号的属性覆盖父符号
        child_props = {p[1]: p for p in find(sym, "property")}
        newsym = [parent[0], Q(name)]
        for c in parent[2:]:
            if isinstance(c, list) and c[0] == "property" and c[1] in child_props:
                newsym.append(child_props.pop(c[1]))
            else:
                newsym.append(c)
        for p in child_props.values():
            newsym.append(p)
        _rename_units(newsym, pname, name)
        sym = newsym
    sym = list(sym)
    sym[1] = Q(name)
    return sym


def lib_symbol_for_sch(lib_id):
    sym = load_symbol(lib_id)
    sym = list(sym)
    sym[1] = Q(lib_id)
    return sym


def symbol_pins(sym):
    """列出所有引脚：(number, name, x, y, angle, unit)"""
    pins = []
    for sub in find(sym, "symbol"):
        m = re.match(r".*_(\d+)_(\d+)$", sub[1])
        unit = int(m.group(1)) if m else 0
        for p in find(sub, "pin"):
            at = find(p, "at")[0]
            name = find(p, "name")[0][1]
            num = find(p, "number")[0][1]
            hidden = "hide" in p
            pins.append(dict(num=str(num), name=str(name), x=float(at[1]), y=float(at[2]),
                             angle=float(at[3]), unit=unit, hidden=hidden, etype=p[1]))
    return pins


def symbol_prop(sym, key):
    for p in find(sym, "property"):
        if p[1] == key:
            return str(p[2])
    return ""


# ----------------------------------------------------------------------------
# 原理图
# ----------------------------------------------------------------------------
def _font(size=1.27, bold=False):
    f = ["font", ["size", size, size]]
    if bold:
        f.append("bold")
    return f


class Schematic:
    def __init__(self, title, project, paper="A3", rev="1.0", company="", comments=()):
        self.title, self.project, self.paper = title, project, paper
        self.rev, self.company, self.comments = rev, company, comments
        self.root_uuid = uid()
        self.items = []
        self.lib_syms = {}
        self.parts = []          # (ref, lib_id, value, footprint, pin->net)
        self.pwr_count = 0
        self.nets = {}           # net -> [(ref, pin)]

    # --------------------------------------------------------------
    def _ensure_lib(self, lib_id):
        if lib_id not in self.lib_syms:
            self.lib_syms[lib_id] = lib_symbol_for_sch(lib_id)
        return self.lib_syms[lib_id]

    def _place_symbol(self, lib_id, ref, value, x, y, rot=0, footprint=None, unit=1, hide_ref=False,
                      extra_props=None, in_bom=True):
        sym = self._ensure_lib(lib_id)
        if footprint is None:
            footprint = symbol_prop(sym, "Footprint")
        props = []
        # 参考号和数值放在元件旁边
        pins = symbol_pins(sym)
        xs = [p["x"] for p in pins] or [0]
        ys = [p["y"] for p in pins] or [0]
        top = max(ys) if pins else 2
        is_power = ref.startswith("#")
        ref_at = [x + (2.54 if not is_power else 0), y - (top + 1.5 if not is_power else 0) if rot in (0, 180) else y - 1.27, 0]
        val_at = [x + (2.54 if not is_power else 0), y - (top + 1.5 if not is_power else 0) + 2.0 if rot in (0, 180) else y + 1.27, 0]
        if is_power:
            val_at = [x, y + (3.2 if "GND" in value else -3.6), 0]
        if rot in (90, 270) and not is_power:
            ref_at = [x, y - 3.2, 0]
            val_at = [x, y + 3.2, 0]
        props.append(["property", Q("Reference"), Q(ref), ["at", *ref_at],
                      ["effects", _font()] + (["hide"] if hide_ref or is_power else [])])
        props.append(["property", Q("Value"), Q(value), ["at", *val_at], ["effects", _font()]])
        props.append(["property", Q("Footprint"), Q(footprint), ["at", x, y, 0], ["effects", _font(), "hide"]])
        props.append(["property", Q("Datasheet"), Q(symbol_prop(sym, "Datasheet")), ["at", x, y, 0],
                      ["effects", _font(), "hide"]])
        for k, v in (extra_props or {}).items():
            props.append(["property", Q(k), Q(v), ["at", x, y, 0], ["effects", _font(), "hide"]])
        pin_entries = [["pin", Q(p["num"]), ["uuid", uid()]] for p in pins if p["unit"] in (0, unit)]
        node = ["symbol", ["lib_id", Q(lib_id)], ["at", x, y, rot], ["unit", unit],
                ["in_bom", "yes" if in_bom else "no"], ["on_board", "yes"], ["dnp", "no"], ["uuid", uid()],
                *props, *pin_entries,
                ["instances", ["project", Q(self.project),
                               ["path", Q("/" + self.root_uuid), ["reference", Q(ref)], ["unit", unit]]]]]
        self.items.append(node)
        return sym, pins

    @staticmethod
    def _pin_abs(x, y, rot, p):
        r = math.radians(rot)
        px = p["x"] * math.cos(r) - p["y"] * math.sin(r)
        py = p["x"] * math.sin(r) + p["y"] * math.cos(r)
        out = (p["angle"] + 180 + rot) % 360
        return x + px, y - py, out

    def wire(self, x1, y1, x2, y2):
        self.items.append(["wire", ["pts", ["xy", round(x1, 3), round(y1, 3)], ["xy", round(x2, 3), round(y2, 3)]],
                           ["stroke", ["width", 0], ["type", "default"]], ["uuid", uid()]])

    def label(self, net, x, y, angle):
        just = {0: ["justify", "left", "bottom"], 90: ["justify", "left", "bottom"],
                180: ["justify", "right", "bottom"], 270: ["justify", "right", "bottom"]}[angle]
        self.items.append(["label", Q(net), ["at", round(x, 3), round(y, 3), angle], ["fields_autoplaced"],
                           ["effects", _font(), just], ["uuid", uid()]])

    def power(self, net, x, y, angle):
        """电源符号（GND、+3V3、VBUS 等）"""
        self.pwr_count += 1
        lib = {"GND": "power:GND", "+3V3": "power:+3V3", "VBUS": "power:VBUS", "VBAT": "power:+BATT"}[net]
        # GND 符号朝下，其它朝上：根据引出方向旋转，让符号朝外
        if net == "GND":
            rot = {270: 0, 90: 180, 0: 90, 180: 270}[angle]
        else:
            rot = {90: 0, 270: 180, 0: 270, 180: 90}[angle]
        self._place_symbol(lib, f"#PWR{self.pwr_count:03d}", "+BATT" if net == "VBAT" else net, x, y, rot,
                           footprint="", in_bom=False)

    def no_connect(self, x, y):
        self.items.append(["no_connect", ["at", round(x, 3), round(y, 3)], ["uuid", uid()]])

    def text(self, s, x, y, size=2.0, bold=True):
        self.items.append(["text", Q(s), ["at", x, y, 0], ["effects", _font(size, bold), ["justify", "left", "bottom"]],
                           ["uuid", uid()]])

    def box(self, x1, y1, x2, y2):
        self.items.append(["rectangle", ["start", x1, y1], ["end", x2, y2],
                           ["stroke", ["width", 0.2], ["type", "dash"]], ["fill", ["type", "none"]], ["uuid", uid()]])

    # --------------------------------------------------------------
    def part(self, lib_id, ref, value, x, y, nets, rot=0, footprint=None, stub=2.54, lcsc=None, unit=1):
        """
        放一个元件。nets: {引脚号或引脚名: 网络名}；没写的引脚自动打“不连接”叉
        网络名 GND / +3V3 / VBUS / VBAT 会画成电源符号
        """
        extra = {"LCSC": lcsc} if lcsc else None
        sym, pins = self._place_symbol(lib_id, ref, value, x, y, rot, footprint, unit, extra_props=extra)
        pins = [p for p in pins if p["unit"] in (0, unit)]
        used = set()
        by_pos = {}
        pinmap = {}
        for p in pins:
            net = nets.get(p["num"], nets.get(p["name"]))
            ax, ay, out = self._pin_abs(x, y, rot, p)
            key = (round(ax, 2), round(ay, 2))
            if net is not None:
                used.add(p["num"]); used.add(p["name"])
                pinmap[p["num"]] = net
                self.nets.setdefault(net, []).append((ref, p["num"]))
            if key in by_pos:                       # 堆叠引脚（同一位置的多个引脚）只画一次
                continue
            by_pos[key] = True
            if net is None:
                if p["etype"] in ("power_in", "power_out") and p["hidden"]:
                    continue
                self.no_connect(ax, ay)
                continue
            dx = math.cos(math.radians(out)) * stub
            dy = -math.sin(math.radians(out)) * stub
            ex, ey = ax + dx, ay + dy
            self.wire(ax, ay, ex, ey)
            if net in ("GND", "+3V3", "VBUS", "VBAT"):
                self.power(net, ex, ey, int(out))
            else:
                self.label(net, ex, ey, int(out))
        missing = set(nets) - used
        if missing:
            raise ValueError(f"{ref}: 找不到引脚 {missing}")
        fp = footprint if footprint is not None else symbol_prop(sym, "Footprint")
        self.parts.append(dict(ref=ref, lib_id=lib_id, value=value, footprint=fp, pins=pinmap, lcsc=lcsc or ""))

    # --------------------------------------------------------------
    def save(self, path):
        tb = ["title_block", ["title", Q(self.title)], ["date", Q("2026-11-30")], ["rev", Q(self.rev)],
              ["company", Q(self.company)]]
        for i, c in enumerate(self.comments, 1):
            tb.append(["comment", i, Q(c)])
        doc = ["kicad_sch", ["version", 20230121], ["generator", "eeschema"], ["uuid", self.root_uuid],
               ["paper", Q(self.paper)], tb, ["lib_symbols", *self.lib_syms.values()], *self.items,
               ["sheet_instances", ["path", Q("/"), ["page", Q("1")]]]]
        with open(path, "w", encoding="utf-8") as f:
            f.write(dump(doc) + "\n")
        print("wrote", path, len(self.parts), "parts")

    def bom(self):
        """合并相同 数值+封装 的元件"""
        rows = {}
        for p in self.parts:
            k = (p["value"], p["footprint"], p["lcsc"])
            rows.setdefault(k, []).append(p["ref"])
        return [(v, fp, lc, refs) for (v, fp, lc), refs in sorted(rows.items(), key=lambda r: r[1][0])]
