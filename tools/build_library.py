#!/usr/bin/env python3
"""Build Metro Nanban's data files from CMRL's public website.

    python tools/build_library.py                 full build (crawl, PDFs, OCR, embeddings)
    python tools/build_library.py --no-embed      skip embeddings (the browser embeds on first use)
    python tools/build_library.py --no-ocr        skip scanned PDFs that are not already cached

Writes, all in js/data/ (generated, do not hand-edit):
    library.js        KB chunks {t title, u url, x text, e embedding} + KB_DATE
    fare_matrix.js    station-to-station fares parsed from the Fare Table PDF
    station_info.js   phone, entrances, platforms, lifts and facilities per station
    snapshots.js      saved copy of the two live feeds + open jobs + recent tenders

A part that fails validation keeps its previous file, so a bad night never
replaces good data. Exit code is 1 if anything was kept back.
"""
import argparse, base64, datetime as dt, hashlib, io, json, math, re, sys, time
from collections import Counter
from pathlib import Path
from urllib.parse import urljoin, urlparse

import pdfplumber
import pypdfium2
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "js" / "data"
CACHE = Path(__file__).resolve().parent / ".cache"
SITE = "https://chennaimetrorail.org"
FEEDS = "https://commuters-dataapi.chennaimetrorail.org/api"

# Always crawled, whatever the menu says.
REQUIRED = """dos-and-donts items-not-to-carry group-ticket store-value-pass-svp-online-qr singara-chennai-card
multimodal-integration feeder-service facilities-for-women-passengers facilities-for-differently-abled-people
overstay-penalty-for-metro-travel offence-and-contraventions cmrl-fare-table time-table commuters-corner contact-us rti
how-to-file-an-rti-application vigilance-online-complaints vigilance-directory job-notifications latest-updates
nit-project nit-o-and-m about-us cmrl-profile project-status-2 business-development
complaint-form lost-and-found-enquiry mobile-applications metro-connect-service-to-corporates security phonepe""".split()
# In the menu, but no use to a citizen asking a question (galleries, bulk PDF lists, reports).
SKIP = re.compile(r"gallery|newsletter|eia-reports|compliance-reports|annual-report|gazette|procurement|awarded-tenders|"
                  r"phase-ii-land|depot-viaducts|plantation|press-release|influence|/phase-[12]/|vigilance-corner|station-information|"
                  r"/tender/|mtc-small-bus|parking-facility|/technology/|/dvac/|terms-conditions")

TT_TITLE, FARE_TITLE = "Time Table", "Fare Table"
# (title, where its link is found, pattern in the link). Links are read from the site so a re-upload is followed.
PDFS = [
    (TT_TITLE, "time-table", r"train-timings.*\.pdf|time-?table.*\.pdf"),
    (FARE_TITLE, "cmrl-fare-table", r"/Fare-Table[^/]*\.pdf"),
    ("Parking Tariff", "", r"Parking-Tariff[^/]*\.pdf"),
    ("Parking Facility at Stations", "", r"Parking-Facility-at-Stations[^/]*\.pdf"),
    ("Offences and Contraventions (penalties)", "offence-and-contraventions", r"Offences-and-Contraventions[^/]*\.pdf"),
    ("Singara Chennai Card user manual", "singara-chennai-card", r"user-manual[^/]*\.pdf"),
]
# Figures copied by hand into js/data/tariffs.js. A new fingerprint means CMRL changed the PDF: check the figures, then update it here.
HAND_COPIED = {"Parking Tariff": "0feb16f5b4a4e00d", "Offences and Contraventions (penalties)": "ffcd806a76799ff5"}
# Left out on purpose: "Metro Railways Carriage and Ticket Rules, 2014". The scan still opens with the old 15 kg baggage
# rule; the 25 kg rule that replaced it in 2019 is on a later page. Search could return the old rule on its own.

# Row and column order of the Fare Table PDF. Names are the keys used in js/data/stations.js,
# followed by the capitals printed in the PDF, which are used to check the order has not changed.
FARE_ORDER = [("Airport", "AIRPORT"), ("Meenambakkam", "MEENAMBAKKAM"), ("OTA – Nanganallur Road", "NANGANALLUR"),
    ("Alandur", "ALANDUR"), ("Guindy", "GUINDY"), ("Little Mount", "LITTLEMOUNT"), ("Saidapet", "SAIDAPET"),
    ("Nandanam", "NANDANAM"), ("Teynampet", "TEYNAMPET"), ("AG-DMS", "AGDMS"), ("Thousand Lights", "THOUSANDLIGHT"),
    ("LIC", "LIC"), ("Government Estate", "GOVERNMENTESTATE"), ("Chennai Central", "CENTRAL"), ("High Court", "HIGHCOURT"),
    ("Mannadi", "MANNADI"), ("Washermanpet", "WASHERMENPET"), ("Sir Theagaraya College", "COLLEGE"),
    ("Tondiarpet", "TONDIARPET"), ("New Washermenpet", "NEWWASHERMENPET"), ("Tollgate", "TOLLGATE"),
    ("Kaladipet", "KALADIPET"), ("Thiruvotriyur Theradi", "THERADI"), ("Thiruvotriyur", "THIRUVOTRIYUR"),
    ("Wimco Nagar", "WIMCONAGAR"), ("Wimco Nagar Depot", "WIMCONAGARDEPOT"), ("St. Thomas Mount", "THOMASMOUNT"),
    ("Ekkattuthangal", "EKKATTUTHANGAL"), ("Ashok Nagar", "ASHOKNAGAR"), ("Vadapalani", "VADAPALANI"),
    ("Arumbakkam", "ARUMBAKKAM"), ("CMBT", "CMBT"), ("Koyambedu", "KOYAMBEDU"), ("Thirumangalam", "THIRUMANGALAM"),
    ("Anna Nagar Tower", "ANNANAGARTOWER"), ("Anna Nagar East", "ANNANAGAREAST"), ("Shenoy Nagar", "SHENOYNAGAR"),
    ("Pachaiyappa's College", "COLLEGE"), ("Kilpauk", "KILPAUK"), ("Nehru Park", "NEHRUPARK"), ("Egmore", "EGMORE"),
    ("Porur Junction", "PORURJ"), ("Porur Bypass", "PORURBYPASS"), ("Thelliyaragaram", "THELLIYARAGARAM"),
    ("Iyyapanthangal", "IYYAPANTHANGAL"), ("Kattupakkam", "KATTUPAKKAM"), ("Kumananchavadi", "KUMANANCHAVADI"),
    ("Karayanchavadi", "KARAYANCHAVADI"), ("Poonamallee Government Hospital", "POONAMALLEEHOSPITAL"),
    ("Poonamallee Bus Stand", "POONAMALLEEBUSSTAND"), ("Poonamallee Bypass", "POONAMALLEEBYPASS")]

# stations.js key -> slug of its /station-information/ page, where it is not simply the lower-cased name
SLUG = {"Wimco Nagar Depot": "wimco-nagar-depot-metro", "Wimco Nagar": "wimco-nagar-metro", "Thiruvotriyur": "thiruvotriyur-metro",
    "Thiruvotriyur Theradi": "thiruvottriyur-theradi-metro", "Kaladipet": "kaladipet-metro", "Tollgate": "tollgate-metro",
    "New Washermenpet": "new-washermenpet-metro", "Tondiarpet": "tondiarpet-metro", "Sir Theagaraya College": "sir-thiyagaraya-college-metro",
    "Washermanpet": "washermenpet-metro", "High Court": "highcourt", "Chennai Central": "puratchi-thalaivar-dr-m-g-ramachandran-central-metro",
    "Saidapet": "saidapet-metro", "Alandur": "arignar-anna-alandur-metro", "OTA – Nanganallur Road": "ota-nanganallur-road",
    "Airport": "chennai-international-airport", "Egmore": "egmore-metro", "Pachaiyappa's College": "pachaiyappas-college",
    "CMBT": "puratchi-thalaivi-dr-j-jayalalithaa-cmbt-metro", "St. Thomas Mount": "st-thomas-mount-metro",
    "Porur Junction": "porur-junction-metro-station", "Porur Bypass": "porur-bypass-metro-station",
    "Thelliyaragaram": "thelliyaragaram-metro-station", "Iyyapanthangal": "iyyapanthangal-metro-station",
    "Karayanchavadi": "karayanchavadi-metro-station", "Poonamallee Bus Stand": "poonamallee-bus-stand-metro-station",
    "Poonamallee Bypass": "poonamallee-bypass-metro-station"}

problems = []
def warn(msg): problems.append(msg); print("  !", msg)

S = requests.Session()
S.headers["User-Agent"] = "metro-nanban-library-builder/1.0"
def get(url, tries=3):
    for i in range(tries):
        try:
            r = S.get(url, timeout=60); r.raise_for_status(); return r
        except requests.RequestException:
            if i == tries - 1: raise
            time.sleep(2 * (i + 1))

# ------------------------------------------------------------------ text
def squash(t): return re.sub(r"\s+", " ", (t or "").replace("\xa0", " ").replace("\u200b", "")).strip()

def page_text(node):
    """Readable text: one sentence per block, table rows as 'header: cell' pairs."""
    for x in node(["script", "style", "noscript", "iframe", "svg", "form"]): x.decompose()
    for x in node.select(".updated-date, .breadcrumb, #breadcrumbs, .yoast-breadcrumbs"): x.decompose()
    for tb in node.find_all("table"):
        rows = [[squash(c.get_text(" ")) for c in tr.find_all(["td", "th"])] for tr in tb.find_all("tr")]
        rows = [r for r in rows if any(r)]
        out = []
        if rows:
            head = max(rows[:2], key=len) if len(rows) > 2 and len(rows[0]) < len(rows[1]) else rows[0]
            for r in rows:
                if r is head: continue
                out.append(", ".join(f"{h}: {c}" for h, c in zip(head, r) if c) if len(r) == len(head) and len(head) > 1 and len(rows) > 1 else " ".join(r))
        tb.replace_with("\n" + "\n".join(out) + "\n")
    for b in node.find_all(["p", "li", "div", "h1", "h2", "h3", "h4", "h5", "h6", "br", "tr"]): b.append("\n")
    lines, seen = [], set()
    for l in node.get_text("").split("\n"):
        l = squash(l)
        if not l or re.match(r"(Last Updated On|Home$|»$|View More$)", l): continue
        if l in seen and len(l) > 25: continue
        seen.add(l); lines.append(l if l[-1] in ".:;?!," else l + ".")
    return " ".join(lines)

def chunks(text, size=800, overlap=120):
    parts = [p for s in re.split(r"(?<=[.;?!])\s+", text) for p in (re.findall(r".{1,%d}(?:\s|$)" % size, s) if len(s) > size else [s])]
    out, cur = [], ""
    for p in parts:
        if cur and len(cur) + len(p) + 1 > size:
            out.append(cur.strip())
            tail = cur[-overlap:]; cur = tail[tail.find(" ") + 1:] if " " in tail else ""
        cur += " " + p.strip()
    if cur.strip(): out.append(cur.strip())
    return out

class Library:
    def __init__(self): self.rows = []
    def add(self, title, url, text):
        for c in chunks(text):
            if len(c) >= 30: self.rows.append({"t": title, "u": url, "x": c})

# ------------------------------------------------------------------ pages
def crawl(lib):
    home = BeautifulSoup(get(SITE + "/").text, "html.parser")
    links = [urljoin(SITE + "/", a["href"]) for a in home.find_all("a", href=True)]
    todo = [f"{SITE}/{s}/" for s in REQUIRED]
    for u in links:
        p = urlparse(u)
        if p.netloc == "chennaimetrorail.org" and p.path.count("/") == 2 and "." not in p.path and not p.fragment and not p.query \
                and not SKIP.search(p.path) and u not in todo: todo.append(u)
    pages, done = {"": links}, 0
    jobs, tenders = [], []
    for u in todo:
        slug = urlparse(u).path.strip("/")
        try: html = get(u).text
        except requests.RequestException as e: warn(f"page {slug}: {e}"); continue
        soup = BeautifulSoup(html, "html.parser")
        main = soup.select_one(".ip-content-area")
        if not main: warn(f"page {slug}: content area not found"); continue
        h = main.find(["h1", "h2"]); title = squash(h.get_text(" ")) if h else squash(soup.title.get_text()).split("|")[0].strip()
        title = title or slug.replace("-", " ").title()
        pages[slug] = [urljoin(u, a["href"]) for a in main.find_all("a", href=True)]
        if slug == "latest-updates":
            items = [(squash(a.get_text(" ")), urljoin(u, a["href"])) for a in main.find_all("a", href=True)]
            items = [i for i in items if len(i[0]) > 3 and i[0] != "Home"][:30]
            tenders = [{"t": t, "u": l} for t, l in items if "/nit/" in l][:5]
            text = "Latest updates on the CMRL website, newest first. " + " ".join(f"{i+1}) {t}." for i, (t, _) in enumerate(items))
        elif slug == "job-notifications":
            jobs = open_jobs(main)
            text = ("Open job notifications at CMRL. " + " ".join(f"{j['post']} ({j['ref']}), last date {j['last']}." for j in jobs) if jobs
                    else "There are no open job notifications on the CMRL website.") + " Apply at https://careers.chennaimetrorail.org/"
        else:
            named = [(squash(a.get_text(" ")), urljoin(u, a["href"])) for a in main.find_all("a", href=True)]
            form = main.find("form")
            fields = [squash(l.get_text(" ")).strip("* ") for l in form.find_all("label")] if form else []
            text = page_text(main)
            if fields: text += " The form asks for: " + ", ".join(dict.fromkeys(f for f in fields if f)) + "."
            pdfs = [f"{t}: {l}" for t, l in dict.fromkeys(named) if t and l.lower().endswith(".pdf")][:8]
            if pdfs and len(text) < 600: text += " Documents on this page: " + " ; ".join(pdfs)
        if len(text) < 40: print("  -", slug, "has no text, skipped"); continue
        lib.add(title, u, text); done += 1
    missing = [s for s in REQUIRED if s not in pages]
    print(f"  {done} pages"); return pages, jobs, tenders, missing

def open_jobs(main):
    out, today = [], dt.date.today()
    for line in page_lines(main):
        m = re.search(r"last date[^\d]{0,60}(\d{1,2})[-./](\d{1,2})[-./](\d{4})", line, re.I)
        ref = re.search(r"(CM[A-Z]+-HR-[A-Z0-9-]+\d{4})", line)
        post = re.search(r"for the posts? of (.+?)(?:\s*;|\s*Last date|$)", line, re.I)
        if not (m and ref and post): continue
        d = dt.date(int(m[3]), int(m[2]), int(m[1]))
        if d >= today and ref[1] not in [o["ref"] for o in out]:
            out.append({"post": post[1].strip(" ,;"), "ref": ref[1], "last": d.strftime("%d-%m-%Y")})
    return out
def page_lines(n): return [squash(l) for l in n.get_text("\n").split("\n") if squash(l)]

# ------------------------------------------------------------------ PDFs
def parking_tariff(pdf):
    """One self-contained sentence per price row, naming the stations it applies to."""
    out, where, head = [], "", []
    for row in (r for p in pdf.pages for t in p.extract_tables() for r in t):
        c = [squash(x) for x in row]; filled = [x for x in c if x]
        if not filled: continue
        if len(filled) == 1:
            if filled[0].startswith("Note"): out.append(filled[0] + ".")
            elif "Applicable Stations" in filled[0]: where = re.sub(r"Applicable Stations:\s*(\(\d+ Stations\))?\s*-?\s*", "", filled[0]).split("***")[0].strip()
            else: where = filled[0]
            continue
        if c[0] in ("Parking Time", "Parking Slab"): head = [x.replace("(Amount in Rs.)", "").replace("in AG for the day", "").replace("Non- c", "Non-c").strip() for x in c]; out.append(f"Parking charges, {where}:"); continue
        out.append(f"{c[0].rstrip('.')}: " + ", ".join(f"{h} Rs.{re.sub('^Rs.', '', v)}" for h, v in zip(head[1:], c[1:]) if v) + ".")
    return " ".join(out).replace("More then", "More than")

def parking_facility(pdf):
    rows = [[squash(x) for x in r] for p in pdf.pages for t in p.extract_tables() for r in t]
    rows = [r for r in rows if len(r) == 4 and r[1] and r[1] != "STATIONS"]
    return "Parking facilities by station. " + " ".join(f"{r[1].title()}: two-wheeler parking {r[2].lower() or 'not listed'}, car parking {r[3].lower() or 'not listed'}." for r in rows).replace("no parking facility", "not available")

def pdf_table_text(pdf, title=""):
    if title == "Parking Tariff": return parking_tariff(pdf)
    if title == "Parking Facility at Stations": return parking_facility(pdf)
    return " ".join(squash(p.extract_text() or "") for p in pdf.pages)

def ocr(data, args, name):
    """Scanned PDF -> text with a vision model on our own Ollama. Cached by file hash, so it runs once per upload."""
    f = CACHE / (hashlib.sha256(data).hexdigest()[:24] + ".json")
    doc = pypdfium2.PdfDocument(data)
    pages = json.loads(f.read_text("utf8")) if f.exists() else []
    if len(pages) < len(doc) and args.no_ocr: return None
    for i in range(len(pages), len(doc)):
        im = doc[i].render(scale=2.5).to_pil().convert("RGB"); im.thumbnail((1700, 2200))
        b = io.BytesIO(); im.save(b, "JPEG", quality=88)
        body = {"model": args.ocr_model, "stream": False, "think": False, "keep_alive": "10m",
            "options": {"temperature": 0, "num_ctx": 12000, "num_predict": 4000}, "messages": [{"role": "user", "images": [base64.b64encode(b.getvalue()).decode()],
            "content": "Transcribe all the English text printed on this page, word for word. The page may mix English with Tamil or Hindi: write only the English. For a table, write one line per row with the cells separated by ' | '. Do not add, explain or summarise anything. If the page has no text at all reply NONE."}]}
        for attempt in range(3):
            try: r = requests.post(args.ollama + "/api/chat", timeout=400, json=body); r.raise_for_status(); break
            except requests.RequestException:
                if attempt == 2: raise
                time.sleep(5)
        t = r.json()["message"]["content"].strip()
        pages.append("" if t.upper().startswith("NONE") else t); print(f"    OCR {name} page {i+1}/{len(doc)}: {len(pages[-1])} characters", flush=True)
        CACHE.mkdir(exist_ok=True); f.write_text(json.dumps(pages, ensure_ascii=False, indent=1), "utf8")   # saved per page, so a dropped connection resumes
    if sum(map(len, pages)) < 200: f.unlink(missing_ok=True); raise ValueError("OCR returned almost nothing")
    return pages

def timetable_text(pdf):
    """The PDF is a grid; say each service as a sentence so a passage makes sense on its own."""
    txt = "\n".join((p.extract_text() or "") for p in pdf.pages)
    out = []
    days = re.split(r"(?m)^(WEEKDAYS.*|SATURDAY.*|SUNDAY.*)$", txt)
    for day, body in zip(days[1::2], days[2::2]):
        for m in re.finditer(r"(CORRIDOR - \d \([A-Z ]+\)|INTER-CORRIDOR)[^\n]*\n([^\n]+)\n(.*?)(?=CORRIDOR - \d|INTER-CORRIDOR|NOTE:|\Z)", body, re.S):
            t = re.findall(r"From ([A-Za-z. ]+?):- (\d\d:\d\d)Hrs", m[3])
            first = {}; s = []
            for st, h in t:
                s.append(f"{'last' if st in first else 'first'} train from {st} {h}"); first[st] = 1
            out.append(f"{day.title()}, {m[1].title()}, {m[2].replace('↔','to').title()}: " + ", ".join(s) + ".")
    return " ".join(out) + " " + " ".join(re.findall(r"(?m)^\d\. (.+)$", txt))

def fares(pdf):
    """51 x 51 matrix. The names are Tamil over English with a broken font, so check them by their capital letters."""
    rows = [r for r in pdf.pages[0].extract_tables()[0]]
    head = next(i for i, r in enumerate(rows) if (r[0] or "").startswith("Fare in"))
    cols, body = rows[head][1:], rows[head + 1:]
    n = len(FARE_ORDER)
    if len(body) != n or len(cols) != n: raise ValueError(f"expected {n} stations, found {len(body)} x {len(cols)}")
    for i, (name, caps) in enumerate(FARE_ORDER):
        for cell in (body[i][0], cols[i]):
            lack = Counter(caps) - Counter(c for c in re.sub(r"\(cid:\d+\)", "", cell or "") if c.isupper())
            if sum(lack.values()) > 2: raise ValueError(f"row {i+1} does not look like {name}: {cell!r}")
    m = [[int(x) for x in r[1:]] for r in body]
    for i in range(n):
        for j in range(n):
            if m[i][j] != m[j][i]: raise ValueError(f"not symmetric: {FARE_ORDER[i][0]} / {FARE_ORDER[j][0]}")
            if not 10 <= m[i][j] <= 100 or m[i][j] % 5: raise ValueError(f"odd fare {m[i][j]}")
    return m

def read_pdfs(lib, pages, args):
    matrix, tt_url, fare_url = None, None, None
    for title, where, pat in PDFS:
        url = next((u for u in pages.get(where, []) + pages[""] if re.search(pat, u, re.I)), None)
        if not url: warn(f"PDF link not found: {title}"); continue
        try:
            data = get(url).content
            if title in HAND_COPIED and not hashlib.sha256(data).hexdigest().startswith(HAND_COPIED[title]): warn(f"{title} PDF has changed: check js/data/tariffs.js by hand")
            with pdfplumber.open(io.BytesIO(data)) as pdf:
                if title == FARE_TITLE:
                    fare_url = url
                    try: matrix = fares(pdf)
                    except Exception as e: warn(f"fare matrix not updated: {e}")
                    lib.add(title, url, "Single journey fares between all stations, in rupees, are in the Fare Table PDF. The lowest fare is Rs.10 and the highest Rs.50. "
                            "Singara Chennai Card, Store Value Pass and QR group tickets get 20% off. Ask for a trip between two stations to get the exact fare."); continue
                if title == TT_TITLE:
                    tt_url = url; text = timetable_text(pdf)
                    if text.count("first train") < 8: warn("timetable PDF layout changed, using plain text"); text = pdf_table_text(pdf)
                else: text = pdf_table_text(pdf, title)
            if len(text) < 100:
                got = ocr(data, args, title)
                if got is None: warn(f"{title} is a scan and OCR is off"); continue
                text = " ".join(squash(l) + ("" if squash(l)[-1:] in ".;:" else ".") for p in got for l in p.split("\n") if len(squash(l)) > 3)
                text = re.sub(r"\b(\d{1,2}),00\b(?!,)", r"\1.00", text)  # OCR reads "Rs. 17.00" as "17,00"
                title += " (scanned PDF)"
            lib.add(title, url, text); print(f"  {title}: {len(text)} characters")
        except Exception as e: warn(f"PDF {title}: {e}")
    return matrix, tt_url, fare_url

# ------------------------------------------------------------------ stations
def station_info(lib):
    info = {}
    for name, _ in FARE_ORDER:
        slug = SLUG.get(name) or re.sub(r"[^a-z]+", "-", name.lower()).strip("-")
        url = f"{SITE}/station-information/{slug}/"
        try: s = BeautifulSoup(get(url).text, "html.parser")
        except requests.RequestException as e: warn(f"station {name}: {e}"); continue
        h1 = s.select_one(".station-name h1")
        if not h1: warn(f"station {name}: page layout changed"); continue
        tel = s.select_one(".contact-info a[href^=tel]")
        phone = re.sub(r"\D", "", tel["href"]) if tel else ""
        d = {"u": url, "code": re.split(r"-\s*", squash(h1.get_text()))[-1].strip(), "phone": phone if 8 <= len(phone) <= 12 and phone != "18604251515" else ""}
        d["entr"] = []
        for row in s.select("#entrances .separator"):
            b = row.select_one(".badge")
            if not b: continue
            icons = " ".join(i.get("src", "") for i in row.select(".accessibilities img"))
            near = [squash(l.get_text(" ")) for l in row.select(".nearby li")]
            d["entr"].append({"n": squash(b.get_text(" ")), "near": [x for x in dict.fromkeys(near) if x not in ("", "-")], "lift": "lift" in icons, "wc": "wheel" in icons, "esc": "escalator" in icons})
        d["yes"] = [squash(f.h5.get_text()) for f in s.select("#facilities .facility") if f.h5 and "no" not in f.get("class", []) ]
        d["no"] = [squash(f.h5.get_text()) for f in s.select("#facilities .facility.no") if f.h5]
        fix = lambda l: [x.replace("Survilance", "surveillance") for x in l]
        d["yes"], d["no"] = fix(d["yes"]), fix(d["no"])
        pl = s.select_one("#platforms"); plat = squash(pl.get_text(" ")) if pl else ""
        d["plat"] = [[a, b.strip()] for a, b in re.findall(r"Platform No\s*(\d+)\s*(Towards .+?)(?=Platform No|$)", plat)]
        em = s.select_one("#emergency"); lm = s.select_one("#lmc"); lf = s.select_one("#lift")
        info[name] = d
        ent = " ".join(f"Entrance {e['n']}: near {', '.join(e['near']) or 'no landmark listed'}" + (" (lift)" if e["lift"] else "") + "." for e in d["entr"])
        lib.add(f"{name} station", url, f"{name} metro station ({d['code']}). " + (f"Station phone {d['phone']}. " if d["phone"] else "") + ent + " " + " ".join(f"Platform {a}: {b}." for a, b in d["plat"])
            + f" Facilities at {name}: {', '.join(d['yes'])}." + (f" Not available at {name}: {', '.join(d['no'])}." if d["no"] else "")
            + (" " + squash(lm.get_text(" ")) + "." if lm else "") + (" " + squash(em.get_text(" ")) + "." if em else ""))
    print(f"  {len(info)} stations"); return info

# ------------------------------------------------------------------ embeddings + output
def embed(rows, args):
    for i in range(0, len(rows), 16):
        part = rows[i:i + 16]
        r = requests.post(args.ollama + "/api/embed", timeout=180, json={"model": args.embed_model, "truncate": True, "keep_alive": "10m",
            "input": [f"search_document: {d['t']}. {d['x']}" for d in part]})
        r.raise_for_status(); vs = r.json()["embeddings"]
        if len(vs) != len(part): raise ValueError("embedding count mismatch")
        for d, v in zip(part, vs):
            n = math.sqrt(sum(x * x for x in v)) or 1
            d["e"] = [round(x / n, 4) for x in v]
    print(f"  {len(rows)} chunks embedded")

def js(v): return json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("\u2028", " ").replace("\u2029", " ")
def write(name, body):
    tmp = OUT / (name + ".tmp")
    tmp.write_text("/* Generated by tools/build_library.py. Do not hand-edit. */\n" + body, "utf8", newline="\n"); tmp.replace(OUT / name)
    print(f"  wrote js/data/{name} ({(OUT/name).stat().st_size//1024} KB)")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    local = Path(__file__).resolve().parent.parent / "js/config.local.js"      # not in git
    found = re.search(r'ollamaUrl:"([^"]+)"', local.read_text("utf8")) if local.exists() else None
    ap.add_argument("--ollama", default=found.group(1) if found else "http://localhost:11434")
    ap.add_argument("--embed-model", default="nomic-embed-text-v2-moe:latest")
    ap.add_argument("--ocr-model", default="qwen3.8:27b", help="vision model used only for scanned PDFs (qwen3-vl:8b misses mixed Tamil/English pages)")
    ap.add_argument("--no-embed", action="store_true"); ap.add_argument("--no-ocr", action="store_true")
    a = ap.parse_args(); a.ollama = a.ollama.rstrip("/")
    for m in (a.embed_model, a.ocr_model):
        if re.search(r"[:-]cloud$", m) or m.startswith("gemini"): sys.exit(f"{m} sends data outside TNEGA and is not allowed.")
    OUT.mkdir(parents=True, exist_ok=True)
    today = dt.date.today(); date = f"{today.day} {today:%b %Y}"
    lib = Library()
    print("Pages"); pages, jobs, tenders, missing = crawl(lib)
    print("PDFs"); matrix, tt_url, fare_url = read_pdfs(lib, pages, a)
    print("Stations"); info = station_info(lib)
    print("Feeds")
    try:
        park = get(FEEDS + "/ParkingArea/getParkingAreaAvailability").json(); flow = get(FEEDS + "/PassengerFlow/hourlybaseddata/0").json()
        keep = "stationName stationCode parkingAreaName twoWheelerCapacity twoWheelerAvailable threeNFourWheelerCapacity threeNFourWheelerAvailable hTwoWheelerCapacity hTwoWheelerAvailable hFourWheelerCapacity hFourWheelerAvailable".split()
        park = [{k: p.get(k) for k in keep} for p in park]
        assert len(park) > 30 and flow["series"][0]["data"]
    except Exception as e: warn(f"feeds: {e}"); park = None
    print("Embeddings")
    if a.no_embed: print("  skipped")
    else:
        try: embed(lib.rows, a)
        except Exception as e:
            warn(f"embedding server: {e}. Writing chunks without vectors; the browser will embed on first use.")
            for d in lib.rows: d.pop("e", None)
    print("Output")
    if len(missing) > 5 or len(lib.rows) < 60: warn(f"library looks incomplete ({len(lib.rows)} chunks, missing {missing}); previous library.js kept")
    else: write("library.js", f"const KB_DATE={js(date)};\nconst KB_EMBED_MODEL={js(a.embed_model)};\nconst KB=[\n" + ",\n".join(js(d) for d in lib.rows) + "\n];\n")
    if matrix: write("fare_matrix.js", f"/* From {fare_url} */\nconst FARE_URL={js(fare_url)};\nconst FARE_STATIONS={js([n for n,_ in FARE_ORDER])};\nconst FARE_MATRIX=[\n" + ",\n".join(js(r) for r in matrix) + "\n];\n")
    if len(info) >= len(FARE_ORDER) - 3: write("station_info.js", "const STATION_INFO={\n" + ",\n".join(f"{js(k)}:{js(v)}" for k, v in info.items()) + "\n};\n")
    else: warn("too few station pages; previous station_info.js kept")
    if park and "job-notifications" in pages and "latest-updates" in pages:
        t = dt.datetime.now(dt.timezone(dt.timedelta(hours=5, minutes=30)))
        write("snapshots.js", f"const SNAP_TIME={js(t.isoformat(timespec='minutes'))};\nconst TIMETABLE_URL={js(tt_url)};\nconst JOBS={js(jobs)};\nconst TENDERS={js(tenders)};\n"
            f"const FLOW_SNAP={js({'series':[{'data':flow['series'][0]['data']}],'categories':flow['categories']})};\nconst PARK_SNAP=[\n" + ",\n".join(js(p) for p in park) + "\n];\n")
    else: warn("previous snapshots.js kept")
    print(f"\nDone. {len(lib.rows)} chunks, {len(problems)} warning(s)."); [print(" !", p) for p in problems]
    return 1 if problems else 0

if __name__ == "__main__": sys.exit(main())
