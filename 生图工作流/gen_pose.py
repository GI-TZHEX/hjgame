# Generate a three-figure standing-pose skeleton template for OpenPose ControlNet.
# Output: ComfyUI/input/pose_3views.png  (white bg, black stick skeletons)
from PIL import Image, ImageDraw

W, H = 1536, 1024
img = Image.new('RGB', (W, H), (255, 255, 255))
d = ImageDraw.Draw(img)
BLACK = (0, 0, 0)

def figure(cx):
    hy = 140          # head center y
    d.ellipse([cx - 22, hy - 22, cx + 22, hy + 22], outline=BLACK, width=6)
    ny = hy + 28      # neck
    sy = ny + 14      # shoulders
    d.line([cx - 32, sy, cx + 32, sy], fill=BLACK, width=7)
    hipy = sy + 135   # hips
    d.line([cx - 22, hipy, cx + 22, hipy], fill=BLACK, width=7)
    d.line([cx, ny, cx, hipy], fill=BLACK, width=7)  # spine
    # arms hanging down
    d.line([cx - 32, sy, cx - 48, sy + 75], fill=BLACK, width=6)
    d.line([cx - 48, sy + 75, cx - 40, sy + 135], fill=BLACK, width=6)
    d.line([cx + 32, sy, cx + 48, sy + 75], fill=BLACK, width=6)
    d.line([cx + 48, sy + 75, cx + 40, sy + 135], fill=BLACK, width=6)
    # legs
    ky = hipy + 155
    d.line([cx - 15, hipy, cx - 17, ky], fill=BLACK, width=7)
    d.line([cx - 17, ky, cx - 22, ky + 135], fill=BLACK, width=6)
    d.line([cx + 15, hipy, cx + 17, ky], fill=BLACK, width=7)
    d.line([cx + 17, ky, cx + 22, ky + 135], fill=BLACK, width=6)
    # feet
    d.line([cx - 22, ky + 135, cx - 42, ky + 135], fill=BLACK, width=6)
    d.line([cx + 22, ky + 135, cx + 42, ky + 135], fill=BLACK, width=6)

figure(268)
figure(768)
figure(1268)

out = 'D:/' + chr(0x5DE5) + chr(0x4F5C) + '/ComfyUI_windows_portable/ComfyUI/input/pose_3views.png'
img.save(out)
print('SAVED', out)
