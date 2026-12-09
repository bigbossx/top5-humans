#!/usr/bin/env python3
"""
生成一份虚构的示例群聊导出（飞书 / Lark 导出格式）和牌局记录，用来跑通整个流程、预览页面。
人物、对话、故事全部是编的。固定随机种子，每次生成结果一样。

  python3 examples/make_demo_chat.py   →  examples/demo/chat.json、examples/demo/cards.json
"""
import datetime as dt
import json
import os
import random

YEAR = 2026
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "demo")
rng = random.Random(20261231)

# (id, 名字, 话痨程度, 口头禅)
PEOPLE = [
    ("u_momo", "Momo", 1.6, ["绝了", "冲", "哈哈哈哈"]),
    ("u_leo", "Leo", 1.0, ["收到", "稳", "可以可以"]),
    ("u_kiki", "Kiki", 1.3, ["救命", "笑死", "哈哈哈哈"]),
    ("u_bubu", "Bubu", 0.7, ["好耶", "吃啥", "饿了"]),
]
PHRASES = [
    "哈哈哈哈", "笑死", "今天吃啥", "下班了吗", "好的", "冲", "绝了", "救命", "周末去哪", "我先撤了",
    "有人吗", "在的", "好耶", "明天见", "太难了", "可以可以", "稳", "这个好", "我来了", "等我五分钟",
    "奶茶走起", "又加班", "今天好热", "看群", "收到", "饿了", "晚安", "早", "冲冲冲", "安排",
]
EMOJI = ["[微笑]", "[捂脸]", "[大哭]", "[笑哭]", "[赞]", "[OK]", "[强]"]


def message(t, who, kind="text", text="", mention=None):
    pid, name = who[0], who[1]
    m = {"msg_type": kind, "create_time": t.strftime("%Y-%m-%d %H:%M"), "sender": {"id": pid, "name": name},
         "content": text}
    if mention:
        m["mentions"] = [{"id": mention[0], "name": mention[1], "key": "@_user_1"}]
        m["content"] = f"@{mention[1]} {text}"
    return m


def main():
    msgs = []
    day = dt.date(YEAR, 3, 1)
    while day <= dt.date(YEAR, 12, 20):
        workday = day.weekday() < 5
        if rng.random() < (0.85 if workday else 0.25):
            n = int(rng.gauss(40 if workday else 8, 12))
            for _ in range(max(3, n)):
                hour = rng.choices(range(9, 23), weights=[3, 5, 6, 4, 5, 7, 8, 6, 5, 3, 2, 2, 1, 1])[0]
                t = dt.datetime.combine(day, dt.time(hour, rng.randrange(60)))
                who = rng.choices(PEOPLE, weights=[p[2] for p in PEOPLE])[0]
                r = rng.random()
                if r < 0.1:
                    msgs.append(message(t, who, "sticker"))
                elif r < 0.14:
                    msgs.append(message(t, who, "image"))
                elif r < 0.2:
                    other = rng.choice([p for p in PEOPLE if p is not who])
                    msgs.append(message(t, who, text=rng.choice(PHRASES), mention=other))
                else:
                    pool = who[3] * 3 + PHRASES
                    text = rng.choice(pool) + (rng.choice(EMOJI) if rng.random() < 0.15 else "")
                    msgs.append(message(t, who, text=text))
        day += dt.timedelta(days=1)
    msgs.sort(key=lambda m: m["create_time"])
    with open(os.path.join(OUT, "chat.json"), "w", encoding="utf-8") as f:
        json.dump({"data": {"messages": msgs}}, f, ensure_ascii=False)

    sessions = []
    names = ["Momo", "Leo", "Kiki", "Bubu", "路人甲"]
    for month in range(3, 12):
        for _ in range(rng.randint(0, 2)):
            d = dt.date(YEAR, month, rng.randint(1, 28))
            players = rng.sample(names, 4)
            nums = [rng.randint(-80, 80) for _ in range(3)]
            nums.append(-sum(nums))
            sessions.append({"date": d.isoformat(), "results": dict(zip(players, nums))})
    with open(os.path.join(OUT, "cards.json"), "w", encoding="utf-8") as f:
        json.dump({"sessions": sorted(sessions, key=lambda s: s["date"])}, f, ensure_ascii=False, indent=2)
    print(f"示例群聊 {len(msgs)} 条，牌局 {len(sessions)} 局")


if __name__ == "__main__":
    main()
