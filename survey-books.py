#!/usr/bin/env python3
"""
survey-books.py
===============
Reads a local copy of the books.thomistica.net repo and writes a SHORT report
that flags the pages and folders most likely to confuse thomistica-nav.js.
It never changes any file in the repo (read-only).

Usage
-----
  python3 survey-books.py --root /path/to/repo
  python3 survey-books.py --root . --out ~/Desktop/survey-report.txt
  python3 survey-books.py --root . --only Turner/        # one folder (prefix)

  --root DIR          repo root (default: current directory)
  --out FILE          where to write the report (default: survey-report.txt in
                      the current directory; keep it OUT of the repo, or delete
                      it before committing)
  --only PREFIX       only files whose path starts with PREFIX
  --max-examples N    examples listed per finding (default 3)
  --nav-script FILE   thomistica-nav.js, to see which works have settings
                      (default: <root>/thomistica-nav.js if it exists)

What it looks at, per folder (= per work)
-----------------------------------------
  * <title> patterns  ("Scholasticism: Chapter R", "GC N.N", ...), using the
    same rules as the nav script, and pages that don't fit the dominant one
  * the back-link to the title page at the top of each page
  * the bottom navigation (<< ===== >>, << Title >>, missing, odd)
  * numbering: gaps, duplicates, title number vs file-name number
  * a bare first paragraph (no <p>), a missing/duplicated nav <script> tag,
    encoding damage, missing <title>

Findings are tagged  [!] probably wrong on the live site,  [?] worth a look,
[i] information only.  Send the report back; it is small and has no page text
beyond titles and file names.
"""

import argparse
import collections
import datetime
import html
import os
import re
import sys
import time

UNIT_WORDS = ("chapter|lecture|part|book|article|section|question|appendix|"
              "letter|sermon|essay|discourse|treatise|dialogue")
UNIT_TITLE = re.compile(
    r"^(.*?)(?:\s*[:,;–—-]\s*|\s+)(" + UNIT_WORDS +
    r")\s+([IVXLCDM]+|\d{1,3}(?:\.\d{1,3})*)$", re.I)
TRAIL_NUM = re.compile(r"^(.*?)\s+(\d{1,3}(?:\.\d{1,3})*)([a-z])?$")
INVISIBLE = re.compile(u"[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]")
STRAY = re.compile(r"^(\.!|~\$|\._)|~\d\.(htm|html)$", re.I)
ROMAN = re.compile(r"^[IVXLCDM]+$")

TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title\s*>", re.I | re.S)
BODY_RE = re.compile(r"<body\b[^>]*>", re.I)
COMMENT_RE = re.compile(r"<!--.*?-->", re.S)
TAG_RE = re.compile(r"<[^>]+>")
A_RE = re.compile(
    r"<a\b[^>]*?\bhref\s*=\s*(?:\"([^\"]*)\"|'([^']*)'|([^\s>]+))[^>]*>(.*?)</a\s*>",
    re.I | re.S)
NAV_SYM = re.compile(r"^[<>=\s|]+$")
H_CLOSE = re.compile(r"</h[1-6]\s*>", re.I)
H_OPEN = re.compile(r"<h[1-6]\b[^>]*>", re.I)
SKIP_AFTER_HEADING = [
    re.compile(r"\s+"),
    re.compile(r"<a\s+name\s*=\s*[^>]*>\s*</a\s*>", re.I),
    re.compile(r"<hr\b[^>]*>", re.I),
]
INLINE = {"a", "i", "b", "em", "strong", "span", "font", "sup", "sub", "u",
          "cite", "q", "small", "big", "tt", "code", "abbr", "dfn", "var",
          "s", "strike"}
TAGNAME = re.compile(r"<(/?)([a-zA-Z][a-zA-Z0-9]*)")


def clean(s):
    s = INVISIBLE.sub("", html.unescape(TAG_RE.sub("", s or "")))
    return re.sub(r"\s+", " ", s).strip()


def from_roman(s):
    v = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}
    n = 0
    for i, ch in enumerate(s):
        nxt = v.get(s[i + 1]) if i + 1 < len(s) else None
        n += -v[ch] if (nxt and nxt > v[ch]) else v[ch]
    return n


def parse_title(raw):
    """Mirror of the nav script's title parsing.
    Returns (nums or None, label, is_roman, pattern)."""
    t = INVISIBLE.sub("", html.unescape(raw or ""))
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"^Jacques Maritain Center:\s*", "", t, flags=re.I)
    t = re.sub(r"\.html?$", "", t, flags=re.I)
    t = re.sub(r"\s*:\s*$", "", t)
    m = UNIT_TITLE.match(t)
    if m and (ROMAN.match(m.group(3)) or m.group(3)[0].isdigit()):
        num = m.group(3)
        if ROMAN.match(num):
            return ([from_roman(num)], m.group(2).capitalize(), True,
                    t[:m.start(3)] + "R")
        return ([int(x) for x in num.split(".")], m.group(2).capitalize(),
                False, t[:m.start(3)] + re.sub(r"\d+", "N", num))
    m = TRAIL_NUM.match(t)
    if m:
        num = m.group(2)
        return ([int(x) for x in num.split(".")], None, False,
                t[:m.start(2)] + re.sub(r"\d+", "N", num) + (m.group(3) and "x" or ""))
    cm = re.match(r"^(.*?)\s*:\s*(.+)$", t)
    if cm and cm.group(1):
        return (None, None, False, cm.group(1) + ": <name>")
    return (None, None, False, t)


def filename_nums(name):
    stem = os.path.splitext(name)[0]
    m = re.search(r"(\d+(?:[_.]\d+)*)$", stem)
    if not m:
        return None
    return [int(x) for x in re.split(r"[_.]", m.group(1))]


def find_backlink(head):
    """The 'Title / by Author' link at the top (mirror of findTitleLink)."""
    n = 0
    for m in A_RE.finditer(head):
        text = clean(m.group(4))
        if not text or NAV_SYM.match(text):
            continue
        n += 1
        if n > 3:
            break
        href = m.group(1) or m.group(2) or m.group(3) or ""
        pre = clean(head[:m.start()])
        after = head[m.end():]
        if (not pre) and re.match(r"(?:\s|</\w+>)*<hr\b", after, re.I):
            return ("hr", href, text)
        if " / " in text:
            return ("slash", href, text)
    return None


def nav_shape(tail):
    anchors = [(m, clean(m.group(4))) for m in A_RE.finditer(tail)]
    prevs = [i for i, (m, t) in enumerate(anchors) if t == "<<"]
    nexts = [i for i, (m, t) in enumerate(anchors) if t == ">>"]
    if not prevs and not nexts:
        return "none"
    if prevs and not nexts:
        return "prev-only"
    if nexts and not prevs:
        return "next-only"
    i, j = prevs[-1], nexts[-1]
    if j < i:
        return "odd-order"
    between = anchors[i + 1:j]
    gap_text = clean(tail[anchors[i][0].end():anchors[j][0].start()])
    # text of the in-between links is part of gap_text, so remove them
    for _, t in between:
        gap_text = gap_text.replace(t, "", 1)
    gap_text = gap_text.strip()
    if len(between) == 0:
        if re.match(r"^[=|\-–—·\s]*$", gap_text):
            shape = "ascii"
        else:
            shape = "text-between"
    elif len(between) == 1:
        shape = "titled-link"
    else:
        shape = "multi-link"
    if len(prevs) > 1:
        shape += "+multiple"
    return shape


def bare_first_paragraph(body):
    m = H_CLOSE.search(body)
    if not m:
        return False
    j = m.end()
    while True:
        moved = False
        for rx in SKIP_AFTER_HEADING:
            mm = rx.match(body, j)
            if mm and mm.end() > j:
                j = mm.end()
                moved = True
        mo = H_OPEN.match(body, j)
        if mo:
            mc = H_CLOSE.search(body, mo.end())
            if not mc:
                return False
            j = mc.end()
            moved = True
        if not moved:
            break
    if j >= len(body):
        return False
    if body[j] != "<":
        return True
    t = TAGNAME.match(body, j)
    if not t or t.group(1):
        return False
    return t.group(2).lower() in INLINE


def tm_raw(text):
    m = TITLE_RE.search(COMMENT_RE.sub("", text))
    return m.group(1) if m else ""


def analyse(path, rel):
    with open(path, "rb") as f:
        raw = f.read()
    enc = "ok"
    try:
        text = raw.decode("utf-8")
        if "�" in text:
            enc = "has-U+FFFD"
    except UnicodeDecodeError:
        text = raw.decode("utf-8", errors="replace")
        enc = "invalid-utf8"

    invisible = bool(INVISIBLE.search(tm_raw(text)))
    scripts = text.count("thomistica-nav.js")
    nocomment = COMMENT_RE.sub("", text)
    tm = TITLE_RE.search(nocomment)
    title = tm.group(1) if tm else None
    bm = BODY_RE.search(nocomment)
    body = nocomment[bm.end():] if bm else nocomment

    nums, label, is_roman, pattern = parse_title(title) if title is not None \
        else (None, None, False, "(no <title>)")
    return {
        "rel": rel,
        "name": os.path.basename(rel),
        "enc": enc,
        "invisible": invisible,
        "named": bool(re.search(r"^.+?\s*:\s*.+$", clean(title) if title else "")
                      and not UNIT_TITLE.match(clean(title) or "")),
        "scripts": scripts,
        "title": clean(title) if title is not None else None,
        "nums": nums,
        "label": label,
        "roman": is_roman,
        "pattern": pattern,
        "fnums": filename_nums(os.path.basename(rel)),
        "back": find_backlink(body[:6000]),
        "nav": nav_shape(body[-4000:]),
        "bare": bare_first_paragraph(body[:8000]),
    }


# ---------------------------------------------------------------- WORKS keys

def read_works(nav_path):
    """Very small parser: {full-path key: entry text} from thomistica-nav.js."""
    try:
        with open(nav_path, encoding="utf-8", errors="replace") as f:
            src = f.read()
    except (IOError, OSError):
        return None
    a = src.find("var WORKS = {")
    if a < 0:
        return {}
    b = src.find("\n  };", a)
    block = src[a:b if b > 0 else len(src)]
    block = re.sub(r"//[^\n]*", "", block)          # drop // comments
    keys = list(re.finditer(r"\"([^\"]+)\"\s*:\s*\{", block))
    out = {}
    for i, k in enumerate(keys):
        end = keys[i + 1].start() if i + 1 < len(keys) else len(block)
        out[k.group(1)] = block[k.end():end]
    return out


# -------------------------------------------------------------------- report

def ex(items, n, fmt=lambda x: x):
    items = list(items)
    shown = ", ".join(fmt(x) for x in items[:n])
    more = len(items) - n
    return shown + (" ... (+%d more)" % more if more > 0 else "")


def runs(sorted_ints):
    """[1,2,3,7,8] -> '1-3, 7-8'"""
    out, start, prev = [], None, None
    for v in sorted_ints:
        if start is None:
            start = prev = v
        elif v == prev + 1:
            prev = v
        else:
            out.append((start, prev))
            start = prev = v
    if start is not None:
        out.append((start, prev))
    return ", ".join(str(a) if a == b else "%d-%d" % (a, b) for a, b in out)


def folder_findings(folder, pages, works_text, maxex, homes=()):
    F = []   # (severity, text)
    n = len(pages)
    # Pages listed in WORKS under their own path are title pages ("home"),
    # whatever their <title> says.
    homes = set(homes)
    home_pages = [p for p in pages if p["rel"] in homes]
    pages = [p for p in pages if p["rel"] not in homes]
    n = len(pages)
    numbered = [p for p in pages if p["nums"]]
    unnumbered = [p for p in pages if not p["nums"]]
    cfg = works_text
    has_units = bool(cfg and "units" in cfg)
    keep_nav = bool(cfg and re.search(r"\bnav\s*:\s*false", cfg))
    has_parent = bool(cfg and "parent" in cfg)
    if home_pages:
        F.append(("i", "title page(s) declared in settings: %s" % ", ".join(
            p["name"] for p in home_pages)))

    inv = [p for p in pages if p["invisible"]]
    if inv:
        F.append(("?", "%d page(s) have invisible characters in <title> (ignored by "
                       "the nav script, but worth cleaning) -- e.g. %s" % (
            len(inv), ex(inv, maxex, lambda p: p["name"]))))

    # --- encoding / script / title
    bad_enc = [p for p in pages if p["enc"] != "ok"]
    if bad_enc:
        kinds = collections.Counter(p["enc"] for p in bad_enc)
        F.append(("!", "encoding: %s -- e.g. %s" % (
            ", ".join("%d x %s" % (c, k) for k, c in kinds.items()),
            ex(bad_enc, maxex, lambda p: p["name"]))))
    no_script = [p for p in pages if p["scripts"] == 0]
    if no_script:
        F.append(("!", "%d page(s) have no nav <script> tag -- e.g. %s" % (
            len(no_script), ex(no_script, maxex, lambda p: p["name"]))))
    dup_script = [p for p in pages if p["scripts"] > 1]
    if dup_script:
        F.append(("!", "%d page(s) load the nav script more than once -- e.g. %s"
                  % (len(dup_script), ex(dup_script, maxex, lambda p: p["name"]))))
    no_title = [p for p in pages if p["title"] is None]
    if no_title:
        F.append(("!", "%d page(s) have no <title> -- e.g. %s" % (
            len(no_title), ex(no_title, maxex, lambda p: p["name"]))))

    # --- numbering vs. links
    linked_unnum = [p for p in unnumbered if p["back"] and not p["named"]]
    named_ok = [p for p in unnumbered if p["back"] and p["named"]]
    if named_ok:
        F.append(("i", "%d page(s) use a 'Book: Section name' title (shown as a named "
                       "crumb) -- e.g. %s" % (len(named_ok), ex(
            named_ok, maxex, lambda p: '%s "%s"' % (p["name"], p["title"])))))
    if linked_unnum:
        F.append(("!", "%d page(s) have a back-link but NO number in <title> "
                       "(no chapter crumb) -- e.g. %s" % (
            len(linked_unnum),
            ex(linked_unnum, maxex, lambda p: '%s "%s"' % (p["name"], p["title"] or "(no title)")))))
    unlinked_num = [p for p in numbered if not p["back"]]
    if unlinked_num:
        sev = "i" if cfg is not None and cfg else "?"
        F.append((sev, "%d numbered page(s) have no back-link at the top "
                       "(book crumb relies on settings) -- e.g. %s" % (
            len(unlinked_num), ex(unlinked_num, maxex, lambda p: p["name"]))))
    lookalike = [p for p in unnumbered if not p["back"]]
    if len(lookalike) > 1 and not has_parent:
        F.append(("?", "%d pages look like title pages (no number, no back-link) "
                       "-- e.g. %s" % (
            len(lookalike), ex(lookalike, maxex, lambda p: '%s "%s"' % (p["name"], p["title"] or "(no title)")))))
    multi = [p for p in numbered if len(p["nums"]) > 1]
    if multi:
        sev = "i" if has_units else "!"
        msg = ("%d page(s) have multi-level numbers (e.g. 1.11)" % len(multi))
        msg += " -- settings use `units`" if has_units else \
            " but this work has no `units` setting -- e.g. %s" % ex(
                multi, maxex, lambda p: '%s "%s"' % (p["name"], p["title"] or "(no title)"))
        F.append((sev, msg))

    # --- pattern consistency
    pats = collections.Counter(p["pattern"] for p in numbered)
    if len(pats) > 1 and not has_parent:
        top, topn = pats.most_common(1)[0]
        if topn / float(len(numbered)) < 0.8:
            F.append(("?", "mixed title patterns: " + "; ".join(
                '%d x "%s"' % (c, k[:50]) for k, c in pats.most_common(4))))
        else:
            odd = [p for p in numbered if p["pattern"] != top]
            F.append(("?", "%d numbered page(s) differ from the usual title pattern "
                           '"%s" -- e.g. %s' % (len(odd), top[:50], ex(
                odd, maxex, lambda p: '%s "%s"' % (p["name"], p["pattern"][:50])))))

    # --- numbering: duplicates, gaps, offsets
    single = [p for p in numbered if len(p["nums"]) == 1]
    seen = collections.defaultdict(list)
    for p in single:
        key = p["nums"][0]
        if has_parent:      # several works share this folder: number per sub-work
            key = (p["back"][1] if p["back"] else "", key)
        seen[key].append(p)
    dups = [(k, v) for k, v in sorted(seen.items(), key=lambda kv: str(kv[0]))
            if len(v) > 1]
    if dups:
        F.append(("?", "duplicate title numbers: " + "; ".join(
            "%d in %s" % (k, ", ".join(x["name"] for x in v[:3])) for k, v in dups[:maxex])))
    if len(single) > 2 and not has_parent:
        vals = sorted(seen)
        missing = [v for v in range(vals[0], vals[-1] + 1) if v not in seen]
        if missing and len(missing) <= 40:
            F.append(("?", "gaps in title numbers (%d..%d): missing %s" % (
                vals[0], vals[-1], runs(missing))))
    offs = collections.Counter()
    for p in single:
        if p["fnums"] and len(p["fnums"]) == 1:
            offs[p["fnums"][0] - p["nums"][0]] += 1
    if len(offs) > 1:
        F.append(("?", "file-name number minus title number varies: " + ", ".join(
            "%+d for %d page(s)" % (k, c) for k, c in offs.most_common(4))))
    elif len(offs) == 1:
        k = list(offs)[0]
        if k != 0:
            F.append(("i", "file-name number is title number %+d throughout" % k))

    # --- bottom navigation
    shapes = collections.Counter(p["nav"] for p in pages)
    # Title pages and single-page works have no previous/next; folders that keep
    # their own footer (nav: false) are not checked.
    none_nav = [p for p in pages if p["nav"] == "none" and (p["nums"] or p["back"])]
    if len(pages) <= 2 or keep_nav:
        none_nav = []
    odd_nav = [p for p in pages if p["nav"] not in
               ("ascii", "titled-link", "none", "prev-only", "next-only")]
    if none_nav:
        F.append(("?", "%d page(s) have no << >> navigation -- e.g. %s" % (
            len(none_nav), ex(none_nav, maxex, lambda p: p["name"]))))
    if keep_nav:
        odd_nav = []
        F.append(("i", "settings keep the page's own footer links (nav: false)"))
    if odd_nav:
        F.append(("!", "%d page(s) have unusual << >> navigation (%s) -- e.g. %s" % (
            len(odd_nav), ", ".join(sorted(set(p["nav"] for p in odd_nav))),
            ex(odd_nav, maxex, lambda p: '%s [%s]' % (p["name"], p["nav"])))))
    if len([k for k in shapes if k not in ("none", "prev-only", "next-only")]) > 1:
        F.append(("i", "navigation shapes: " + ", ".join(
            "%d x %s" % (c, k) for k, c in shapes.most_common())))

    # --- first paragraph
    bare = [p for p in pages if p["bare"]]
    if bare:
        F.append(("?", "%d page(s) have a bare first paragraph (fix-first-paragraph.py) "
                       "-- e.g. %s" % (len(bare), ex(bare, maxex, lambda p: p["name"]))))
    return F


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".")
    ap.add_argument("--out", default="survey-report.txt")
    ap.add_argument("--only", default="")
    ap.add_argument("--max-examples", type=int, default=3)
    ap.add_argument("--nav-script", default=None)
    args = ap.parse_args()

    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except (AttributeError, ValueError):
            pass

    root = os.path.abspath(args.root)
    if not os.path.isdir(root):
        sys.exit("ERROR: %s is not a directory" % root)
    only = args.only.replace("\\", "/")
    nav_path = args.nav_script or os.path.join(root, "thomistica-nav.js")
    works = read_works(nav_path)

    t0 = time.time()
    folders = collections.OrderedDict()
    strays = []
    total = 0
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith("."))
        for fname in sorted(filenames):
            if not fname.lower().endswith((".htm", ".html")):
                continue
            path = os.path.join(dirpath, fname)
            rel = os.path.relpath(path, root).replace(os.sep, "/")
            if only and not rel.startswith(only):
                continue
            if STRAY.search(fname):
                strays.append(rel)
                continue
            folder = os.path.dirname(rel) or "(root)"
            try:
                page = analyse(path, rel)
            except Exception as e:                      # keep going
                sys.stderr.write("  could not read %s: %s\n" % (rel, e))
                continue
            folders.setdefault(folder, []).append(page)
            total += 1
            if total % 500 == 0:
                sys.stderr.write("  ... %d files\n" % total)

    def settings_for(folder):
        if works is None:
            return None
        found = []                      # a folder may hold several works (Barnes)
        for key, text in works.items():
            kdir = os.path.dirname(key)
            if kdir == folder or key.rstrip("/") == folder:
                found.append(key + " " + text)
        return " ".join(found)          # "" when the folder has no entry

    summary, details = [], []
    for folder, pages in folders.items():
        cfg = settings_for(folder)
        # The library's own root pages (index.html etc.) are not books.
        homes = [k for k in (works or {}) if os.path.dirname(k) == folder
                 and not k.endswith("/")]
        F = [] if folder == "(root)" else folder_findings(
            folder, pages, cfg, args.max_examples, homes)
        bang = sum(1 for s, _ in F if s == "!")
        ques = sum(1 for s, _ in F if s == "?")
        numbered = [p for p in pages if p["nums"]]
        pats = collections.Counter(p["pattern"] for p in numbered)
        cfg_label = ("(no nav script found)" if cfg is None else
                     ("settings: yes" if cfg else "settings: none"))
        block = ["== %s   %d file(s)   %s" % (folder, len(pages), cfg_label)]
        if pats:
            block.append("   titles: " + "; ".join(
                '%d x "%s"' % (c, k[:60]) for k, c in pats.most_common(3)))
        un = [p for p in pages if not p["nums"]]
        if un:
            block.append("   unnumbered: " + ex(un, 4, lambda p: '%s "%s"' % (
                p["name"], (p["title"] or "")[:40])))
        bl = collections.Counter(("hr" if p["back"] and p["back"][0] == "hr" else
                                  "title/author" if p["back"] else "none")
                                 for p in pages)
        block.append("   back-link: " + ", ".join("%d x %s" % (c, k) for k, c in bl.most_common())
                     + "   nav: " + ", ".join(
                         "%d x %s" % (c, k) for k, c in collections.Counter(
                             p["nav"] for p in pages).most_common(3)))
        if F:
            for s, msg in F:
                block.append("   [%s] %s" % (s, msg))
        else:
            block.append("   (nothing unusual)")
        details.append("\n".join(block))
        if bang or ques:
            summary.append((bang, ques, folder,
                            "%d [!], %d [?]" % (bang, ques)))

    summary.sort(key=lambda t: (-t[0], -t[1], t[2]))
    lines = []
    lines.append("THOMISTICA BOOKS SURVEY   %s   root: %s" % (
        datetime.date.today().isoformat(), root))
    lines.append("%d folder(s), %d HTML file(s), %.1fs.  Read-only: nothing was changed." % (
        len(folders), total, time.time() - t0))
    if works is None:
        lines.append("(thomistica-nav.js not found: settings are not considered; "
                     "use --nav-script)")
    lines.append("")
    lines.append("NEEDS ATTENTION  ([!] probably wrong, [?] worth a look)")
    if summary:
        for _, _, folder, label in summary:
            lines.append("  %-34s %s" % (folder, label))
    else:
        lines.append("  (none)")
    lines.append("")
    if strays:
        lines.append("STRAY FILES (hidden/temporary/8.3 names; probably safe to delete "
                     "after checking `git status`): %d" % len(strays))
        for r in strays[:40]:
            lines.append("  " + r)
        lines.append("")
    lines.append("DETAIL BY FOLDER")
    lines.append("")
    lines.append("\n\n".join(details))
    report = "\n".join(lines) + "\n"
    with open(args.out, "w", encoding="utf-8") as f:
        f.write(report)

    print("Surveyed %d file(s) in %d folder(s) in %.1fs." % (
        total, len(folders), time.time() - t0))
    print("Folders needing attention: %d" % len(summary))
    print("Report written to: %s" % os.path.abspath(args.out))


if __name__ == "__main__":
    main()
