# CleverFox mascot: source files

- `fox3d.py`: the 3D mascot (decision 129), a Blender 4.0 script. It builds the fox from solid shapes fused into one body, paints the fur colours on, grows fur with geometry nodes, adds sunglasses, and renders in Cycles with a transparent background. Run it with:
  `blender -b -noaudio --python fox3d.py -- fox.png 160 1200 hair full 9000` (full body) or `... fox-head.png 160 560 hair head 9000` (head close-up).
- `fox-3d.png`: the full-body render, cropped (675 × 776, transparent, with a soft shadow).
- `fox-3d-head.png`: the head close-up, cropped square (390 × 390).
- `fox-original.webp` and `fox-cutout.png`: the earlier flat artwork, as provided by the owner, kept for the record.

The site uses smaller copies made from the renders: `../fox.webp` (348 × 400), `../fox-logo.webp` (head, 96 px), `../favicon-32.png` (face), `../apple-touch-icon.png` (head, 180 px) and `../og.jpg` (link-preview image, 1200 × 630, the same text with the 3D fox). These source files are not deployed with the site.
