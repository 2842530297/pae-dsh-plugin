#!/usr/bin/env python3
"""host_chart.py —— Host CPU 分析图：线程 TopN 堆叠柱状图 + 每 CPU runningUs 柱状图。
从 stdin 读 JSON（host.context 结果），PNG 字节写 stdout。"""
import sys
import io
import json
from PIL import Image, ImageDraw

COLORS = {'running': '#2563eb', 'preempt': '#f59e0b', 'resource': '#ef4444', 'irq': '#8b5cf6'}


def main():
    try:
        data = json.load(sys.stdin)
    except Exception as e:
        sys.stderr.write('bad json: %s\n' % e)
        return 1
    threads = (data.get('threads') or [])[:12]
    by_cpu = data.get('byCpu') or {}
    fmt = data.get('format') or '?'

    n = len(threads)
    n_cpu = len(by_cpu)
    H = 70 + 34 * max(1, n) + (80 if n_cpu else 0) + 30
    img = Image.new('RGB', (900, H), '#ffffff')
    d = ImageDraw.Draw(img)
    d.text((20, 14), 'Host CPU trace (%s)' % fmt, fill='#0f172a')

    # 线程 TopN 堆叠柱
    maxv = max([t.get('runningUs') or 0 for t in threads] + [1])
    bx, bw = 190, 900 - 190 - 40
    y = 50
    for t in threads:
        comm = str(t.get('comm') or '?')[:22]
        running = t.get('runningUs') or 0
        preempt = t.get('preemptUs') or 0
        resource = t.get('resourceUs') or 0
        d.text((20, y), comm, fill='#334155')
        x = bx
        scale = bw / maxv
        for key, val in (('running', running), ('preempt', preempt), ('resource', resource)):
            w = val * scale
            if w > 0.5:
                d.rectangle([x, y, x + w, y + 16], fill=COLORS[key])
            x += w
        d.text((bx, y + 18), 'run %d  preempt %d  resource %d' % (running, preempt, resource), fill='#64748b')
        y += 34

    # 每 CPU runningUs
    if n_cpu:
        cy = y + 10
        d.text((20, cy - 14), 'Per-CPU runningUs', fill='#0f172a')
        cpus = sorted(by_cpu.keys(), key=lambda k: int(k))
        cmax = max([by_cpu[k] or 0 for k in cpus] + [1])
        cw = (900 - 40) / max(1, n_cpu)
        for i, k in enumerate(cpus):
            val = by_cpu[k] or 0
            bh = (val / cmax) * 44
            x0 = 20 + i * cw
            d.rectangle([x0 + 2, cy + 44 - bh, x0 + cw - 4, cy + 44], fill='#2563eb')
            d.text((x0 + 2, cy + 46), 'cpu%s' % k, fill='#64748b')

    buf = io.BytesIO()
    img.save(buf, 'PNG')
    sys.stdout.buffer.write(buf.getvalue())
    return 0


if __name__ == '__main__':
    sys.exit(main())