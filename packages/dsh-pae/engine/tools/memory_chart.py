#!/usr/bin/env python3
"""memory_chart.py —— 显存估算结果综合图：KPI 卡组 + 显存构成堆叠条 + KV 环形图。
从 stdin 读 JSON（pae_memory_estimate 的 slim 结果），PNG 字节写 stdout。"""
import sys
import io
import json
import math
from PIL import Image, ImageDraw

PARTS = [
    ('weight_per_rank', 'Weight', '#2563eb'),
    ('peak_activation', 'Activation', '#f59e0b'),
    ('non_torch', 'Non-torch', '#10b981'),
    ('npu_graph', 'NPU graph', '#8b5cf6'),
    ('available_kv', 'KV cache', '#ef4444'),
]


def draw_card(d, x, y, w, h, label, value, unit, color):
    d.rounded_rectangle([x, y, x + w, y + h], radius=8, fill='#f8fafc', outline='#e2e8f0')
    d.text((x + 12, y + 10), label, fill='#64748b')
    d.text((x + 12, y + 30), str(value), fill=color)
    d.text((x + 12 + len(str(value)) * 8 + 6, y + 36), unit, fill='#94a3b8')


def fmt_gb(v):
    v = float(v or 0)
    if v >= 0.1:
        return '%.3f G' % v
    if v >= 0.001:
        return '%.1f M' % (v * 1024)
    return '%.0f K' % (v * 1024 * 1024)


def main():
    try:
        data = json.load(sys.stdin)
    except Exception as e:
        sys.stderr.write('bad json: %s\n' % e)
        return 1

    gib = data.get('gib') or {}
    pool = data.get('pool') or {}
    conc = data.get('concurrency') or {}
    combo = (data.get('combo') or {}).get('label') or '?'
    model = (data.get('assumptions') or {}).get('model') or '?'
    total = max(0.0001, float(gib.get('vllm_budget') or 0))
    hbm = float(gib.get('npu_hbm') or 0)
    free = float(gib.get('free_hbm') or 0)
    kv = float(gib.get('available_kv') or 0)

    wm = data.get('weight_modules') or []
    table_h = 0
    if wm:
        table_h = 46 + min(len(wm), 200) * 17 + 26
    W, H = 920, 720 + table_h
    img = Image.new('RGB', (W, H), '#ffffff')
    d = ImageDraw.Draw(img)
    d.text((20, 12), 'Per-rank memory (%s / %s)' % (model, combo), fill='#0f172a')

    # KPI 卡组
    kpi_y = 42
    cards = [
        ('KV Cache Size', pool.get('tokens'), 'tokens', '#0f172a'),
        ('Per Token', pool.get('kv_bytes_per_token'), 'B/tok', '#0f172a'),
        ('Max Concurrency', conc.get('effective'), '', '#0f172a'),
    ]
    cw = (W - 40 - 2 * 12) // 3
    for i, (label, value, unit, color) in enumerate(cards):
        draw_card(d, 20 + i * (cw + 12), kpi_y, cw, 60, label, value, unit, color)

    # 堆叠条
    bx, by, bw, bh = 20, 118, 880, 56
    x = bx
    scale = bw / total
    for key, label, color in PARTS:
        val = float(gib.get(key) or 0)
        if val <= 0:
            continue
        w = val * scale
        d.rectangle([x, by, x + w, by + bh], fill=color, outline='#ffffff')
        if w > 44:
            d.text((x + 6, by + bh / 2 - 7), '%.1f' % val, fill='#ffffff')
        x += w
    d.text((20, by + bh + 6), 'Memory composition (vLLM budget %.2f GiB / NPU HBM %.1f GiB)' % (total, hbm), fill='#64748b')

    # 图例（左侧）
    lx, ly = 20, 200
    for key, label, color in PARTS:
        val = float(gib.get(key) or 0)
        d.rectangle([lx, ly, lx + 14, ly + 14], fill=color)
        d.text((lx + 20, ly - 1), '%s: %.2f GiB' % (label, val), fill='#334155')
        ly += 24

    # KV 环形图（右侧）
    cx, cy, r0, r1 = 700, 250, 78, 110
    kv_frac = (kv / free) if free > 0 else 0
    kv_frac = min(1.0, max(0.0, kv_frac))
    d.pieslice([cx - r1, cy - r1, cx + r1, cy + r1], 0, 360, fill='#e2e8f0')
    if kv_frac > 0:
        d.pieslice([cx - r1, cy - r1, cx + r1, cy + r1], -90, -90 + 360 * kv_frac, fill='#ef4444')
    d.ellipse([cx - r0, cy - r0, cx + r0, cy + r0], fill='#ffffff')
    d.text((cx - 40, cy - 12), '%.0f%%' % (kv_frac * 100), fill='#0f172a')
    d.text((cx - 70, cy + 10), 'KV of free HBM', fill='#64748b')
    d.text((cx - 90, cy + 34), '%.2f GiB' % kv, fill='#ef4444')

    # 并发推导表
    cy2 = 410
    d.text((20, cy2), 'Concurrency derivation', fill='#0f172a')
    crows = [
        ('effective', conc.get('effective')),
        ('steady_end', conc.get('steady_end')),
        ('admission_wave1', conc.get('admission_wave1')),
        ('memory', conc.get('memory')),
        ('max_num_seqs', conc.get('max_num_seqs')),
        ('typical', conc.get('typical')),
    ]
    yy = cy2 + 22
    for k, v in crows:
        d.text((20, yy), '%-18s %s' % (k, v), fill='#334155')
        yy += 20

    # 权重分片表（逐模块，Main / Spec 两块同列，含分片与每卡 GiB）
    if wm:
        ty = cy2 + 22 + 6 * 20 + 16
        d.text((20, ty), 'Weight shard table (per module, %d rows)' % len(wm), fill='#0f172a')
        ty += 24
        d.text((20, ty), 'module', fill='#64748b')
        d.text((330, ty), 'shard', fill='#64748b')
        d.text((430, ty), 'full', fill='#64748b')
        d.text((530, ty), 'per-rank', fill='#64748b')
        ty += 20
        total_per = 0.0
        for r in wm[:200]:
            mod = (r.get('module') or '') or '(unnamed)'
            if len(mod) > 42:
                mod = mod[:41] + '…'
            per_g = (r.get('per_bytes') or 0) / 1e9
            full_g = (r.get('full_bytes') or 0) / 1e9
            total_per += per_g
            tag = (r.get('category') or '') or (r.get('mod') or '')
            d.text((20, ty), ('[%s] ' % tag if tag else '') + mod, fill='#334155')
            d.text((330, ty), str(r.get('shard') or ''), fill='#64748b')
            d.text((430, ty), fmt_gb(full_g), fill='#64748b')
            d.text((530, ty), fmt_gb(per_g), fill='#0f172a')
            ty += 17
        if len(wm) > 200:
            d.text((20, ty), '… 共 %d 行，仅列前 200 行' % len(wm), fill='#94a3b8')
            ty += 17
        d.text((20, ty + 2), '合计 每卡 %.3f GiB' % total_per, fill='#0f172a')

    buf = io.BytesIO()
    img.save(buf, 'PNG')
    sys.stdout.buffer.write(buf.getvalue())
    return 0


if __name__ == '__main__':
    sys.exit(main())
