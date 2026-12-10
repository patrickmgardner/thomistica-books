#!/usr/bin/env python3
"""
build-search-index.py
=====================
Builds the full-text search index for the books (used by search.htm).

It reads every .htm/.html page, gives each one a readable result title such as
"Chapter 1: That the wise man orders others - Of God and His Creatures", and
lets readers narrow a search to one work. Your pages are only READ; the index
is written to a new folder named "pagefind" next to them.

One-time setup (Mac / Linux; use "py" instead of "python3" on Windows):
  python3 -m pip install "pagefind[bin]"

Each time the books change, from the repo folder:
  python3 build-search-index.py
then commit and push the new "pagefind" folder (delete the old one first, so
no stale files stay behind - this script does that for you).

Options:
  --root PATH   the folder holding the books (default: current folder)
  --out NAME    output folder name inside --root (default: pagefind)
"""
import argparse
import asyncio
import html
import os
import re
import shutil
import sys
import time

try:
    from pagefind.index import PagefindIndex
except ImportError:
    sys.exit('Pagefind is not installed. Run:  python3 -m pip install "pagefind[bin]"')

INVISIBLE = re.compile("[­​-‏‪-‮⁠-⁤﻿]")
SKIP_DIRS = {"node_modules", "fonts", "pagefind"}
SKIP_FILES = {"search.htm", "search.html"}

COMMENT = re.compile(r"<!--.*?-->", re.S)
DROP = re.compile(r"<(script|style|noscript)\b.*?</\1\s*>", re.S | re.I)
TAG = re.compile(r"<[^>]+>")
TITLE = re.compile(r"<title[^>]*>(.*?)</title>", re.S | re.I)
HEAD = re.compile(r"<h[1-3][^>]*>(.*?)</h[1-3]>", re.S | re.I)
BODY = re.compile(r"<body[^>]*>(.*)", re.S | re.I)
TOPLINK = re.compile(r"<a\s[^>]*href[^>]*>(.*?)</a>\s*(?:</\w+>\s*)*(<hr|<br)", re.S | re.I)
NAVJUNK = re.compile(r"<<|>>|={3,}")
SPACE = re.compile(r"\s+")


def clean(fragment):
    text = html.unescape(TAG.sub(" ", fragment or ""))
    return SPACE.sub(" ", INVISIBLE.sub("", text)).strip()


def decode(raw):
    try:
        return raw.decode("utf-8"), False
    except UnicodeDecodeError:
        return raw.decode("cp1252", errors="replace"), True


def describe(text, rel):
    """Return (result title, work name, plain text) for one page."""
    text = COMMENT.sub("", text)
    t = TITLE.search(text)
    title = clean(t.group(1)) if t else ""
    title = re.sub(r"^Jacques Maritain Center:\s*", "", title, flags=re.I)
    title = re.sub(r"\.html?$", "", title, flags=re.I)

    b = BODY.search(text)
    body = DROP.sub(" ", b.group(1) if b else text)

    # the work: "Title / by Author" link at the top, or a lone link above an <hr>,
    # otherwise the <title> without its trailing number
    work = ""
    m = TOPLINK.search(body[:1500])
    if m:
        work = clean(m.group(1)).split(" / ")[0].strip()
    if not work:
        work = re.sub(r"\s+(?:(?:chapter|lecture|part|book|article|section|question|"
                      r"appendix|letter|sermon|essay|discourse|treatise|dialogue)\s+)?"
                      r"(?:[IVXLCDM]+|\d{1,3}(?:\.\d{1,3})*[a-z]?)$", "", title.split(" / ")[0],
                      flags=re.I).strip()
    work = work or title or rel

    h = HEAD.search(body)
    heading = clean(h.group(1))[:90] if h else ""
    num = re.search(r"((?:[IVXLCDM]+|\d[\d.]*[a-z]?))$", title)
    if heading and heading.lower() != work.lower():
        result = "%s \u2014 %s" % (heading, work)
    elif num and title.lower() != work.lower():
        result = "%s %s" % (work, num.group(1))     # no heading: "Of God ... 1.13"
    else:
        result = work

    plain = NAVJUNK.sub(" ", clean(body))
    return result, work, plain


async def build(root, out):
    started = time.time()
    outdir = os.path.join(root, out)
    n = skipped = bad = 0
    async with PagefindIndex() as index:
        for dp, dns, fns in os.walk(root):
            dns[:] = sorted(d for d in dns if not d.startswith(".") and d not in SKIP_DIRS)
            for fn in sorted(fns):
                if not fn.lower().endswith((".htm", ".html")) or fn.lower() in SKIP_FILES:
                    continue
                path = os.path.join(dp, fn)
                rel = os.path.relpath(path, root).replace(os.sep, "/")
                with open(path, "rb") as f:
                    text, fallback = decode(f.read())
                bad += fallback
                title, work, plain = describe(text, rel)
                if len(plain) < 20:
                    skipped += 1
                    continue
                await index.add_custom_record(
                    url="/" + rel, content=plain, language="en",
                    meta={"title": title, "work": work},
                    filters={"work": [work]})
                n += 1
        if os.path.isdir(outdir):
            shutil.rmtree(outdir)
        await index.write_files(output_path=outdir)
    size = sum(os.path.getsize(os.path.join(a, f)) for a, _, fs in os.walk(outdir) for f in fs)
    print("Indexed %d pages (%d nearly empty pages skipped) in %.1fs" % (n, skipped, time.time() - started))
    if bad:
        print("Note: %d page(s) were not valid UTF-8 and were read as Windows-1252." % bad)
    print("Index written to %s (%.1f MB). Commit and push that folder." % (outdir, size / 1e6))


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".")
    ap.add_argument("--out", default="pagefind")
    a = ap.parse_args()
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except (AttributeError, ValueError):
            pass
    asyncio.run(build(os.path.abspath(a.root), a.out))


if __name__ == "__main__":
    main()
