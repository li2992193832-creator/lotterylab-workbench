"""
生成工作台应用图标（与 favicon.svg 同一套品牌图形）。
输出：
  build/icon.ico   Windows 多尺寸图标（electron-builder win.icon）
  build/icon.png   256x256 PNG（开发态窗口 / 通用用途）
依赖：Pillow（本机已装）。重新生成：python tools/make_icon.py
"""
import os
from PIL import Image, ImageDraw

SIZE = 256
BG = (10, 15, 30, 255)
GOLD = (212, 175, 55, 255)
GOLD_LIGHT = (247, 231, 166, 255)
GOLD_DARK = (184, 134, 11, 255)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, "build")
os.makedirs(BUILD, exist_ok=True)


def draw_icon(img: Image.Image) -> None:
    d = ImageDraw.Draw(img)
    # 深色圆角底
    d.rounded_rectangle([0, 0, SIZE - 1, SIZE - 1], radius=58, fill=BG)

    c = SIZE // 2
    # 外环
    d.ellipse([40, 40, 216, 216], outline=GOLD, width=10)
    # 上下双环（呼应太极/号码球意象）
    d.ellipse([96, 62, 160, 126], outline=GOLD_LIGHT, width=8)
    d.ellipse([96, 130, 160, 194], outline=GOLD_DARK, width=8)
    # 中心点
    d.ellipse([c - 13, c - 13, c + 13, c + 13], fill=GOLD)


def main() -> None:
    base = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    draw_icon(base)

    ico_path = os.path.join(BUILD, "icon.ico")
    png_path = os.path.join(BUILD, "icon.png")
    base.save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    base.save(png_path, format="PNG")
    print(f"written: {ico_path}")
    print(f"written: {png_path}")


if __name__ == "__main__":
    main()
