"""双人版：把微信 / QQ / 通用 CSV 的聊天导出解析成 Msg 列表。

支持四种导出格式（自动识别）：
  0. 微信：wechat-cli export --format txt 导出的文本（推荐，Mac 可用）
  1. 微信：用「留痕 / MemoTrace」导出的 CSV（表头含 IsSender、StrContent、Type）
  2. QQ：电脑版 QQ「导出消息记录」得到的 .txt
  3. 通用 CSV：三列 time,sender,content（或 时间,发送者,内容）
"""
import csv
import datetime as dt
import io
import re
import sys

from .common import parse_time


class Msg:
    __slots__ = ("t", "me", "text", "kind", "call_sec")

    def __init__(self, t, me, text="", kind="text", call_sec=0):
        self.t, self.me, self.text, self.kind, self.call_sec = t, me, text or "", kind, call_sec


def call_seconds(text):
    m = re.search(r"时长\D*(\d{1,2}):(\d{2})(?::(\d{2}))?", text)
    if not m:
        return 0
    a, b, c = m.groups()
    return int(a) * 3600 + int(b) * 60 + int(c) if c else int(a) * 60 + int(b)


def is_sticker_text(text):
    return text.strip() in ("[表情]", "[动画表情]", "[表情包]") or text.startswith("[动画表情")


def is_me(name, aliases):
    name = (name or "").strip()
    return name.lower() in ("me", "我", "self") or any(a and a in name for a in aliases)


def open_text(path):
    for enc in ("utf-8-sig", "gb18030"):
        try:
            with open(path, encoding=enc) as f:
                return f.read()
        except UnicodeDecodeError:
            continue
    sys.exit("文件编码无法识别，请另存为 UTF-8 后再试")


def parse_memotrace(rows):
    out = []
    for r in rows:
        try:
            typ = int(r.get("Type") or 1)
        except ValueError:
            typ = 1
        if typ == 10000:  # 系统消息
            continue
        t = parse_time(r.get("StrTime") or r.get("CreateTime"))
        me = str(r.get("IsSender", "0")).strip() == "1"
        text = r.get("StrContent") or ""
        kind = {1: "text", 34: "voice", 47: "sticker", 50: "call"}.get(typ, "other")
        out.append(Msg(t, me, text if kind == "text" else "", kind, call_seconds(text) if kind == "call" else 0))
    return out


def parse_generic(rows, aliases):
    out = []
    for r in rows:
        r = {k.strip().lower(): v for k, v in r.items() if k}
        t = parse_time(r.get("time") or r.get("时间"))
        sender = r.get("sender") or r.get("发送者") or ""
        text = r.get("content") or r.get("内容") or ""
        kind = "sticker" if is_sticker_text(text) else ("call" if call_seconds(text) else "text")
        out.append(Msg(t, is_me(sender, aliases), text if kind == "text" else "", kind, call_seconds(text)))
    return out


QQ_HEAD = re.compile(r"^(\d{4}-\d{1,2}-\d{1,2} \d{1,2}:\d{2}:\d{2}) (.+)$")


def parse_qq_txt(raw, aliases):
    out, cur, buf = [], None, []

    def flush():
        if cur:
            text = "\n".join(buf).strip()
            kind = "sticker" if is_sticker_text(text) else ("voice" if text.startswith("[语音") else "text")
            out.append(Msg(cur[0], cur[1], text if kind == "text" else "", kind))

    for line in raw.splitlines():
        m = QQ_HEAD.match(line)
        if m:
            flush()
            t = dt.datetime.strptime(re.sub(r"-(\d)(?=\D)", r"-0\1", m.group(1)), "%Y-%m-%d %H:%M:%S")
            cur, buf = (t, is_me(m.group(2), aliases)), []
        elif cur is not None:
            buf.append(line)
    flush()
    return out


WXCLI_LINE = re.compile(r"^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})\] (?:(.+?): )?(.*)$")


WX_PLACEHOLDER = re.compile(r"\[(图片|视频|文件|链接|位置|名片|小程序|红包|转账|动画表情|音乐|聊天记录|视频号|直播|拍一拍|系统消息|引用|分享)\]")


def parse_wechat_cli(raw, aliases):
    """wechat-cli export --format txt：头部几行元信息 + 每条「[YYYY-MM-DD HH:MM] 发送人: 内容」"""
    head = raw[:500]
    m = re.search(r"^聊天记录: (.*)$", head, re.M)
    chat_name = m.group(1).strip() if m else ""
    is_group = "类型: 群聊" in head
    out, cur = [], None

    def flush():
        if not cur:
            return
        t, sender, text = cur
        text = text.strip()
        if text.startswith(("[系统]", "[撤回]")):
            return
        if is_group:
            me = is_me(sender, aliases)
        else:  # 私聊里，对方的标签就是聊天名，其余都是自己
            me = is_me(sender, aliases) or (sender != chat_name)
        if text.startswith("[表情]") or is_sticker_text(text):  # 含「[动画表情]」
            kind = "sticker"
        elif text.startswith("[语音]"):
            kind = "voice"
        elif text.startswith("[通话]"):
            kind = "call"
        elif WX_PLACEHOLDER.match(text):  # 只认已知的非文本占位符，「[周末计划]去爬山」这类仍算文本
            kind = "other"
        else:
            kind = "text"
        out.append(Msg(t, me, text if kind == "text" else "", kind, call_seconds(text) if kind == "call" else 0))

    for line in raw.splitlines():
        mm = WXCLI_LINE.match(line)
        if mm:
            flush()
            cur = [dt.datetime.strptime(mm.group(1), "%Y-%m-%d %H:%M"), (mm.group(2) or "").strip(), mm.group(3)]
        elif cur is not None:
            cur[2] += "\n" + line
    flush()
    return out


def load_messages(path, aliases):
    raw = open_text(path)
    first = raw.lstrip().splitlines()[0] if raw.strip() else ""
    try:  # 用 CSV 解析器读表头，兼容全字段加引号的导出
        header = {h.strip().lower() for h in next(csv.reader(io.StringIO(raw.lstrip())), [])}
    except csv.Error:
        header = set()
    if first.startswith("聊天记录: ") or any(WXCLI_LINE.match(l) for l in raw.splitlines()[:50]):
        return parse_wechat_cli(raw, aliases), "微信（wechat-cli 导出）"
    # 交给 csv 的是保留换行的文本流，带引号的多行消息不会被拼成一行
    if {"issender", "strcontent"} <= header:
        return parse_memotrace(csv.DictReader(io.StringIO(raw.lstrip()))), "微信（留痕 CSV）"
    if header & {"time", "时间"} and len(header) >= 3:
        return parse_generic(csv.DictReader(io.StringIO(raw.lstrip())), aliases), "通用 CSV"
    if any(QQ_HEAD.match(l) for l in raw.splitlines()[:200]):
        return parse_qq_txt(raw, aliases), "QQ 导出 txt"
    sys.exit("没认出文件格式。支持：留痕导出的微信 CSV、QQ 导出的 txt、time,sender,content 三列的 CSV")
