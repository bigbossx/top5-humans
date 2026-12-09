"""双人版统计：Msg 列表 + profile → 页面用的 DATA"""
import datetime as dt
import re
import sys
from collections import Counter, defaultdict

from .common import STOP, normalize, pct


def build(msgs, profile):
    year = profile.get("year") or dt.date.today().year
    msgs = sorted((m for m in msgs if m.t.year == year), key=lambda m: m.t)
    if not msgs:
        sys.exit(f"{year} 年没有聊天记录，检查一下 profile.json 里的 year")
    me_name, ta_name = profile["me"]["name"], profile["ta"]["name"]

    by_day = defaultdict(list)
    for m in msgs:
        by_day[m.t.date()].append(m)

    # 最晚的一次：凌晨 0–6 点里最晚的一条；没有就取全年最晚时刻
    late = [m for m in msgs if m.t.hour < 6] or msgs
    # 同一时刻有多条时取排在后面的那条（导出时间常常只到分钟）
    lm = max(enumerate(late), key=lambda x: (x[1].t.hour < 6, x[1].t.hour * 3600 + x[1].t.minute * 60 + x[1].t.second, x[0]))[1]
    day_msgs = by_day[lm.t.date()]
    latest = {
        "time": lm.t.strftime("%H:%M"),
        "date": f"{lm.t.month}月{lm.t.day}日",
        "note": profile.get("latestNote")
        or f"那天你们一共聊了 {len(day_msgs)} 条，这个点还在说话的是{me_name if lm.me else ta_name}",
    }

    # 关键词：取高频的短消息（聊天里的口头禅往往就是整条短消息）
    exclude = STOP | set(profile.get("excludeKeywords", []))
    short = Counter()
    for m in msgs:
        if m.kind == "text" and not m.text.startswith("["):
            t = normalize(m.text)
            if 1 <= len(t) <= 6 and t not in exclude and not re.fullmatch(r"[\W\d_]+", t):
                short[t] += 1
    top = short.most_common(7)
    stories = profile.get("keywordStories", {})
    keywords = []
    for rank, (k, n) in enumerate(top):
        keywords.append({"k": k, "w": max(4, 10 - rank), "s": stories.get(k) or f"全年说了 {n:,} 次"})

    # 每月
    month_cnt = Counter(m.t.month for m in msgs)
    month_stories = profile.get("monthStories", [])
    months = []
    for i in range(1, 13):
        n = month_cnt.get(i, 0)
        story = month_stories[i - 1] if i - 1 < len(month_stories) and month_stories[i - 1] else ""
        if not story:
            days = [(d, len(v)) for d, v in by_day.items() if d.month == i]
            if days:
                d, c = max(days, key=lambda x: x[1])
                story = f"聊了 {n:,} 条，最热闹的是 {d.month}月{d.day}日（{c} 条）"
            else:
                story = "这个月我们都很安静"
        months.append([n, story])

    # 年度最佳一天：消息最多的 3 天（profile 里写了 bestDays 就用你写的）
    best_over = {b["date"]: b for b in profile.get("bestDays", [])}
    top_days = sorted(by_day.items(), key=lambda kv: -len(kv[1]))[:3]
    best = []
    for d, v in top_days:
        key = d.strftime("%Y.%m.%d")
        o = best_over.pop(key, {})
        best.append({
            "date": key,
            "title": o.get("title") or f"聊了 {len(v)} 条的那天",
            "text": o.get("text") or f"从 {v[0].t:%H:%M} 聊到 {v[-1].t:%H:%M}，那天好像有说不完的话。",
        })
    best = [{"date": k, "title": b.get("title", ""), "text": b.get("text", "")} for k, b in best_over.items()] + best
    # 手动指定的日期（按 profile 里的顺序）排在最前，截取前三时不会被自动候选挤掉
    manual = [x["date"] for x in profile.get("bestDays", [])]
    best.sort(key=lambda x: manual.index(x["date"]) if x["date"] in manual else len(manual))
    best = best[:3]

    # 双人对比
    starts = Counter()
    prev = None
    for m in msgs:
        if prev is None or (m.t - prev.t).total_seconds() >= 4 * 3600:
            starts[m.me] += 1
        prev = m
    stick = Counter(m.me for m in msgs if m.kind == "sticker")
    chars = Counter()
    for m in msgs:
        if m.kind == "text":
            chars[m.me] += len(m.text)
    versus = []
    for title, c in (("谁先开口", starts), ("谁更爱发表情包", stick), ("谁更话痨", chars)):
        a, b = pct(c[True], c[False])
        versus.append([a, b, title, f"{me_name} {a}%", f"{ta_name} {b}%"])

    # 友情温度：活跃天数占比 + 消息量
    first_day = dt.date(year, 1, 1)
    last_day = min(dt.date(year, 12, 31), max(by_day))
    span = (last_day - first_day).days + 1
    active = len(by_day)
    streak = best_streak = 0
    d = first_day
    while d <= last_day:
        streak = streak + 1 if d in by_day else 0
        best_streak = max(best_streak, streak)
        d += dt.timedelta(days=1)
    temp = 35.5 + active / span * 4 + min(1, len(msgs) / 20000) * 1.5
    temp = round(max(36.0, min(41.0, temp)), 1)
    if temp >= 39:
        title = "高烧不退型友情"
    elif temp >= 37.5:
        title = "恒温热络型友情"
    elif temp >= 36.5:
        title = "温水慢炖型友情"
    else:
        title = "细水长流型友情"

    call_min = round(sum(m.call_sec for m in msgs) / 60)
    return {
        "year": year,
        "me": profile["me"] | {"color": profile["me"].get("color", "#7c6cff")},
        "ta": profile["ta"] | {"color": profile["ta"].get("color", "#ff8fb1")},
        "meetDate": profile["meetDate"],
        "meetPlace": profile.get("meetPlace", ""),
        "chat": {
            "messages": len(msgs),
            "voiceMinutes": call_min,
            "voiceMsgs": sum(1 for m in msgs if m.kind == "voice"),
            "stickers": sum(stick.values()),
            "latest": latest,
        },
        "keywords": keywords,
        "months": months,
        "bestDays": best,
        "versus": versus,
        "temperature": temp,
        "title": profile.get("title") or title,
        "titleDesc": profile.get("titleDesc")
        or f"今年有 {active} 天在聊天，最长连续聊了 {best_streak} 天",
        "poem": profile.get("poem", "谢谢你，让普通的日子都有了回声。"),
    }
