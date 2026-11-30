#!/usr/bin/env python3
"""
Vita Altera「Today's boosts」计算（每日加成）。

官网没有这部分的 JSON：首页是在浏览器里按当前时间算出来的。
这里把官网前端（assets/index-*.js 里的 Eg / pg / gg / Wr / nv 等函数）原样移植成 Python，
结果与官网逐日一致。每天 UTC 16:00（北京时间 0:00，日本时间 1:00）切换。

  python boosts.py               # 打印今天的加成
  python boosts.py --days 7      # 今天起 7 天，输出 JSON
"""
import argparse
import json
import time
from datetime import datetime, timezone

DAY = 86400
OFFSET = 8 * 3600            # 官网 Ev：日期边界 = UTC 16:00
M32 = 0xFFFFFFFF
M64 = (1 << 64) - 1
EPISODES = [1, 2, 4]
SECTION_IDS = ["Viridia", "Greenill", "Skyly", "Bluefull", "Purplenum",
               "Pinkal", "Redria", "Oran", "Yellowboze", "Whitill"]
FORTUNE_START = 20768        # 官网 ef：Photon Fortune 从这一天开始依次推算

QUESTS = {
    401: "1-1 Planet Ragol", 402: "1-2 Torrential Woods", 403: "1-3 Subterranean Den",
    404: "2-1 Infernal Cavern", 405: "2-2 Deep Within", 406: "2-3 The Mutation",
    407: "2-4 Waterway Shadow", 408: "3-1 The Facility", 409: "3-2 Machines Attack",
    410: "3-3 Central Control", 411: "4-1 The Lost Ruins", 412: "4-2 Buried Relics",
    413: "4-3 Hero & Daughter", 414: "4-4 The Tomb Stirs", 415: "4-5 Dark Inheritance",
    451: "5-1 Test/VR Temple 1", 452: "5-2 Test/VR Temple 2", 453: "5-3 Test/VR Temple 3",
    454: "5-4 Test/VR Temple 4", 455: "5-5 Test/VR Temple 5", 456: "6-1 Test/Spaceship 1",
    457: "6-2 Test/Spaceship 2", 458: "6-3 Test/Spaceship 3", 459: "6-4 Test/Spaceship 4",
    460: "6-5 Test/Spaceship 5", 461: "7-1 From the Past", 462: "7-2 Seeking Clues",
    463: "7-3 Silent Beach", 464: "7-4 Central Control", 465: "7-5 Isle of Mutants",
    466: "8-1 Below the Waves", 467: "8-2 Desire's End", 468: "8-3 Purple Lamplight",
    701: "9-1 Missing Research", 702: "9-2 Data Retrieval", 703: "9-3 Reality & Truth",
    704: "9-4 Pursuit", 705: "9-5 The Chosen (1/2)", 706: "9-6 The Chosen (2/2)",
    707: "9-7 Sacred Ground", 708: "9-8 The Final Cycle",
}
STATS = {
    "episode": ["EXP +75%", "DAR +50%", "Rare drops +25%", "Rare enemies +50%"],
    "government": ["EXP +200%", "DAR +50%", "Rare drops +50%", "Rare enemies +100%"],
    "fortune": ["Rare drops +10%", "Better casino luck"],
}


def day_index(ts):
    return (ts + OFFSET) // DAY


def resets_at(ts):
    return (day_index(ts) + 1) * DAY - OFFSET


def _wr(s):  # 32 位整数哈希（官网 Wr）
    s &= M32
    s ^= s >> 16
    s = (s * 2146121005) & M32
    s ^= s >> 15
    s = (s * 2221713035) & M32
    return (s ^ (s >> 16)) & M32


def _nv(s):  # splitmix64（官网 nv）
    s = (s + 0x9E3779B97F4A7C15) & M64
    s = ((s ^ (s >> 30)) * 0xBF58476D1CE4E5B9) & M64
    s = ((s ^ (s >> 27)) * 0x94D049BB133111EB) & M64
    return s ^ (s >> 31)


def _shuffle(day):  # 官网 gg：按日期洗 10 个 Section ID
    order = list(range(len(SECTION_IDS)))
    m = _nv(0x50484F544F4E4654 ^ day)
    for f in range(len(order) - 1):
        m = _nv(m)
        h = f + m % (len(order) - f)
        order[f], order[h] = order[h], order[f]
    return order


def _fortune(day):  # 官网 pg：前一天出现过的 ID 当天不会再出现
    pick = lambda d, prev: [x for x in _shuffle(d) if x not in prev][:3]
    if day <= FORTUNE_START:
        return pick(day, [])
    cur = pick(FORTUNE_START, [])
    for d in range(FORTUNE_START + 1, day + 1):
        cur = pick(d, cur)
    return cur


def boosts(ts=None):
    ts = int(time.time()) if ts is None else int(ts)
    day = day_index(ts)
    episode = EPISODES[_wr(day ^ 1447646273) % 3]
    gov_ep = EPISODES[_wr(day ^ 1196381780) % 3]
    span = 15 if gov_ep == 1 else 18 if gov_ep == 2 else 8
    quest = (401 if gov_ep == 1 else 451 if gov_ep == 2 else 701) + _wr(day ^ 1364542803) % span
    code, _, name = QUESTS.get(quest, f"Quest {quest}").partition(" ")
    start = day * DAY - OFFSET
    iso = lambda t: datetime.fromtimestamp(t, timezone.utc).isoformat(timespec="seconds")
    return {
        "day": day,
        "starts_at": iso(start),
        "resets_at": iso(resets_at(ts)),
        "episode_boost": {"episode": episode, "stats": STATS["episode"]},
        "government_quest": {"episode": gov_ep, "quest_id": quest, "code": code, "name": name,
                             "stats": STATS["government"]},
        "photon_fortune": {"section_ids": [SECTION_IDS[i] for i in _fortune(day)], "stats": STATS["fortune"]},
    }


def schedule(days=1, ts=None):
    ts = int(time.time()) if ts is None else int(ts)
    first = day_index(ts)
    return [boosts(d * DAY - OFFSET + 60) for d in range(first, first + days)]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="计算 Vita Altera 每日加成")
    ap.add_argument("--days", type=int, default=1)
    a = ap.parse_args()
    print(json.dumps(schedule(a.days), ensure_ascii=False, indent=1))
