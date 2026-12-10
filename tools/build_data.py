#!/usr/bin/env python3
"""
把群聊导出统计成页面用的 recap.json。全程本地运行，不联网，
结果里只有统计数字和关键词，不包含聊天原文。

  python3 tools/build_data.py --source data
      读数据源目录里的 profile.json（+ senders.json）+ 聊天导出，写出 data/recap.json

聊天导出默认是 chat.json；profile 里写 "chats": ["chat.json", "wechat.jsonl"] 可以把几个群合在一起统计。
.jsonl 按微信导出解析，其余按飞书 / Lark 导出解析。

统计逻辑在 tools/recap/ 里：lark / wechat 解析聊天导出，group 做统计和颁奖。
"""
import argparse
import os
import sys

from recap.group import build_group
from recap.lark import parse_lark
from recap.profile import load_profile, write_json
from recap.wechat import parse_wechat


def parse_chats(paths, members):
    msgs = []
    for p in paths:
        parse = parse_wechat if p.endswith(".jsonl") else parse_lark
        part = parse(p, members, chat=p)
        print(f"读入 {os.path.basename(p)}：{len(part):,} 条")
        msgs += part
    return sorted(msgs, key=lambda m: m.t)


def build(a, profile):
    if not any(m.get("ids") for m in profile["members"]):
        sys.exit("成员没有 ids：在 profile.json 或同目录的 senders.json 里填上每个人在聊天导出里的 sender id（格式见 tools/recap/profile.py）")
    msgs = parse_chats(a.chat, profile["members"])
    data = build_group(msgs, profile)
    write_json(data, a.out)
    c = data["chat"]
    print(f"群「{data['group']['name']}」{data['year']} 年消息 {c['messages']:,} 条，活跃 {c['activeDays']} 天")
    for p in data["members"]:
        print(f"  {p['name']:<6} {p['messages']:>5} 条 {p['share']:>4}%  口头禅「{p['catchphrase']}」 {'/'.join(p['titles'])}"
              + ("（已离开）" if p["left"] else ""))
    for w in data["awards"]:
        print(f"  🏆 {w['title']}：{w['top']}")
    print(f"  搭子：{data['pair']['desc'] if data['pair'] else '（没有 2 分钟内的接话）'}")
    print(f"  最晚 {c['latest']['date']} {c['latest']['time']}，最早 {c['earliest']['date']} {c['earliest']['time']}")
    print(f"  高峰 {data['peakHour']} 点，工作时间占 {data['workPct']}%")
    print("  关键词：" + "、".join(k["k"] for k in data["keywords"]))
    print("  表情：" + "、".join(e for e, _ in data["topEmoji"]))
    if data.get("cards"):
        cd = data["cards"]
        print(f"  牌局 {cd['sessions']} 局：" + "，".join(f"{b['name']} {b['net']:+}" for b in cd["board"])
              + f"；最大一把 {cd['biggest']}")
    print(f"  温度 {data['temperature']}° {data['title']}")
    print(f"已写入 {a.out}")


def main():
    ap = argparse.ArgumentParser(description="群聊导出 + profile → 页面数据 recap.json")
    ap.add_argument("--source", help="数据源目录：读 profile.json（+ senders.json）+ chat.json，写 recap.json")
    ap.add_argument("--chat", action="append", help="群聊导出文件，可以给多次（默认用 profile 的 chats，没有就是 chat.json）")
    ap.add_argument("--profile", help="profile.json（不用 --source 时）")
    ap.add_argument("--out", help="输出路径，默认写到 profile 所在目录的 recap.json")
    a = ap.parse_args()
    if a.source:
        a.profile = a.profile or os.path.join(a.source, "profile.json")
    if not a.profile:
        ap.error("用 --source 指定数据源目录，或者给 --profile")
    profile = load_profile(a.profile)
    base = os.path.dirname(a.profile) or "."
    a.chat = a.chat or [os.path.join(base, c) for c in profile.get("chats", ["chat.json"])]
    a.out = a.out or os.path.join(base, "recap.json")
    build(a, profile)


if __name__ == "__main__":
    main()
