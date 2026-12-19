"""Draw the public SQL paths as accessible inline railroad diagrams.

Every path runs left to right. Optional parts have a bypass, alternatives
branch vertically and repeated lists have a return track with a comma.
Only labels from the reviewed notation are used, never parser actions.
"""
from html import escape
from dataclasses import dataclass
import re
from unicodedata import east_asian_width


@dataclass
class Part:
    kind: str
    label: str = ""
    children: tuple = ()

    @property
    def width(self):
        if self.kind in ("term", "ref"):
            pixels = sum(14 if east_asian_width(c) in 'WF' else 8.2 for c in self.label)
            return max(36, int(26 + pixels))
        widths = [p.width for p in self.children]
        if self.kind == "seq":
            return sum(widths) + 19 * (len(widths)-1)
        return max(widths) + 42

    @property
    def height(self):
        if self.kind in ("term", "ref"):
            return 34
        hh = [p.height for p in self.children]
        if self.kind == "seq":
            return max(hh)
        if self.kind == "choice":
            return sum(hh) + 9 * (len(hh)-1)
        return hh[0] + 27

    def ebnf(self):
        if self.kind == 'term':
            return '"' + self.label + '"'
        if self.kind == 'ref':
            return '<' + self.label + '>'
        parts = [p.ebnf() for p in self.children]
        if self.kind == 'optional':
            return '[ ' + parts[0] + ' ]'
        if self.kind == 'repeat':
            return parts[0] + ' { "," ' + parts[0] + ' }'
        if self.kind == 'choice':
            return '( ' + ' | '.join(parts) + ' )'
        return " ".join(parts)


def parse(spec):
    # | is an alternative. A list in <...>+ repeats, separated by commas.
    words = re.findall(r'<[^<>]+>\+?|\[|\]|\{|\}|\||[^\s\[\]{}|<>]+', spec)
    def take(stop):
        seq = []
        while words and words[0] not in stop:
            w = words.pop(0)
            if w == '[':
                seq.append(Part('optional', children=(take({']'}),)))
                assert words.pop(0) == ']', spec
            elif w == '{':
                group = [take({'|','}'})]
                while words[0] == '|':
                    words.pop(0)
                    group.append(take({'|','}'}))
                assert words.pop(0) == '}' and len(group) > 1, spec
                seq.append(Part('choice', children=tuple(group)))
            elif w.startswith('<'):
                item = Part('ref', w[1:w.index('>')])
                seq.append(Part('repeat', children=(item,)) if w.endswith('+') else item)
            else:
                assert w not in (']','}','|'), spec
                seq.append(Part('term', w.replace('_SPACE_', ' ')))
        assert seq, spec
        return Part('seq', children=tuple(seq))
    return take(set())


def diagram(spec, title, links, lane_width=640, lang='kr'):
    tree = parse(spec)
    lanes = []
    for part in tree.children:
        if not lanes or lanes[-1].width + 19 + part.width > lane_width:
            lanes.append(Part('seq', children=(part,)))
        else:
            lanes[-1].children += (part,)
    width = max(330, max(p.width for p in lanes)+74)
    height = 18 + sum(p.height for p in lanes) + 33*(len(lanes)-1)
    out = []
    def path(d):
        out.append('<path d="'+d+'"/>')
    def arrow(x,y,sign=1):
        out.append(f'<path class="rail-arr" d="M{x} {y} l{-6*sign} -4 v8 z"/>')
    def track(x,y,X,point=False):
        path(f'M{x},{y}H{X}')
        if point and X-x>=14:
            arrow((x+X)//2 + 3,y)
    def down(x,y,X,Y):
        path(f'M{x},{y} Q{x+10},{y} {x+10},{y+10} V{Y-10} Q{x+10},{Y} {X},{Y}')
    def up(x,y,X,Y):
        path(f'M{x},{y} Q{x+11},{y} {x+11},{y-10} V{Y+10} Q{x+11},{Y} {X},{Y}')
    def draw(part,x,y):
        w=part.width
        if part.kind in ('term','ref'):
            lab=escape(part.label)
            url=links.get(part.label)
            if url:
                out.append(f'<a href="{escape(url,quote=True)}">')
            out.append(f'<rect class="rail-{part.kind}" x="{x}" y="{y-15}" width="{w}" height="30" rx="{15 if part.kind=="term" else 4}"/>')
            out.append(f'<text x="{x+w//2}" y="{y+5}">{lab}</text>')
            if url:
                out.append('</a>')
        elif part.kind=='seq':
            for j,child in enumerate(part.children):
                if j:
                    track(x,y,x+19,True)
                    x+=19
                draw(child,x,y)
                x+=child.width
        elif part.kind=='choice':
            yy=y
            for j,child in enumerate(part.children):
                if not j:
                    track(x,y,x+21)
                    track(x+w-21,y,x+w)
                else:
                    down(x,y,x+21,yy)
                    up(x+w-21,yy,x+w,y)
                draw(child,x+21,yy)
                track(x+21+child.width,yy,x+w-21)
                yy+=child.height+9
        else:
            child=part.children[0]
            draw(child,x+21,y)
            track(x,y,x+21)
            track(x+w-21,y,x+w)
            yy=y+child.height+3
            down(x,y,x+21,yy)
            up(x+w-21,yy,x+w,y)
            if part.kind=='repeat':
                track(x+21,yy,x+w//2-8)
                track(x+w//2+8,yy,x+w-21)
                arrow(x+w//2+9,yy,-1)
                out.append(f'<text x="{x+w//2}" y="{yy+2}">,</text>')
            else:
                track(x+21,yy,x+w-21,True)
    y=23
    for j,lane in enumerate(lanes):
        if not j:
            out.append(f'<circle cx="10" cy="{y}" r="4"/>')
        track(10 if not j else 18,y,36,True)
        draw(lane,36,y)
        end=width-13
        if j+1 < len(lanes):
            turn=y+lane.height+1
            below=turn+32
            track(36+lane.width,y,end-10)
            path(f'M{end-10},{y} q10,0 10,10 V{turn-10} q0,10 -10,10 H26 Q16,{turn} 16,{turn+10} V{below-10} Q16,{below} 26,{below}')
            arrow(width//2,turn,-1)
            y=below
        else:
            track(36+lane.width,y,end,True)
            out.append(f'<circle cx="{end}" cy="{y}" r="5"/>')
    desc = {'kr':'구문 경로', 'en':'syntax diagram', 'ja':'構文図'}[lang]
    syntax = {'kr':'구문', 'en':'syntax', 'ja':'構文'}[lang]
    svg=f'<svg role="img" aria-label="{escape(title)} {desc}" viewBox="0 0 {width} {height}" width="{width}" height="{height}" xmlns="http://www.w3.org/2000/svg"><title>{escape(title)} {syntax}</title>'+''.join(out)+'</svg>'
    return svg,'\n    '.join(row.ebnf() for row in lanes)
