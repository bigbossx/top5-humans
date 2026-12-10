"""解析飞书 / Lark 群聊导出（lark-cli im +chat-messages-list --format json 的输出格式）"""
import json
import re
from collections import Counter

from .common import parse_time


class GMsg:
    __slots__ = ("t", "who", "kind", "text", "emojis", "mentions", "imgs", "chat")

    def __init__(self, t, who, kind, text="", emojis=(), mentions=(), imgs=0, chat=""):
        self.t, self.who, self.kind, self.text = t, who, kind, text
        self.emojis, self.mentions, self.imgs = list(emojis), list(mentions), imgs
        self.chat = chat  # 来自哪份导出：合并多个群时，接话只在同一个群里算


EMOJI = re.compile(r"\[([^\[\]\s]{1,6})\]")


def parse_lark(path, members, chat=""):
    """members: [{key, ids:[open_id...]}]；返回 GMsg 列表，跳过系统消息和撤回的消息"""
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    raw = d.get("data", d).get("messages", [])
    id2key = {i: m["key"] for m in members for i in m["ids"]}
    unknown = Counter()
    out = []
    for m in raw:
        if m.get("msg_type") == "system" or m.get("deleted"):
            continue
        sid = (m.get("sender") or {}).get("id", "")
        who = id2key.get(sid)
        if who is None:
            unknown[(sid, (m.get("sender") or {}).get("name"))] += 1
            continue
        typ, content = m.get("msg_type"), m.get("content") or ""
        kind = {"text": "text", "post": "text", "sticker": "sticker", "image": "image", "media": "image",
                "audio": "voice"}.get(typ, "other")
        text, emojis = "", []
        imgs = 1 if kind == "image" else 0
        if kind == "text":
            imgs = len(re.findall(r"!\[Image\]\([^)]*\)", content))  # 富文本里夹带的图片也算
            text = re.sub(r"!\[Image\]\([^)]*\)", "", content)
            for mt in m.get("mentions") or []:  # 去掉 @某人
                text = text.replace("@" + (mt.get("name") or "").strip(), " ")
            text = re.sub(r"@\S+", " ", text)
            emojis = EMOJI.findall(text)
            text = EMOJI.sub(" ", text).strip()
        out.append(GMsg(parse_time(m["create_time"]), who, kind, text, emojis,
                        [((mt.get("name") or "").strip(), id2key.get(mt.get("id"))) for mt in m.get("mentions") or []], imgs, chat))
    if unknown:
        print("⚠️ 这些发送者没在 profile 的 members 里，已跳过：")
        for (sid, n), c in unknown.most_common():
            print(f"   {n} {sid}  {c} 条")
    return sorted(out, key=lambda x: x.t)
