#!/usr/bin/env python3
"""
Sync the canonical nav and footer (from _partials/) into every *.html page in the site.

This is a build-time DRY mechanism. Edit _partials/nav.html or _partials/footer.html
once, run `python3 _partials/sync.py`, and every page is updated. Each page gets the
correct "active" class on its nav link based on its filename.

It also writes the SEO head tags (canonical link, og:url, noindex for non-public pages),
sitemap.xml and the robots.txt Sitemap line from one configurable origin: the SITE_URL
env var, else "siteUrl" in site.config.json.

Safe to re-run. Idempotent.
"""
import html
import json
import os
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
PARTIALS = SITE / "_partials"
NAV_TEMPLATE = (PARTIALS / "nav.html").read_text(encoding="utf-8")
FOOTER_HTML = (PARTIALS / "footer.html").read_text(encoding="utf-8")

# Map filename -> which nav placeholder gets " active"
# Service pages all highlight the Services dropdown.
ACTIVE_MAP = {
    "index.html": "HOME",
    "about.html": "ABOUT",
    "professionals.html": "PROFESSIONALS",
    "services.html": "SERVICES",
    "service-counselling.html": "SERVICES",
    "service-energy-healing.html": "SERVICES",
    "service-life-coaching.html": "SERVICES",
    "service-mindfulness.html": "SERVICES",
    "service-yoga.html": "SERVICES",
    "service-fitness.html": "SERVICES",
    "service-assessments.html": "SERVICES",
    "service-financial.html": "SERVICES",
    "service-social.html": "SERVICES",
    "corporates.html": "CORPORATES",
    "blog.html": "BLOG",
    "products.html": "PRODUCTS",
    "contact.html": "CONTACT",
    # Stub / legal / misc pages: no active state.
}

PLACEHOLDERS = ["HOME", "ABOUT", "PROFESSIONALS", "SERVICES",
                "CORPORATES", "BLOG", "PRODUCTS", "CONTACT"]


def render_nav(filename):
    active = ACTIVE_MAP.get(filename)
    out = NAV_TEMPLATE
    for ph in PLACEHOLDERS:
        out = out.replace("{{" + ph + "}}", " active" if ph == active else "")
    return out


# Regex to find an existing <!-- Navigation --> ... </nav> block (possibly with
# leading whitespace before the comment), and same for footer.
NAV_PATTERN = re.compile(
    r"[ \t]*<!--\s*Navigation\s*-->\s*\n\s*<nav\s+class=\"navbar\">.*?</nav>",
    re.S,
)
FOOTER_PATTERN = re.compile(
    r"[ \t]*<!--\s*Footer\s*-->\s*\n\s*<footer\s+class=\"footer\">.*?</footer>",
    re.S,
)


# Pages that stay out of the sitemap and carry meta robots noindex.
NOINDEX_PAGES = {"booking-confirmed.html", "booking-cancelled.html", "journal-instructions.html"}

# https with a real dotted hostname (every label non-empty, no leading/trailing hyphen); plain http only for localhost.
_LABEL = r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?"
ORIGIN_RE = re.compile(rf"(?:https://{_LABEL}(?:\.{_LABEL})*|http://(?:localhost|127\.0\.0\.1))(?::[0-9]{{1,5}})?")
DESC_PATTERN = re.compile(r"^([ \t]*)<meta name=\"description\"[^\n]*/>[ \t]*\n", re.M)
# Only the tags sync.py itself manages, matched whatever the attribute order.
# A robots meta is stripped only when it is exactly content="noindex" (and only
# on NOINDEX_PAGES); any other robots directive is left untouched.
CANONICAL_PATTERN = re.compile(
    r"^[ \t]*<link\b(?=[^\n>]*\brel=\"canonical\")[^\n>]*>[ \t]*\n", re.M)
OG_URL_PATTERN = re.compile(
    r"^[ \t]*<meta\b(?=[^\n>]*\bproperty=\"og:url\")[^\n>]*>[ \t]*\n", re.M)
NOINDEX_META_PATTERN = re.compile(
    r"^[ \t]*<meta\b(?=[^\n>]*\bname=\"robots\")(?=[^\n>]*\bcontent=\"noindex\")[^\n>]*>[ \t]*\n", re.M)


def load_site_url():
    """SITE_URL env wins over site.config.json. Exits 2 on an invalid origin."""
    raw = os.environ.get("SITE_URL", "").strip()
    if not raw:
        try:
            raw = str(json.loads((SITE / "site.config.json").read_text(encoding="utf-8"))["siteUrl"]).strip()
        except (OSError, ValueError, KeyError) as e:
            print(f"  site.config.json unreadable or missing siteUrl: {e}", file=sys.stderr)
            sys.exit(2)
    url = raw.rstrip("/")
    if not ORIGIN_RE.fullmatch(url):
        print(f"  invalid site URL {raw!r}: need an https origin (http only for localhost) with a valid host and no path, query or spaces", file=sys.stderr)
        sys.exit(2)
    return url


def page_url(site_url, name):
    return site_url + "/" if name == "index.html" else site_url + "/" + name


def sync_head(src, name, site_url):
    """Returns new source, or None if the description meta anchor is missing."""
    m = DESC_PATTERN.search(src)
    if not m:
        return None
    url = html.escape(page_url(site_url, name), quote=True)
    stripped = OG_URL_PATTERN.sub("", CANONICAL_PATTERN.sub("", src))
    if name in NOINDEX_PAGES:
        stripped = NOINDEX_META_PATTERN.sub("", stripped)
    m = DESC_PATTERN.search(stripped)
    indent = m.group(1)
    lines = [f'{indent}<link rel="canonical" href="{url}" />\n',
             f'{indent}<meta property="og:url" content="{url}" />\n']
    if name in NOINDEX_PAGES:
        lines.append(f'{indent}<meta name="robots" content="noindex" />\n')
    return stripped[:m.end()] + "".join(lines) + stripped[m.end():]


def render_page(path: Path, site_url: str):
    """Returns (src, new) where new is the rendered page, or None if a nav/footer/description anchor is missing."""
    src = path.read_text(encoding="utf-8")
    new_nav = "    " + render_nav(path.name).lstrip()
    new_footer = "    " + FOOTER_HTML.lstrip()

    if not NAV_PATTERN.search(src) or not FOOTER_PATTERN.search(src):
        return src, None

    new = NAV_PATTERN.sub(lambda m: new_nav, src, count=1)
    new = FOOTER_PATTERN.sub(lambda m: new_footer, new, count=1)
    return src, sync_head(new, path.name, site_url)


def write_sitemap(site_url, files):
    public = sorted((p.name for p in files if p.name not in NOINDEX_PAGES),
                    key=lambda n: (n != "index.html", n))
    rows = "".join(f"  <url><loc>{html.escape(page_url(site_url, n))}</loc></url>\n" for n in public)
    (SITE / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + "</urlset>\n", encoding="utf-8")


def ensure_robots(site_url):
    path = SITE / "robots.txt"
    line = f"Sitemap: {site_url}/sitemap.xml"
    lines = [l for l in path.read_text(encoding="utf-8").splitlines() if not l.startswith("Sitemap:")]
    path.write_text("\n".join(lines + [line]) + "\n", encoding="utf-8")


def main():
    # The progress markers are non-ASCII; never crash on a console with a legacy code page.
    sys.stdout.reconfigure(errors="replace")
    site_url = load_site_url()
    files = sorted(p for p in SITE.glob("*.html") if not p.name.startswith("_"))
    # All-or-nothing: render every page first, write only if none is skipped.
    plan = [(p, *render_page(p, site_url)) for p in files]
    counts = {"changed": 0, "no-op": 0, "skipped": 0}
    for p, src, new in plan:
        status = "skipped" if new is None else "no-op" if new == src else "changed"
        counts[status] += 1
        marker = {"changed": "✓", "no-op": "·", "skipped": "✗"}[status]
        print(f"  {marker} {p.name}: {status}")
    print()
    print(f"  {counts['changed']} changed · {counts['no-op']} no-op · {counts['skipped']} skipped")
    if counts["skipped"]:
        print("  (skipped = nav/footer block or description meta not found in expected form; nothing was written)")
        sys.exit(1)
    for p, src, new in plan:
        if new != src:
            p.write_text(new, encoding="utf-8")
    write_sitemap(site_url, files)
    ensure_robots(site_url)


if __name__ == "__main__":
    main()
