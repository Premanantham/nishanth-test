"""Generate realistic heirloom handwritten-style recipe card PNG images for CookbookCloud demo & OCR testing."""
import os
import random
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont, ImageFilter
except ImportError:
    raise SystemExit("Pillow not installed. Run: python -m pip install pillow")

OUT_DIR = Path(__file__).resolve().parent.parent / "uploads"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


HAND_FONTS = [
    r"C:\Windows\Fonts\segoepr.ttf",
    r"C:\Windows\Fonts\segoeprb.ttf",
    r"C:\Windows\Fonts\Inkfree.ttf",
    r"C:\Windows\Fonts\comic.ttf",
    r"C:\Windows\Fonts\georgia.ttf",
]
HAND_BOLD_FONTS = [
    r"C:\Windows\Fonts\segoeprb.ttf",
    r"C:\Windows\Fonts\comicbd.ttf",
    r"C:\Windows\Fonts\georgiab.ttf",
]
SERIF_FONTS = [
    r"C:\Windows\Fonts\georgiab.ttf",
    r"C:\Windows\Fonts\timesbd.ttf",
]


def make_card(filename, title, meta, sections, bg=(250, 244, 230), ink=(44, 38, 35), accent=(176, 78, 56), tilt=0.0, seed=42):
    random.seed(seed)
    w, h = 1100, 760
    img = Image.new("RGB", (w, h), bg)
    draw = ImageDraw.Draw(img)

    # Subtle paper grain
    for _ in range(4200):
        px = random.randint(0, w - 1)
        py = random.randint(0, h - 1)
        delta = random.randint(-9, 7)
        c = tuple(max(0, min(255, ch + delta)) for ch in bg)
        img.putpixel((px, py), c)

    draw = ImageDraw.Draw(img)
    # Soft aged border vignette
    draw.rectangle([14, 14, w - 15, h - 15], outline=(215, 200, 178), width=3)

    # Subtle index-card red top header line and blue ruled lines
    draw.line([(46, 118), (w - 46, 118)], fill=(208, 128, 120), width=3)
    for y in range(156, h - 42, 34):
        draw.line([(46, y), (w - 46, y)], fill=(196, 212, 224), width=1)

    # Subtle coffee-ring smudge corner
    ring_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring_layer)
    rd.ellipse([w - 170, h - 155, w - 52, h - 38], outline=(165, 126, 86, 42), width=5)
    rd.ellipse([w - 166, h - 151, w - 56, h - 42], outline=(185, 148, 108, 22), width=2)
    img = Image.alpha_composite(img.convert("RGBA"), ring_layer).convert("RGB")
    draw = ImageDraw.Draw(img)

    title_font = load_font(HAND_BOLD_FONTS, 34)
    meta_font = load_font(HAND_FONTS, 20)
    sec_font = load_font(SERIF_FONTS, 21)
    body_font = load_font(HAND_FONTS, 20)

    draw.text((62, 36), title, fill=accent, font=title_font)
    draw.text((62, 84), meta, fill=(98, 82, 68), font=meta_font)

    y = 132
    for heading, lines in sections:
        draw.text((62, y), heading, fill=accent, font=sec_font)
        y += 30
        for line in lines:
            draw.text((70, y), line, fill=ink, font=body_font)
            y += 34
        y += 12

    if tilt:
        # Place on warm tabletop background when tilted for realistic photo-scan feel
        canvas = Image.new("RGB", (w + 60, h + 60), (222, 210, 194))
        rotated = img.rotate(tilt, resample=Image.BICUBIC, expand=True, fillcolor=(222, 210, 194))
        ox = (canvas.width - rotated.width) // 2
        oy = (canvas.height - rotated.height) // 2
        canvas.paste(rotated, (ox, oy))
        img = canvas

    img = img.filter(ImageFilter.SMOOTH_MORE).filter(ImageFilter.SHARPEN)
    out_path = OUT_DIR / filename
    img.save(out_path, format="PNG")
    print(f"Generated {out_path}")


make_card(
    "sample-cinnamon-pancakes.png",
    "Abuela's Cinnamon Buttermilk Pancakes",
    "Serves: 4   |   Prep: 10 mins   |   Cook: 15 mins   |   From the kitchen of: Abuela Carmen, 1978",
    [
        (
            "Ingredients:",
            [
                "1 1/2 cups all-purpose flour",
                "2 tbsp brown sugar",
                "1 tsp ground cinnamon",
                "1 tsp baking powder",
                "1/2 tsp baking soda",
                "1/4 tsp kosher salt",
                "1 1/4 cups buttermilk, room temperature",
                "1 large egg, beaten",
                "3 tbsp unsalted butter, melted",
                "1 tsp pure vanilla extract",
            ],
        ),
        (
            "Instructions:",
            [
                "1. Whisk flour, sugar, cinnamon, baking powder, soda, and salt.",
                "2. Whisk buttermilk, egg, melted butter, and vanilla separately.",
                "3. Fold wet into dry until just combined; keep a few lumps.",
                "4. Rest 10 minutes, then cook 1/4-cup scoops on a warm griddle.",
            ],
        ),
    ],
    bg=(252, 245, 229),
    ink=(42, 34, 30),
    accent=(166, 68, 44),
    tilt=0.0,
    seed=11,
)

make_card(
    "sample-tomato-soup.png",
    "Roasted Tomato Basil Soup",
    "Serves: 6   |   Prep: 15 mins   |   Cook: 45 mins   |   By: Tia Rosa, 1994",
    [
        (
            "Ingredients:",
            [
                "3 lbs ripe Roma tomatoes, halved",
                "1 large yellow onion, quartered",
                "6 cloves garlic, unpeeled",
                "3 tbsp olive oil",
                "2 cups vegetable broth",
                "1/2 cup fresh basil leaves",
                "1/3 cup heavy cream",
                "1 tsp sea salt",
            ],
        ),
        (
            "Instructions:",
            [
                "1. Preheat oven to 425 F and toss vegetables with oil and salt.",
                "2. Roast 35 minutes until deeply caramelized and blistered.",
                "3. Squeeze roasted garlic and simmer with broth for 10 minutes.",
                "4. Blend smooth with fresh basil, then swirl in warm cream.",
            ],
        ),
    ],
    bg=(242, 247, 236),
    ink=(38, 42, 36),
    accent=(68, 102, 72),
    tilt=-2.4,
    seed=22,
)

make_card(
    "sample-lemon-cake.png",
    "Aunt Sofia's Lemon Olive Oil Cake",
    "Serves: 8   |   Prep: 15 mins   |   Cook: 40 mins   |   By: Aunt Sofia, 1986",
    [
        (
            "Ingredients:",
            [
                "2 cups all-purpose flour",
                "1 1/4 cups granulated sugar",
                "3 tbsp fresh lemon zest",
                "3 large eggs, room temperature",
                "3/4 cup extra-virgin olive oil",
                "1/2 cup fresh lemon juice",
                "1 1/2 tsp baking powder",
                "1/2 tsp fine salt",
            ],
        ),
        (
            "Instructions:",
            [
                "1. Preheat oven to 350 F and line a 9-inch springform pan.",
                "2. Rub lemon zest into sugar, then whisk in eggs until pale.",
                "3. Stream in olive oil and lemon juice, then fold in dry mix.",
                "4. Bake 40 minutes until golden; cool before dusting sugar.",
            ],
        ),
    ],
    bg=(253, 249, 232),
    ink=(48, 38, 28),
    accent=(162, 118, 38),
    tilt=1.4,
    seed=33,
)
