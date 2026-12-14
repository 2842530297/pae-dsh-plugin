#!/usr/bin/env python3
"""profiling_chart.py —— Profiling 查询结果图。
get_hot_ops（ops）→ 热算子横向柱状图；get_module_breakdown（items）→ 模块耗时堆叠比例条。
从 stdin 读 JSON，PNG 字节写 stdout。"""
import sys
import io
import json
from PIL import Image, ImageDraw

COLORS = ['#2563eb', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#0ea5e9', '#f97316', '#84cc16']


def draw_bar_ops(data):
    ops = data['ops'][:15]
    n = len(ops)
    H = 60 + 26 * n + 26
    img = Image.new('RGB', (900, H), '#ffffff')
    d = ImageDraw.Draw(img)
    d.text((20, 14), 'Hot operators (%s, %s rows)' % (data.get('card') or data.get('scope') or '?', data.get('nRows')), fill='#0f172a')
    maxv = max([o.get('durUs') or 0 for o in ops] + [1])
    bx, bw = 230, 900 - 230 - 40
    y = 46
    for o in ops:
        name = o.get('name') or '?'
        val = o.get('durUs') or 0
        d.text((20, y), str(name)[:30], fill='#334155')
        w = val * bw / maxv
        d.rectangle([bx, y, bx + w, y + 16], fill='#2563eb')
        if w > 46:
            d.text((bx + 5, y + 1), '%.1f' % val, fill='#ffffff')
        d.text((bx, y + 18), '%.2f us (%s)' % (val, o.get('count')), fill='#64748b')
        y += 26
    return img


def draw_stack_items(data):
    items = data['items'][:12]
    total = sum([it.get('us') or 0 for it in items])
    W, H = 900, 320
    img = Image.new('RGB', (W, H), '#ffffff')
    d = ImageDraw.Draw(img)
    d.text((20, 14), 'Module breakdown (%s us total)' % (data.get('totalUs') or total), fill='#0f172a')

    # 堆叠比例条
    bx, by, bw, bh = 20, 54, 860, 60
    x = bx
    scale = bw / max(total, 1)
    legend = []
    for i, it in enumerate(items):
        val = it.get('us') or 0
        if val <= 0:
            continue
        color = COLORS[i % len(COLORS)]
        w = val * scale
        d.rectangle([x, by, x + w, by + bh], fill=color, outline='#ffffff')
        if w > 40:
            pct = it.get('pct')
            d.text((x + 5, by + bh / 2 - 7), '%s' % (str(pct) + '%' if pct is not None else '%.0f' % val), fill='#ffffff')
        legend.append((it.get('key') or it.get('label') or '?', color, val, it.get('pct')))
        x += w

    # 图例
    lx, ly = 20, 140
    col = 0
    for key, color, val, pct in legend:
        cx = lx + (col % 3) * 290
        cy = ly + (col // 3) * 24
        d.rectangle([cx, cy, cx + 12, cy + 12], fill=color)
        label = '%.0f%% %s' % (pct if pct is not None else 0, str(key)[:18])
        d.text((cx + 18, cy - 2), label, fill='#334155')
        col += 1
    return img


def main():
    try:
        data = json.load(sys.stdin)
    except Exception as e:
        sys.stderr.write('bad json: %s\n' % e)
        return 1
    if isinstance(data.get('ops'), list) and data['ops']:
        img = draw_bar_ops(data)
    elif isinstance(data.get('items'), list) and data['items']:
        img = draw_stack_items(data)
    else:
        sys.stderr.write('no ops/items in result\n')
        return 1
    buf = io.BytesIO()
    img.save(buf, 'PNG')
    sys.stdout.buffer.write(buf.getvalue())
    return 0


if __name__ == '__main__':
    sys.exit(main())