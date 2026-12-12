#!/usr/bin/env python3
"""Builds the static site (Arabic at /, English at /en/) into ../public_html.

Usage:  python3 build.py
Edit the CONFIG block below (domain, phone, WhatsApp, email), run it again, upload public_html.
Requires: pip install beautifulsoup4
"""
import hashlib, json, os, re, shutil, sys
from datetime import date
from urllib.parse import quote, urlparse
from bs4 import BeautifulSoup

# ----------------------------- CONFIG -----------------------------
DOMAIN        = "https://pdoor.sa"             # no trailing slash
PHONE         = "+966558466596"                 # international format, used in tel: links
PHONE_DISPLAY = "+966 55 846 6596"
WHATSAPP      = "966558466596"                  # digits only, country code first
EMAIL         = "info@pdoor.sa"
# ------------------------------------------------------------------

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public_html")
TODAY = date.today().isoformat()
MAPS_Q = "Abu Kabir District, Madinah 42396, Muhammad Ibn Abdul Muneam Ibn Ammar St, Building 7452, Saudi Arabia"
MAPS_URL = "https://www.google.com/maps/search/?api=1&query=" + quote(MAPS_Q)

LANGS = {
    "ar": dict(dir="rtl", root="", canon=DOMAIN + "/", alt="en", alt_href="en/index.html", alt_label="English",
               title="بريشيوس دور | النقل والمقاولات في المدينة المنورة",
               desc="بريشيوس دور شركة سعودية للنقل والمقاولات في المدينة المنورة: نقل ثقيل وخفيف، خدمات لوجستية، قطع غيار، ومقاولات، لخدمة مصانع الخرسانة الجاهزة وشركات المقاولات.",
               site="بريشيوس دور", og="ar_SA", og_alt="en_US"),
    "en": dict(dir="ltr", root="../", canon=DOMAIN + "/en/", alt="ar", alt_href="../index.html", alt_label="العربية",
               title="Precious Door | Transport & Contracting in Madinah",
               desc="Precious Door is a Saudi transport and contracting company in Madinah: heavy and light freight, logistics, spare parts and contracting for concrete plants.",
               site="Precious Door", og="en_US", og_alt="ar_SA"),
}

def jsonld(lang, soup):
    ar = lang == "ar"
    org = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "@id": DOMAIN + "/#organization",
        "name": "بريشيوس دور" if ar else "Precious Door Company",
        "alternateName": "Precious Door Company" if ar else "بريشيوس دور",
        "url": DOMAIN + "/",
        "logo": DOMAIN + "/img/icon-512.png",
        "image": DOMAIN + "/img/og-image.jpg",
        "description": LANGS[lang]["desc"],
        "telephone": PHONE,
        "email": EMAIL,
        "foundingDate": "2026",
        "identifier": {"@type": "PropertyValue", "name": "Unified National Number", "value": "7054605519"},
        "address": {"@type": "PostalAddress",
                    "streetAddress": "Muhammad Ibn Abdul Muneam Ibn Ammar St., Building 7452, Abu Kabir District",
                    "addressLocality": "Madinah", "postalCode": "42396", "addressCountry": "SA"},
        "knowsLanguage": ["ar", "en"],
        "contactPoint": {"@type": "ContactPoint", "telephone": PHONE, "email": EMAIL, "contactType": "customer service",
                         "availableLanguage": ["Arabic", "English"]},
        "hasOfferCatalog": {"@type": "OfferCatalog", "name": "الخدمات" if ar else "Services", "itemListElement": [
            {"@type": "Offer", "itemOffered": {"@type": "Service", "name": n}} for n in (
                ["النقل والشحن", "الخدمات اللوجستية والتشغيل", "قطع الغيار", "المقاولات"] if ar else
                ["Transport & freight", "Logistics & operations", "Spare parts", "Contracting"])]},
    }
    site = {"@context": "https://schema.org", "@type": "WebSite", "@id": DOMAIN + "/#website", "url": DOMAIN + "/",
            "name": LANGS[lang]["site"], "inLanguage": "ar" if ar else "en", "publisher": {"@id": DOMAIN + "/#organization"}}
    faq = {"@context": "https://schema.org", "@type": "FAQPage", "inLanguage": "ar" if ar else "en", "mainEntity": [
        {"@type": "Question", "name": d.summary.get_text(strip=True),
         "acceptedAnswer": {"@type": "Answer", "text": d.p.get_text(strip=True)}} for d in soup.select("details.faq")]}
    out = []
    for obj in (org, site, faq):
        out.append('<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False).replace("</", "<\\/") + "</script>")
    return "\n".join(out)

import rjsmin, rcssmin
def _read(p): return open(p, encoding="utf-8").read()
_A = os.path.join(HERE, "assets")
CSS = rcssmin.cssmin(_read(os.path.join(_A, "fonts.css")) + _read(os.path.join(_A, "style.css")))
JS = rjsmin.jsmin(_read(os.path.join(_A, "main.js")))
VER = hashlib.md5((CSS + JS).encode("utf-8")).hexdigest()[:8]

def build_page(lang):
    cfg = LANGS[lang]
    html = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
    rep = {
        "LANG": lang, "DIR": cfg["dir"], "ROOT": cfg["root"], "TITLE": cfg["title"].replace("&", "&amp;"), "DESC": cfg["desc"],
        "CANON": cfg["canon"], "URL_AR": DOMAIN + "/", "URL_EN": DOMAIN + "/en/", "DOMAIN": DOMAIN,
        "SITE_NAME": cfg["site"], "OG_LOCALE": cfg["og"], "OG_LOCALE_ALT": cfg["og_alt"],
        "ALT_HREF": cfg["alt_href"], "ALT_LANG": cfg["alt"], "ALT_LABEL": cfg["alt_label"],
        "PHONE": PHONE, "PHONE_DISPLAY": PHONE_DISPLAY, "WA": WHATSAPP, "WA_URL": "https://wa.me/" + WHATSAPP,
        "EMAIL": EMAIL, "MAPS_URL": MAPS_URL, "VER": VER, "FSUB": "arabic" if lang == "ar" else "latin", "HOST": urlparse(DOMAIN).hostname.replace("www.", ""),
    }
    for k, v in rep.items():
        html = html.replace("{{" + k + "}}", v)
    left = re.findall(r"\{\{[A-Z_]+\}\}", html)
    if left:
        sys.exit("Unreplaced placeholders: %s" % set(left))
    soup = BeautifulSoup(html, "html.parser")
    attrs = {"data-en-ph": "placeholder", "data-en-aria": "aria-label", "data-en-alt": "alt"}
    for el in soup.select("[data-en]"):
        if lang == "en":
            el.string = el["data-en"]
        del el["data-en"]
    for a, real in attrs.items():
        for el in soup.select("[%s]" % a):
            if lang == "en":
                el[real] = el[a]
            del el[a]
    out = soup.decode(formatter="html5")
    out = out.replace("<!--JSONLD-->", jsonld(lang, soup))
    out = out.replace("<!--INLINECSS-->", "<style>" + CSS.replace("../fonts/", cfg["root"] + "fonts/") + "</style>")
    return out

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)

def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    # assets
    A = os.path.join(HERE, "assets")
    shutil.copytree(os.path.join(A, "img"), os.path.join(OUT, "img"))
    shutil.copytree(os.path.join(A, "fonts"), os.path.join(OUT, "fonts"))
    write(os.path.join(OUT, "css", "style.css"), CSS)
    write(os.path.join(OUT, "js", "main.js"), JS)
    shutil.copy(os.path.join(A, "favicon.ico"), os.path.join(OUT, "favicon.ico"))
    # pages
    write(os.path.join(OUT, "index.html"), build_page("ar"))
    write(os.path.join(OUT, "en", "index.html"), build_page("en"))
    # 404
    write(os.path.join(OUT, "404.html"), """<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>404 | بريشيوس دور · Precious Door</title>
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="stylesheet" href="/css/style.css?v=%s">
<style>body{min-height:100dvh;display:grid;place-items:center;background:var(--navy);color:#fff;text-align:center;padding:24px}
h1{font:600 clamp(5rem,22vw,9rem)/1 var(--f-label);color:var(--amber)}p{color:#D3DCF0;margin:8px 0 24px}.b{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}</style></head>
<body><main><h1>404</h1><p>الصفحة غير موجودة · Page not found</p>
<div class="b"><a class="btn btn-amber" href="/">الرئيسية</a><a class="btn btn-ghost" href="/en/">Home (English)</a></div></main></body></html>
""".replace("%s", VER))
    # robots + sitemap
    write(os.path.join(OUT, "robots.txt"), "User-agent: *\nAllow: /\nDisallow: /404.html\n\nSitemap: %s/sitemap.xml\n" % DOMAIN)
    urls = [(DOMAIN + "/", "1.0"), (DOMAIN + "/en/", "0.9")]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for u, p in urls:
        sm.append("  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>%s</priority>\n"
                  '    <xhtml:link rel="alternate" hreflang="ar" href="%s/"/>\n    <xhtml:link rel="alternate" hreflang="en" href="%s/en/"/>\n'
                  '    <xhtml:link rel="alternate" hreflang="x-default" href="%s/"/>\n  </url>' % (u, TODAY, p, DOMAIN, DOMAIN, DOMAIN))
    sm.append("</urlset>\n")
    write(os.path.join(OUT, "sitemap.xml"), "\n".join(sm))
    # manifest
    write(os.path.join(OUT, "site.webmanifest"), json.dumps({
        "name": "Precious Door | بريشيوس دور", "short_name": "Precious Door", "start_url": "/", "display": "standalone",
        "background_color": "#0E2A5A", "theme_color": "#0E2A5A", "lang": "ar", "dir": "rtl",
        "icons": [{"src": "/img/icon-192.png", "sizes": "192x192", "type": "image/png"},
                  {"src": "/img/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]},
        ensure_ascii=False, indent=2) + "\n")
    # vCard
    write(os.path.join(OUT, "precious-door.vcf"), "\r\n".join([
        "BEGIN:VCARD", "VERSION:3.0", "FN:Precious Door Company", "ORG:Precious Door Company;شركة بريشيوس دور",
        "TEL;TYPE=WORK,VOICE:" + PHONE, "EMAIL;TYPE=WORK:" + EMAIL, "URL:" + DOMAIN + "/",
        "ADR;TYPE=WORK:;;Muhammad Ibn Abdul Muneam Ibn Ammar St. Building 7452;Madinah;;42396;Saudi Arabia",
        "END:VCARD", ""]))
    # Apache hints (ignored by other hosts)
    write(os.path.join(OUT, ".htaccess"), """ErrorDocument 404 /404.html
DirectoryIndex index.html
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteCond %{HTTP:X-Forwarded-Proto} !https
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
</IfModule>
<IfModule mod_deflate.c>
AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json application/xml image/svg+xml
</IfModule>
<IfModule mod_expires.c>
ExpiresActive On
ExpiresByType image/webp "access plus 1 year"
ExpiresByType image/png "access plus 1 year"
ExpiresByType image/jpeg "access plus 1 year"
ExpiresByType text/css "access plus 1 year"
ExpiresByType application/javascript "access plus 1 year"
ExpiresByType font/woff2 "access plus 1 year"
ExpiresByType image/x-icon "access plus 1 month"
ExpiresByType text/html "access plus 0 seconds"
</IfModule>
<IfModule mod_mime.c>
AddType font/woff2 .woff2
AddType image/webp .webp
AddType application/manifest+json .webmanifest
</IfModule>
<IfModule mod_headers.c>
<FilesMatch "\\.(css|js|woff2|webp|png|jpg)$">
Header set Cache-Control "public, max-age=31536000, immutable"
</FilesMatch>
Header set X-Content-Type-Options "nosniff"
Header set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
""")
    print("Built ->", os.path.abspath(OUT))

if __name__ == "__main__":
    main()
