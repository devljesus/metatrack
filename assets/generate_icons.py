import os
import math
from PIL import Image, ImageDraw

def create_app_icon(output_dir):
    size = 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    
    # 1. Background rounded rectangle with smooth gradient
    pad = 24
    corner_radius = 110
    
    # Base squircle mask
    mask = Image.new("L", (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([pad, pad, size - pad, size - pad], radius=corner_radius, fill=255)

    # Gradient: Deep indigo to rich electric cyan-violet
    bg_gradient = Image.new("RGBA", (size, size))
    bg_draw = ImageDraw.Draw(bg_gradient)
    c1 = (15, 23, 42)    # Dark slate navy
    c2 = (30, 27, 75)    # Deep indigo
    c3 = (15, 76, 129)   # Accent

    for y in range(size):
        ratio = y / float(size)
        r = int(c1[0] * (1 - ratio) + c2[0] * ratio)
        g = int(c1[1] * (1 - ratio) + c2[1] * ratio)
        b = int(c1[2] * (1 - ratio) + c2[2] * ratio)
        bg_draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    img.paste(bg_gradient, (0, 0), mask)
    draw = ImageDraw.Draw(img)

    cx, cy = size // 2, size // 2

    # Target concentric rings (Meta / Goal symbol)
    # Outer ring
    draw.ellipse([cx - 180, cy - 180, cx + 180, cy + 180], outline=(99, 102, 241, 100), width=6)
    
    # Gradient accent ring
    draw.ellipse([cx - 140, cy - 140, cx + 140, cy + 140], outline=(14, 165, 233, 220), width=12)

    # Inner ring
    draw.ellipse([cx - 95, cy - 95, cx + 95, cy + 95], outline=(168, 85, 247, 240), width=10)

    # Bullseye center
    draw.ellipse([cx - 50, cy - 50, cx + 50, cy + 50], fill=(236, 72, 153, 255), outline=(255, 255, 255, 200), width=6)

    # Dynamic ascending trajectory arrow pointing to top-right
    arrow_line = [
        (cx - 120, cy + 120),
        (cx + 110, cy - 110)
    ]
    draw.line(arrow_line, fill=(255, 255, 255, 230), width=14)

    # Arrowhead at (cx + 110, cy - 110)
    tip = (cx + 125, cy - 125)
    p1 = (cx + 60, cy - 130)
    p2 = (cx + 130, cy - 60)
    draw.polygon([tip, p1, (cx + 85, cy - 85), p2], fill=(255, 255, 255, 255))

    # Golden star or success sparkle at target center
    draw.ellipse([cx - 18, cy - 18, cx + 18, cy + 18], fill=(250, 204, 21, 255))

    # Save PNG (512x512)
    png_path = os.path.join(output_dir, "icon.png")
    img.save(png_path, "PNG")
    print(f"Saved {png_path}")

    # Generate multi-resolution ICO for Windows installer
    ico_path = os.path.join(output_dir, "icon.ico")
    icon_sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)]
    img.save(ico_path, format="ICO", sizes=icon_sizes)
    print(f"Saved {ico_path} with sizes: {icon_sizes}")

if __name__ == "__main__":
    assets_dir = os.path.dirname(os.path.abspath(__file__))
    create_app_icon(assets_dir)
