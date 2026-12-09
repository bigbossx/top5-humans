#!/usr/bin/env python3
"""
把聊天记录统计成回忆录页面用的数据。全程本地运行，不联网，
也不会把原始聊天内容写进结果（只写统计结果和关键词）。

  群像版：python3 build_data.py --source data
          读数据源目录里的 profile.json（+ senders.json）+ chat.json，写出 recap.json，前端构建时直接打包
  双人版：python3 build_data.py 聊天记录.txt --profile templates/duo/profile.example.json

统计逻辑在 recap/ 里：lark / group 是群像版，chat_parsers / duo 是双人版。
"""
import argparse
import os
import sys

from recap.chat_parsers import load_messages
from recap.duo import build
from recap.group import build_group
from recap.lark import parse_lark
from recap.profile import load_profile, write_data_js, write_json


def main_group(a, profile):
    if not any(m.get("ids") for m in profile["members"]):
        sys.exit("成员没有 ids：在 profile.json 或同目录的 senders.json 里填上每个人在聊天导出里的 sender id（格式见 recap/profile.py）")
    msgs = parse_lark(a.chat, profile["members"])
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
    ap = argparse.ArgumentParser(description="聊天记录 → 回忆录 data.js")
    ap.add_argument("chat", nargs="?", help="聊天记录导出文件（用 --source 时不用填）")
    ap.add_argument("--source", help="数据源目录：读 profile.json + chat.json，写 recap.json")
    ap.add_argument("--profile", default="profile.json", help="手填信息（名字、相识日期等）")
    ap.add_argument("--out", help="默认：群像版写到数据源目录的 recap.json，双人版写 templates/duo/data.js")
    a = ap.parse_args()
    if a.source:
        a.chat = os.path.join(a.source, "chat.json")
        a.profile = os.path.join(a.source, "profile.json")
        a.out = a.out or os.path.join(a.source, "recap.json")
    if not a.chat:
        ap.error("需要聊天导出文件，或者用 --source 指定数据源目录")

    profile = load_profile(a.profile)
    if profile.get("members"):  # 群像版
        a.out = a.out or os.path.join(os.path.dirname(a.profile) or ".", "recap.json")
        return main_group(a, profile)
    a.out = a.out or "templates/duo/data.js"
    aliases = profile["me"].get("aliases", []) + [profile["me"]["name"]]
    msgs, fmt = load_messages(a.chat, aliases)
    data = build(msgs, profile)
    write_data_js(data, a.out, "")

    c = data["chat"]
    me_cnt = sum(1 for m in msgs if m.me and m.t.year == data["year"])
    print(f"识别格式：{fmt}")
    print(f"{data['year']} 年消息 {c['messages']:,} 条（{profile['me']['name']}发的 {me_cnt:,} 条）")
    print(f"通话 {c['voiceMinutes']} 分钟，语音消息 {c['voiceMsgs']} 条，表情 {c['stickers']} 个")
    print(f"最晚：{c['latest']['date']} {c['latest']['time']}")
    print("关键词：" + "、".join(k["k"] for k in data["keywords"]))
    print(f"温度：{data['temperature']}° {data['title']}")
    if me_cnt == 0 or me_cnt == c["messages"]:
        print("⚠️ 所有消息都被算成了同一个人，检查 profile.json 里 me.aliases 是不是你在聊天记录里的昵称")
    print(f"已写入 {a.out}")


if __name__ == "__main__":
    main()
