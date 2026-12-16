"""Build every sub-page of the GoBus site from index.html, plus robots.txt and sitemap.xml.
Pages: services, about, contact, blog, blog/<slug> posts, 404.
Run again after changing index.html so all pages stay in step:
    python tools/build_pages.py
Blog posts live in tools/posts.py."""
import re, json, sys, html
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from posts import POSTS, DATE

P = os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace(os.sep, '/') + '/'
BASE = 'https://www.gobuschicago.com'          # TODO: live domain
rd = lambda f: open(P + f, encoding='utf-8').read()
def wr(f, s):
    import os; os.makedirs(os.path.dirname(P + f) or P, exist_ok=True)
    open(P + f, 'w', encoding='utf-8', newline='').write(s)

idx = rd('index.html')
svc_old = rd('services.html')

# ================= 1. index.html: shared CSS, nav, footer, head =================
POST_CSS = '''/* ===== Blog ===== */
.post__card-meta{display:flex;flex-wrap:wrap;gap:.4rem .9rem;margin:0 0 .55rem;font-family:var(--mono);font-size:.68rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.post__card-meta span{color:var(--red)}
.post__grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,340px);gap:clamp(2rem,5vw,5rem);align-items:start}
.post__body{max-width:72ch;font-size:clamp(1.02rem,1.2vw,1.1rem);line-height:1.75;color:var(--ink)}
.post__meta{display:flex;flex-wrap:wrap;gap:.5rem 1.2rem;margin:0 0 1.4rem;font-family:var(--mono);font-size:.74rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.post__meta span:first-child{color:var(--red)}
.post__lead{margin:0 0 2rem;font-size:clamp(1.15rem,1.6vw,1.3rem);line-height:1.6}
.post__body h2{margin:2.4rem 0 .8rem;font-size:clamp(1.4rem,2.2vw,1.9rem);line-height:1.15;letter-spacing:-.02em;scroll-margin-top:100px}
.post__body p{margin:0 0 1.1rem}
.post__body ul{margin:0 0 1.3rem;padding-left:1.2rem}
.post__body li{margin:.35rem 0}
.post__body li::marker{color:var(--red)}
.post__body a{color:var(--ink);font-weight:700;text-decoration:none;border-bottom:2px solid var(--red);transition:color .2s}
.post__body a:hover{color:var(--red)}
.post__side{position:sticky;top:100px;display:grid;gap:var(--gap)}
.post__toc{padding:clamp(1.2rem,2vw,1.6rem);background:#fff;border:1px solid var(--line);border-radius:22px}
.post__kw{margin:0 0 .8rem;font-family:var(--mono);font-size:.72rem;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--red)}
.post__kw::before{content:'\\2736  '}
.post__toc ol{list-style:none;margin:0;padding:0;counter-reset:t}
.post__toc li{counter-increment:t;border-top:1px solid var(--line)}
.post__toc a{display:flex;gap:.7rem;padding:.6rem 0;font-size:.92rem;font-weight:600;line-height:1.35;color:var(--ink);text-decoration:none;transition:color .2s}
.post__toc a::before{content:counter(t,decimal-leading-zero);flex:none;padding-top:.15rem;font-family:var(--mono);font-size:.7rem;color:var(--muted)}
.post__toc a:hover{color:var(--red)}
.post__cta{padding:clamp(1.4rem,2.4vw,1.8rem);border-radius:22px;background:var(--ink);color:#fff}
.post__cta h3{margin:0 0 .5rem;font-size:clamp(1.3rem,1.8vw,1.55rem);color:#fff}
.post__cta p{margin:0 0 1.2rem;font-size:.93rem;color:var(--muted-d)}
.post__cta em{font-family:var(--serif);font-weight:400;color:var(--sky-soft)}
@media(max-width:1000px){.post__grid{grid-template-columns:1fr}.post__side{position:static}}
'''
if '/* ===== Blog ===== */' not in idx:
    idx = idx.replace('</style>\n', POST_CSS + '</style>\n', 1)
if '<li><a href="blog.html">Blog</a></li>' not in idx:
    idx = idx.replace('<li><a href="services.html">Services</a></li>', '<li><a href="services.html">Services</a></li>\n        <li><a href="blog.html">Blog</a></li>', 1)
    idx = idx.replace('<li><a href="about.html">About us</a></li>', '<li><a href="about.html">About us</a></li>\n          <li><a href="blog.html">Blog &amp; guides</a></li>', 1)
idx = idx.replace('<title>Go Bus City Travel</title>', '<title>Charter Bus Rental in Chicago | Go Bus City Travel</title>')
idx = idx.replace(f'"logo": "{BASE}/assets/img/gobus-logo.svg"', f'"logo": "{BASE}/assets/img/gobus-logo.png"')
wr('index.html', idx)

# ================= 2. helpers =================
def sec(marker):
    i = idx.index(marker); j = idx.index('\n</section>', i) + len('\n</section>'); return idx[i:j]
ARROW_DN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>'
ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7M8 7h9v9"/></svg>'
trust = re.search(r'  <div class="hero__trust">.*?</div></div>\n', idx, re.S).group(0)
U = lambda pid, w: f'https://images.unsplash.com/{pid}?auto=format&fit=crop&q=80&w={w}'
nice_date = lambda d: __import__('datetime').date.fromisoformat(d).strftime('%b %-d, %Y') if sys.platform != 'win32' else __import__('datetime').date.fromisoformat(d).strftime('%b %#d, %Y')

def hero(crumbs, h1, lead, pill_b, pill_s, down, down_label, bg=None):
    trail = ''.join(f'<span aria-hidden="true">/</span>{c}' for c in crumbs)
    bgs = f' style="background-image:url(\'{bg}\');background-position:50% 50%"' if bg else ''
    return f'''<section class="hero hero--page" id="home" aria-labelledby="hero-title">
  <div class="hero__panel">
  <div class="hero__bg" role="img" aria-label="GoBus charter coach in downtown Chicago"{bgs}></div>
  <div class="hero__shade"></div>
  <div class="wrap hero__clean rv">
    <div class="hero__copy" data-parallax-fade>
      <nav class="pg__crumb" aria-label="Breadcrumb"><a href="index.html">Home</a>{trail}</nav>
      <h1 id="hero-title">{h1}</h1>
      <p class="hero__lead">{lead}</p>
    </div>
  </div>
{trust}  <div class="hero__more pg__more">
    <p class="pg__count"><b>{pill_b}</b><span>{pill_s}</span></p>
    <a class="hero__down" href="#{down}" aria-label="{down_label}">{ARROW_DN}</a>
  </div>
  </div>
</section>
'''

def strip(names, href):
    li = ''.join(f'      <li><a href="{href}">{n}</a><i aria-hidden="true">✶</i></li>\n' for n in names)
    li += ''.join(f'      <li aria-hidden="true"><a href="{href}" tabindex="-1">{n}</a><i aria-hidden="true">✶</i></li>\n' for n in names)
    return f'''<!-- ================= Services line (scroll-driven marquee) ================= -->
<section class="tq" aria-label="Our charter services">
  <ul class="tq__track">
{li}  </ul>
</section>
'''

BUSINESS = {"@type": "LocalBusiness", "@id": f"{BASE}/#business", "name": "Go Bus City Travel", "url": f"{BASE}/",
            "logo": f"{BASE}/assets/img/gobus-logo.png", "telephone": "+1-312-414-6559",
            "address": {"@type": "PostalAddress", "streetAddress": "Michigan Ave & Monroe St", "addressLocality": "Chicago", "addressRegion": "IL", "postalCode": "60603", "addressCountry": "US"}}
def crumbs_ld(items):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": BASE + u} for i, (n, u) in enumerate(items)]}

def build(out, path, title, desc, parts, ld, body_class='', og_type='website', image=None, depth=0, current=None, robots=None, extra_head=''):
    s = idx
    url = BASE + path
    full = f'{title} | Go Bus City Travel' if len(title) <= 39 else f'{title} | GoBus'
    esc = lambda t: html.escape(t, quote=True)
    s = s.replace('<title>Charter Bus Rental in Chicago | Go Bus City Travel</title>', f'<title>{esc(full)}</title>')
    s = re.sub(r'<meta name="description" content="[^"]*" />', f'<meta name="description" content="{esc(desc)}" />', s, 1)
    s = re.sub(r'<link rel="canonical" href="[^"]*" />', f'<link rel="canonical" href="{url}" />', s, 1)
    s = re.sub(r'<meta property="og:type" content="[^"]*" />', f'<meta property="og:type" content="{og_type}" />', s, 1)
    s = re.sub(r'<meta property="og:url" content="[^"]*" />', f'<meta property="og:url" content="{url}" />', s, 1)
    s = re.sub(r'<meta property="og:title" content="[^"]*" />', f'<meta property="og:title" content="{esc(full)}" />', s, 1)
    s = re.sub(r'<meta property="og:description" content="[^"]*" />', f'<meta property="og:description" content="{esc(desc)}" />', s, 1)
    s = re.sub(r'<meta name="twitter:title" content="[^"]*" />', f'<meta name="twitter:title" content="{esc(full)}" />', s, 1)
    s = re.sub(r'<meta name="twitter:description" content="[^"]*" />', f'<meta name="twitter:description" content="{esc(desc)}" />', s, 1)
    if image:
        s = re.sub(r'<meta property="og:image" content="[^"]*" />', f'<meta property="og:image" content="{esc(image)}" />', s, 1)
        s = re.sub(r'<meta name="twitter:image" content="[^"]*" />', f'<meta name="twitter:image" content="{esc(image)}" />', s, 1)
        s = re.sub(r'<meta property="og:image:alt" content="[^"]*" />', f'<meta property="og:image:alt" content="{esc(title)}" />', s, 1)
    if robots:
        s = re.sub(r'<meta name="robots" content="[^"]*" />', f'<meta name="robots" content="{robots}" />', s, 1)
    graph = json.dumps({"@context": "https://schema.org", "@graph": [BUSINESS] + ld}, ensure_ascii=False, indent=1)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n', lambda m: f'<script type="application/ld+json">\n{graph}\n</script>\n' + extra_head, s, count=1, flags=re.S)
    if body_class: s = s.replace('<body>', f'<body class="{body_class}">', 1)
    i = s.index('<main id="main">'); j = s.index('</main>', i)
    s = s[:i] + '<main id="main">\n\n' + '\n\n'.join(parts) + '\n\n' + s[j:]
    # The loader's photo frame grows into the hero, so it shows this page's own hero image
    m = re.search(r'class="hero__bg"[^>]*background-image:url\(\'([^\']+)\'\)', s)
    if m:
        pic = m.group(1)
        s = s.replace('<span class="lz__fill"><img src="assets/img/hero.jpg"', f'<span class="lz__fill"><img src="{pic}"', 1)
        s = s.replace('<img class="lz__img lz__img--hero" src="assets/img/hero.jpg"', f'<img class="lz__img lz__img--hero" src="{pic}"', 1)
        s = s.replace('<link rel="preload" as="image" href="assets/img/hero.jpg"', f'<link rel="preload" as="image" href="{pic}"', 1)
    ids = set(re.findall(r'id="([^"]+)"', s))
    def fix(m):
        t = m.group(1)
        if t in ids and t != 'home': return m.group(0)
        go = {'home': 'index.html', 'quote': 'index.html#quote', 'about': 'about.html', 'charter': 'services.html'}
        return 'href="' + go.get(t, 'index.html#' + t) + '"'
    s = re.sub(r'href="#([^"]+)"', fix, s)
    if current:
        s = re.sub(rf'<li><a href="{re.escape(current)}">', f'<li><a href="{current}" aria-current="page">', s)
    if depth == 1:      # page lives in /blog/: point relative URLs one level up
        s = re.sub(r'(?<![/\w.])assets/', '../assets/', s)
        s = re.sub(r'href="(index|services|about|contact|blog)\.html', r'href="../\1.html', s)
        s = s.replace('href="blog/', 'href="')
    if depth == 'abs':  # 404: served at any path, so use root-absolute URLs
        s = re.sub(r'(?<![/\w.])assets/', '/assets/', s)
        s = re.sub(r'href="(index|services|about|contact|blog)\.html', r'href="/\1.html', s)
    wr(out, s)

# ================= 3. Services / About / Contact =================
grid = svc_old[svc_old.index('<div class="ev is-open" id="evGrid">'):]
cards = re.findall(r'      <article class="ev__card">.*?</article>\n', grid[:grid.index('\n    </div>\n') + 1], re.S)
assert len(cards) == 13, len(cards)
charter = sec('<section class="section section--join" id="charter"').replace('class="section section--join" id="charter"', 'class="section" id="charter"', 1)
charter = re.sub(r'<div class="ev" id="evGrid">\n.*?\n    </div>\n', lambda m: '<div class="ev is-open" id="evGrid">\n' + ''.join(cards) + '    </div>\n', charter, count=1, flags=re.S)
charter = re.sub(r'    <div class="ev__more">.*?</div>\n', '', charter, flags=re.S)
charter = charter.replace('<p class="eyebrow">Charter &amp; private bus services</p>', '<p class="eyebrow">All services</p>')
ride = sec('<section class="section section--join ride"')
quote = sec('<section class="section section--join" id="quote"')
svc_names = [re.sub(r'<.*?>', '', re.search(r'<h3>(.*?)</h3>', c).group(1)) for c in cards]
strip_names = ['Weddings', 'Family reunions', "O'Hare &amp; Midway transfers", 'Corporate travel', 'Church groups', 'Military groups', 'School trips', 'Sports teams', 'Group tours', 'Artists &amp; bands', 'Resort &amp; casino trips', 'Clubs &amp; organizations', 'Conventions']
build('services.html', '/services', 'Charter Bus Services in Chicago',
      "Charter bus services across Chicago: weddings, O'Hare and Midway transfers, corporate events, school trips, sports teams, conventions and more. Free quotes.",
      [hero(['Services'], 'A bus for <em>every trip</em> in Chicago.', "Weddings, airport runs, school trips, team travel and more. Pick your trip and we'll send one clear price.", '13', 'Group<br>services', 'charter', 'Scroll to all services', bg='assets/img/hero-services.jpg'),
       strip(strip_names, '#charter'), charter, ride, quote],
      [crumbs_ld([('Home', '/'), ('Services', '/services')]),
       {"@type": "ItemList", "name": "Charter bus services in Chicago", "itemListElement": [
           {"@type": "ListItem", "position": i + 1, "item": {"@type": "Service", "name": html.unescape(n), "serviceType": "Charter bus rental", "areaServed": {"@type": "City", "name": "Chicago"}, "provider": {"@id": f"{BASE}/#business"}}} for i, n in enumerate(svc_names)]}],
      current='services.html')

about = sec('<section class="section" id="about"')
where = sec('<section class="section" id="where"')
reviews = sec('<section class="section section--join reviews"')
home_strip = sec('<section class="tq"')
build('about.html', '/about', 'About Us: Chicago Charter Bus Company',
      'Go Bus City Travel is a Chicago charter bus company: professional drivers, modern coaches and one clear price for group trips across Chicagoland.',
      [hero(['About us'], "Chicago's group <em>bus team.</em>", 'Professional drivers, modern coaches and one clear price for every group trip across Chicago and the suburbs.', '✶', 'Door to door<br>Chicagoland', 'about', 'Scroll to about us', bg='assets/img/hero-about.jpg'),
       '<!-- ================= Services line (scroll-driven marquee) ================= -->\n' + home_strip, about, where, reviews],
      [crumbs_ld([('Home', '/'), ('About us', '/about')]),
       {"@type": "AboutPage", "url": f"{BASE}/about", "name": "About Go Bus City Travel", "about": {"@id": f"{BASE}/#business"}}],
      body_class='pg-about', current='about.html')

faq = sec('<section class="section bg-white" id="faq"')
WA = 'https://wa.me/13124146559?text=Hi%20GoBus%2C%20I%20have%20a%20question%20about%20a%20charter%20bus.'
WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.4 5.1 5.24-1.37A9.9 9.9 0 1 0 12.04 2zm0 18.1a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.1.82.83-3.03-.2-.31a8.2 8.2 0 1 1 6.95 3.84zm4.5-6.13c-.25-.12-1.47-.72-1.7-.8-.22-.09-.39-.13-.55.12-.17.25-.64.8-.78.96-.15.17-.29.19-.54.06a6.7 6.7 0 0 1-3.34-2.92c-.25-.43.25-.4.72-1.34.08-.16.04-.3-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.86 2.04 4.76 4.76 0 0 0 1 2.53 10.9 10.9 0 0 0 4.17 3.69c1.55.67 2.16.73 2.94.61.47-.07 1.47-.6 1.68-1.18.2-.58.2-1.08.15-1.18-.06-.1-.23-.17-.48-.29z"/></svg>'
ICO = lambda d: '<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg></i>'
contact_sec = f'''<section class="section" id="contact" aria-labelledby="contact-title">
  <div class="wrap">
    <div class="bk__head rv">
      <p class="eyebrow">Get in touch</p>
      <h2 id="contact-title">Talk to the <em class="nl">GoBus team.</em></h2>
      <p class="lead">Message us on WhatsApp, send an email or leave a note below. We're happy to help with any question about your trip.</p>
    </div>
    <div class="ct rv">
      <aside class="ct__info" aria-label="Contact details">
        <span class="bk__logo"><span class="logo gbl" aria-hidden="true"></span></span>
        <h3>Questions? <em>Just ask.</em></h3>
        <p>The fastest way to reach us is WhatsApp. Tap the button and your chat opens in the app.</p>
        <a class="ct__wa" href="{WA}" target="_blank" rel="noopener">{WA_ICON}<span><b>Chat on WhatsApp</b><small>Opens the WhatsApp app</small></span><span class="ct__go" aria-hidden="true">{ARROW}</span></a>
        <ul class="ct__list">
          <li><a class="ct__row" href="mailto:hello@gobuschicago.com">{ICO('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>')}<span><small>Email</small><b>hello@gobuschicago.com</b></span></a></li>
          <li><span class="ct__row">{ICO('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>')}<span><small>Service area</small><b>Chicago, Chicagoland &amp; suburbs</b></span></span></li>
        </ul>
      </aside>
      <form class="ct__form form" data-form novalidate aria-labelledby="ct-form-title">
        <h3 id="ct-form-title">Send us a message</h3>
        <p>Fill in your details and we'll get back to you by email or phone.</p>
        <div class="ct__grid">
          <div class="field"><label for="ct-name">Full name <i class="req" aria-hidden="true">*</i></label><input id="ct-name" name="name" autocomplete="name" placeholder="e.g. Jordan Lee" required /></div>
          <div class="field"><label for="ct-email">Email <i class="req" aria-hidden="true">*</i></label><input id="ct-email" name="email" type="email" autocomplete="email" placeholder="you@company.com" required /></div>
          <div class="field"><label for="ct-phone">Phone</label><input id="ct-phone" name="phone" type="tel" autocomplete="tel" placeholder="(312) 000-0000" /></div>
          <div class="field"><label for="ct-subject">Subject</label><input id="ct-subject" name="subject" placeholder="e.g. Question about a trip" /></div>
          <div class="field ct__full"><label for="ct-msg">Message <i class="req" aria-hidden="true">*</i></label><textarea id="ct-msg" name="message" placeholder="How can we help?" required></textarea></div>
        </div>
        <div class="ct__send"><button class="btn btn--red" type="submit"><span class="btn__tx">Send message</span><span class="btn__ic" aria-hidden="true">{ARROW}</span></button><small>Need a price? <a href="#quote">Request a free quote</a>.</small></div>
        <div class="form__ok" role="status">Thanks for your message. We'll get back to you soon.</div>
      </form>
    </div>
  </div>
</section>'''
build('contact.html', '/contact', 'Contact Us',
      'Contact Go Bus City Travel: chat on WhatsApp, email us or send a message. Charter bus service across Chicago and the suburbs.',
      [hero(['Contact'], 'Talk to us, <em>we\'re here.</em>', 'WhatsApp, email or send a message. Real people who know Chicago, ready to help with your trip.', 'Hi!', 'Say<br>hello', 'contact', 'Scroll to contact details', bg='assets/img/hero-contact.jpg'),
       contact_sec, faq],
      [crumbs_ld([('Home', '/'), ('Contact', '/contact')]),
       {"@type": "ContactPage", "url": f"{BASE}/contact", "name": "Contact Go Bus City Travel", "about": {"@id": f"{BASE}/#business"},
        "mainEntity": {"@type": "Organization", "@id": f"{BASE}/#business", "contactPoint": [
            {"@type": "ContactPoint", "telephone": "+1-312-414-6559", "contactType": "customer service", "areaServed": "US-IL", "availableLanguage": "English"}]}}],
      body_class='pg-contact', current='contact.html')

# ================= 4. Blog =================
tpl = cards[0]
def post_card(p, href, sizes='(max-width:640px) 92vw, (max-width:1000px) 46vw, 31vw'):
    c = tpl.replace('photo-1655923326999-1082b922946a', p['img'])
    c = re.sub(r'alt="[^"]*"', f'alt="{p["alt"]}"', c, 1)
    c = re.sub(r'<span class="ev__say">.*?</span></p>', f'<span class="ev__say"><b>{p["notch"][0]}</b><em>{p["notch"][1]}</em></span></p>', c, 1, flags=re.S)
    c = re.sub(r'<a class="btn btn--red" href="#quote" data-service="[^"]*"><span class="btn__tx">[^<]*</span>',
               f'<a class="btn btn--red" href="{href}"><span class="btn__tx">Read: {html.escape(p["title"])}</span>', c, 1)
    c = re.sub(r'<div class="ev__body">.*?</div>', f'<div class="ev__body">\n          <p class="post__card-meta"><span>{p["cat"]}</span><time datetime="{DATE}">{nice_date(DATE)}</time>{p["mins"]} min read</p>\n          <h3>{html.escape(p["title"])}</h3>\n          <p>{p["excerpt"]}</p>\n        </div>', c, 1, flags=re.S)
    return c

posts_sec = f'''<section class="section" id="posts" aria-labelledby="posts-title">
  <div class="wrap">
    <div class="section-head rv">
      <div><p class="eyebrow">Guides for group trips</p>
      <h2 id="posts-title">Plan your Chicago trip <em class="nl">like a pro.</em></h2></div>
      <p class="lead">Practical guides on charter bus prices, airport transfers, weddings, events and school trips, written by the GoBus team.</p>
    </div>
    <div class="ev is-open" id="postGrid">
{''.join(post_card(p, f'blog/{p["slug"]}.html') for p in POSTS)}    </div>
  </div>
</section>'''
build('blog.html', '/blog', 'Chicago Group Travel Blog & Bus Guides',
      "Guides for group travel in Chicago: charter bus prices, O'Hare and Midway transfers, wedding shuttles, convention transport and field trip buses.",
      [hero(['Blog'], 'Guides for <em>group travel</em> in Chicago.', 'Prices, airport transfers, weddings, events and field trips. Straight answers from the people who drive Chicago every day.', str(len(POSTS)), 'Planning<br>guides', 'posts', 'Scroll to the guides', bg='assets/img/hero-blog.jpg'),
       strip([p['cat'] for p in POSTS] + ['Group tours', 'Sports teams'], '#posts'), posts_sec, ride],
      [crumbs_ld([('Home', '/'), ('Blog', '/blog')]),
       {"@type": "Blog", "@id": f"{BASE}/blog#blog", "url": f"{BASE}/blog", "name": "Go Bus City Travel Blog", "publisher": {"@id": f"{BASE}/#business"}, "inLanguage": "en-US",
        "blogPost": [{"@type": "BlogPosting", "headline": p['title'], "url": f"{BASE}/blog/{p['slug']}", "datePublished": DATE, "image": U(p['img'], 1200)} for p in POSTS]}],
      current='blog.html')

for k, p in enumerate(POSTS):
    toc = ''.join(f'<li><a href="#{i}">{html.unescape(re.sub(r"<.*?>", "", t))}</a></li>' for i, t in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', p['body']))
    words = len(re.sub(r'<.*?>', ' ', p['body']).split())
    article = f'''<section class="section" id="article" aria-labelledby="hero-title">
  <div class="wrap post__grid">
    <article class="post__body">
      <p class="post__meta"><span>{p['cat']}</span><time datetime="{DATE}">{nice_date(DATE)}</time><span>{p['mins']} min read</span><span>By the GoBus team</span></p>
{p['body'].strip()}
    </article>
    <aside class="post__side" aria-label="In this guide">
      <nav class="post__toc" aria-label="Table of contents"><p class="post__kw">In this guide</p><ol>{toc}</ol></nav>
      <div class="post__cta"><h3>Planning a <em>group trip?</em></h3><p>Tell us the date, route and group size. We reply with one clear price.</p><a class="btn btn--red" href="index.html#quote"><span class="btn__tx">Get a free quote</span><span class="btn__ic" aria-hidden="true">{ARROW}</span></a></div>
    </aside>
  </div>
</section>'''
    others = [q for q in POSTS if q is not p][:3]
    more = f'''<section class="section section--join" id="more" aria-labelledby="more-title">
  <div class="wrap">
    <div class="section-head rv">
      <div><p class="eyebrow">Keep reading</p>
      <h2 id="more-title">More guides for <em class="nl">your next trip.</em></h2></div>
      <p class="lead">Straight answers on planning group transportation in Chicago.</p>
    </div>
    <div class="ev is-open">
{''.join(post_card(q, f'{q["slug"]}.html') for q in others)}    </div>
  </div>
</section>'''
    img = U(p['img'], 1200) + '&h=630'
    build(f'blog/{p["slug"]}.html', f'/blog/{p["slug"]}', p['seo'], p['desc'],
          [hero(['<a href="blog.html">Blog</a>', p['cat']], p['h1'], p['excerpt'], str(p['mins']), 'Min<br>read', 'article', 'Scroll to the article', bg=U(p['img'], 2400)),
           article, more],
          [crumbs_ld([('Home', '/'), ('Blog', '/blog'), (html.unescape(p['title']), f'/blog/{p["slug"]}')]),
           {"@type": "BlogPosting", "@id": f"{BASE}/blog/{p['slug']}#article", "headline": html.unescape(p['title']), "description": p['desc'],
            "image": [img], "datePublished": DATE, "dateModified": DATE, "inLanguage": "en-US", "wordCount": words,
            "articleSection": p['cat'], "keywords": p['kw'],
            "author": {"@type": "Organization", "name": "Go Bus City Travel", "url": f"{BASE}/"},
            "publisher": {"@id": f"{BASE}/#business"},
            "mainEntityOfPage": f"{BASE}/blog/{p['slug']}", "isPartOf": {"@id": f"{BASE}/blog#blog"}}],
          og_type='article', image=img, depth=1, current='blog.html',
          extra_head=f'<meta property="article:published_time" content="{DATE}" />\n<meta property="article:section" content="{p["cat"]}" />\n')

# ================= 5. 404 =================
build('404.html', '/404', 'Page Not Found', 'This page does not exist. Find charter bus services, guides and a free quote at Go Bus City Travel.',
      [hero(['Page not found'], 'This stop is <em>not on the route.</em>', 'The page you were looking for has moved or never existed. Head back home, browse our services or request a free quote.', '404', 'Wrong<br>stop', 'go', 'Scroll to the links'),
       '''<section class="section" id="go" aria-label="Helpful links">
  <div class="wrap" style="display:flex;flex-wrap:wrap;gap:.8rem;justify-content:center">
    <a class="btn btn--red" href="index.html"><span class="btn__tx">Back to home</span><span class="btn__ic" aria-hidden="true">''' + ARROW + '''</span></a>
    <a class="btn btn--ink" href="services.html"><span class="btn__tx">See all services</span><span class="btn__ic" aria-hidden="true">''' + ARROW + '''</span></a>
    <a class="btn btn--line" href="index.html#quote"><span class="btn__tx">Get a free quote</span><span class="btn__ic" aria-hidden="true">''' + ARROW + '''</span></a>
  </div>
</section>'''],
      [], robots='noindex, follow', depth='abs')

# ================= 6. robots.txt + sitemap.xml =================
urls = [('/', '1.0', 'weekly'), ('/services', '0.9', 'monthly'), ('/contact', '0.7', 'monthly'), ('/about', '0.7', 'monthly'), ('/blog', '0.8', 'weekly')]
urls += [(f'/blog/{p["slug"]}', '0.7', 'monthly') for p in POSTS]
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
sm += ''.join(f'  <url><loc>{BASE}{u if u != "/" else "/"}</loc><lastmod>{DATE}</lastmod><changefreq>{f}</changefreq><priority>{pr}</priority></url>\n' for u, pr, f in urls)
sm += '</urlset>\n'
wr('sitemap.xml', sm)
wr('robots.txt', f'# Go Bus City Travel\nUser-agent: *\nAllow: /\n\nSitemap: {BASE}/sitemap.xml\n')
print('built', len(POSTS), 'posts')
