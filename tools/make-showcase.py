# -*- coding: utf-8 -*-
"""生成 GitHub 展示物料：社交预览封面 + 九页界面展示板。

所有界面图都来自 design-shots/screenshots/ 的真实运行截图，只做裁切、圆角、
投影与排版，不重绘任何界面内容；文字由系统字体绘制，避免出现错字。
"""
from __future__ import annotations

import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "design-shots", "screenshots")
OUT = os.path.join(ROOT, "design-shots")

# ---------- 配色（深海蓝数据实验室） ----------
BG_TOP = (10, 18, 29)
BG_BOTTOM = (19, 41, 61)
CARD = (15, 27, 40)
LINE = (32, 54, 74)
TEXT_MAIN = (234, 242, 250)
TEXT_SUB = (143, 169, 191)
TEXT_DIM = (106, 131, 153)
ACCENT = (78, 168, 224)
ACCENT_SOFT = (111, 168, 208)

FONT_DIR = r"C:\Windows\Fonts"


def load_font(names, size):
    """按优先顺序尝试多个字体文件，全部失败则回退默认字体。"""
    for name in names:
        path = os.path.join(FONT_DIR, name)
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size, index=0)
            except Exception:
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    continue
    return ImageFont.load_default()


def zh_bold(size):
    return load_font(["msyhbd.ttc", "msyh.ttc", "simhei.ttf"], size)


def zh_regular(size):
    return load_font(["msyh.ttc", "simsun.ttc", "simhei.ttf"], size)


def en_bold(size):
    return load_font(["segoeuib.ttf", "arialbd.ttf"], size)


def en_regular(size):
    return load_font(["segoeui.ttf", "arial.ttf"], size)


def vertical_gradient(size, top, bottom):
    w, h = size
    img = Image.new("RGB", (1, h))
    px = img.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        px[0, y] = (
            int(top[0] + (bottom[0] - top[0]) * t),
            int(top[1] + (bottom[1] - top[1]) * t),
            int(top[2] + (bottom[2] - top[2]) * t),
        )
    return img.resize((w, h), Image.BILINEAR)


def rounded_shot(path, box_w, radius=12):
    """读入截图并按目标宽度等比缩放，返回 (RGBA 图, 宽, 高)。"""
    im = Image.open(path).convert("RGB")
    w, h = im.size
    box_h = int(round(box_w * h / w))
    im = im.resize((box_w, box_h), Image.LANCZOS)

    # 圆角遮罩
    mask = Image.new("L", (box_w, box_h), 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, box_w - 1, box_h - 1], radius=radius, fill=255)

    rounded = Image.new("RGBA", (box_w, box_h), (0, 0, 0, 0))
    rounded.paste(im, (0, 0), mask)
    return rounded, box_w, box_h


def paste_with_shadow(base, shot, pos, radius=12, blur=26, offset=(0, 16), alpha=105):
    x, y = pos
    w, h = shot.size

    shadow = Image.new("RGBA", (w + blur * 4, h + blur * 4), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle(
        [blur * 2, blur * 2, blur * 2 + w, blur * 2 + h],
        radius=radius, fill=(0, 0, 0, alpha),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(shadow, (x - blur * 2 + offset[0], y - blur * 2 + offset[1]))

    # 细描边，让截图在深底上有边界感
    border = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(border).rounded_rectangle(
        [0, 0, w - 1, h - 1], radius=radius,
        outline=(48, 78, 104, 190), width=1,
    )
    base.alpha_composite(shot, (x, y))
    base.alpha_composite(border, (x, y))


def draw_chip(draw, xy, text, font, fg=ACCENT_SOFT, border=(40, 70, 95), pad_x=14, pad_y=7):
    x, y = xy
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    w, h = tw + pad_x * 2, th + pad_y * 2
    draw.rounded_rectangle([x, y, x + w, y + h], radius=h // 2, outline=border, width=1)
    draw.text((x + pad_x, y + pad_y - bbox[1]), text, font=font, fill=fg)
    return w


# =========================================================
# 1. 社交预览封面 1280 x 640
# =========================================================
def make_social_preview():
    W, H = 1280, 640
    canvas = vertical_gradient((W, H), BG_TOP, BG_BOTTOM).convert("RGBA")

    # 左上角柔光
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-260, -300, 620, 380], fill=(41, 96, 140, 46))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    canvas = Image.alpha_composite(canvas, glow)

    d = ImageDraw.Draw(canvas)

    # 右侧界面图
    shot, sw, sh = rounded_shot(os.path.join(SHOTS, "01-dashboard.png"), 624, radius=13)
    sx = W - 58 - sw
    sy = (H - sh) // 2 - 26
    paste_with_shadow(canvas, shot, (sx, sy), radius=13, blur=18, offset=(0, 10), alpha=90)
    d = ImageDraw.Draw(canvas)

    # 左侧文案
    lx = 64
    d.text((lx, 92), "PORTFOLIO   /   DESKTOP APPLICATION", font=en_regular(14), fill=ACCENT_SOFT)

    d.text((lx, 124), "LotteryLab", font=en_bold(62), fill=TEXT_MAIN)
    d.text((lx + 2, 212), "彩研工作台", font=zh_bold(32), fill=(203, 222, 238))

    d.line([lx, 272, lx + 404, 272], fill=LINE, width=1)

    body = zh_regular(19)
    lines = [
        "Electron 45  ·  Vue 3.5  ·  node:sqlite",
        "本地知识库 / ECharts 可视化 / SSE 流式 AI 解读",
        "311 项单测  ·  CI 全绿  ·  NSIS 自动更新",
    ]
    for i, line in enumerate(lines):
        d.text((lx, 296 + i * 33), line, font=body, fill=TEXT_SUB)

    # 底部小标签
    chip_font = en_regular(14)
    cx = lx
    for label in ["MIT License", "Windows x64", "v1.0.1"]:
        w = draw_chip(d, (cx, 420), label, chip_font)
        cx += w + 12

    # 左下角合规小字
    d.text((lx, 496), "公开数据研究 · 不投注 · 不预测 · 不荐号", font=zh_regular(15), fill=(122, 148, 170))
    d.text((lx, 524), "研究演示用途，历史统计不代表未来概率", font=zh_regular(14), fill=(96, 120, 142))

    # 顶部与底部 1px 亮线，增加"屏幕感"
    d.line([0, 0, W, 0], fill=(40, 74, 104), width=1)

    out = os.path.join(OUT, "social-preview.png")
    canvas.convert("RGB").save(out, "PNG", optimize=True)
    print("saved:", out, canvas.size)


# =========================================================
# 2. 九页界面展示板 1800 x 1500
# =========================================================
PAGES = [
    ("01-dashboard.png", "数据看板", "知识库总览、同步状态与彩种入口"),
    ("02-records.png", "开奖记录", "按期号倒序浏览、加载更多、CSV 导出"),
    ("03-trend.png", "走势图表", "和值 / 频次 / 奇偶分布，折线柱状饼图"),
    ("04-heatmap.png", "热力统计", "频次、遗漏、冷热、区间与尾数统计"),
    ("05-schemes.png", "方案研究", "纯本地随机模拟，逐球展示权重依据"),
    ("06-data.png", "数据管理", "数据集状态、单类与全量同步、终端日志"),
    ("07-settings.png", "系统设置", "外观、数据、自动更新与高级偏好"),
    ("08-agreement.png", "用户协议", "服务性质、结果声明与禁止用途"),
    ("09-privacy.png", "隐私政策", "数据范围、存储位置与用户权利"),
]


def make_showcase():
    W = 1800
    cols, gap = 3, 28
    margin = 56
    card_w = (W - margin * 2 - gap * (cols - 1)) // cols
    radius = 12

    # 先算行高：按第一张图的宽高比
    probe = Image.open(os.path.join(SHOTS, PAGES[0][0]))
    pw, ph = probe.size
    card_h = int(round(card_w * ph / pw))

    label_h = 58
    row_gap = 30
    header_h = 196
    footer_h = 96
    H = header_h + (card_h + label_h + row_gap) * 3 - row_gap + footer_h

    canvas = vertical_gradient((W, H), BG_TOP, BG_BOTTOM).convert("RGBA")

    # 顶部柔光
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-300, -520, 1200, 300], fill=(38, 92, 134, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    canvas = Image.alpha_composite(canvas, glow)

    d = ImageDraw.Draw(canvas)

    # 标题区
    d.text((margin, 58), "LotteryLab 彩研工作台", font=zh_bold(50), fill=TEXT_MAIN)
    d.text(
        (margin, 126),
        "Electron 45 + Vue 3.5 桌面端  ·  九个界面  ·  真实运行截图",
        font=zh_regular(19), fill=TEXT_SUB,
    )
    d.text(
        (margin, 156),
        "本地 SQLite 知识库 / ECharts 可视化 / SSE 流式 AI / 自动更新与 NSIS 打包",
        font=zh_regular(16), fill=TEXT_DIM,
    )
    d.line([margin, 178, W - margin, 178], fill=LINE, width=1)

    for idx, (fname, title, desc) in enumerate(PAGES):
        row, col = divmod(idx, cols)
        x = margin + col * (card_w + gap)
        y = header_h + row * (card_h + label_h + row_gap)

        shot, _, _ = rounded_shot(os.path.join(SHOTS, fname), card_w, radius=radius)
        paste_with_shadow(canvas, shot, (x, y), radius=radius, blur=20, offset=(0, 12), alpha=95)
        d = ImageDraw.Draw(canvas)

        # 标签行
        d.text((x, y + card_h + 14), f"{idx + 1:02d}", font=en_bold(15), fill=ACCENT)
        d.text((x + 34, y + card_h + 12), title, font=zh_bold(19), fill=TEXT_MAIN)
        d.text((x, y + card_h + 40), desc, font=zh_regular(14), fill=TEXT_DIM)

    # 底部合规线
    d.line([margin, H - 58, W - margin, H - 58], fill=(24, 42, 58), width=1)
    d.text(
        (margin, H - 44),
        "仅用于公开数据学习、可视化研究与本地模拟体验  ·  不投注 / 不售彩 / 不预测 / 不荐号",
        font=zh_regular(14), fill=(88, 110, 130),
    )

    out = os.path.join(OUT, "showcase-9pages.png")
    canvas.convert("RGB").save(out, "PNG", optimize=True)
    print("saved:", out, canvas.size)


if __name__ == "__main__":
    make_social_preview()
    make_showcase()
