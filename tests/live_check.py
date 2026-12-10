#!/usr/bin/env python3
"""Manual check against the real Ollama server and CMRL's live feeds. Run it on the TNEGA network.

    python tests/live_check.py [--url http://localhost:11434] [--shots folder]

Prints what Qwen chose, how long it took and what the citizen saw. Read the answers: this script does not judge them.
"""
import argparse, json, pathlib, re, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from test_nanban import PAGE, launch

CHATS = [
    ["I'm at Vadapalani, how do I reach the Airport?", "Is there parking there?", "how much is the fare again?"],
    ["கடைசி ரயில் எத்தனை மணிக்கு?", "மெட்ரோவில் நாய் கொண்டு வரலாமா?"],
    ["Can I carry 30 kg luggage?"],
    ["The AFC gate took my money"],
    ["I left my bag at Alandur today"],
    ["Someone is following me"],
    ["Guindy-la car park pannalama? Idam irukka?"],
    ["Koyambedu lerndhu airport eppadi poradhu?"],
    ["I want to go from Velachery to the Airport"],
    ["What is the parking charge for a car for 6 hours?"],
    ["What is the fine for smoking in the metro?"],
    ["Guindy la bike parking evlo? 8 hours", "and for a car?"],
    ["How much does it cost to park at the airport station?"],
    ["What happens if I travel without a ticket?"],
    ["டிக்கெட் இல்லாமல் பயணம் செய்தால் என்ன அபராதம்?"],
    ["Which stations are on the green line?", "show me the full metro map"],
    ["What is the fastest way from Central to St Thomas Mount?", "I don't want to change trains"],
    ["When will I reach Guindy if I leave Egmore now?"],
    ["How do I use the NCMC card at the gate?"],
    ["How do I scan my QR ticket?"],
    ["Where can I change from blue line to green line?"],
    ["What is the support email?"],
    ["How do I recharge my Singara Chennai card?", "and what's my balance?"],
    ["How do I go from my home to the nearest metro station?"],
    ["Give me directions to Guindy station from my house"],
    ["en veetula irundhu pakkathula metro station eppadi poradhu?"],
    ["Can I book a metro ticket on Rapido?", "what about Google Pay?"],
    ["Can I recharge my metro card using PhonePe?"],
    ["nearest station to nandnam", "to tnagar", "i want to go to LIC"],
    ["I live in Adyar, which metro station should I use?"],
    ["How do I go from Mylapore to the airport?"],
    ["T Nagar la irundhu Egmore eppadi poradhu?"],
    ["தி.நகர் செல்ல வேண்டும்"],
    ["Which station is best for Marina beach?"],
    ["Does Guindy metro connect to the suburban train?"],
    ["Write me a poem about cricket"],
    ["When will Phase 2 be finished?"],
    ["Hi, who are you?"],
    ["Is there a toilet at Egmore station?"],
    ["How do I get to Phoenix Mall from Egmore?"],
    ["Is the blue line delayed today?"],
    ["en peru Ravi, 9876543210. card la kaasu poiduchu"],
]
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    ap = argparse.ArgumentParser(); ap.add_argument("--url"); ap.add_argument("--shots"); ap.add_argument("--only", default="", help="run only chats containing this text (regular expression)"); a = ap.parse_args()
    with sync_playwright() as p:
        b = launch(p); page = b.new_page(viewport={"width": 1366, "height": 860}); errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if a.url: page.add_init_script(f"localStorage.mn_settings=JSON.stringify({{ollamaUrl:{json.dumps(a.url)}}})")
        page.goto(PAGE + "?debug=1"); page.wait_for_function("qwen.checked", timeout=20000); print(page.locator("#qstat").text_content())
        if a.shots:
            d = pathlib.Path(a.shots); d.mkdir(parents=True, exist_ok=True); page.wait_for_timeout(2500); page.screenshot(path=d / "1-home.png")
            page.click("#launch"); page.wait_for_timeout(800); page.screenshot(path=d / "2-bot.png")
            page.click(".more"); page.evaluate("conv.scrollTop=1e6"); page.wait_for_timeout(600); page.screenshot(path=d / "2b-more.png"); page.click("#devToggle")
        n = 0
        for chat in [c for c in CHATS if re.search(a.only, ' '.join(c), re.I)]:
            page.evaluate("async()=>{await stopTurn();forget();langChosen=false;setLang('en');await welcome()}")
            for q in chat:
                calls = page.locator("#devLog .e").count(); t = time.time(); n += 1
                page.evaluate("q=>{ask(q)}", q); page.wait_for_function("turn===null", timeout=260000); t = time.time() - t
                new = page.locator("#devLog .e").count() - calls
                log = [page.locator("#devLog .e").nth(i).inner_text().replace("\n", " | ")[:260] for i in range(new - 1, -1, -1)]
                print(f"\n### {q}   [{t:.1f}s]"); [print("   ·", l) for l in log]
                print("  ", page.locator(".turn:not(.u) .body").last.inner_text().replace("\n", " / ")[:520])
                if a.shots: page.wait_for_timeout(700); page.screenshot(path=pathlib.Path(a.shots) / f"q{n:02}.png")
        print("\nPage errors:", errors or "none"); b.close()
