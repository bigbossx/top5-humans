"""解析微信群聊导出（每行一条消息的 JSONL：sender_username / msg_type / content / create_time …）"""
import datetime as dt
import json
import re
from collections import Counter

from .lark import EMOJI, GMsg

# 微信的 msg_type → 统计用的类型；视频和飞书的 media 一样算图片
KIND = {"text": "text", "quote": "text", "emoji": "sticker", "image": "image", "video": "image", "voice": "voice"}


def parse_wechat(path, members, chat=""):
    """
    members: [{key, ids:[wxid...], aliases:[群昵称...]}]；返回 GMsg 列表。
    跳过系统消息、拍一拍（没有发送者）和不在成员里的人。
    """
    id2key = {i: m["key"] for m in members for i in m.get("ids", [])}
    # @ 的是群昵称，按名字认人：名字后面必须是分隔符（微信 @ 后跟  ）或结尾，
    # 不然成员 Ann 会把 @Anna 也认成自己；长的先匹配，避免名字里带空格时被截断
    names = [(a, k, re.compile("@" + re.escape(a) + r"(?=[\s ]|$)"))
             for a, k in sorted({(a, m["key"]) for m in members for a in [m["name"]] + m.get("aliases", []) if a},
                                key=lambda x: -len(x[0]))]
    unknown = Counter()
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            m = json.loads(line)
            if m.get("msg_type") == "system":
                continue
            sid = m.get("sender_username") or ""
            who = id2key.get(sid)
            if who is None:
                if sid and not sid.endswith("@chatroom"):
                    unknown[(sid, m.get("sender_name"))] += 1
                continue
            kind = KIND.get(m.get("msg_type"), "other")
            content = m.get("content") or ""
            text, emojis, mentions = "", [], []
            if kind == "text":
                text = content.split("\n引用：", 1)[0]  # 引用回复只算自己说的那句
                for n, k, pat in names:
                    hits = len(pat.findall(text))
                    if hits:
                        mentions += [(n, k)] * hits
                        text = pat.sub(" ", text)
                for n in re.findall(r"@([^\s @]+)", text):  # @所有人 和不认识的名字也算一次 @
                    mentions.append((n, None))
                text = re.sub(r"@[^\s @]+", " ", text).replace(" ", " ")
                emojis = EMOJI.findall(text)
                text = EMOJI.sub(" ", text).strip()
            out.append(GMsg(dt.datetime.fromtimestamp(int(m["create_time"])), who, kind, text, emojis, mentions,
                            1 if kind == "image" else 0, chat))
    if unknown:
        print("⚠️ 这些发送者没在 profile 的 members 里，已跳过：")
        for (sid, n), c in unknown.most_common():
            print(f"   {n} {sid}  {c} 条")
    return sorted(out, key=lambda x: x.t)
