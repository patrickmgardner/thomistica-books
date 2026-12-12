(function () {
  "use strict";

  /* ======================================================================
   *  thomistica-nav.js  (v2)
   *
   *  Lives at the root of books.thomistica.net and is loaded by one
   *  <script src="/thomistica-nav.js"></script> line per HTML page.
   *
   *  What it does on each page:
   *   1. Works out the book title, the book's title page, and the page's
   *      file number (from the <title> tag and the link at the top).
   *   2. Builds a header breadcrumb:  Thomistica | Library > Book > Chapter N
   *   3. Hides the old "Title / by Author" link and rule at the top
   *      (the breadcrumb replaces them).
   *   4. Replaces the ASCII  << ======= >>  navigation with styled links.
   *   5. Adds a footer.
   *
   *  Edit the two blocks below (SETTINGS and WORKS) to tune behavior.
   *  Everything under "ENGINE" normally needs no changes.
   * ====================================================================== */


  /* ======================================================================
   *  1. SETTINGS  (apply to the whole collection)
   * ====================================================================== */

  var SETTINGS = {
    // Label used for the numbered files when a work has no setting of its own.
    defaultUnit: "Chapter",

    // Label shown for file number 0 (usually contents / front matter).
    zeroLabel: "Contents",

    // Hide the old "Title / by Author" link and the <hr> after it,
    // since the breadcrumb now does that job. Set to false to keep them.
    hideTitleLink: true,

    // Replace  << ======= >>  with Previous / Title page / Next links.
    upgradeBottomNav: true,

    // The top bar copies the main site's header. Menu items, in order:
    siteMenu: [
      { text: "Home",          href: "https://thomistica.net/" },
      { text: "Contributions", href: "https://thomistica.net/contributions" },
      { text: "News",          href: "https://thomistica.net/news" },
      { text: "Resources",     href: "https://thomistica.net/resources" },
      // Search of the BOOKS (the main site's own search does not cover them).
      // Remove this line to hide the icon.
      { text: "Search the books", href: "/search.htm", right: true, icon: "search" },
      { text: "Contact",       href: "https://thomistica.net/contact-us", right: true }
    ],

    // Look of the top bar, measured from thomistica.net.
    // The fonts (PT Serif, Marcellus) are served from this site: upload the
    // "fonts" folder next to thomistica-nav.js. Set fontsPath to "" to skip.
    fontsPath: "/fonts/",
    look: {
      barColor:   "#495A58",
      barText:    "#ffffff",
      // Squarespace scales its bar with the window, so these follow the window
      // width too: 107px bar / 41.5px wordmark at a 1265px window, 124px / 44px
      // at 1600px.
      barHeight:  "clamp(76px, calc(44px + 5vw), 140px)",
      sidePad:    "4vw",
      wordmarkFont: "'Marcellus', Georgia, 'Times New Roman', serif",
      wordmarkSize: "clamp(34px, calc(31px + 0.82vw), 52px)",
      wordmarkSpacing: "-0.02em",
      wordmarkTransform: "uppercase",
      menuFont:   "'PT Serif', Georgia, 'Times New Roman', serif",
      menuSize:   "17px",
      menuGap:    "25px",
      textColor:  "#303636",     // the main site's body text color
      pageColor:  "#f4f4f4",     // background of the reading page (main site's)
      softColor:  "#E5E3DC",     // breadcrumb bar and footer
      ruleColor:  "#c5c2b6"      // thin lines
    },

    libraryName: "Leonine Revival Books",
    libraryUrl: "https://books.thomistica.net/",
    siteUrl: "https://thomistica.net"
  };


  /* ======================================================================
   *  2. WORKS  (per-work exceptions; works not listed here are automatic)
   *
   *  Key: the path of the work's title page, relative to the site root,
   *       e.g. "DeWulf/homp.htm".  A directory key such as "DeWulf/" also
   *       works and covers every page in that folder.
   *
   *  Options (all optional):
   *    unit      "Lecture", "Article", ...   Label for the numbered files.
   *              Use false for no numbered crumb at all.
   *    units     ["Book", "Chapter"]         For titles with multi-level
   *                                          numbers like "GC 1.11":
   *                                          Book 1 > Chapter 11.
   *    levelPages  "gc{n}.htm"               Where the intermediate pages are,
   *                or { "1": "gc1.htm", ... } so that e.g. "Book 1" links to
   *                                          its own contents page. {n} is
   *                                          the number ("1", or "3.2" for a
   *                                          deeper level). Relative to the
   *                                          work's title page.
   *    numerals  "roman"                     Show II instead of 2. Or a list
   *                                          per level: ["roman", "arabic"].
   *    offset    -1, 1, ...                  Added to the file number before
   *                                          display (if file 2 is really
   *                                          Chapter 1, use offset: -1).
   *    zero      "Preface" / false           Label for file 000, or false
   *                                          to show nothing for it.
   *    nav       false                       Keep the page's own footer links
   *                                          (when they carry chapter titles).
   *    parent    {title:"...", href:"x.htm"} An overall work above this one:
   *                                          Parent > Book > Chapter.
   *    pages     { "file.htm": "Label" }     One-off crumb for a single file
   *                                          (replaces the computed crumbs).
   *    heading   true                        Use each page's own title for the
   *                                          last crumb instead of "Chapter 15":
   *                                          the first <h1>-<h3>, or else a bold
   *                                          lead-in such as "<b>42. Matter and
   *                                          Form.</b>". Pages with neither keep
   *                                          the numbered crumb. Parts/Sections
   *                                          from `divisions` still come first.
   *    headingNumber true                    Like heading, but keeps the number:
   *                                          "Article 73: Conclusion". Safer
   *                                          when headings are generic.
   *    title     "Short Title"               Override the book title shown
   *                                          in the breadcrumb.
   *    divisions [ {from: N, label: "..."} ] Named groups of files, by the
   *                                          file number each one starts at.
   *                                          Adds a middle crumb, e.g.
   *                                          Book > Chapter I > Article 3.
   *                                          Optional per division:
   *                                          first: 1  restarts the chapter
   *                                            numbering there (file `from`
   *                                            becomes chapter 1; first: 0
   *                                            marks an introduction page
   *                                            with no chapter crumb);
   *                                          href: "part4.htm"  makes the
   *                                            label a link;
   *                                          only: true  the label REPLACES
   *                                            the chapter crumb: use for a
   *                                            single "Appendix" or "Index"
   *                                            page (Book > Appendix);
   *                                          unit: "Appendix"  uses that word
   *                                            instead of the work's unit, so
   *                                            several pages count Appendix I,
   *                                            II ... (give it first: 1, and
   *                                            leave out label);
   *                                          letters: true  one page per
   *                                            letter: Index > A, B, C ...
   *                                            The file at `from` is the menu
   *                                            page (just "Index"); with
   *                                            first: 1 it is already A.
   *                                          (A range where every file should
   *                                          just read "Index": only: true.)
   * ====================================================================== */

  var WORKS = {

    // Use the FULL path of the title page. Pages that have no back-link at
    // the top (such as the book-level contents pages) find their settings
    // through the folder, which only works with a full path.

    "Pegues/catsum.htm": {
	divisions: [ {from: 1, label: "First Part", only: true},
		     {from: 2, label: "Second Part, Section I", only: true},
		     {from: 3, label: "Second Part, Section II", only: true},
		     {from: 7, label: "Third Part", only: true}
		   ]
	},

    "Rickaby-SCG/gc.htm": {
      units: ["Book", "Chapter"],
      // "Book 1" links to gc_bk1.htm, "Book 2" to gc_bk2.htm, and so on
      // (same folder as the title page).
      levelPages: "gc_bk{n}.htm",
      // This work's own footer links carry the chapter titles; keep them
      // instead of replacing them with a generic Previous / Next.
      nav: false
    },

    // heading: true -> the last crumb is the page's own title (see Options)
    "Stoeckl/hhp.htm": { heading: true },

    "DeWulf/homp.htm": {
      unit: "Article",
      headingNumber: true,
      divisions: [
        { from: 474, label: "Index", letters: true }
      ]
    },

    "Conway/conway.htm": {
	unit: "Part",
	numerals: "roman"
    },

    // Template for a work whose files run 1, 2, 3 ... straight through but
    // whose text is divided into Parts with chapters restarting in each.
    // "from" is the number of the first file in each Part (emt20.htm -> 20).
    // Fill in the real numbers, remove the leading // marks, and add a comma
    // after the preceding entry's closing brace.

    "Elmendorf/emt.htm": {
	unit: "Chapter",
	numerals: "roman",
      	divisions: [
         { from: 1,  label: "Part I",   first: 1 },   
         { from: 8,  label: "Part II",  first: 1 },  
         { from: 12, label: "Part III", first: 1 }, 
         { from: 20, label: "Part IV",  first: 1 } 
     	]
    },

    "Bampton/mamt.htm": {
	unit: "Lecture",
	numerals: "roman"
    },

    "Turner/hop.htm": {
	numerals: "roman",
	divisions: [
	  { from: 0, label: "Oriental" },
	  { from: 1, label: "Greco-Roman" },
	  { from: 19, label: "Greco-Oriental" },
	  { from: 21, label: "Patristic" },
	  { from: 24, label: "Scholastic" },
	  { from: 48, label: "Modern" }
	]
    },

    "Rickaby-Moral/moral.htm": {
	zero: "Preface",
	units: ["Part","Chapter"],
	numerals: "roman"
    },

    "Rickaby-Principles/first.htm": {
        offset: -1,
        divisions: [
          { from: 1, label: "Preface" },
          { from: 2, label: "Part I", first: 1 },
          { from: 16, label: "Part II", first: 1 }
        ],
        numerals: "roman"
     },
	 
	"Azarias/aatcc.htm": {
	numerals: "roman",
	divisions: [
	  { from: 14, label: "Appendix", only: true },
	  { from: 15, label: "Index",    only: true }
	]
    },

    "Coppens-Catholic/sscr.htm": {
		zero: "Introduction",
		title: "A Systematic Study of the Catholic Religion",
		numerals: "roman",
		divisions: [
			{ from: 1, label: "Part I, Treatise I", first: 1 },
			{ from: 8, label: "Part I, Treatise II", first: 1 },
			{ from: 17, label: "Part II", only: true },
			{ from: 18, label: "Part II, Treatise I", first: 1 },
			{ from: 23, label: "Part II, Treatise II", first: 1 },
			{ from: 26, label: "Part II, Treatise III", first: 1 },
			{ from: 28, label: "Part II, Treatise IV", first: 1 },
			{ from: 31, label: "Part II, Treatise V", first: 1 },
			{ from: 37, label: "Part II, Treatise VI", only: true },
			{ from: 38, label: "Part III, Treatise I", only: true },
			{ from: 39, label: "Part III, Treatise II", first: 1 },
			{ from: 46, label: "Part III, Treatise III", first: 1 },
			{ from: 52, label: "Part III, Treatise IV", first: 1 },
			{ from: 54, label: "Appendix", only: true },
			{ from: 55, label: "Index", only: true }
		]
    },

    // Barnes: three works under one overall title page (westmin.htm).
    // `parent` puts the overall title in front of each sub-work:
    //   Westminster Lectures > The Witness of the Gospels   (unit: false = no chapter crumb)
    // westmin.htm itself is listed so it is recognised as a title page.
    // Titles are set explicitly here because the <title> tags of these
    // title pages are not reliable. zero: false drops the "Contents" crumb
    // on the 00 pages; unit: false drops the chapter crumbs.
    "Barnes/westmin.htm": { title: "Westminster Lectures" },
    "Barnes/barnes.htm": { title: "The Witness of the Gospels", unit: false, zero: false,
                           parent: { title: "Westminster Lectures", href: "westmin.htm" } },
    "Barnes/gerard.htm": { title: "Modern Freethought", unit: false, zero: false,
                           parent: { title: "Westminster Lectures", href: "westmin.htm" } },
    "Barnes/saf.htm":    { title: "Science and Faith", unit: false, zero: false,
                           parent: { title: "Westminster Lectures", href: "westmin.htm" } },

    // Title pages whose <title> ends in a number: listing the page's own
    // path makes it count as a title page, not as a numbered chapter.
    "Louis/cp.htm": {},
    "Harper/tmots.htm": {},
    "Perrier/perrier.html": {},

    // Other examples:
    // , "SomeWork/w.htm": { pages: { "w000.htm": "Preface", "w99.htm": "Appendix" } }
    // , "SomeLectures/lect.htm": { unit: "Lecture", numerals: "roman" }
    // , "Another/another.htm":   { unit: "Chapter", offset: -1 }
    // , "OneFolder/":            { unit: false }
  };


  /* ======================================================================
   *  ENGINE
   * ====================================================================== */

  /* ---------- helpers ---------- */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "className") node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) {
      if (typeof c === "string") node.appendChild(document.createTextNode(c));
      else if (c) node.appendChild(c);
    });
    return node;
  }

  function norm(s) {
    return (s || "")
      .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, "")
      .replace(/\s+/g, " ").trim();
  }

  var NAV_SYMBOLS = /^[<>=\s]+$/;

  function toRoman(n) {
    var map = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"],
               [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"],
               [5, "V"], [4, "IV"], [1, "I"]];
    var out = "";
    map.forEach(function (p) {
      while (n >= p[0]) { out += p[1]; n -= p[0]; }
    });
    return out;
  }

  // Site-relative path of an href, without leading slash: "DeWulf/homp.htm"
  function pathOf(href) {
    try {
      return decodeURIComponent(new URL(href, location.href).pathname)
        .replace(/^\//, "");
    } catch (e) {
      return "";
    }
  }

  function dirOf(path) {
    return path.replace(/[^\/]*$/, "");
  }

  /* ---------- 1. read the page's <title> ----------
   *
   *  Examples:
   *    "Aristotle and the Christian Church / by Brother Azarias 1"
   *    "History of Medieval Philosophy 003"        (newlines collapsed)
   *    "Jacques Maritain Center: Revival 1"
   *    "History of Medieval Philosophy"            (title page: no number)
   *
   *  The file number is a trailing 1-3 digit number anywhere at the END of
   *  the whole title (it may come after the author, as in the Azarias case).
   */
  function fromRoman(str) {
    var v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    var n = 0;
    for (var i = 0; i < str.length; i++) {
      var c = v[str.charAt(i)], next = v[str.charAt(i + 1)];
      n += (next && next > c) ? -c : c;
    }
    return n;
  }

  // "<book> : <unit word> <number>" at the end of a title
  var UNIT_TITLE = new RegExp(
    "^(.*?)(?:\\s*[:,;\\u2013\\u2014-]\\s*|\\s+)" +
    "(chapter|lecture|part|book|article|section|question|appendix|letter|" +
    "sermon|essay|discourse|treatise|dialogue)" +
    "\\s+([IVXLCDM]+|\\d{1,3}(?:\\.\\d{1,3})*)$", "i");

  function parsePageTitle() {
    var t = norm(document.title)
      .replace(/^Jacques Maritain Center:\s*/i, "")
      .replace(/\.html?$/i, "")          // "gc1_11.htm" typed into a title
      .replace(/\s*:\s*$/, "");         // trailing colon

    var nums = null, label = null, roman = false, sfx = "", named = "";

    // 1) A unit word and a number at the end of the title, roman or arabic:
    //    "Scholasticism: Chapter I", "Title, Lecture 4", "Title - Part II".
    //    The word becomes the crumb label and the numeral style is kept.
    var lm = t.match(UNIT_TITLE);
    if (lm && (/^[IVXLCDM]+$/.test(lm[3]) || /^\d/.test(lm[3]))) {
      label = lm[2].charAt(0).toUpperCase() + lm[2].slice(1).toLowerCase();
      if (/^[IVXLCDM]+$/.test(lm[3])) {
        nums = [fromRoman(lm[3])];
        roman = true;
      } else {
        nums = lm[3].split(".").map(function (x) { return parseInt(x, 10); });
      }
      t = lm[1];
    } else {
      // 2) Just a trailing number, possibly multi-level:
      //    "1", "003", "1.11", "3.2.5"
      //    A single trailing letter is kept: "1.100a" -> 100, suffix "a"
      var m = t.match(/^(.*?)\s+(\d{1,3}(?:\.\d{1,3})*)([a-z])?$/);
      if (m) {
        nums = m[2].split(".").map(function (x) { return parseInt(x, 10); });
        sfx = m[3] || "";
        t = m[1];
      } else {
        // 3) "Book: Bibliography" -- no number, a named section
        var cm = t.match(/^(.*?)\s*:\s*(.+)$/);
        if (cm && cm[1]) { named = cm[2]; t = cm[1]; }
      }
    }

    var parts = t.split(/\s+\/\s+/);
    return {
      book: parts[0],
      author: (parts[1] || "").replace(/^by\s+/i, ""),
      nums: nums,                      // null, or e.g. [3] or [1, 11]
      label: label,                    // "Chapter", "Lecture", ... or null
      roman: roman,                    // true if the title used I, II, IV ...
      sfx: sfx,                        // "a" in "100a", or ""
      named: named                     // "Bibliography" in "Book: Bibliography"
    };
  }

  /* ---------- 2. find the link at the top of the page ----------
   *
   *  Chapter pages start with  <a href="title-page.htm">Title / by Author</a><hr>
   *  The title page itself starts with a link around the title that points
   *  to the FIRST page, so it must not be mistaken for a link back.
   *  A link counts as "back to the title page" when the page has a file
   *  number, or when the link text has the "Title / by Author" shape.
   */
  function findTitleLink() {
    var anchors = document.body.querySelectorAll("a[href]");
    for (var i = 0; i < Math.min(anchors.length, 3); i++) {
      var a = anchors[i];
      var text = norm(a.textContent);
      if (!text || NAV_SYMBOLS.test(text)) continue;

      // Shape 1: the link sits alone at the top, directly followed by <hr>
      //   <a href="gc.htm">Of God and His Creatures</a><hr>
      // (it may be wrapped in <p>, <center>, ... as long as it is alone)
      var top = a;
      while (top.parentNode && top.parentNode !== document.body) {
        top = top.parentNode;
      }
      var after = top.nextElementSibling;
      if (after && after.tagName === "HR" && norm(top.textContent) === text) {
        return a;
      }

      // Shape 2: "Title / by Author" link text
      if (text.indexOf(" / ") !== -1) return a;
    }
    // Anything else (e.g. a chapter link in a table of contents) is NOT a
    // link back to the title page.
    return null;
  }

  /* ---------- find a work's settings ----------
   *
   *  Tried in order: the title page's path, its folder, its bare file name,
   *  then the current page's own path / folder / file name, and finally any
   *  full-path entry in WORKS that lives in the same folder as this page.
   *  That last step is what lets pages WITHOUT a back-link (such as a
   *  book-level contents page) find their work's settings.
   *  Returns { cfg: {...}, key: "matching key or null" }.
   */
  function findWork(tocPath, currentPath) {
    var tries = [];
    if (tocPath) {
      tries.push(tocPath, dirOf(tocPath), tocPath.split("/").pop());
    }
    tries.push(currentPath, dirOf(currentPath), currentPath.split("/").pop());

    for (var i = 0; i < tries.length; i++) {
      if (tries[i] && WORKS.hasOwnProperty(tries[i])) {
        return { cfg: WORKS[tries[i]], key: tries[i] };
      }
    }

    var here = dirOf(currentPath);
    var keys = Object.keys(WORKS);
    for (var k = 0; k < keys.length; k++) {
      var key = keys[k];
      if (key.slice(-1) !== "/" && key.indexOf("/") !== -1 &&
          dirOf(key) === here) {
        return { cfg: WORKS[key], key: key };
      }
    }
    return { cfg: {}, key: null };
  }

  /* ---------- 3. put it all together ---------- */

  /* The page's own title for its unit: the first <h1>-<h3>, else a bold
   * lead-in at the start of the first paragraph ("<b>42. Matter and Form.</b>").
   * Trailing full stop dropped; very long ones shortened. Returns "" if none. */
  function pageHeading(bookTitle) {
    var text = "";
    var h = document.body.querySelector("h1, h2, h3");
    if (h) text = norm(h.textContent);
    if (!text || text.toLowerCase() === norm(bookTitle || "").toLowerCase()) {
      text = "";
      var ps = document.body.querySelectorAll("p");
      for (var i = 0; i < Math.min(ps.length, 6) && !text; i++) {
        var b = ps[i].firstElementChild;
        if (!b || b.tagName !== "B") continue;
        var bt = norm(b.textContent);
        if (norm(ps[i].textContent).indexOf(bt) !== 0) continue;
        var m = /^\d+[a-z]?\.\s+(.+)$/.exec(bt);
        if (m) text = m[1];
      }
    }
    text = text.replace(/[\s.:;,\u2014-]+$/, "");
    if (text.length > 80) text = text.slice(0, 78).replace(/\s+\S*$/, "") + "\u2026";
    return text;
  }

  function analyse() {
    var info = parsePageTitle();
    var link = findTitleLink();   // (reassigned below for title pages)
    var currentPath = pathOf(location.href);

    var onTitlePage = (info.nums === null && !link && !info.named);

    // A page listed in WORKS under its own path is that work's title page,
    // even if its <title> ends in a number.
    if (WORKS.hasOwnProperty(currentPath)) {
      onTitlePage = true;
      info.nums = null;
      info.named = "";
      link = null;
    }

    var book = info.book;
    var author = info.author;
    if (link) {
      var lp = norm(link.textContent).split(/\s+\/\s+/);
      if (lp[0]) book = lp[0];
      if (lp[1]) author = lp[1].replace(/^by\s+/i, "");
    }

    var tocPath = link ? pathOf(link.getAttribute("href"))
                       : (onTitlePage ? currentPath : "");
    var tocHref = link ? link.getAttribute("href") : null;

    var found = findWork(tocPath, currentPath);
    var cfg = found.cfg;

    // A numbered page with no back-link (e.g. a book-level contents page):
    // if its work was found by a full-path key, that key IS the title page.
    if (!link && !onTitlePage && found.key &&
        found.key.slice(-1) !== "/" && found.key.indexOf("/") !== -1) {
      tocPath = found.key;
      tocHref = "/" + found.key;
    }

    function fmt(n, level) {
      var style = Array.isArray(cfg.numerals) ? cfg.numerals[level] : cfg.numerals;
      if (style === undefined && info.roman) style = "roman";
      return style === "roman" ? toRoman(n) : String(n);
    }

    // Address of an intermediate level's page (e.g. Book 1), from
    // cfg.levelPages: either { "1": "gc1.htm", ... } or a template such as
    // "gc{n}.htm". Relative addresses are resolved against the title page.
    function resolveRel(rel) {
      if (!rel) return null;
      try {
        return new URL(rel, new URL(tocHref || location.href, location.href)).href;
      } catch (e) {
        return null;
      }
    }

    function levelHref(prefix) {
      var lp = cfg.levelPages;
      if (!lp) return null;
      var rel = (typeof lp === "string") ? lp.replace(/\{n\}/g, prefix)
                                         : lp[prefix];
      return resolveRel(rel);
    }

    // Crumbs after the book title: [{ text: "Book 1", href: "..." | null }]
    var crumbs = [];
    var unitCrumb = null;   // the numbered crumb that `heading` may replace
    var nums = info.nums;
    if (!nums && info.named && link) {
      crumbs.push({ text: info.named, href: null });
    }
    if (nums) {
      if (cfg.units) {
        // Multi-level: units ["Book", "Chapter"] + title "GC 1.11"
        //   -> Book 1 > Chapter 11   (and "GC 1" -> Book 1)
        // Every level except the last can link to its own page.
        if (nums.length === 1 && nums[0] === 0) {
          // file 0 (front matter): the work's `zero` label, not "Part 0"
          if (cfg.zero !== false) {
            crumbs.push({ text: cfg.zero || SETTINGS.zeroLabel, href: null });
          }
        } else nums.forEach(function (n, i) {
          var last = (i === nums.length - 1);
          crumbs.push({
            text: (cfg.units[i] || "Section") + "\u00a0" + fmt(n, i),
            href: last ? null : levelHref(nums.slice(0, i + 1).join("."))
          });
          if (last) unitCrumb = crumbs[crumbs.length - 1];
        });
      } else if (nums.length > 1) {
        // Multi-level number but no settings for this work
        crumbs.push({ text: "Section\u00a0" + nums.join("."), href: null });
      } else {
        var num = nums[0];
        var div = null;
        (cfg.divisions || []).forEach(function (d) {
          if (d.from <= num && (!div || d.from >= div.from)) div = d;
        });
        // A division with `only: true` IS the page ("Appendix", "Index"):
        // its label is the last crumb and no chapter crumb follows.
        var divIsPage = !!(div && div.only);
        if (div && div.label) {
          crumbs.push({ text: div.label,
                        href: divIsPage ? null : resolveRel(div.href) });
        }

        if (divIsPage) {
          // nothing more to add
        } else if (div && div.letters) {
          // Lettered pages (an Index with one page per letter): the file at
          // `from` is the menu page (no letter), the next is A, then B ...
          // With first: 1 the file at `from` is already A.
          var li = num - div.from + (div.first !== undefined ? div.first : 0);
          if (li >= 1 && li <= 26) {
            crumbs.push({ text: String.fromCharCode(64 + li), href: null });
          }
        } else if (num === 0) {
          if (!div && cfg.zero !== false) {
            crumbs.push({ text: cfg.zero || SETTINGS.zeroLabel, href: null });
          }
        } else {
          // A division's own `unit` (e.g. "Appendix") replaces the work's.
          var unit = (div && div.unit !== undefined) ? div.unit
            : (cfg.unit === undefined) ? (info.label || SETTINGS.defaultUnit)
            : cfg.unit;
          // A division with `first` restarts the numbering: the file where
          // it begins is chapter `first` (use 0 for an introduction page,
          // which then gets no chapter crumb), and later files count up
          // from there. Without `first`, numbering simply continues.
          var n1 = (div && div.first !== undefined)
            ? num - div.from + div.first
            : num + (cfg.offset || 0);
          if (unit && n1 >= 1) {
            crumbs.push({ text: unit + "\u00a0" + fmt(n1, 0), href: null });
            unitCrumb = crumbs[crumbs.length - 1];
          }
        }
      }
    }

    // A trailing letter ("100a") stays on the number, except for file 0.
    if (info.sfx && crumbs.length && nums && nums[nums.length - 1] !== 0) {
      crumbs[crumbs.length - 1].text += info.sfx;
    }

    // cfg.heading: the page's own title replaces the numbered crumb
    if ((cfg.heading || cfg.headingNumber) && unitCrumb && !onTitlePage) {
      var own = pageHeading(book);
      if (own) {
        unitCrumb.text = cfg.headingNumber ? unitCrumb.text + ": " + own : own;
      }
    }

    // One-off labels for single files (cfg.pages)
    var fileName = currentPath.split("/").pop();
    if (cfg.pages && cfg.pages.hasOwnProperty(fileName) && !onTitlePage) {
      crumbs = [{ text: cfg.pages[fileName], href: null }];
    }

    return {
      parent: cfg.parent || null,
      keepNav: cfg.nav === false,
      bookTitle: cfg.title || book,
      author: author,
      crumbs: crumbs,
      titleLink: link,
      tocHref: tocHref,
      tocPath: tocPath,
      onTitlePage: onTitlePage
    };
  }

  /* ---------- 4. hide the old top link + rule ---------- */

  function hideTitleLink(ctx) {
    var a = ctx.titleLink;
    if (!a || ctx.onTitlePage) return;
    if (a.parentNode !== document.body) return; // unusual layout: leave alone
    a.style.display = "none";
    var next = a.nextElementSibling;
    if (next && next.tagName === "HR") next.style.display = "none";
  }

  /* ---------- 5. replace the old  << ... >>  navigation with a pager ----------
   *
   *  Old pages use either   << ======= >>        (middle is just symbols)
   *                    or   << Book Title >>     (middle is a real link to
   *                                               the title page).
   *  For each "<<" / ">>" link we climb to the largest ancestor that holds
   *  ONLY links plus symbol text (< > = | and whitespace), has at most three
   *  links, and is not the body. That element is the whole old navigation,
   *  and it is replaced by one pager. Any link other than << and >> in the
   *  group is kept as a middle button.
   */
  var SYMBOL_ONLY = /^[\s<>=|\u00b7\u2022\u2013\u2014-]*$/;

  function isNavGroup(node) {
    if (node.querySelectorAll("a[href]").length > 3) return false;
    var clone = node.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll("a"), function (x) {
      x.parentNode.removeChild(x);
    });
    return SYMBOL_ONLY.test(clone.textContent);
  }

  function upgradeNav(ctx) {
    var anchors = Array.prototype.slice.call(
      document.body.querySelectorAll("a[href]"));
    var handled = [];
    var currentPath = pathOf(location.href);

    anchors.forEach(function (a) {
      var t = norm(a.textContent);
      if (t !== "<<" && t !== ">>") return;

      var box = a;
      while (box.parentNode &&
             box.parentNode !== document.body &&
             box.parentNode !== document.documentElement &&
             isNavGroup(box.parentNode)) {
        box = box.parentNode;
      }
      if (handled.indexOf(box) !== -1) return;
      handled.push(box);

      var prev = null, next = null, extras = [];
      var list = (box.tagName === "A") ? [box] :
        Array.prototype.slice.call(box.querySelectorAll("a[href]"));
      list.forEach(function (x) {
        var xt = norm(x.textContent);
        if (xt === "<<" && !prev) prev = x.getAttribute("href");
        else if (xt === ">>" && !next) next = x.getAttribute("href");
        else if (xt && !NAV_SYMBOLS.test(xt)) extras.push(x);
      });

      // On the title page "<<" only wraps around to the last page: drop it.
      if (ctx.onTitlePage) prev = null;

      var pager = el("div", { className: "thn-pager", role: "navigation" });
      pager.appendChild(prev
        ? el("a", { className: "thn-prev", href: prev }, ["\u2039\u00a0Previous"])
        : el("span", { className: "thn-spacer" }));

      // Middle button(s): the group's own links if it has any, otherwise
      // a "Title page" link built from the page's top link.
      var middle = [];
      if (extras.length) {
        extras.forEach(function (x) {
          var href = x.getAttribute("href");
          var p = pathOf(href);
          if (p === currentPath) return;                  // link to itself
          if (prev && p === pathOf(prev)) return;         // duplicates Previous
          middle.push({
            href: href,
            label: (ctx.tocPath && p === ctx.tocPath) ? "Title page"
                                                      : norm(x.textContent)
          });
        });
      } else {
        var prevIsToc = prev && pathOf(prev) === ctx.tocPath;
        if (ctx.tocHref && !ctx.onTitlePage && !prevIsToc) {
          middle.push({ href: ctx.tocHref, label: "Title page" });
        }
      }
      middle.forEach(function (m) {
        pager.appendChild(el("a", { className: "thn-toc", href: m.href }, [m.label]));
      });

      pager.appendChild(next
        ? el("a", { className: "thn-next", href: next }, ["Next\u00a0\u203a"])
        : el("span", { className: "thn-spacer" }));

      box.parentNode.replaceChild(pager, box);
    });
  }

  /* ---------- CSS ---------- */

  var TEAL = "#495A58";
  var SERIF = "'PT Serif', Georgia, 'Times New Roman', serif";

  var L = SETTINGS.look;

  var CSS = [
    "#thn-site *, #thn-crumbs *, #thn-footer *, .thn-pager *, #thn-page { box-sizing: border-box; }",
    "html { scroll-padding-top: 56px; overflow-y: scroll; scrollbar-gutter: stable; }",

    /* page: full-width bars around a centred text column */
    "body {",
    "  margin: 0 !important; padding: 0 !important;",
    "  width: auto !important; min-width: 0 !important; max-width: none !important;",
    "  font-family: " + SERIF + "; line-height: 1.7; color: " + L.textColor + ";",
    "  background: " + L.pageColor + ";",
    "  display: flex; flex-direction: column; min-height: 100vh;",
    "}",
    "#thn-page { width: 100%; max-width: 828px; margin: 0 auto; padding: 28px 24px 48px;",
    "  flex: 1 0 auto; }",
    "#thn-site, #thn-crumbs { flex: 0 0 auto; }",

    /* ---- row 1: site bar (scrolls away), same layout as thomistica.net ---- */
    "#thn-site { background: " + L.barColor + "; color: " + L.barText + ";",
    "  font-family: " + L.menuFont + "; }",
    /* The bar always spans the full window. The wordmark is centred on the
       window itself (not between the menus), so the menus can never push it. */
    /* explicit resets: the books' own stylesheets or a Jekyll theme must not
       be able to pad, offset or recolour our bars */
    /* light text on a dark bar looks heavier on a Mac unless smoothing is
       set the way Squarespace sets it */
    "#thn-site { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }",
    "#thn-site, #thn-crumbs { margin: 0; padding: 0; border: 0; box-sizing: border-box;",
    "  width: 100%; max-width: none; float: none; }",
    "#thn-menu, #thn-menu-r, #thn-crumbs-inner, #thn-breadcrumb { margin: 0; padding: 0; border: 0; }",
    "#thn-site-inner { margin: 0; border: 0; }",
    "#thn-site-inner {",
    "  position: relative; width: 100%; max-width: none;",
    "  min-height: " + L.barHeight + "; padding: 0 " + L.sidePad + ";",
    "  display: flex; align-items: center; justify-content: space-between;",
    "}",
    "#thn-wordmark {",
    "  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);",
    "  color: " + L.barText + "; text-decoration: none;",
    "  font-family: " + L.wordmarkFont + "; font-weight: 400;",
    "  font-size: " + L.wordmarkSize + "; letter-spacing: " + L.wordmarkSpacing + ";",
    "  text-transform: " + L.wordmarkTransform + ";",
    "  line-height: 1.2; white-space: nowrap;",
    "}",
    "#thn-menu, #thn-menu-r { display: flex; align-items: center; gap: " + L.menuGap + "; }",
    "#thn-site a.thn-item {",
    "  color: " + L.barText + "; text-decoration: none; font-size: " + L.menuSize + ";",
    "  line-height: 1.4; padding: 2px 0; border-bottom: 1px solid transparent;",
    "}",
    "#thn-site a.thn-item:hover { border-bottom-color: " + L.barText + "; }",
    "#thn-site a.thn-boxed { border: 1px solid " + L.barText + "; padding: 16px 22px; }",
    "#thn-site a.thn-icon { display: inline-flex; align-items: center; padding: 6px; border: 0; }",
    "#thn-site a.thn-icon svg { width: 22px; height: 22px; display: block; }",
    "#thn-site a.thn-icon:hover { border-bottom-color: transparent; opacity: 0.8; }",
    "#thn-site .thn-sr { position: absolute; width: 1px; height: 1px; overflow: hidden;",
    "  clip: rect(0 0 0 0); white-space: nowrap; }",
    "#thn-site a.thn-boxed:hover { background: rgba(255,255,255,0.12); }",
    "#thn-menu-btn {",
    "  display: none;",
    "  background: none; color: " + L.barText + ";",
    "  border: 1px solid rgba(255,255,255,0.6); border-radius: 3px;",
    "  font: inherit; font-size: 15px; padding: 5px 12px; cursor: pointer;",
    "}",
    "@media (max-width: 1000px) {",
    "  #thn-site-inner { flex-wrap: wrap;",
    "    min-height: 64px; padding: 8px 24px; }",
    "  #thn-wordmark { position: static; transform: none; font-size: 26px; order: 1; }",
    "  #thn-menu-btn { display: block; order: 2; }",
    "  #thn-menu { order: 3; } #thn-menu-r { order: 4; }",
    "  #thn-menu, #thn-menu-r { display: none; flex-direction: column; align-items: flex-start;",
    "    gap: 0; width: 100%; }",
    "  #thn-menu-r { padding-bottom: 10px; }",
    "  #thn-site.thn-open #thn-menu, #thn-site.thn-open #thn-menu-r { display: flex; }",
    "  #thn-site a.thn-item { padding: 10px 0; font-size: 17px; }",
    "  #thn-site a.thn-boxed { border: 0; padding: 10px 0; }",
    "  #thn-site a.thn-icon { padding: 10px 0; }",
    "  #thn-site a.thn-icon .thn-sr { position: static; width: auto; height: auto; clip: auto;",
    "    margin-left: 10px; font-size: 17px; }",
    "}",

    /* ---- row 2: breadcrumb bar (stays at the top while scrolling) ---- */
    "#thn-crumbs {",
    "  position: sticky; top: 0; z-index: 9999;",
    "  background: " + L.softColor + "; border-bottom: 1px solid " + L.ruleColor + ";",
    "  font-family: " + SERIF + ";",
    "}",
    "#thn-crumbs-inner {",
    "  max-width: 828px; margin: 0 auto; padding: 0 24px; height: 46px;",
    "  display: flex; align-items: center;",
    "}",
    "#thn-breadcrumb {",
    "  display: flex; align-items: center; gap: 9px;",
    "  font-size: 15.5px; color: #555;",
    "  min-width: 0; overflow: hidden; white-space: nowrap;",
    "}",
    "#thn-breadcrumb a { color: " + TEAL + "; text-decoration: none; }",
    "#thn-breadcrumb a:hover { text-decoration: underline; }",
    "#thn-breadcrumb .thn-chev { color: #85857a; flex-shrink: 0; }",
    "#thn-breadcrumb .thn-fixed { flex-shrink: 0; }",
    "#thn-breadcrumb .thn-book { min-width: 0; overflow: hidden; text-overflow: ellipsis; }",
    "#thn-breadcrumb .thn-current { color: #222; font-weight: bold; }",
    "@media (max-width: 560px) {",
    "  #thn-breadcrumb { font-size: 14px; }",
    "  .thn-hide-sm { display: none !important; }",
    "}",

    /* ---- pager (replaces << ======= >>) ---- */
    ".thn-pager {",
    "  display: flex; justify-content: space-between; align-items: center;",
    "  gap: 12px; margin: 2em 0 1em; padding-top: 1em;",
    "  border-top: 1px solid " + L.ruleColor + ";",
    "  font-family: " + SERIF + "; font-size: 16px; line-height: 1.2;",
    "}",
    ".thn-pager a {",
    "  color: " + TEAL + "; text-decoration: none;",
    "  padding: 7px 14px; border: 1px solid " + TEAL + "; border-radius: 3px;",
    "  white-space: nowrap;",
    "}",
    ".thn-pager a:hover { background: " + TEAL + "; color: #fff; }",
    ".thn-pager .thn-spacer { min-width: 1px; }",

    /* ---- search page (Pagefind) in the site's colours ---- */
    ":root { --pagefind-ui-scale: 1; --pagefind-ui-primary: " + TEAL + ";",
    "  --pagefind-ui-text: " + L.textColor + "; --pagefind-ui-background: " + L.pageColor + ";",
    "  --pagefind-ui-border: " + L.ruleColor + "; --pagefind-ui-tag: " + L.softColor + ";",
    "  --pagefind-ui-border-width: 1px; --pagefind-ui-border-radius: 3px;",
    "  --pagefind-ui-image-border-radius: 3px; --pagefind-ui-image-box-ratio: 3 / 2;",
    "  --pagefind-ui-font: " + SERIF + "; }",
    "#thn-page .pagefind-ui__result-link { color: " + TEAL + "; }",
    "#thn-page .pagefind-ui__search-input, #thn-page .pagefind-ui__search-clear,",
    "#thn-page .pagefind-ui__button, #thn-page .pagefind-ui__filter-name,",
    "#thn-page .pagefind-ui__filter-label { font-family: " + SERIF + "; font-weight: 400; }",
    "#thn-page .pagefind-ui__search-input { border: 1px solid " + L.ruleColor + "; border-radius: 3px;",
    "  background: #fff; height: 56px; font-size: 18px; }",
    "#thn-page .pagefind-ui__search-input:focus { outline: 0; border-color: " + TEAL + ";",
    "  box-shadow: 0 0 0 1px " + TEAL + "; }",
    "#thn-page .pagefind-ui__search-clear { background: transparent; color: " + TEAL + "; border: 0;",
    "  font-size: 15px; }",
    "#thn-page .pagefind-ui__result-title { font-weight: 400; }",
    "#thn-page .pagefind-ui__result-tags { display: none; }",
    "#thn-page .pagefind-ui__message { font-weight: 400; color: #555; }",
    "#thn-page .pagefind-ui__filter-panel { margin-bottom: 1em; }",
    "#thn-page .pagefind-ui__filter-group { max-height: 20em; overflow-y: auto; }",
    "#thn-page .pagefind-ui__button { border: 1px solid " + TEAL + "; color: " + TEAL + ";",
    "  background: transparent; border-radius: 3px; }",
    "#thn-page .pagefind-ui__button:hover { background: " + TEAL + "; color: #fff; }",
    "#thn-page .pagefind-ui__result-excerpt mark { background: #f3e7a6; color: inherit; }",

    /* ---- footer ---- */
    /* same explicit resets as the bars, so page styles cannot narrow it */
    "#thn-footer {",
    "  margin: 0; width: 100%; max-width: none; float: none; flex: 0 0 auto; box-sizing: border-box;",
    "  padding: 20px 24px; border: 0; border-top: 1px solid " + L.ruleColor + ";",
    "  font-family: " + SERIF + "; font-size: 13.5px; color: #666;",
    "  text-align: center; background: " + L.softColor + ";",
    "}",
    "#thn-footer p { margin: 0; padding: 0; }",
    "#thn-footer a { color: " + TEAL + "; text-decoration: none; }",
    "#thn-footer a:hover { text-decoration: underline; }",
    "#thn-footer .thn-footer-sep { margin: 0 10px; color: #bbb; }",

    /* ---- print: wordmark and breadcrumb once at the top, plain ---- */
    "@media print {",
    "  #thn-site { background: #fff; color: #000; border-bottom: 1px solid #999; }",
    "  #thn-site-inner { min-height: 0; padding-top: 6px; padding-bottom: 6px; }",
    "  #thn-wordmark { color: " + TEAL + "; font-size: 20px; }",
    "  #thn-menu, #thn-menu-btn { display: none !important; }",
    "  #thn-crumbs { position: static; background: #fff; border-bottom: 0; }",
    "  #thn-crumbs-inner { height: auto; padding-top: 6px; padding-bottom: 6px; }",
    "  #thn-page { padding-top: 12px; }",
    "  .thn-pager, #thn-footer { display: none; }",
    "}"
  ].join("\n");

  var LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC," +
    "U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
  var LATIN_EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF," +
    "U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB," +
    "U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

  function fontFaces(base) {
    var faces = [];
    function add(family, file, weight, style, range) {
      faces.push("@font-face { font-family: '" + family + "'; font-style: " + style +
        "; font-weight: " + weight + "; font-display: block; src: url(" + base + file +
        ".woff2) format('woff2'); unicode-range: " + range + "; }");
    }
    [["400", "normal"], ["400", "italic"], ["700", "normal"], ["700", "italic"]]
      .forEach(function (w) {
        add("PT Serif", "pt-serif-latin-" + w[0] + "-" + w[1], w[0], w[1], LATIN);
        add("PT Serif", "pt-serif-latin-ext-" + w[0] + "-" + w[1], w[0], w[1], LATIN_EXT);
      });
    add("Marcellus", "marcellus-latin-400-normal", "400", "normal", LATIN);
    add("Marcellus", "marcellus-latin-ext-400-normal", "400", "normal", LATIN_EXT);
    return faces.join("\n") + "\n";
  }

  var stylesDone = false;
  function injectStyles() {
    if (stylesDone) return;
    stylesDone = true;
    var css = CSS;
    if (SETTINGS.fontsPath) {
      css = fontFaces(SETTINGS.fontsPath) + css;
      // start fetching the two fonts used above the fold right away
      ["pt-serif-latin-400-normal", "marcellus-latin-400-normal"].forEach(function (f) {
        var l = document.createElement("link");
        l.rel = "preload"; l.as = "font"; l.type = "font/woff2";
        l.crossOrigin = "anonymous"; l.href = SETTINGS.fontsPath + f + ".woff2";
        document.head.appendChild(l);
      });
    }
    var style = document.createElement("style");
    style.id = "thn-styles";
    style.textContent = css;
    document.head.appendChild(style);
  }

  /* ---------- header ---------- */

  function chev(extraClass) {
    return el("span", { className: "thn-chev " + (extraClass || "") },
              ["\u203a"]);
  }

  // Row 1: the site bar, copied from the main site
  function buildSite() {
    var site = el("div", { id: "thn-site", role: "banner" });
    var inner = el("div", { id: "thn-site-inner" });

    var left = el("div", { id: "thn-menu", role: "navigation", "aria-label": "Thomistica" });
    var right = el("div", { id: "thn-menu-r", role: "navigation", "aria-label": "Thomistica, more" });
    (SETTINGS.siteMenu || []).forEach(function (item) {
      var a;
      if (item.icon === "search") {
        a = el("a", { className: "thn-item thn-icon", href: item.href,
                      title: item.text, "aria-label": item.text });
        a.innerHTML = "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' " +
          "stroke-width='2' stroke-linecap='round' aria-hidden='true'>" +
          "<circle cx='10.5' cy='10.5' r='6.5'/><path d='M15.5 15.5 21 21'/></svg>" +
          "<span class='thn-sr'>" + item.text + "</span>";
      } else {
        a = el("a", {
          className: "thn-item" + (item.right ? " thn-boxed" : ""), href: item.href
        }, [item.text]);
      }
      (item.right ? right : left).appendChild(a);
    });

    inner.appendChild(left);
    inner.appendChild(el("a", {
      id: "thn-wordmark", href: SETTINGS.siteUrl, title: "Thomistica \u2014 home"
    }, ["Thomistica"]));
    inner.appendChild(right);

    var btn = el("button", {
      id: "thn-menu-btn", type: "button",
      "aria-expanded": "false", "aria-controls": "thn-menu"
    }, ["Menu"]);
    btn.addEventListener("click", function () {
      var open = site.classList.toggle("thn-open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    inner.appendChild(btn);

    site.appendChild(inner);
    return site;
  }

  // Row 2: the breadcrumb bar: Library > [Parent >] Book > Chapter
  function buildCrumbs(ctx) {
    var bar = el("div", { id: "thn-crumbs" });
    var inner = el("div", { id: "thn-crumbs-inner" });
    var bc = el("div", { id: "thn-breadcrumb" });

    bc.appendChild(el("a", {
      className: "thn-fixed thn-hide-sm", href: SETTINGS.libraryUrl
    }, [SETTINGS.libraryName]));
    bc.appendChild(chev("thn-hide-sm"));

    // Overall work above this one (Barnes: Westminster Lectures)
    if (ctx.parent) {
      bc.appendChild(el("a", {
        className: "thn-fixed thn-hide-sm",
        href: new URL(ctx.parent.href, location.href).href
      }, [ctx.parent.title]));
      bc.appendChild(chev("thn-hide-sm"));
    }

    // Book title: a link on inner pages, plain text on the title page
    var bookAttrs = { className: "thn-book" };
    if (ctx.author) bookAttrs.title = ctx.bookTitle + " \u2014 " + ctx.author;
    var bookNode;
    if (ctx.tocHref && !ctx.onTitlePage) {
      bookAttrs.href = ctx.tocHref;
      bookNode = el("a", bookAttrs, [ctx.bookTitle]);
    } else {
      bookAttrs.className += " thn-current";
      bookNode = el("span", bookAttrs, [ctx.bookTitle]);
    }
    bc.appendChild(bookNode);

    ctx.crumbs.forEach(function (crumb, i) {
      bc.appendChild(chev());
      var last = (i === ctx.crumbs.length - 1);
      if (crumb.href && !last) {
        bc.appendChild(el("a", {
          className: "thn-fixed", href: crumb.href
        }, [crumb.text]));
      } else {
        bc.appendChild(el("span", {
          className: "thn-fixed" + (last ? " thn-current" : "")
        }, [crumb.text]));
      }
    });

    inner.appendChild(bc);
    bar.appendChild(inner);
    return bar;
  }

  /* ---------- footer ---------- */

  function buildFooter() {
    var footer = el("div", { id: "thn-footer" });
    var line = el("p", {});
    line.innerHTML =
      "Part of\u00a0" +
      "<a href='" + SETTINGS.siteUrl + "'>THOMISTICA</a>" +
      "<span class='thn-footer-sep'>&middot;</span>" +
      "Under the direction of " +
      "<a href='https://www.sacradoctrinaproject.org/'>The Sacra Doctrina Project</a>";
    footer.appendChild(line);
    return footer;
  }

  /* ---------- main ---------- */

  function init() {
    // Analyse BEFORE touching the DOM, so our own header can't be mistaken
    // for page content.
    var ctx = analyse();

    if (SETTINGS.hideTitleLink) hideTitleLink(ctx);
    if (SETTINGS.upgradeBottomNav && !ctx.keepNav) upgradeNav(ctx);

    // Put the page's own content in a centred column, so the bars above and
    // below can run the full width of the window.
    var page = el("div", { id: "thn-page" });
    while (document.body.firstChild) page.appendChild(document.body.firstChild);
    document.body.appendChild(page);

    injectStyles();   // (normally already done at load; harmless if repeated)
    document.body.insertBefore(buildCrumbs(ctx), document.body.firstChild);
    document.body.insertBefore(buildSite(), document.body.firstChild);
    document.body.appendChild(buildFooter());
  }

  // Styles go in at once, before the page is rebuilt, so the text never
  // shows in the wrong font while the header is being built.
  injectStyles();

  if (document.readyState === "loading" ||
      document.readyState === "uninitialized") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
