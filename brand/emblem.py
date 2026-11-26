"""Generates brand/emblem.svg: orange and lime half slices with leaves, drawn from scratch.

Run: python3 brand/emblem.py   (then brand/render.sh makes the 4K PNG)
"""
import math
import random
from pathlib import Path

random.seed(7)
R = 300                      # slice radius
THETA = -38                  # angle of the cut line (degrees, screen coords)
GAP = 16                     # half the gap between the two halves
SLIDE = 0.30 * R             # lime is shifted along the cut line
CX, CY = 500, 520            # centre of the whole composition

ORANGE = dict(id="o", segs=5, peel=("#FFB347", "#F07A12", "#C9500A"), pith="#FFF4DC",
              flesh=("#FFD36B", "#FFA62B", "#F98510"), light="#FFF0C2", dark="#E56A06", zest="#B94604", side="#F39A3A")
LIME = dict(id="l", segs=5, peel=("#B5DC52", "#79B52A", "#3F7D14"), pith="#F7FBE3",
            flesh=("#F1F9B4", "#CDE873", "#A3CF3C"), light="#FBFFE6", dark="#86B82A", zest="#2F6A0E")


def f(v):
    return f"{v:.2f}"


def pol(c, r, a):
    return c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a))


def half_disc(c, r, a0):
    """Half disc from angle a0 clockwise to a0+180 (two quarter arcs)."""
    p0, p1, p2 = pol(c, r, a0), pol(c, r, a0 + 90), pol(c, r, a0 + 180)
    return (f"M{f(p0[0])},{f(p0[1])} A{f(r)},{f(r)} 0 0 1 {f(p1[0])},{f(p1[1])} "
            f"A{f(r)},{f(r)} 0 0 1 {f(p2[0])},{f(p2[1])} Z")


def wedge(c, ro, pa, pb, m):
    """Segment between angles pa<pb, edges pushed inwards by m (membrane), outer radius ro."""
    def edge_pt(phi, sign, rad):
        u = (math.cos(math.radians(phi)), math.sin(math.radians(phi)))
        n = (-u[1] * sign, u[0] * sign)
        t = math.sqrt(rad * rad - m * m)
        return c[0] + t * u[0] + m * n[0], c[1] + t * u[1] + m * n[1]
    half = math.radians((pb - pa) / 2)
    apex = pol(c, m / math.sin(half), (pa + pb) / 2)
    a1, b1 = edge_pt(pa, 1, ro), edge_pt(pb, -1, ro)
    return (f"M{f(apex[0])},{f(apex[1])} L{f(a1[0])},{f(a1[1])} "
            f"A{f(ro)},{f(ro)} 0 0 1 {f(b1[0])},{f(b1[1])} Z"), m / math.sin(half)


def slice_svg(fr, c, a0):
    """One half slice: thickness, peel with zest pores, pith, juicy segments, gloss."""
    k, out, defs = fr["id"], [], []
    p1, p2, p3 = fr["peel"]
    defs.append(f'<radialGradient id="{k}peel" gradientUnits="userSpaceOnUse" cx="{f(c[0])}" cy="{f(c[1])}" r="{R}">'
                f'<stop offset=".86" stop-color="{p1}"/><stop offset=".94" stop-color="{p2}"/>'
                f'<stop offset="1" stop-color="{p3}"/></radialGradient>')
    f1, f2, f3 = fr["flesh"]
    defs.append(f'<radialGradient id="{k}flesh" gradientUnits="userSpaceOnUse" cx="{f(c[0])}" cy="{f(c[1])}" r="{R}">'
                f'<stop offset=".1" stop-color="{f1}"/><stop offset=".5" stop-color="{f2}"/>'
                f'<stop offset=".84" stop-color="{f3}"/></radialGradient>')
    # thickness of the slice (darker rim seen below)
    out.append(f'<path d="{half_disc((c[0], c[1] + R * .04), R, a0)}" fill="{fr.get("side", p3)}"/>')
    out.append(f'<path d="{half_disc(c, R, a0)}" fill="url(#{k}peel)"/>')
    # zest pores on the peel
    for _ in range(260):
        a, rr = a0 + 2 + random.random() * 176, R * (0.905 + random.random() * 0.085)
        x, y = pol(c, rr, a)
        col, op = (fr["zest"], .28) if random.random() < .6 else ("#FFFFFF", .22)
        out.append(f'<circle cx="{f(x)}" cy="{f(y)}" r="{f(R * (.004 + random.random() * .005))}" fill="{col}" opacity="{op}"/>')
    out.append(f'<path d="{half_disc(c, R * .895, a0)}" fill="{fr["pith"]}"/>')
    n, mem, rr = fr["segs"], R * .02, R * .035
    step = 180 / n
    for i in range(n):
        pa, pb = a0 + i * step, a0 + (i + 1) * step
        d, apex_r = wedge(c, R * .835 - rr, pa, pb, mem + rr)
        cid = f"{k}c{i}"
        clip_d, _ = wedge(c, R * .835 - rr * .25, pa, pb, mem + rr * .25)   # almost the full rounded segment
        defs.append(f'<clipPath id="{cid}"><path d="{clip_d}"/></clipPath>')
        out.append(f'<path d="{d}" fill="url(#{k}flesh)" stroke="url(#{k}flesh)" '
                   f'stroke-width="{f(rr * 2)}" stroke-linejoin="round"/>')
        # juice vesicles: little teardrops pointing to the centre
        g = [f'<g clip-path="url(#{cid})">']
        for _ in range(75):
            rad = R * (0.18 + 0.66 * math.sqrt(random.random()))
            ang = pa + 2 + random.random() * (step - 4)
            x, y = pol(c, rad, ang)
            rx = R * (.025 + .03 * rad / R) * (0.7 + random.random() * 0.5)
            light = random.random() < .62
            col, op = (fr["light"], .35 + random.random() * .3) if light else (fr["dark"], .18 + random.random() * .15)
            g.append(f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="{f(rx)}" ry="{f(rx * .32)}" fill="{col}" '
                     f'opacity="{op:.2f}" transform="rotate({ang:.1f} {f(x)} {f(y)})"/>')
        g.append('</g>')
        out += g
        # gloss: soft highlight arc on each segment
        h1, h2 = pol(c, R * .75, pa + step * .22), pol(c, R * .75, pa + step * .62)
        out.append(f'<path d="M{f(h1[0])},{f(h1[1])} A{f(R * .75)},{f(R * .75)} 0 0 1 {f(h2[0])},{f(h2[1])}" '
                   f'fill="none" stroke="#fff" stroke-width="{f(R * .02)}" stroke-linecap="round" '
                   f'opacity=".5" filter="url(#soft)"/>')
    # thin bright line along the outer edge of the peel
    e1, e2 = pol(c, R * .975, a0 + 25), pol(c, R * .975, a0 + 80)
    out.append(f'<path d="M{f(e1[0])},{f(e1[1])} A{f(R * .975)},{f(R * .975)} 0 0 1 {f(e2[0])},{f(e2[1])}" '
               f'fill="none" stroke="#fff" stroke-width="{f(R * .012)}" stroke-linecap="round" opacity=".45" filter="url(#soft)"/>')
    return defs, out


def leaf(base, ang, length, width, gid):
    """Glossy leaf with midrib and side veins, base at `base`, pointing to angle `ang`."""
    L, W = length, width
    body = (f"M0,0 C{f(L * .22)},{f(-W)} {f(L * .72)},{f(-W * .95)} {f(L)},0 "
            f"C{f(L * .74)},{f(W * .8)} {f(L * .25)},{f(W * .9)} 0,0 Z")
    veins = []
    for t in (.2, .36, .52, .68):
        x = L * t
        veins.append(f"M{f(x)},{f(-W * .02)} Q{f(x + L * .08)},{f(-W * .45)} {f(x + L * .17)},{f(-W * .62)}")
        veins.append(f"M{f(x)},{f(W * .02)} Q{f(x + L * .08)},{f(W * .4)} {f(x + L * .17)},{f(W * .55)}")
    cid = f"leafclip{ang}"
    return (f'<g transform="translate({f(base[0])} {f(base[1])}) rotate({ang})">'
            f'<clipPath id="{cid}"><path d="{body}"/></clipPath>'
            f'<path d="{body}" fill="url(#{gid})"/><g clip-path="url(#{cid})">'
            f'<path d="M0,0 Q{f(L * .5)},{f(-W * .08)} {f(L * .96)},0" fill="none" stroke="#D9F08F" '
            f'stroke-width="{f(W * .07)}" stroke-linecap="round" opacity=".9"/>'
            f'<path d="{" ".join(veins)}" fill="none" stroke="#CDEB7A" stroke-width="{f(W * .035)}" '
            f'stroke-linecap="round" opacity=".55"/>'
            f'<path d="M{f(L * .2)},{f(-W * .55)} Q{f(L * .5)},{f(-W * .85)} {f(L * .78)},{f(-W * .45)}" fill="none" '
            f'stroke="#fff" stroke-width="{f(W * .09)}" stroke-linecap="round" opacity=".45" filter="url(#soft)"/>'
            f'</g></g>')


def build():
    d = (math.cos(math.radians(THETA)), math.sin(math.radians(THETA)))
    nrm = (-d[1], d[0])                       # points to the lime side (down-right)
    co = (CX - nrm[0] * GAP - d[0] * SLIDE / 2, CY - nrm[1] * GAP - d[1] * SLIDE / 2)
    cl = (CX + nrm[0] * GAP + d[0] * SLIDE / 2, CY + nrm[1] * GAP + d[1] * SLIDE / 2)
    defs = ['<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>',
            '<linearGradient id="leafA" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox">'
            '<stop offset="0" stop-color="#8FD13A"/><stop offset=".55" stop-color="#4E9E25"/>'
            '<stop offset="1" stop-color="#2C6E17"/></linearGradient>']
    ld, lime = slice_svg(LIME, cl, THETA)
    od, orange = slice_svg(ORANGE, co, THETA + 180)
    stem = pol(co, R * .93, THETA)            # top-right end of the orange cut
    leaves = [
        f'<path d="M{f(stem[0] - 6)},{f(stem[1] + 10)} q4,-22 18,-34" fill="none" stroke="#6B4A1E" '
        f'stroke-width="9" stroke-linecap="round"/>',
        leaf((stem[0] + 8, stem[1] - 18), -118, R * .42, R * .15, "leafA"),
        leaf((stem[0] + 10, stem[1] - 20), -48, R * .56, R * .19, "leafA"),
    ]
    body = lime + leaves + orange
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="112 130 775 775">'
            f'<defs>{"".join(defs + ld + od)}</defs>{"".join(body)}</svg>')


if __name__ == "__main__":
    out = Path(__file__).with_name("emblem.svg")
    out.write_text(build())
    print("written", out, out.stat().st_size // 1024, "KB")
