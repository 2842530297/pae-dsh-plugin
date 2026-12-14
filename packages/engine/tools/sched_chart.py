#!/usr/bin/env python3
"""sched_chart.py —— 调度仿真结果图：指标对比 + 并发曲线 + KV 使用率 + TTFT/TPOT 直方图 + 每步 token 构成。
从 stdin 读 JSON（scheduler.simulateFromFiles 结果），PNG 字节写 stdout。"""
import sys
import io
import json
from PIL import Image, ImageDraw

ROWS = [
    ('ttft', 'TTFT', '#2563eb'),
    ('tpot', 'TPOT', '#f59e0b'),
    ('e2e', 'E2EL', '#10b981'),
]
GROUPS = [('mean', 'Mean'), ('P50', 'P50'), ('P90', 'P90'), ('P99', 'P99')]


def draw_hist(d, vals, x0, y0, w, h, label, color):
    vals = [v for v in vals if v is not None and v > 0]
    d.rectangle([x0, y0, x0 + w, y0 + h], outline='#e2e8f0')
    d.text((x0, y0 - 14), label, fill='#64748b')
    if len(vals) < 2:
        return
    vmin, vmax = min(vals), max(vals)
    if vmax <= vmin:
        return
    nb = 22
    counts = [0] * nb
    for v in vals:
        bi = min(nb - 1, int((v - vmin) / (vmax - vmin) * nb))
        counts[bi] += 1
    maxc = max(counts) or 1
    for i, c in enumerate(counts):
        bx = x0 + i * w / nb
        bh = (c / maxc) * (h - 16)
        d.rectangle([bx + 1, y0 + h - bh, bx + w / nb - 1, y0 + h], fill=color)
    d.text((x0, y0 + h + 2), '%.3f..%.3f s' % (vmin, vmax), fill='#94a3b8')


def draw_kv(d, steps, total, x0, y0, w, h):
    d.rectangle([x0, y0, x0 + w, y0 + h], outline='#e2e8f0')
    d.text((x0, y0 - 14), 'KV cache usage over time (purple) · preempt marks (red)', fill='#64748b')
    if not steps or total <= 0:
        return
    t0 = steps[0].get('t', 0)
    t1 = steps[-1].get('t', 1) or 1
    span = max(t1 - t0, 1e-9)
    xs = lambda t: x0 + (t - t0) / span * w
    ys = lambda u: y0 + h - u * h
    prev = None
    for s in steps:
        fr = s.get('free')
        if fr is None:
            continue
        u = max(0.0, min(1.0, 1.0 - fr / total))
        x = xs(s.get('t', 0))
        y = ys(u)
        if prev is None:
            d.point((x, y), fill='#7b5cb8')
        else:
            d.line([prev, (x, y)], fill='#7b5cb8', width=2)
        prev = (x, y)
        if s.get('preempt'):
            d.line([(x, y0), (x, y0 + 6)], fill='#dc2626', width=2)
    for p in (0.0, 0.5, 1.0):
        yy = ys(p)
        d.line([(x0, yy), (x0 + w, yy)], fill='#f1f5f9', width=1)
        d.text((x0 - 26, yy - 6), '%d%%' % int(p * 100), fill='#94a3b8')


def main():
    try:
        data = json.load(sys.stdin)
    except Exception as e:
        sys.stderr.write('bad json: %s\n' % e)
        return 1
    m = data.get('metrics') or {}
    params = data.get('params') or {}
    steps = data.get('steps') or []
    ttfts = data.get('ttfts') or []
    tpots = data.get('tpots') or []
    kv_total = (params.get('kvTotalBlocks') or 0) or (
        (params.get('kvTokens') or 0) // max(1, params.get('blockSize') or 16)
    )

    W, H = 940, 950
    img = Image.new('RGB', (W, H), '#ffffff')
    d = ImageDraw.Draw(img)
    d.text((20, 12), 'Scheduler sim (mnbt=%s, mns=%s, mode=%s, bs=%s)' % (
        params.get('mnbt'), params.get('mns'), params.get('mode'), params.get('blockSize')), fill='#0f172a')

    # 1) 指标对比
    y = 40
    maxv = 1
    for key, label, color in ROWS:
        for g, _ in GROUPS:
            v = m.get(key + g)
            if v is not None:
                maxv = max(maxv, float(v))
    for key, label, color in ROWS:
        d.text((20, y + 2), label, fill='#334155')
        x = 90
        scale = (W - 90 - 40) / maxv
        for g, glabel in GROUPS:
            v = m.get(key + g)
            if v is None:
                x += 56
                continue
            w = float(v) * scale
            d.rectangle([x, y, x + w, y + 14], fill=color)
            if w > 30:
                d.text((x + 4, y), '%.2f' % v, fill='#ffffff')
            d.text((x, y + 16), glabel, fill='#64748b')
            x += max(w, 54)
        y += 44

    # 2) 并发曲线
    cy = y + 8
    ch = 150
    d.rectangle([20, cy, W - 20, cy + ch], outline='#e2e8f0')
    d.text((20, cy - 14), 'Concurrency over time (run=blue, wait=gray)', fill='#64748b')
    if steps:
        n = len(steps)
        step = max(1, n // 400)
        sampled = steps[::step]
        t0 = sampled[0]['t'] if sampled else 0
        t1 = sampled[-1]['t'] if sampled else 1
        maxc = max([s.get('run', 0) + s.get('wait', 0) for s in sampled] + [1])
        xs = lambda t: 20 + (t - t0) / max(t1 - t0, 1e-9) * (W - 40)
        ys = lambda c: cy + ch - (c / maxc) * (ch - 10)
        pts_run = [(xs(s['t']), ys(s.get('run', 0))) for s in sampled]
        if len(pts_run) > 1:
            d.polygon(pts_run + [(W - 20, cy + ch), (20, cy + ch)], fill='#dbeafe')
            d.line(pts_run, fill='#2563eb', width=2)
        pts_wait = [(xs(s['t']), ys(s.get('run', 0) + s.get('wait', 0))) for s in sampled]
        if len(pts_wait) > 1:
            d.line(pts_wait, fill='#94a3b8', width=1)

    # 3) KV 使用率
    ky = cy + ch + 30
    kh = 130
    draw_kv(d, steps[::max(1, len(steps) // 900 or 1)], kv_total, 40, ky, W - 60, kh)

    # 4) TTFT / TPOT 直方图
    hy = ky + kh + 30
    hh = 150
    half = (W - 40 - 10) // 2
    draw_hist(d, ttfts, 20, hy, half, hh, 'TTFT distribution (sim)', '#2563eb')
    draw_hist(d, tpots, 20 + half + 10, hy, half, hh, 'TPOT distribution (sim)', '#f59e0b')

    # 5) 每步 token 构成
    ty = hy + hh + 30
    th = 150
    d.rectangle([20, ty, W - 20, ty + th], outline='#e2e8f0')
    d.text((20, ty - 14), 'Tokens per step (pre=red, dec=blue)', fill='#64748b')
    if steps:
        n = len(steps)
        step = max(1, n // 500)
        sampled = steps[::step]
        t0 = sampled[0]['t'] if sampled else 0
        t1 = sampled[-1]['t'] if sampled else 1
        maxTok = max([(s.get('nPre') or 0) + (s.get('nDec') or 0) for s in sampled] + [1])
        xs = lambda t: 20 + (t - t0) / max(t1 - t0, 1e-9) * (W - 40)
        ys = lambda c: ty + th - (c / maxTok) * (th - 10)
        pre_pts = [(xs(s['t']), ys(s.get('nPre') or 0)) for s in sampled]
        dec_pts = [(xs(s['t']), ys((s.get('nPre') or 0) + (s.get('nDec') or 0))) for s in sampled]
        if len(pre_pts) > 1:
            d.polygon(pre_pts + [(W - 20, ty + th), (20, ty + th)], fill='#fee2e2')
            d.line(pre_pts, fill='#ef4444', width=2)
        if len(dec_pts) > 1:
            d.line(dec_pts, fill='#2563eb', width=1)

    thr = m.get('throughput')
    d.text((20, ty + th + 6), 'throughput %.2f tok/s, done %s, preempts %s' % (
        thr if thr is not None else 0, m.get('done'), m.get('preempts')), fill='#0f172a')

    buf = io.BytesIO()
    img.save(buf, 'PNG')
    sys.stdout.buffer.write(buf.getvalue())
    return 0


if __name__ == '__main__':
    sys.exit(main())