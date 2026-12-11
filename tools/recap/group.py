"""群聊统计：成员画像、奖项、月度、线下局、牌局、温度……"""
import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict

from .common import STOP, WEEK, normalize
from .profile import resolve


def build_group(msgs, profile):
    members = profile["members"]
    year = profile.get("year") or dt.date.today().year
    msgs = [m for m in msgs if m.t.year == year]
    if not msgs:
        sys.exit(f"{year} 年没有消息")
    M = {m["key"]: m for m in members}
    nm = lambda k: M[k]["name"]
    by_day = defaultdict(list)
    for m in msgs:
        by_day[m.t.date()].append(m)
    days = sorted(by_day)

    # ---- 每个人 ----
    cnt = Counter(m.who for m in msgs)
    stick = Counter(m.who for m in msgs if m.kind == "sticker")
    emo = Counter()
    for m in msgs:
        emo[m.who] += len(m.emojis)
    laugh = Counter(m.who for m in msgs if "哈哈" in m.text)
    chars = Counter()
    for m in msgs:
        chars[m.who] += len(m.text)
    first_of_day = Counter(v[0].who for v in by_day.values())
    at_me = Counter()
    for m in msgs:
        for n, k in m.mentions:  # 优先用 open_id 对应的成员；没有 id 的（老数据）才按名字认
            if k is None:
                k = next((mb["key"] for mb in members
                          if any(a and a == n for a in [mb["name"]] + mb.get("aliases", []))), None)
            if k:
                at_me[k] += 1
    # 接话搭子：同一个群里两个人前后脚（2 分钟内）连着说话
    pair = Counter()
    last = {}
    for b in msgs:
        a = last.get(b.chat)
        last[b.chat] = b
        if a and a.who != b.who and (b.t - a.t).total_seconds() <= 120:
            pair[tuple(sorted((a.who, b.who)))] += 1
    hour_of = defaultdict(Counter)
    for m in msgs:
        hour_of[m.who][m.t.hour] += 1

    # 口头禅：自己说得多、别人说得少的短句
    exclude = STOP | set(profile.get("excludeKeywords", []))
    phr = defaultdict(Counter)
    for m in msgs:
        t = normalize(m.text)
        if re.fullmatch(r"哈{3,}", t):  # 哈哈哈 / 哈哈哈哈 算同一个词
            t = "哈哈哈哈"
        if 1 <= len(t) <= 6 and t not in exclude and not re.fullmatch(r"[\W\d_]+", t):
            phr[m.who][t] += 1
            phr["*"][t] += 1
    emo_all = Counter(e for m in msgs for e in m.emojis)

    def catchphrase(k):
        c = profile.get("catchphrases", {}).get(k)
        if c:
            return c
        cands = [(n * n / phr["*"][p], p, n) for p, n in phr[k].items()
                 if n >= 2 and not re.fullmatch(r"[哈嘿嘻呵h]+", p, re.I)]
        return max(cands)[1] if cands else ""

    total = len(msgs)
    keys = [m["key"] for m in members if cnt[m["key"]]]

    # 比例类奖项只在发言够多的人里比，避免发了 3 条全是表情的人「夺冠」
    min_n = profile.get("awardMinMessages", 200)
    rkeys = [k for k in keys if cnt[k] >= min_n]
    img = Counter()
    for m in msgs:
        if m.imgs:
            img[m.who] += m.imgs
    at_out = Counter()
    for m in msgs:  # 一条消息 @ 了几个人就算几次
        if m.mentions:
            at_out[m.who] += len(m.mentions)
    monday = Counter(m.who for m in msgs if m.t.weekday() == 0)
    after6 = Counter(m.who for m in msgs if m.t.hour >= 18)
    rate = lambda c: {k: c[k] / cnt[k] for k in rkeys}
    per100 = lambda v: f"{v * 100:.1f}"
    # (标题, key, {人: 值}, 值的显示, 单位, 说明)
    awards_def = [
        ("话痨王", "chatty", {k: cnt[k] for k in keys}, lambda v: f"{v:,}", "条消息",
         lambda k: f"全群 {round(cnt[k] / total * 100)}% 的消息是 TA 发的"),
        ("团宠", "atme", {k: at_me[k] for k in keys}, lambda v: f"{v:,}", "次被 @",
         lambda k: "有事没事，大家都爱 @ TA"),
        ("表情包浓度最高", "sticker", rate(Counter({k: stick[k] + emo[k] for k in keys})), per100, "个 / 每百条",
         lambda k: f"每 100 条消息里有 {per100((stick[k] + emo[k]) / cnt[k])} 个表情，一共 {stick[k] + emo[k]:,} 个"),
        ("笑点最低", "laugh", rate(laugh), per100, "次哈哈 / 每百条",
         lambda k: f"一年哈哈了 {laugh[k]:,} 次"),
        ("点名王", "atout", rate(at_out), per100, "次 @ / 每百条",
         lambda k: f"一年 @ 了别人 {at_out[k]:,} 次，找人最积极"),
        ("有图有真相", "image", rate(img), per100, "张图 / 每百条",
         lambda k: f"发了 {img[k]} 张图，说话最爱带证据"),
        ("周一最有话说", "monday", rate(monday), lambda v: f"{v * 100:.0f}%", "的话在周一说",
         lambda k: f"周一发了 {monday[k]:,} 条，周末攒的话都留到周一了"),
        ("下班不下线", "after6", rate(after6), lambda v: f"{v * 100:.0f}%", "的话在 18 点后说",
         lambda k: f"18 点以后还发了 {after6[k]:,} 条"),
        ("开工第一声", "first", {k: first_of_day[k] for k in keys}, lambda v: f"{v}", "天",
         lambda k: f"有 {first_of_day[k]} 天，群里第一句话是 TA 说的"),
    ]
    awards, won = [], defaultdict(list)
    for title, key, vals, show, unit, desc in awards_def:
        order = sorted((k for k in vals if vals[k]), key=lambda k: -vals[k])
        if not order:
            continue
        wk = order[0]
        won[wk].append(title)
        awards.append({
            "key": key, "title": title, "winner": wk, "value": show(vals[wk]), "unit": unit, "desc": desc(wk),
            "top": [[nm(k), show(vals[k])] for k in order[:3]],
        })
    best_pair = None  # 没有任何 2 分钟内的接话时，页面会跳过「最佳搭子」
    if pair:
        (pa, pb), pn = pair.most_common(1)[0]
        best_pair = {"a": pa, "b": pb, "count": pn,
                     "desc": f"{nm(pa)} 和 {nm(pb)} 有 {pn:,} 次前后脚接话（2 分钟内），是全群最默契的一对"}

    # 今年没发言、但出现在牌局或特别奖里的成员也要保留，否则页面会引用不到
    referenced = set((profile.get("cards") or {}).get("alias", {}).values())
    referenced |= {a["winner"] for a in profile.get("extraAwards", [])}
    people = []
    for mb in members:
        k = mb["key"]
        if not cnt[k] and k not in referenced:
            continue
        mine = [m for m in msgs if m.who == k]
        top_h = hour_of[k].most_common(1)[0][0] if mine else None
        extra = [a["title"] for a in profile.get("extraAwards", []) if a["winner"] == k]
        titles = (won[k] + extra) or [mb.get("title") or ("潜水观察员" if cnt[k] / total < .08 else "气氛担当")]
        people.append({
            "key": k, "name": mb["name"], "color": mb.get("color", "#7c6cff"), "left": bool(mb.get("left")),
            "first": f"{mine[0].t:%Y.%m.%d}" if mine else "", "last": f"{mine[-1].t:%Y.%m.%d}" if mine else "",
            "messages": cnt[k], "share": round(cnt[k] / total * 100, 1),
            "stickers": stick[k] + emo[k], "laughs": laugh[k], "atMe": at_me[k],
            "activeDays": len({m.t.date() for m in mine}),
            "topHour": top_h, "catchphrase": catchphrase(k) if mine else "", "titles": titles,
            "note": mb.get("note", ""),
        })

    # ---- 时间分布 ----
    hours = Counter(m.t.hour for m in msgs)
    h0, h1 = min(hours), max(hours)
    weekdays = [sum(len(v) for d, v in by_day.items() if d.weekday() == i) for i in range(7)]
    peak_h = max(hours, key=hours.get)
    work = sum(1 for m in msgs if m.t.weekday() < 5 and 9 <= m.t.hour < 18 and m.t.hour != 12)
    # 最晚 / 最早
    # 凌晨 0–6 点算作前一晚的延续，比晚上 11 点更晚；同一时刻取排在后面的那条
    night = lambda m: (m.t.hour + 24 if m.t.hour < 6 else m.t.hour) * 3600 + m.t.minute * 60 + m.t.second
    lm = max(enumerate(msgs), key=lambda x: (night(x[1]), x[0]))[1]
    em = min(msgs, key=night)
    ld = by_day[lm.t.date()]
    latest = {"time": f"{lm.t:%H:%M}", "date": f"{lm.t.month}月{lm.t.day}日",
              "note": profile.get("latestNote") or f"那天群里一共 {len(ld)} 条，这个点还在说话的是 {nm(lm.who)}"}
    earliest = {"time": f"{em.t:%H:%M}", "date": f"{em.t.month}月{em.t.day}日", "who": nm(em.who)}

    # ---- 关键词 ----
    top = phr["*"].most_common(8)
    stories = profile.get("keywordStories", {})
    keywords = []
    for i, (k, n) in enumerate(top):
        who = max(keys, key=lambda x: phr[x][k])
        keywords.append({"k": k, "w": max(4, 10 - i),
                         "s": stories.get(k) or f"全群说了 {n:,} 次，{nm(who)} 一个人就说了 {phr[who][k]} 次"})
    top_emoji = [[e, n] for e, n in emo_all.most_common(5)]

    # ---- 每月 ----
    stories = sorted((x for x in profile.get("stories", []) if x["date"].startswith(str(year))), key=lambda x: x["date"])
    # 线下局 = 故事线 + 牌局记录，按日期去重；同一天两边都有就合并标签
    game = (profile.get("cards") or {}).get("game", "牌局")
    events = {x["date"]: {"date": x["date"], "title": x["title"], "tags": list(x.get("tags", []))} for x in stories}
    for d in card_dates(profile, year):
        e = events.setdefault(d, {"date": d, "title": "", "tags": []})
        if game not in e["tags"]:
            e["tags"].append(game)
    events = [events[k] for k in sorted(events)]
    g = profile.get("group", {})
    created = g.get("created") or f"{days[0]:%Y-%m-%d}"
    first_ev = events[0]["date"].replace(".", "-") if events else None
    since = min(created, first_ev) if first_ev else created
    story_m = [int(x["date"][5:7]) for x in events if x["date"].startswith(str(year))]
    m_from, m_to = min([days[0].month] + story_m), max([days[-1].month] + story_m)
    month_stories = profile.get("monthStories", {})
    months = []
    year_top = {k for k, _ in phr["*"].most_common(3)}  # 全年最常说的几句每个月都有，月度故事里不重复
    for mo in range(m_from, m_to + 1):
        ds = [(d, len(v)) for d, v in by_day.items() if d.month == mo]
        n = sum(c for _, c in ds)
        mp = Counter()
        for d in by_day:
            if d.month == mo:
                for m in by_day[d]:
                    t = normalize(m.text)
                    if (1 <= len(t) <= 6 and t not in exclude and t not in year_top
                            and not re.fullmatch(r"[哈嘿嘻呵\W\d_]+", t)):
                        mp[t] += 1
        word = mp.most_common(1)
        bd = max(ds, key=lambda x: x[1]) if ds else None
        story = month_stories.get(str(mo)) or (
            f"{n:,} 条，最热闹的是 {bd[0].day} 号（{bd[1]} 条）"
            + (f"；这个月的流行语是「{word[0][0]}」" if word and word[0][1] >= 3 else "")
            if ds else "这个月群里很安静")
        if not ds and not month_stories.get(str(mo)):
            has_off = any(int(x["date"][5:7]) == mo for x in events)
            if f"{year}-{mo:02d}" < created[:7]:
                story = "群还没建，但我们已经在一起玩了" if has_off else "群还没建，这个月也没留下记录"
            else:
                story = "群里很安静，大家在线下见" if has_off else "这个月群里很安静"
        mev = [x for x in events if int(x["date"][5:7]) == mo]
        offline = [x["title"] for x in mev if x["title"]]
        only_game = sum(1 for x in mev if not x["title"])
        if only_game:
            offline.append(f"{game} ×{only_game}")
        months.append([f"{mo}月", n, story, offline, len(mev)])

    # ---- 最佳一天 ----
    best_over = {b["date"]: b for b in profile.get("bestDays", [])}
    best = []
    for d, v in sorted(by_day.items(), key=lambda kv: -len(kv[1]))[:3]:
        key = d.strftime("%Y.%m.%d")
        o = best_over.pop(key, {})
        dw = Counter(m.who for m in v).most_common(1)[0][0]
        dp = Counter(normalize(m.text) for m in v if 1 <= len(normalize(m.text)) <= 6
                     and normalize(m.text) not in exclude).most_common(1)
        best.append({
            "date": key, "title": o.get("title") or f"群里炸了：{len(v)} 条",
            "text": o.get("text") or (f"周{WEEK[d.weekday()]}，从 {v[0].t:%H:%M} 聊到 {v[-1].t:%H:%M}。"
                                      f"那天 {nm(dw)} 最能说" + (f"，说得最多的是「{dp[0][0]}」。" if dp else "。")),
        })
    best = [{"date": k, "title": b.get("title", ""), "text": b.get("text", "")} for k, b in best_over.items()] + best
    # 手动指定的日期（按 profile 里的顺序）排在最前，截取前三时不会被自动候选挤掉
    manual = [x["date"] for x in profile.get("bestDays", [])]
    best.sort(key=lambda x: manual.index(x["date"]) if x["date"] in manual else len(manual))

    # ---- 里程碑 ----
    miles = [{"date": created.replace("-", "."), "text": g.get("createdNote") or "建群"}]
    for p in people:
        if p["first"] > created.replace("-", ".") and not M[p["key"]].get("since"):
            miles.append({"date": p["first"], "text": M[p["key"]].get("joinNote") or f"{p['name']} 入群"})
        if p["left"]:
            miles.append({"date": p["last"], "text": f"{p['name']} 最后一次在群里说话"})
    if events:
        e0 = events[0]
        miles.append({"date": e0["date"], "text": f"今年第一次线下局：{e0['title'] or '一局' + game}"})
    miles += profile.get("milestones", [])
    miles.sort(key=lambda x: x["date"])

    # ---- 温度 ----
    span_days = [days[0] + dt.timedelta(i) for i in range((days[-1] - days[0]).days + 1)]
    wdays = [d for d in span_days if d.weekday() < 5]
    cover = sum(1 for d in wdays if d in by_day) / max(1, len(wdays))
    temp = round(max(36.0, min(41.0, 35.5 + cover * 4 + min(1, total / 20000) * 1.5)), 1)
    title = ("高烧不退型" if temp >= 39 else "恒温热络型" if temp >= 37.5 else "温水慢炖型" if temp >= 36.5
             else "细水长流型") + profile.get("titleSuffix", "小群")
    streak = best_streak = 0
    for d in wdays:
        streak = streak + 1 if d in by_day else 0
        best_streak = max(best_streak, streak)

    return {
        "mode": "group",
        "year": year,
        "group": {"name": g.get("name", "我们的群"), "created": created, "createdBy": g.get("createdBy", "")},
        "members": people,
        "since": since,
        # 起点来自线下局才用那一局的标题；起点是建群那天时留空，页面会显示「某某拉起了这个群」
        "sinceTitle": (events[0]["title"] or f"今年第一局{game}") if first_ev and first_ev <= created else "",
        "daysTogether": (dt.date.fromisoformat(profile.get("asOf") or f"{days[-1]:%Y-%m-%d}")
                         - dt.date.fromisoformat(since)).days + 1,
        "chat": {
            "messages": total,
            "stickers": sum(stick.values()) + sum(emo.values()),
            "images": sum(m.imgs for m in msgs),
            "voiceMsgs": sum(1 for m in msgs if m.kind == "voice"),
            "chars": sum(chars.values()),
            "activeDays": len(by_day),
            "latest": latest, "earliest": earliest,
        },
        "hours": [[h, hours.get(h, 0)] for h in range(h0, h1 + 1)],
        "weekdays": weekdays,
        "peakHour": peak_h,
        "workPct": round(work / total * 100),
        "keywords": keywords,
        "topEmoji": top_emoji,
        "months": months,
        "bestDays": best[:3],
        "awards": awards,
        "stories": stories,
        "offline": {
            "count": len(events),
            "tags": [[t, n, profile.get("tagIcons", {}).get(t, "✦")]
                     for t, n in Counter(t for x in events for t in x["tags"]).most_common()],
            "note": profile.get("offlineNote", ""),
        },
        "specialAwards": profile.get("extraAwards", []),
        "cards": build_cards(profile, M, year),
        "pair": best_pair,
        "milestones": miles,
        "temperature": temp,
        "title": profile.get("title") or title,
        "titleDesc": profile.get("titleDesc")
        or f"{len(wdays)} 个工作日里，有 {round(cover * 100)}% 的日子群里有人说话；最长连续 {best_streak} 个工作日没断过",
        "poem": profile.get("poem", "谢谢你们，让普通的日子都有了回声。"),
        "site": profile.get("site", {}),
    }


def card_dates(profile, year):
    cfg = profile.get("cards")
    if not cfg:
        return []
    with open(resolve(profile, cfg["file"]), encoding="utf-8") as f:
        return [x["date"].replace("-", ".") for x in json.load(f)["sessions"] if x["date"].startswith(str(year))]


def build_cards(profile, M, year):
    """牌局战绩：{sessions:[{date, note, results:{玩家: 元}}]}，alias 把牌桌上的名字对到群成员"""
    cfg = profile.get("cards")
    if not cfg:
        return None
    with open(resolve(profile, cfg["file"]), encoding="utf-8") as f:
        sessions = sorted((x for x in json.load(f)["sessions"] if x["date"].startswith(str(year))),
                          key=lambda x: x["date"])
    if not sessions:
        return None
    alias = cfg.get("alias", {})
    stat = defaultdict(lambda: {"played": 0, "net": 0.0, "top": 0, "won": 0, "lost": 0, "best": None})
    outsiders, prev = set(), {}
    biggest = None
    for s in sessions:
        r = s["results"]
        champ = max(r, key=r.get)
        for name, v in r.items():
            k = alias.get(name)
            if k not in M:  # 没对上名字，或对到的人不在这个群里，都算外援
                outsiders.add(name)
                continue
            st = stat[k]
            st["played"] += 1
            st["net"] += v
            st["top"] += champ == name
            st["won"] += v > 0
            st["lost"] += v < 0
            if st["best"] is None or v > st["best"]["v"]:
                st["best"] = {"v": v, "date": s["date"], "note": s.get("note", "")}
            if biggest is None or v > biggest["v"]:
                biggest = {"who": k, "v": v, "date": s["date"], "note": s.get("note", ""), "prev": prev.get(k)}
            prev[k] = v
    if not stat:  # 有牌局但没有群成员参与
        return None
    board = [{"key": k, "name": M[k]["name"], "net": round(v["net"], 2), "played": v["played"], "top": v["top"],
              "won": v["won"], "lost": v["lost"]} for k, v in stat.items()]
    board.sort(key=lambda x: -x["net"])
    regular = max(board, key=lambda x: (x["played"], x["net"]))
    return {"sessions": len(sessions), "from": sessions[0]["date"], "to": sessions[-1]["date"],
            "outsiders": len(outsiders), "board": board, "biggest": biggest, "regular": regular["key"],
            "source": cfg.get("source", ""), "game": cfg.get("game", "牌局")}
