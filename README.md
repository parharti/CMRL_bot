# Metro Nanban (demo)

**Prototype for discussion. This is not an official Chennai Metro Rail (CMRL) website or app.** Do not enter real personal details in the forms.

A chat assistant on a replica of the CMRL home page. It answers in English, Tamil or Tanglish. Qwen runs on the TNEGA Ollama server and picks a tool; our own code draws the answer card. There is no backend: the browser talks to Ollama directly.

## Run it

Open `index.html` in Edge or Chrome on the TNEGA network. Or serve the folder:

```
python -m http.server 8000 --bind 127.0.0.1
```

and open `http://localhost:8000`.

The pill at the top shows the connection:

| Pill | Meaning |
|---|---|
| Qwen connected · qwen3.8:27b | Questions go to Qwen |
| Qwen offline · built-in rules (can't reach server) | Wrong address, or not on the network. Keyword rules answer instead. It looks for Qwen again every 30 seconds |
| … (set OLLAMA_ORIGINS=* on the server) | Ollama is up but refuses calls from web pages. See below |
| … (model … not found) | That model is not installed on the server |

Add `?debug=1` to the address to print every request, response and timing in the browser console. "Show system calls" shows the same steps on the page.

### Allow the page to call Ollama (`OLLAMA_ORIGINS`)

The TNEGA server already allowed it when this was built (10 Dec 2026). On another server, set `OLLAMA_ORIGINS=*` and restart Ollama.

- Linux service: `sudo systemctl edit ollama`, add the two lines below, then `sudo systemctl restart ollama`
  ```
  [Service]
  Environment="OLLAMA_ORIGINS=*"
  ```
- Windows: run `setx OLLAMA_ORIGINS "*"`, then quit and reopen Ollama.

`*` lets any web page opened on the LAN use the server. For anything beyond the demo, list the real site address instead. A page opened as a local file needs `*`.

### Change the address or model

Click the pill. The settings are saved in that browser. Defaults are in `js/config.js`. To set your own server address without publishing it, create `js/config.local.js` (git ignores it):

```js
window.MN_LOCAL={ollamaUrl:"http://YOUR-SERVER:11434"};
```

 Names ending in `cloud`, and `gemini-3-flash-preview`, are refused because they send data outside TNEGA.

If you change the embedding model, the browser embeds the library again on the first search and keeps the result. Rebuilding the library with the same model is faster for citizens.

## Rebuild the library

```
pip install -r tools/requirements.txt
python tools/build_library.py
```

Needs internet and the Ollama server. It reads CMRL's pages, PDFs, 51 station pages and feeds, and writes `library.js`, `fare_matrix.js`, `station_info.js` and `snapshots.js` in `js/data/`. Do not edit those by hand. If a part fails its checks, the old file is kept and the exit code is 1.

Options: `--ollama URL`, `--embed-model`, `--ocr-model`, `--no-embed` (the browser embeds on first use), `--no-ocr`.

**Update by hand when CMRL changes them:**
- the timetable in `js/data/fares.js` (from the 24 Nov 2026 PDF)
- parking charges and penalties in `js/data/tariffs.js` (from two CMRL PDFs; the library builder warns when either PDF changes)
- new stations in `js/data/stations.js`
- the fixed card texts in `js/tools/` (SVP, card charges, rules, RTI officers, feeder buses)

## What is real and what is simulated

| Part | Now |
|---|---|
| Parking, crowd | Live CMRL feeds. If one fails, a saved copy with its date |
| Fares, parking charges, penalties | CMRL's PDFs |
| Route, other routes, duration, next trains, arrival time | **Simulated**: our route engine and the timetable |
| Write to Us, Lost & Found, reference status | **Simulated**: nothing is sent. References are kept in this browser |
| Card balance, service alerts, live trains | Shown as "Once CMRL connects", with no data |
| Website answers | CMRL pages, as read on the library date |

## Where CMRL's real APIs plug in

All in `js/engine/cmrl_api.js`. Replace the body of one function and return the same shape; cards and forms stay as they are.

| Function | Real system | Needed from CMRL |
|---|---|---|
| `CMRL.travelPlanner` | Travel planner, `API.planner` | Our own credentials. **Do not use the SecretKey in CMRL's website code** |
| `CMRL.submitWriteToUs` | Customer care form | A submit API that returns a reference |
| `CMRL.submitLostFound` | Lost & Found form | Same |
| `CMRL.status` | – | A new status API |
| `WAITING` in `js/tools/info.js` | SBI card, alerts, live trains | APIs for each. Then replace that entry with a real tool |

A secret key cannot be kept safe in a web page. If CMRL's API needs one, it has to sit behind a server run by CMRL or TNEGA.

After connecting one, also change its source line and the "simulated" wording in the card.

`translateReply()` in `js/llm/agent.js` is an empty hook for a translation service such as Bhashini.

## How a question is handled

1. Harassment or danger: the safety card appears at once, without Qwen.
2. A chip or tile runs its tool directly, without Qwen.
3. Anything else goes to Qwen with the last 12 messages. Qwen picks a tool and the tool draws the card.
4. A second Qwen call happens for website answers, for tool errors such as an unknown station, and when Qwen skipped the tools.
5. On an error, or after 120 seconds, the rules in `js/llm/rules.js` answer.

Four checks sit between Qwen and the citizen:

- **Facts from memory.** If Qwen replies without using a tool, and it is not small talk or a question back, it is asked once more to use one. If it still doesn't and the question is about CMRL, the app searches the library itself.
- **Lines.** A reply that puts a station on the wrong line is not shown.
- **Numbers.** If Qwen writes a figure that is not in a tool result, a page passage or the chat, its text is not shown. A card or the page's own words are shown instead. This checks that the figure exists in the source, not that Qwen used it correctly.
- **Personal details.** Form fields never go to Qwen, the chat memory or the log. Phone numbers, emails, long ID numbers, and names given as "my name is…" are removed from typed messages. A name written any other way ("This is Ravi") cannot be detected reliably.

The microphone uses the browser's speech service. Edge and Chrome may send the audio to Microsoft or Google.

## Tests

```
pip install playwright
python tests/test_nanban.py
python tests/live_check.py
```

`test_nanban.py` needs no network. It uses `mock_ollama.py` and the installed Edge or Chrome. `live_check.py` asks the real server a list of questions and prints the answers for you to read; `--shots folder` saves screenshots.

## Files

```
index.html            page and script order
css/                  site.css (home page), bot.css (assistant)
js/config.js          settings, links, blocked models
js/data/              stations, timetable and tariffs (by hand), the rest generated
js/engine/            route.js (planner), cmrl_api.js (all CMRL calls)
js/tools/             the tools Qwen can call
js/llm/               ollama.js, library.js (search), rules.js (offline), agent.js (turn loop)
js/ui/                language, chat bubbles, welcome screen, settings, system calls panel
tools/                build_library.py
tests/                mock server, browser tests, live check
```

Scripts are plain `<script>` files, not modules, because browsers block modules on pages opened as local files.

## Google Maps and app links

The Directions buttons are plain Google Maps links: no API key, no billing. The page never puts the citizen's location in a link; Google Maps finds the start point itself. "Use my location" needs the browser's permission and works on `https://`, `http://localhost` or a local file, not on a plain `http://` LAN address. Some computers cannot find their location even then, so the citizen can type an area instead; that text goes to Google Maps only.

To add Google Pay, put CMRL's official link in `LINK.gpay` in `js/config.js`. The button then appears.

## Areas and station names

Code, not Qwen, decides what is a station. `js/data/areas.js` holds the middle of 51 Chennai areas without a station of their own (from OpenStreetMap, written by `tools/build_areas.py`; add names there). The page works out the nearest stations, corrects small spelling slips, and drops any Qwen sentence that makes a station out of an area or an unknown name.

## Public demo on Vercel (Gemini)

On https the page runs as a public demo: Gemini instead of Qwen, a "concept mock-up" line with the official website in the header, sample-only contact details in the forms, and hidden from search engines. The office version, opened as a file or from `http://localhost`, uses Qwen only and never Gemini.

**Questions typed in the public demo go to Google.** Get TNEGA's approval first.

1. Create a key in Google AI Studio. Set a quota or budget for it there: the limits in `api/chat.js` slow abuse but do not cap the bill.
2. In Vercel, import the repository. Framework Preset: Other. Leave the build settings empty.
3. Under Environment Variables add `GEMINI_API_KEY` with the key, then deploy. `GEMINI_MODEL` is optional (default `gemini-3.5-flash-lite`, the fastest). After changing a variable, redeploy.

To see the connection status and system calls on the public demo, add `?debug=1` to the address.

Plain station, trip, parking and timing questions are answered without Gemini. If Gemini takes over 12 seconds, the built-in rules answer.

Tamil: add `SARVAM_API_KEY` too, and a reply to a citizen using the Tamil page is written in English by Gemini and turned into Tamil by Sarvam (`mayura:v1`, about ₹2 per 1,000 characters). If a number changes in translation, or Sarvam fails, the English reply is shown. Without the key, Gemini writes the Tamil itself.

Never put the key in the code, in GitHub or in a chat. Without a key, or if Gemini fails, the built-in rules answer. Search by meaning needs the Ollama server, so here Gemini chooses the search words (a cat becomes "pets, animals") and reads the 8 best passages.

Try it on this computer: put `GEMINI_API_KEY=...` in a file called `.env.local` (git ignores it), run `node --env-file=.env.local tests/hosted_server.js` and open `http://localhost:3000/?hosted=1`. With `--mock` instead it needs no key.
