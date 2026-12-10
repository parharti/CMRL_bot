#!/usr/bin/env python3
"""Stand-in for the Ollama server. TEST ONLY: the app never uses this file.

    python tests/mock_ollama.py [port]      then set the Ollama address to http://127.0.0.1:<port>

It answers with scripted tool calls, picked from the citizen's last message. `requests` keeps every
body it receives so the tests can check what was, and was not, sent to the model.
"""
import json, pathlib, re, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = pathlib.Path(__file__).resolve().parent.parent
MODELS = ["qwen3.8:27b", "nomic-embed-text-v2-moe:latest", "gemma4:31b-cloud"]

def tool(name, **args): return {"role": "assistant", "content": "", "tool_calls": [{"function": {"name": name, "arguments": args}}]}
def text(t): return {"role": "assistant", "content": t}

def context(messages, key):
    m = re.search(key + r" ([^;\n]+)", messages[0]["content"]); return m.group(1).strip() if m else None

# (pattern in the last user message, function(messages) -> assistant message)
SCRIPT = [
    # answers from memory first, uses the tool when asked again
    (r"suburban", lambda m: tool("search_cmrl_website", query="Guindy suburban baggage") if m[-1]["role"] == "system" else text("They are separate. You would need an auto.")),
    (r"made-up mall", lambda m: text("It is near the Made-up Mall metro station. Where are you starting from?")),
    (r"egmore baggage", lambda m: tool("search_cmrl_website", query="baggage")),
    (r"fare again", lambda m: text("It is the same as before.")),
    (r"stubborn baggage", lambda m: text("Any size is fine.")),
    (r"vadapalani.*airport", lambda m: tool("plan_trip", from_station="Vadapalani", to_station="Airport")),
    (r"parking there", lambda m: tool("get_parking", station=context(m, "last station") or "")),
    (r"கடைசி ரயில்", lambda m: tool("get_train_timings")),
    (r"30 kg", lambda m: tool("search_cmrl_website", query="baggage weight limit")),
    (r"afc gate", lambda m: tool("start_complaint", what_happened=m[-1]["content"])),
    (r"left my bag", lambda m: tool("report_lost_item", what_was_lost="bag", where_and_when="Alandur, today")),
    # the chat of 10 December: Qwen mixes up T. Nagar and LIC
    (r"nandanam", lambda m: tool("search_cmrl_website", query="Nandhambal")),
    (r"to tnagar", lambda m: tool("plan_trip", from_station="Nandanam", to_station="T. Nagar")),
    (r"go to lic", lambda m: tool("plan_trip", from_station="Nandanam", to_station="T. Nagar")),
    (r"tell me about trains", lambda m: text("The nearest metro station is T. Nagar on the Blue Line. Would you like me to plan your trip from Nandanam to T. Nagar?")),
    (r"velachery", lambda m: tool("plan_trip", from_station="Velachery", to_station="Airport")),
    (r"invent a fare", lambda m: text("The fare from Egmore to Airport is ₹37.")),
    (r"from my home", lambda m: text("I don't know where your home is, so I can't tell you.")),
    (r"suitcase", lambda m: text("I can't find that.")),
    (r"wrong baggage", lambda m: tool("search_cmrl_website", query="baggage weight limit")),
    (r"my number is", lambda m: text("Thanks. The form will ask for your contact details.")),
    (r"html", lambda m: text("**Bold** <img src=x onerror=\"window.hacked=true\">\nNext line")),
    (r"slow", lambda m: (time.sleep(3), text("Sorry for the wait."))[1]),
]

def second_call(messages):
    result = json.loads([m for m in messages if m["role"] == "tool"][-1]["content"])
    q = [m for m in messages if m["role"] == "user"][-1]["content"].lower()
    if "egmore baggage" in q: return text("Take the Blue Line to Egmore.")
    if "wrong baggage" in q: return text("You can carry up to 99 kg.")
    if any("25 kg" in p["text"] for p in result["passages"]): return text("No. Each passenger's baggage must be within **25 kg**, so 30 kg is too heavy.")
    return text("I couldn't find that. Please call 1860-425-1515.")

def baggage_vector():
    """The real vector of the Do's and Don'ts passage, so a scripted query finds it in the real library"""
    for line in (ROOT / "js/data/library.js").read_text("utf8").split("\n"):
        if line.startswith('{"t"') and "Limit your baggage to 25" in line: return json.loads(line.rstrip(","))["e"]
    raise SystemExit("library.js has no embedded baggage passage. Run tools/build_library.py first.")

class Mock:
    def __init__(self, port=0, cors=True):
        self.requests, self.vector, mock = [], baggage_vector(), self
        class H(BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def reply(self, obj, code=200):
                b = json.dumps(obj).encode()
                try:
                    self.send_response(code); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b)))
                    if cors: self.send_header("Access-Control-Allow-Origin", "*"); self.send_header("Access-Control-Allow-Headers", "*")
                    self.end_headers(); self.wfile.write(b)
                except ConnectionError: pass            # the page gave up waiting
            def do_OPTIONS(self): self.reply({})
            def do_GET(self): self.reply({"models": [{"name": n} for n in MODELS]} if self.path == "/api/tags" else {}, 200 if self.path == "/api/tags" else 404)
            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                mock.requests.append((self.path, body))
                if self.path == "/api/embed": return self.reply({"embeddings": [mock.vector if re.search("baggage|suitcase|suburban", t) else [-x for x in mock.vector] for t in body["input"]]})
                if self.path != "/api/chat": return self.reply({"done": True})
                msgs = body["messages"]
                if any(m["role"] == "tool" for m in msgs): return self.reply({"message": second_call(msgs)})
                last = [m for m in msgs if m["role"] == "user"][-1]["content"].lower()
                if "flaky" in last and len(mock.chats()) == 1 or "broken" in last: return self.reply({"error": "parse error"}, 500)
                self.reply({"message": next((f(msgs) for p, f in SCRIPT if re.search(p, last)), text("Happy to help with your metro trip."))})
        self.server = ThreadingHTTPServer(("127.0.0.1", port), H); self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
    def chats(self): return [b for p, b in self.requests if p == "/api/chat"]
    def stop(self): self.server.shutdown(); self.server.server_close()

if __name__ == "__main__":
    m = Mock(int(sys.argv[1]) if len(sys.argv) > 1 else 11500); print("Mock Ollama on", m.url, "(Ctrl+C to stop)")
    try: threading.Event().wait()
    except KeyboardInterrupt: m.stop()
