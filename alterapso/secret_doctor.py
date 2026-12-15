#!/usr/bin/env python3
"""
Vita Altera「Secret Doctor」（https://alterapso.com/secret-doctor）爬虫。

这个页面没有单独的 JSON：全部数据写在页面自己的 JS 文件 assets/SecretDoctor-*.js 里。
本脚本：
  1. 从官网首页找到主 JS，再从主 JS 找到当前的 SecretDoctor-*.js（文件名每次发版会变）
  2. 原样保存这个 JS
  3. 取出里面的数据对象，按官网原来的字段名写成 secret_doctor.json，不改结构:
       classes    12 个职业（顺序很重要，见下面 who）
       android    每个职业是否 Android
       group      职业类型：1 Hunters / 2 Rangers / 3 Forces
       sections   分类名（下标对应 nodes 的 section）
       nodes      全部治疗（原样）：id, name, short, section, group, prices(各级 Photon Shards), who, text
       techniques 技能升级价格表
       rebirth    Rebirth（转生）规则
       paradigm   Paradigm Shift（转职）规则
       extra_nodes 网页运行时补进 Enhancements 的一项（Technique Booster），who 按网页同样规则算出
     who 是 12 位掩码：第 i 位为 1 表示 classes[i] 可以买。4095 = 全职业。

输出（默认放在本脚本旁边的 alterapso_data/secret-doctor/，与主爬虫同一个网站目录）:
  secret-doctor/SecretDoctor-xxxx.js   原样 JS
  secret-doctor/secret_doctor.json     提取出的数据

用法:
  python secret_doctor.py
  python secret_doctor.py -o D:\\www\\alterapso\\secret-doctor

只用 Python 标准库，Python 3.8+。失败时不改动已有文件，退出码 1。
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.request
from datetime import datetime, timezone

SITE = "https://alterapso.com"
UA = "Mozilla/5.0 (compatible; alterapso-secret-doctor/1.0)"
KEYS = ["classes", "android", "group", "sections", "nodes", "techniques", "rebirth", "paradigm"]


def log(*a):
    print(datetime.now().strftime("%H:%M:%S"), *a, flush=True)


def fetch(url, retries=3):
    last = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except Exception as e:
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"下载失败 {url}: {last}")


# ---------------------------------------------------------------- 读 JS 字面量
def match_bracket(src, start):
    """src[start] 是 '[' 或 '{'，返回到配对括号为止的文本（跳过字符串里的括号）。"""
    pairs = {"[": "]", "{": "}"}
    stack, i, q = [], start, None
    while i < len(src):
        c = src[i]
        if q:
            if c == "\\":
                i += 1
            elif c == q:
                q = None
        elif c in "\"'`":
            q = c
        elif c in pairs:
            stack.append(pairs[c])
        elif stack and c == stack[-1]:
            stack.pop()
            if not stack:
                return src[start:i + 1]
        i += 1
    raise ValueError("括号没有闭合")


def js_string(src, start):
    """src[start] 是引号，解码这个 JS 字符串字面量，返回 (值, 结束位置)。"""
    q, i, out = src[start], start + 1, []
    simple = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}
    while i < len(src):
        c = src[i]
        if c == "\\":
            n = src[i + 1]
            if n == "u":
                out.append(chr(int(src[i + 2:i + 6], 16)))
                i += 6
                continue
            if n == "x":
                out.append(chr(int(src[i + 2:i + 4], 16)))
                i += 4
                continue
            out.append(simple.get(n, n))
            i += 2
            continue
        if c == q:
            return "".join(out), i + 1
        out.append(c)
        i += 1
    raise ValueError("字符串没有闭合")


def js_literal_to_json(text):
    """把简单的 JS 对象/数组字面量（无引号键名、!0/!1）转成 JSON 再解析。"""
    out, i = [], 0
    while i < len(text):
        c = text[i]
        if c in "\"'":
            s, i = js_string(text, i)
            out.append(json.dumps(s, ensure_ascii=False))
            continue
        out.append(c)
        i += 1
    t = "".join(out)
    t = re.sub(r"!0\b", "true", t)
    t = re.sub(r"!1\b", "false", t)
    t = re.sub(r'([{,]\s*)([A-Za-z_$][\w$]*)\s*:', r'\1"\2":', t)
    return json.loads(t)


def var_value(js, name):
    m = re.search(r"(?<![\w$.])" + re.escape(name) + r"\s*=\s*", js)
    if not m:
        raise ValueError(f"找不到变量 {name}")
    i = m.end()
    if js.startswith("JSON.parse(", i):
        s, _ = js_string(js, i + len("JSON.parse("))
        return json.loads(s)
    if js[i] in "[{":
        return js_literal_to_json(match_bracket(js, i))
    raise ValueError(f"变量 {name} 不是可识别的字面量")


def extract(js):
    m = re.search(r"\{classes:[\w$]+(?:,[a-z]+:[\w$]+)+\}", js)
    if not m:
        raise ValueError("找不到 Secret Doctor 数据对象 {classes:..,nodes:..}")
    mapping = dict(p.split(":") for p in m.group(0)[1:-1].split(","))
    missing = [k for k in KEYS if k not in mapping]
    if missing:
        raise ValueError(f"数据对象缺少字段 {missing}，官网可能改了结构")
    data = {k: var_value(js, v) for k, v in mapping.items()}

    # 网页运行时补进 Enhancements 的 Technique Booster：who = 所有非 Android 职业
    extra = []
    em = re.search(r'\{id:"tech",name:"([^"]+)",short:"([^"]+)",section:([\w$]+),group:0', js)
    if em:
        sec = data["sections"].index("Enhancements") if "Enhancements" in data["sections"] else None
        who = sum(1 << i for i, a in enumerate(data["android"]) if not a)
        extra.append({"id": "tech", "name": em.group(1), "short": em.group(2), "section": sec, "group": 0, "who": who})
    data["extra_nodes"] = extra
    return data


# ---------------------------------------------------------------- 主流程
def main():
    ap = argparse.ArgumentParser(description="爬取 alterapso.com/secret-doctor 的数据")
    ap.add_argument("-o", "--out", help="输出目录，默认为本脚本旁边的 alterapso_data/secret-doctor")
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    outdir = os.path.abspath(a.out) if a.out else os.path.join(here, "alterapso_data", "secret-doctor")

    try:
        html = fetch(f"{SITE}/").decode("utf-8", "replace")
        mm = re.search(r'src="/?(assets/index-[\w-]+\.js)"', html)
        if not mm:
            raise RuntimeError("首页里找不到 assets/index-*.js")
        main_js = fetch(f"{SITE}/{mm.group(1)}").decode("utf-8", "replace")
        cm = re.search(r"assets/(SecretDoctor-[\w-]+\.js)", main_js)
        if not cm:
            raise RuntimeError("主 JS 里找不到 SecretDoctor-*.js，官网可能改了页面")
        name = cm.group(1)
        url = f"{SITE}/assets/{name}"
        raw = fetch(url)
        log(f"{name}  {len(raw):,} bytes")
        data = extract(raw.decode("utf-8"))
    except Exception as e:
        log("失败，已有文件未改动：", e)
        sys.exit(1)

    doc = {
        "source": url,
        "page": f"{SITE}/secret-doctor",
        "fetched_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": "字段与官网页面代码一致。who 是 12 位掩码：第 i 位为 1 表示 classes[i] 可以买，4095 = 全职业。"
                "prices 是各级价格（Photon Shards）。section 是 sections 的下标。",
        **data,
    }
    os.makedirs(outdir, exist_ok=True)
    for fn, content in ((name, raw), ("secret_doctor.json", json.dumps(doc, ensure_ascii=False, indent=1).encode("utf-8"))):
        p = os.path.join(outdir, fn)
        with open(p + ".part", "wb") as f:
            f.write(content)
        os.replace(p + ".part", p)
    by_sec = {}
    for n in data["nodes"]:
        s = data["sections"][n["section"]] if 0 <= n["section"] < len(data["sections"]) else n["section"]
        by_sec[s] = by_sec.get(s, 0) + 1
    log(f"secret_doctor.json：{len(data['nodes'])} 项治疗 " + ", ".join(f"{k} {v}" for k, v in by_sec.items()))
    log("输出目录", outdir)


if __name__ == "__main__":
    main()
