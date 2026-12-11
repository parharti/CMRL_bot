#!/usr/bin/env python3
"""Browser tests. No LAN, no internet: Ollama is mocked and CMRL's feeds are served from the saved copies.

    pip install playwright
    python tests/test_nanban.py            all tests
    python tests/test_nanban.py lost       only tests with "lost" in the name

Uses the installed Edge or Chrome. If there is neither, run: playwright install chromium
"""
import functools, http.server, json, pathlib, re, socket, sys, threading, time, traceback
from playwright.sync_api import sync_playwright, expect
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from mock_ollama import Mock, ROOT

sys.stdout.reconfigure(encoding="utf8")
PAGE = (ROOT / "index.html").as_uri()
NOW = "2026-12-10T15:30:00+05:30"           # a Thursday afternoon, trains running
snap = (ROOT / "js/data/snapshots.js").read_text("utf8")
def const(name): return json.JSONDecoder().raw_decode(snap.split(f"const {name}=", 1)[1])[0]
FEEDS = {"getParkingAreaAvailability": const("PARK_SNAP"), "hourlybaseddata": const("FLOW_SNAP")}
NO_WATER = {k for k in re.findall(r'^"([^"]+)":(?!.*"Drinking Water")', (ROOT / "js/data/station_info.js").read_text("utf8"), re.M)}   # not listed on CMRL's page
TESTS = []
def test(f): TESTS.append(f); return f

class App:
    """One fresh browser profile with the page open"""
    def __init__(self, browser, url, page_url=PAGE, feeds=True, **cfg):
        self.ctx = browser.new_context(viewport={"width": 1366, "height": 860}, timezone_id="America/New_York", locale="en-IN")
        self.page = p = self.ctx.new_page(); self.errors = []
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        def net(route):
            u = route.request.url
            if u.startswith(("file:", "data:", "http://127.0.0.1", "http://localhost")): return route.continue_()
            for k, v in FEEDS.items():
                if k in u and feeds: return route.fulfill(json=v, headers={"Access-Control-Allow-Origin": "*"})
            route.abort()
        p.route("**/*", net); p.clock.set_fixed_time(NOW)
        p.add_init_script(f"if(!localStorage.mn_settings)localStorage.mn_settings=JSON.stringify({{ollamaUrl:{json.dumps(url)}}})")
        p.goto(page_url)
        if cfg: p.evaluate("c=>Object.assign(CFG,c)", cfg)
    def online(self): expect(self.page.locator("#qstat")).to_contain_text("Qwen connected"); return self
    def offline(self): expect(self.page.locator("#qstat")).to_contain_text("Qwen offline · built-in rules", timeout=15000); return self
    def ask(self, t):
        if self.page.locator("#launch").is_visible(): self.page.click("#launch")
        self.page.fill("#inp", t); self.page.press("#inp", "Enter")
        expect(self.page.locator(".turn.u").last).to_contain_text(t); return self
    def idle(self): self.page.wait_for_function("turn===null"); return self.last()
    def last(self): return self.page.locator(".turn:not(.u) .body").last
    def dev(self): return self.page.locator("#devLog").text_content()

# ---------- the scenarios in the brief ----------
@test
def trip_then_parking_there(b, m):
    a = App(b, m.url).online(); a.ask("I'm at Vadapalani, how do I reach the Airport?"); r = a.idle()
    expect(r.locator(".trip")).to_be_visible(); expect(r.locator(".stn.ix")).to_contain_text("Alandur")
    assert r.locator(".fare b").text_content() == "₹" + str(a.page.evaluate("fareBetween('Vadapalani','Airport').fare"))
    expect(r.locator(".src")).to_contain_text("simulated"); assert "SIMULATED" in a.dev()
    a.ask("Is there parking there?"); r = a.idle()
    expect(r).to_contain_text("Parking at Vadapalani"); expect(r.locator(".src")).to_contain_text("Live")
    sent = m.chats()[-1]["messages"]
    a.ask("how much is the fare again?"); expect(a.idle().locator(".fare b")).to_be_visible()
    assert any("(Showed trip Vadapalani to Airport" in x["content"] for x in sent), "memory has no card memo"
    assert "last station Vadapalani" in sent[0]["content"]
    return a

@test
def tamil_last_train(b, m):
    a = App(b, m.url).online(); a.ask("கடைசி ரயில் எத்தனை மணிக்கு?"); r = a.idle()
    expect(r.locator(".tbl")).to_be_visible(); expect(r).to_contain_text("கடைசி ரயில்"); expect(r).to_contain_text("11:00 pm")
    expect(a.page.locator(".lng [data-l=ta]")).to_have_attribute("aria-pressed", "true")
    expect(a.page.locator("#inp")).to_have_attribute("placeholder", "எங்கு செல்ல வேண்டும்?")
    return a

@test
def luggage_from_library(b, m):
    a = App(b, m.url).online(); a.ask("Can I carry 30 kg luggage?"); r = a.idle()
    expect(r).to_contain_text("25 kg"); expect(r.locator(".src a[href*='dos-and-donts']")).to_be_visible()
    assert len(m.chats()) == 2 and "Library search (meaning + keywords)" in a.dev()
    assert "tools" in m.chats()[0] and "tools" not in m.chats()[1]
    return a

@test
def complaint_form(b, m):
    a = App(b, m.url).online(); a.ask("The AFC gate took my money"); r = a.idle(); f = r.locator("form[data-form=wtu]")
    expect(f.locator("[name=cat]")).to_have_value("Complaint"); expect(f.locator("[name=rel]")).to_have_value("Ticket/Card")
    f.locator("[type=submit]").click(); expect(f.locator(".err")).to_contain_text("Name")
    for k, v in dict(n="Meena Kumar", m="9123456780", e="meena@example.org").items(): f.locator(f"[name={k}]").fill(v)
    f.locator("[type=submit]").click(); ref = a.page.locator(".done .ref"); expect(ref).to_have_text(re.compile(r"^WTU-\d{5}$"))
    number = ref.text_content(); a.ask("thanks, what next?"); a.idle()
    everything = json.dumps(m.requests) + a.dev() + a.page.evaluate("JSON.stringify(convo)+JSON.stringify(localStorage)")
    for secret in ("Meena", "9123456780", "meena@example.org"): assert secret not in everything, f"{secret} leaked"
    a.page.evaluate("r=>ask('Status',{tool:'check_reference_status',args:{reference:r}})", number); r = a.idle()
    expect(r).to_contain_text(number); expect(r.locator(".src")).to_contain_text("Simulated")
    return a

@test
def lost_bag_form(b, m):
    a = App(b, m.url).online(); a.ask("I left my bag at Alandur today"); f = a.idle().locator("form[data-form=lost]")
    expect(f.locator("[name=a]")).to_have_value("Bag"); expect(f.locator("[name=p]")).to_have_value("Alandur"); expect(f.locator("[name=d]")).to_have_value("2026-12-10")
    f.locator("[data-demo]").click(); f.locator("[type=submit]").click()
    expect(a.page.locator(".done .ref")).to_have_text(re.compile(r"^LF-\d{4}$"))
    return a

@test
def safety_skips_qwen(b, m):
    a = App(b, m.url).online(); a.ask("Someone is following me"); r = a.last()
    expect(r.locator(".alert")).to_be_visible(timeout=1000); expect(r.locator("a[href='tel:155370']")).to_be_visible(); a.idle()
    assert not m.chats(), "Qwen was called"
    return a

@test
def safety_interrupts_slow_turn(b, m):
    a = App(b, m.url).online(); a.ask("slow question"); a.ask("a man keeps touching me"); expect(a.last().locator(".alert")).to_be_visible(timeout=1000)
    a.idle(); a.page.wait_for_timeout(3500); assert "Sorry for the wait" not in a.page.locator("#conv").text_content()
    return a

@test
def dead_port_uses_rules(b, m):
    with socket.socket() as s: s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]
    a = App(b, f"http://127.0.0.1:{port}").offline()
    a.ask("I'm at Vadapalani, how do I reach the Airport?"); expect(a.idle().locator(".stn.ix")).to_contain_text("Alandur")
    a.ask("Is there parking there?"); expect(a.idle()).to_contain_text("Parking at Vadapalani")
    a.ask("Can I carry 30 kg luggage?"); r = a.idle(); expect(r).to_contain_text("25 kg"); expect(r.locator(".src a[href*='dos-and-donts']")).to_be_visible()
    a.ask("Guindy-la car park pannalama? Idam irukka?"); expect(a.idle()).to_contain_text("Guindy")
    a.ask("I left my bag at Alandur today"); expect(a.idle().locator("[name=a]")).to_have_value("Bag")
    a.ask("கடைசி ரயில் எத்தனை மணிக்கு?"); expect(a.idle().locator(".tbl")).to_be_visible()
    a.ask("Does Guindy metro connect to the suburban train?"); r = a.idle(); expect(r).to_contain_text("Guindy"); expect(r.locator(".src a")).to_be_visible()
    for q in ("I'm bored", "Is the metro air conditioned?"): a.ask(q); expect(a.idle()).to_contain_text("couldn't find that")
    a.ask("who won the cricket match"); expect(a.idle()).to_contain_text("1860-425-1515")
    return a

@test
def parking_charges(b, m):
    a = App(b, "http://127.0.0.1:9").offline()
    for q, want in (("car parking charge at Guindy for 7 hours", ("₹50", "₹30")), ("How much is bike parking at Chennai Central for 5 hours", ("₹20", "₹10")), ("parking fee for a car for 6 hours at Koyambedu", ("₹30", "₹20"))):
        a.ask(q); s = a.idle().locator(".say"); [expect(s).to_contain_text(w) for w in want]
    a.ask("car parking cost at Vadapalani for 2 hours"); expect(a.idle()).to_contain_text("only two-wheeler")
    a.ask("parking charges at Egmore"); r = a.idle(); expect(r).to_contain_text("doesn't list"); assert "₹" not in r.text_content()
    a.ask("What is the parking charge for a car for 6 hours?"); r = a.idle(); expect(r).to_contain_text("24 stations"); r.locator("select").select_option("Mannadi"); expect(a.idle()).to_contain_text("₹75")
    a.ask("Is there parking at Guindy?"); expect(a.idle()).to_contain_text("free")
    return a

@test
def tariffs_match_the_library(b, m):
    """The hand-copied figures must be the ones in the PDF text that build_library.py reads"""
    a = App(b, m.url).online()
    bad = a.page.evaluate("""()=>{const nums=t=>[...new Set((t.match(/\\d[\\d,]*/g)||[]).map(x=>x.replace(/,/g,"")))],text=r=>KB.filter(d=>r.test(d.t)).map(d=>d.x).join(" ");
      const park=new Set([...text(/^Parking Tariff/).matchAll(/Rs\\.(\\d+)/g)].map(m=>m[1])),pen=new Set(nums(text(/^Offences/)));
      return [...TARIFFS.flatMap(t=>[...t.slabs.flatMap(s=>s.slice(1)),...t.night]).map(String).filter(n=>!park.has(n)),...OFFENCES.flatMap(o=>[String(o.s),...nums(o.p),...nums(o.pt)]).filter(n=>!pen.has(n)),...TARIFFS.flatMap(t=>[...t.at,...t.bikeOnly]).filter(k=>!ST[k])]}""")
    assert bad == [], bad
    assert a.page.evaluate("TARIFFS.slice(0,2).map(t=>t.at.length)") == [20, 24]
    return a

@test
def every_station_shows_lift_toilet_and_water(b, m):
    a = App(b, m.url).online()
    for k in a.page.evaluate("Object.keys(ST)"):
        a.page.evaluate("k=>ask('x',{tool:'station_info',args:{station:k}})", k); t = a.idle().locator(".pnl").first.text_content()
        assert "Rest Room" in t and "Lift / Escalator" in t, k
        if k not in NO_WATER: assert "Drinking Water" in t, k
    return a

@test
def penalties(b, m):
    a = App(b, "http://127.0.0.1:9").offline()
    a.ask("What is the fine for smoking in the metro?"); expect(a.idle().locator(".say")).to_contain_text("no separate amount")
    a.ask("what is the fine for travelling without a ticket"); r = a.idle(); expect(r.locator(".rows").first).to_contain_text("Single fare + ₹50"); assert r.locator(".rows").first.locator("li").count() == 1
    a.ask("penalty for misusing the alarm"); expect(a.idle().locator(".rows").first).to_contain_text("₹10,000")
    a.ask("overstay penalty"); expect(a.idle()).to_contain_text("170 minutes")
    return a

@test
def route_choice_arrival_and_map(b, m):
    a = App(b, m.url).online(); p = a.page
    p.evaluate("ask('x',{tool:'plan_trip',args:{from_station:'Chennai Central',to_station:'St. Thomas Mount'}})"); r = a.idle()
    expect(r.locator(".stn.ix")).to_have_count(0); fare = r.locator(".fare b").text_content(); expect(r.locator(".alt .btn")).to_contain_text("quicker")
    expect(r.locator(".deps .arr").first).to_contain_text("arrive"); expect(r.locator(".map .ab")).to_have_text(["A", "B"]); expect(r.locator(".map")).to_contain_text("St. Thomas Mount")
    r.locator(".alt .btn").click(); r = a.idle(); expect(r.locator(".stn.ix")).to_contain_text("Alandur"); assert r.locator(".fare b").text_content() == fare
    p.evaluate("ask('x',{tool:'plan_trip',args:{from_station:'Chennai Central',to_station:'St. Thomas Mount',route_preference:'fastest'}})"); expect(a.idle().locator(".stn.ix")).to_contain_text("Alandur")
    assert p.evaluate("""()=>{const K=Object.keys(ST),bad=[];for(const a of K)for(const b of K)if(a!==b){const{legs,other}=plan(a,b);
      for(const r of [legs,...other])if(r[0].a!==a||r.at(-1).b!==b||r.some((s,i)=>i&&s.a!==r[i-1].b))bad.push(a+b)}return bad}""") == []
    a.page.clock.set_fixed_time("2026-12-10T22:54:00+05:30")    # too late for the change: no arrival time is promised
    p.evaluate("ask('x',{tool:'plan_trip',args:{from_station:'Egmore',to_station:'Guindy'}})"); assert a.idle().locator(".arr").count() == 0
    return a

@test
def lines_guides_and_email(b, m):
    a = App(b, "http://127.0.0.1:9").offline()
    a.ask("blue line stations"); r = a.idle(); expect(r.locator(".lnlist li")).to_have_count(26); r.locator(".lnlist .lnk", has_text="Nandanam").click(); expect(a.idle()).to_contain_text("Entrances")
    a.ask("metro map"); r = a.idle(); expect(r.locator("details")).to_have_count(3); [expect(r.locator(".map")).to_contain_text(s) for s in ("Alandur", "Chennai Central", "Vadapalani")]
    a.ask("how do I change lines"); expect(a.idle()).to_contain_text("3 stations")
    a.ask("how to use a QR ticket"); expect(a.idle()).to_contain_text("Family QR")
    a.ask("how do I use the ncmc card"); expect(a.idle()).to_contain_text("Tap in")
    a.ask("helpline email"); expect(a.idle().locator("a[href='mailto:chennaimetrorail@cmrl.in']")).to_be_visible()
    return a

# ---------- constraints ----------
@test
def cors_hint(b, m):
    c = Mock(cors=False)
    try: a = App(b, c.url).offline(); expect(a.page.locator("#qstat")).to_contain_text("OLLAMA_ORIGINS=*"); return a
    finally: c.stop()

@test
def timeout_falls_back(b, m):
    a = App(b, m.url, chatTimeoutMs=700).online(); a.ask("slow: crowd now?"); expect(a.idle()).to_contain_text("People entering per hour")
    assert "timed out" in a.dev()
    return a

@test
def invented_numbers_are_not_shown(b, m):
    a = App(b, m.url).online(); a.ask("invent a fare from Egmore to Airport"); r = a.idle()
    assert "₹37" not in a.page.locator("#conv").text_content(); expect(r.locator(".trip")).to_be_visible()
    a.ask("wrong baggage limit"); r = a.idle(); assert "99 kg" not in r.text_content(); expect(r).to_contain_text("25 kg")
    return a

@test
def typed_personal_details_never_reach_qwen(b, m):
    a = App(b, m.url).online(); a.ask("My name is Ravi Shankar, my number is 98765 43210, mail ravi@example.org, aadhaar 1234 5678 9012"); a.idle()
    for t in ("en peru Ravi, card la kaasu poiduchu", "ennoda peru Ravi", "name: Ravi", "என் பெயர் Ravi", "என் பேரு Ravi"): a.ask(t); a.idle()
    sent = json.dumps(m.requests, ensure_ascii=False); assert len(m.chats()) >= 6
    for s in ("Ravi", "98765", "43210", "ravi@", "5678"): assert s not in sent, f"{s} was sent"
    return a

@test
def searches_before_giving_up(b, m):
    a = App(b, m.url).online(); a.ask("how heavy can my suitcase be"); expect(a.idle()).to_contain_text("25 kg"); assert len(m.chats()) == 3
    return a

@test
def server_error_is_retried_then_rules(b, m):
    a = App(b, m.url).online(); a.ask("hello flaky"); expect(a.idle()).to_contain_text("Happy to help"); assert len(m.chats()) == 2
    a.ask("broken: is it crowded"); expect(a.idle()).to_contain_text("People entering per hour"); a.online()
    return a

@test
def facts_from_memory_are_not_shown(b, m):
    a = App(b, m.url).online()
    for q in ("Does Guindy metro connect to the suburban train?", "stubborn baggage question"):
        n = len(m.chats()); a.ask(q); r = a.idle(); expect(r.locator(".src[data-kind=doc] a").first).to_be_visible(); assert len(m.chats()) == n + 3
    for q in ("take me to made-up mall", "egmore baggage"): a.ask(q); a.idle()
    assert a.page.evaluate("linesOk('Egmore is on the Green Line. Take the Blue Line from Guindy, then the Green Line to Egmore.')")
    t = a.page.locator("#conv").text_content(); assert "near the Made-up" not in t and "Blue Line to Egmore" not in t and "need an auto" not in t and "Any size" not in t
    return a

@test
def areas_get_their_nearest_stations(b, m):
    """T. Nagar is not a station and LIC is. Code decides that, not Qwen"""
    a = App(b, m.url).online()
    a.ask("nearest station to nandnam"); r = a.idle(); expect(r).to_contain_text("Nandanam is on the Blue Line"); assert "Nandanam" in m.chats()[-1]["messages"][-1]["content"]
    a.ask("to tnagar"); r = a.idle(); expect(r).to_contain_text("T. Nagar has no metro station of its own"); expect(r).to_contain_text("The nearest is Nandanam"); expect(r).to_contain_text("don't need a train"); expect(r.locator(".rows li")).to_have_count(3)
    n = len(m.chats()); a.ask("i want to go to LIC"); r = a.idle(); expect(r.locator(".trip .ft")).to_contain_text("LIC"); expect(r.locator(".trip .ft")).to_contain_text("Nandanam"); assert len(m.chats()) == n + 1
    a.ask("Velachery to Airport"); r = a.idle(); expect(r).to_contain_text("Velachery has no metro station"); expect(r).to_contain_text("S97 from Guindy"); expect(a.page.locator("#sugg")).to_contain_text("to Airport")
    a.ask("tell me about trains"); a.idle(); t = a.page.locator("#conv").text_content(); assert "is T. Nagar on" not in t and "to T. Nagar?" not in t
    a = App(b, "http://127.0.0.1:9").offline()
    for q, want in {"to tnagar": "T. Nagar has no", "i want to go to LIC": "Going to LIC", "which metro station is near mylapore": "Mylapore has no", "தி.நகர் செல்ல வேண்டும்": "தி.நகர் பகுதியில்"}.items(): a.ask(q); expect(a.idle()).to_contain_text(want)
    return a

@test
def invented_stations_are_blocked(b, m):
    a = App(b, "http://127.0.0.1:9"); ok = lambda t: a.page.evaluate("t=>factsOk(t,[])", t)
    for t in ("The nearest metro station is T. Nagar on the Blue Line.", "Would you like me to plan your trip from Nandanam to T. Nagar?", "You can travel from Nandanam station towards Chennai Airport to reach T. Nagar.", "Velachery station is open.", "The nearest metro station is Phoenix Mall.", "Get down at Marina Beach metro station.", "Adyar is on the Green Line."): assert not ok(t), t
    for t in ("T. Nagar is not a metro station.", "The nearest metro station is Nandanam.", "Nandanam is near T. Nagar.", "LIC is a metro station on the Blue Line.", "Phoenix Mall is near Guindy metro station.", "St. Thomas Mount metro station is on the Green Line."): assert ok(t), t
    for w in ("Ramadurai", "market", "college", "nearest", "towards", "thousands"): assert a.page.evaluate("w=>spell(w)", w) == w, w
    return a

@test
def built_in_rules_direction_and_landmarks(b, m):
    a = App(b, "http://127.0.0.1:9").offline(); f = lambda q: a.page.evaluate("q=>ruleMatch(q)", q)
    for q in ("When will I reach Guindy if I leave Egmore now?", "to Guindy from Egmore", "Egmore to Guindy", "I'm at Egmore, how do I reach Guindy?", "reach Guindy from Egmore"): r = f(q); assert (r["args"]["from_station"], r["args"]["to_station"]) == ("Egmore", "Guindy"), (q, r)
    assert f("What happens if I travel without a ticket?")["args"] == {"topic": "penalties"}
    a.ask("What is the fastest way from Central to St Thomas Mount?"); expect(a.idle().locator(".stn.ix")).to_contain_text("Alandur"); a.ask("I don't want to change trains"); expect(a.idle().locator(".stn.ix")).to_have_count(0)
    a.page.evaluate("ask('x',{tool:'plan_trip',args:{from_station:'Egmore',to_station:'Phoenix Mall'}})"); expect(a.idle()).to_contain_text("Phoenix")
    a.page.evaluate("ask('x',{tool:'plan_trip',args:{from_station:'Egmore',to_station:'Zzyzx Palace'}})"); expect(a.idle()).to_contain_text("don't know an open metro station called Zzyzx Palace")
    keep = a.page.evaluate("""t=>keepNear(t,"Which station is best for Marina beach?",KB.filter(d=>/^(Government Estate|Egmore|Washermanpet) station/.test(d.t)))""", "Government Estate station is the best option. You can also check Washermanpet or Egmore stations, which are nearby. Call the helpline.")
    assert keep == "Government Estate station is the best option. Call the helpline.", keep
    return a

@test
def qwen_text_is_escaped(b, m):
    a = App(b, m.url).online(); a.ask("show html"); r = a.idle()
    expect(r.locator("b")).to_have_text("Bold"); assert r.locator("img").count() == 0 and r.locator("br").count() == 1 and not a.page.evaluate("window.hacked")
    return a

@test
def settings_and_blocked_models(b, m):
    a = App(b, "http://127.0.0.1:9").offline(); p = a.page; p.click("#qstat")
    for bad in ("gemma4:31b-cloud", "gpt-oss:cloud", "gemini-3-flash-preview"):
        p.fill("#settings [name=chat]", bad); p.click("#settings [type=submit]"); expect(p.locator("#settings .err")).to_contain_text("outside TNEGA")
    p.fill("#settings [name=chat]", "qwen3.8:27b"); p.fill("#settings [name=url]", m.url + "/"); p.click("#settings [type=submit]"); a.online()
    p.reload(); a.online(); p.click("#qstat"); expect(p.locator("#settings [name=url]")).to_have_value(m.url)
    assert "cloud" not in p.locator("#models").inner_html()
    return a

@test
def memory_limit_and_idle(b, m):
    a = App(b, m.url).online()
    for i in range(8): a.ask(f"hello {i}"); a.idle()
    assert a.page.evaluate("convo.length") == 12 and len(m.chats()[-1]["messages"]) <= 13
    a.page.clock.set_fixed_time("2026-12-10T16:01:00+05:30"); a.ask("hello again"); a.idle()
    assert len(m.chats()[-1]["messages"]) == 2, "memory was not cleared after 30 idle minutes"
    return a

@test
def every_tile_chip_and_language(b, m):
    """Runs every tool from its fixed intent, in both languages. None may call Qwen or throw."""
    a = App(b, m.url).online(); p = a.page; p.click("#launch"); p.click(".more")
    assert p.locator(".act:disabled").count() == 3
    n = p.locator(".act:not(:disabled)").count(); assert n == 23
    intents = p.evaluate("[...TILES,...MORE_TILES].map(t=>[t[2],t[3]||{}])")
    intents += [["plan_trip", dict(from_station=x, to_station=y)] for x, y in (("Porur Junction", "Airport"), ("Wimco Nagar Depot", "Poonamallee Bypass"), ("Guindy", "Guindy"), ("Egmore", ""))]
    intents += [["rules", {"topic": t}] for t in ("items_not_allowed", "dos_and_donts", "overstay_penalty")] + [["not_connected_yet", {"service": t}] for t in ("card_balance", "service_alerts", "live_trains")]
    intents += [["tickets_and_passes", {"topic": t}] for t in ("how_to_book", "group_or_family_ticket")] + [["feeder_bus", {"station": "Alandur"}], ["get_parking", {"station": "Vadapalani"}]]
    intents += [["metro_guide", {"topic": t}] for t in ("first_time", "travel_card", "qr_ticket", "change_lines")] + [["line_stations", {"line": l}] for l in ("blue", "green", "yellow")]
    intents += [["parking_charges", {"station": s}] for s in p.evaluate("Object.keys(ST)")] + [["parking_charges", {"vehicle": v}] for v in ("car", "two_wheeler")]
    intents += [["station_info", {"station": s}] for s in p.evaluate("Object.keys(ST)")]
    for l in ("en", "ta"):
        p.click(f".lng [data-l={l}]")
        for tool, args in intents:
            before = p.locator(".turn:not(.u)").count(); p.evaluate("([t,a])=>ask(t,{tool:t,args:a})", [tool, args])
            assert p.locator(".turn:not(.u)").count() > before, (l, tool, args)
            t = a.last().text_content(); assert not re.search(r"undefined|NaN|\[object", t), (l, tool, args, t); assert "Something failed" not in a.dev(), (l, tool, args)
    assert not m.chats()
    return a

@test
def google_maps_directions(b, m):
    """The nearest station opens Google Maps directions, and the citizen's location is in no link and no request"""
    a = App(b, "http://127.0.0.1:9").offline(); p = a.page; to = "a[href^='https://www.google.com/maps/dir/?api=1&destination=']"
    a.ctx.grant_permissions(["geolocation"]); a.ctx.set_geolocation({"latitude": 13.0123, "longitude": 80.2098}); seen = []; p.on("request", lambda r: seen.append(r.url + (r.post_data or "")))
    for q in ("How do I go from my home to the nearest station?", "directions to the nearest metro", "en veetula irundhu pakkathula metro station eppadi poradhu?"):
        a.ask(q); r = a.idle(); r.locator("[data-loc]").click(); go = r.locator(".out .btn.solid"); expect(go).to_contain_text("Directions to Guindy")
        g = p.evaluate("ST.Guindy"); assert go.get_attribute("href").endswith(f"destination={g['lat']},{g['lng']}"); expect(r.locator(".out .rows " + to)).to_have_count(3)
        assert not re.search(r"origin=|13\.0123|80\.2098", r.inner_html())
    a.ctx.clear_permissions(); a.ask("nearest station"); r = a.idle(); r.locator("[data-loc]").click(); expect(r.locator(".out")).to_contain_text("Location is blocked")
    p.evaluate("()=>{navigator.geolocation.getCurrentPosition=(ok,no)=>no({code:3})}"); r.locator("[data-loc]").click(); expect(r.locator(".out")).to_contain_text("couldn't find your location")
    p.evaluate("()=>{window.open=u=>{window.opened=u}}"); r.locator("[name=area]").fill("T Nagar & around"); r.locator(".near .btn").click()
    assert p.evaluate("opened") == "https://www.google.com/maps/search/?api=1&query=metro%20station%20near%20T%20Nagar%20%26%20around%2C%20Chennai"; assert "T Nagar" not in p.evaluate("JSON.stringify(convo)") + a.dev()
    a.ask("directions to Egmore"); expect(a.idle().locator(".btnrow " + to)).to_be_visible()
    a.ask("Vadapalani to Airport"); expect(a.idle().locator(".tmap " + to)).to_have_count(1)
    assert not any("13.0123" in u for u in seen)
    a = App(b, m.url).online(); a.ask("How do I go from my home to the nearest station?"); expect(a.idle().locator("[data-loc]")).to_be_visible()   # Qwen gave up: the finder opens anyway
    return a

@test
def booking_and_recharge_apps(b, m):
    a = App(b, "http://127.0.0.1:9").offline()
    for q in ("Can I book on Rapido?", "book with google pay", "gpay ticket"):
        a.ask(q); r = a.idle(); expect(r.locator("a[href='https://www.rapido.bike/']")).to_be_visible(); expect(r).to_contain_text("don't have a Google Pay booking link")
    a.page.evaluate("LINK.gpay='https://example.org/gpay'"); a.ask("book a ticket"); r = a.idle(); expect(r.locator("a[href='https://example.org/gpay']")).to_be_visible(); assert "don't have" not in r.inner_text()
    for q in ("recharge my metro card with PhonePe", "how to top up ncmc"): a.ask(q); r = a.idle(); expect(r).to_contain_text("BHIM UPI"); expect(r).to_contain_text("No SBI fee"); assert "1.8%" not in r.inner_text()
    return a

@test
def feeds_down_shows_saved_copy(b, m):
    a = App(b, m.url, feeds=False).online(); a.page.evaluate("ask('x',{tool:'get_parking',args:{station:'Guindy'}})"); expect(a.last().locator(".src")).to_contain_text("Saved copy")
    a.page.evaluate("ask('x',{tool:'get_crowd'})"); expect(a.last()).to_contain_text("can't reach the live count")
    return a

@test
def works_from_localhost(b, m):
    h = functools.partial(type("Q", (http.server.SimpleHTTPRequestHandler,), {"log_message": lambda *a: None}), directory=str(ROOT))
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), h); threading.Thread(target=s.serve_forever, daemon=True).start()
    try: a = App(b, m.url, f"http://localhost:{s.server_port}/index.html").online(); a.ask("Vadapalani to Airport"); expect(a.idle().locator(".trip")).to_be_visible(); return a
    finally: s.shutdown()

@test
def hosted_demo_uses_gemini_safely(b, m):
    """The public demo: key stays on the server, no Ollama, sample-only forms, clear notice. Needs Node"""
    import os, subprocess, urllib.error, urllib.request
    dropped = subprocess.run(["git", "ls-files", "-ci", "--exclude-from=.vercelignore"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    assert not [f for f in dropped if f.startswith(("js/", "css/", "api/", "index.html"))], "Vercel would leave out files the page needs"
    with socket.socket() as s: s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]
    srv = subprocess.Popen(["node", str(ROOT / "tests/hosted_server.js"), "--mock"], env={**os.environ, "PORT": str(port)}, stdout=subprocess.PIPE, text=True); srv.stdout.readline(); base = f"http://localhost:{port}"
    def post(body, origin):
        try: return urllib.request.urlopen(urllib.request.Request(base + "/api/chat", json.dumps(body).encode(), {"Content-Type": "application/json", **({"Origin": origin} if origin else {})})).status
        except urllib.error.HTTPError as e: return e.code
    try:
        a = App(b, m.url, base + "/?hosted=1"); p = a.page; urls = []; p.on("request", lambda r: urls.append(r.url))
        expect(p.locator("#qstat")).to_contain_text("Gemini connected"); expect(p.locator(".proto")).to_be_hidden(); expect(p.locator(".hp-brand")).to_contain_text("Concept mock-up"); expect(p.locator("#foot")).to_be_hidden(); assert "ISO 9001" not in p.locator(".hp-head").inner_text()
        assert p.evaluate("""()=>['en','ta'].map(l=>{setLang(l);const stop=thinking("Qwen is thinking…","Qwen யோசிக்கிறது…"),t=conv.lastElementChild.innerText;stop();return t}).join()""").count("AI ") == 2; p.evaluate("setLang('en')")
        a.ask("Vadapalani to Airport"); expect(a.idle().locator(".stn.ix")).to_contain_text("Alandur")
        for q in ("nearest station to nandnam", "where is Guindy station", "parking at Alandur", "last train", "i want to go to LIC"): a.ask(q); a.idle()
        assert json.loads(urllib.request.urlopen(base + "/_seen").read()) == [], "plain questions must not wait for Gemini"
        assert p.evaluate("""['nearest metro to Egmore with parking','Guindy','is there a lift at Guindy and is it working','can I take my cat from Egmore to Guindy','parking there','cheapest way to reach Egmore with 5 kids'].filter(q=>{st.pending=null;return plainQuestion(q)})""") == []
        a.ask("my number is 9876543210, can I bring luggage"); r = a.idle(); expect(r).to_contain_text("25 kg"); assert "hidden reasoning" not in r.inner_text()
        a.ask("is my cat allowed in the metros atation"); r = a.idle(); expect(r).to_contain_text("pets are not allowed"); expect(r.locator(".src")).to_contain_text("DONT"); assert r.locator(".src a").count() <= 2
        a.ask("invent a station"); assert "is T. Nagar on" not in a.idle().inner_text()
        a.ask("The gate took my money"); f = a.idle().locator("form"); expect(f.locator("[name=m]")).to_have_value("9000000000"); expect(f.locator("[name=m]")).not_to_be_editable(); f.locator("[type=submit]").click(); expect(p.locator(".done .ref")).to_be_visible()
        a.ask("broken Egmore to Guindy"); expect(a.idle().locator(".trip")).to_be_visible(); expect(p.locator("#qstat")).to_contain_text("HTTP 500 INTERNAL"); assert "12345" not in p.content()
        a.ask("is my cat allowed in the metros atation"); expect(a.idle()).to_contain_text("Don’t bring pets")  # Gemini down: the rules quote the page
        p.evaluate("setStatus(true)"); t0 = time.time(); a.ask("please answer slowly about my cat"); expect(a.page.locator("#qstat")).to_contain_text("took over 12 seconds", timeout=16000); a.idle(); assert time.time() - t0 < 16
        p.evaluate("setStatus(true);pickLang('ta')"); a.ask("is my cat allowed in the metro"); r = a.idle(); expect(r.locator(".say")).to_contain_text("தமிழில்")
        assert p.evaluate("translateReply('swap 25 kg','ta')") == "swap 25 kg"   # a number changed: keep English
        assert p.evaluate("TILES.slice(0,3).map(t=>t[1]).join()") == "Fare calculator,Find a station,Plan a trip"
        p.evaluate("pickLang('en')")
        sent = json.loads(urllib.request.urlopen(base + "/_seen").read()); assert all(x["key"] in ("mock-key", "mock-sarvam") and "mock" not in x["url"] for x in sent) and any("sarvam" in x["url"] for x in sent)
        assert "9876543210" not in json.dumps(sent) and "9000000000" not in json.dumps(sent) and not any("11434" in u or m.url in u for u in urls); assert not m.requests
        ok = {"messages": [{"role": "system", "content": "x"}, {"role": "user", "content": "hi"}]}
        assert post(ok, None) == 403 and post(ok, "https://other.example") == 403 and post({"messages": []}, base) == 400 and post({"messages": [ok["messages"][0], {"role": "user", "content": "x" * 200000}]}, base) == 400
        assert 429 in [post(ok, base) for _ in range(16)]
        return a
    finally: srv.kill()

def launch(p):
    for ch in ("msedge", "chrome", None):
        try: return p.chromium.launch(channel=ch) if ch else p.chromium.launch()
        except Exception as e: err = e
    raise err

if __name__ == "__main__":
    pick = [t for t in TESTS if all(w in t.__name__ for w in sys.argv[1:])]; failed = 0
    with sync_playwright() as p:
        b = launch(p); expect.set_options(timeout=6000)
        for t in pick:
            m = Mock()
            try:
                a = t(b, m); assert not a.errors, a.errors; print("PASS", t.__name__)
            except Exception: failed += 1; print("FAIL", t.__name__); traceback.print_exc(limit=-3, file=sys.stdout)
            finally: m.stop(); [c.close() for c in b.contexts]
        b.close()
    print(f"\n{len(pick) - failed} of {len(pick)} passed"); sys.exit(bool(failed))
