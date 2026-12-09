"""读取 profile（成员、故事线、站点文案等手填信息）和写出结果。"""
import json
import os


def load_profile(path):
    """
    profile 里引用的其他文件（如 cards.file）按 profile 所在目录解析。
    同目录下有 senders.json 时一并读入：聊天导出里的发送者 id / 名字、牌局里的名字 → 成员 key，
    格式：{"members": {"<key>": {"ids": [...], "aliases": [...]}}, "cards": {"牌局里的名字": "<key>"}}
    """
    with open(path, encoding="utf-8") as f:
        profile = json.load(f)
    base = os.path.dirname(os.path.abspath(path))
    profile["_base"] = base
    senders_path = os.path.join(base, "senders.json")
    if os.path.exists(senders_path):
        with open(senders_path, encoding="utf-8") as f:
            senders = json.load(f)
        for m in profile.get("members", []):
            extra = senders.get("members", {}).get(m["key"], {})
            m["ids"] = m.get("ids", []) + extra.get("ids", [])
            m["aliases"] = m.get("aliases", []) + extra.get("aliases", [])
        if senders.get("cards") and profile.get("cards"):
            profile["cards"].setdefault("alias", {}).update(senders["cards"])
    return profile


def resolve(profile, rel):
    return os.path.join(profile.get("_base", "."), rel)


def write_json(data, path):
    """群像版：写成 JSON，前端按 RecapData 类型直接 import"""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def write_data_js(data, path, note):
    """双人版模板（templates/duo）用 <script src="data.js"> 读全局变量"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"// 由 build_data.py 生成{note}，可以手动微调\nwindow.DATA = ")
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write(";\n")
