"""各模块共用的小工具：时间解析、短句归一化、比例"""
import datetime as dt
import re


STOP = {"嗯", "嗯嗯", "哦", "哦哦", "噢", "好", "好的", "好滴", "ok", "OK", "Ok", "是", "对", "对的",
        "啊", "额", "呃", "行", "可以", "1", "？", "?", "。", "…", "...", "收到"}


WEEK = "一二三四五六日"


def parse_time(s):
    s = str(s).strip()
    if re.fullmatch(r"\d{9,11}", s):
        return dt.datetime.fromtimestamp(int(s))
    for f in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y/%m/%d %H:%M:%S", "%Y/%m/%d %H:%M"):
        try:
            return dt.datetime.strptime(s, f)
        except ValueError:
            pass
    raise ValueError(f"看不懂的时间格式：{s!r}")


def normalize(text):
    t = text.strip()
    t = re.sub(r"(.)\1{3,}", r"\1\1\1\1", t)  # 哈哈哈哈哈哈 → 哈哈哈哈
    t = re.sub(r"[!！~～。.，,？?]+$", "", t)
    return t


def pct(a, b):
    tot = a + b
    if not tot:
        return 50, 50
    x = round(a / tot * 100)
    return x, 100 - x
