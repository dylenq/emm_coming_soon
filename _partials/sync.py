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
NAV_TEMPLATE = (PARTIALS / "nav.html").read_text()
FOOTER_HTML = (PARTIALS / "footer.html").read_text()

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

ORIGIN_RE = re.compile(r"https?://[A-Za-z0-9.-]+(:[0-9]+)?")
DESC_PATTERN = re.compile(r"^([ \t]*)<meta name=\"description\"[^\n]*/>[ \t]*\n", re.M)
HEAD_TAG_PATTERN = re.compile(
    r"^[ \t]*(?:<link rel=\"canonical\"|<meta property=\"og:url\"|<meta name=\"robots\")[^\n]*>[ \t]*\n",
    re.M,
)


def load_site_url():
    """SITE_URL env wins over site.config.json. Exits 2 on an invalid origin."""
    raw = os.environ.get("SITE_URL", "").strip()
    if not raw:
        try:
            raw = str(json.loads((SITE / "site.config.json").read_text())["siteUrl"]).strip()
        except (OSError, ValueError, KeyError) as e:
            print(f"  site.config.json unreadable or missing siteUrl: {e}", file=sys.stderr)
            sys.exit(2)
    url = raw.rstrip("/")
    if not ORIGIN_RE.fullmatch(url):
        print(f"  invalid site URL {raw!r}: need an http(s) origin with no path, query or spaces", file=sys.stderr)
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
    stripped = HEAD_TAG_PATTERN.sub("", src)
    m = DESC_PATTERN.search(stripped)
    indent = m.group(1)
    lines = [f'{indent}<link rel="canonical" href="{url}" />\n',
             f'{indent}<meta property="og:url" content="{url}" />\n']
    if name in NOINDEX_PAGES:
        lines.append(f'{indent}<meta name="robots" content="noindex" />\n')
    return stripped[:m.end()] + "".join(lines) + stripped[m.end():]


def sync_file(path: Path, site_url: str) -> str:
    """Returns 'changed', 'no-op', 'skipped' (no nav/footer or description meta found)."""
    src = path.read_text()
    new_nav = "    " + render_nav(path.name).lstrip()
    new_footer = "    " + FOOTER_HTML.lstrip()

    nav_found = bool(NAV_PATTERN.search(src))
    footer_found = bool(FOOTER_PATTERN.search(src))
    if not nav_found or not footer_found:
        return "skipped"

    new = NAV_PATTERN.sub(lambda m: new_nav, src, count=1)
    new = FOOTER_PATTERN.sub(lambda m: new_footer, new, count=1)
    new = sync_head(new, path.name, site_url)
    if new is None:
        return "skipped"
    if new == src:
        return "no-op"
    path.write_text(new)
    return "changed"


def write_sitemap(site_url, files):
    public = sorted((p.name for p in files if p.name not in NOINDEX_PAGES),
                    key=lambda n: (n != "index.html", n))
    rows = "".join(f"  <url><loc>{html.escape(page_url(site_url, n))}</loc></url>\n" for n in public)
    (SITE / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + rows + "</urlset>\n")


def ensure_robots(site_url):
    path = SITE / "robots.txt"
    line = f"Sitemap: {site_url}/sitemap.xml"
    lines = [l for l in path.read_text().splitlines() if not l.startswith("Sitemap:")]
    path.write_text("\n".join(lines + [line]) + "\n")


def main():
    site_url = load_site_url()
    files = sorted(p for p in SITE.glob("*.html") if not p.name.startswith("_"))
    counts = {"changed": 0, "no-op": 0, "skipped": 0}
    for p in files:
        status = sync_file(p, site_url)
        counts[status] += 1
        marker = {"changed": "✓", "no-op": "·", "skipped": "✗"}[status]
        print(f"  {marker} {p.name}: {status}")
    print()
    print(f"  {counts['changed']} changed · {counts['no-op']} no-op · {counts['skipped']} skipped")
    if counts["skipped"]:
        print("  (skipped = nav/footer block or description meta not found in expected form)")
        sys.exit(1)
    write_sitemap(site_url, files)
    ensure_robots(site_url)


if __name__ == "__main__":
    main()
