# Critic run 95: a contact sheet of shots. Usage: python c95_sheet.py out.png cols width shot...
import sys
from PIL import Image
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in fs]
ims = [i.resize((w, round(i.height * w / i.width)), Image.LANCZOS) for i in ims]
h = max(i.height for i in ims); rows = -(-len(ims) // cols)
s = Image.new('RGB', (cols * (w + 6), rows * (h + 6)), 'white')
for k, i in enumerate(ims): s.paste(i, ((k % cols) * (w + 6), (k // cols) * (h + 6)))
s.save(out)
