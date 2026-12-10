#!/usr/bin/env python3
"""Writes js/data/areas.js: the middle of well-known Chennai areas that have no metro station of the same name.

    pip install requests
    python tools/build_areas.py

Positions come from OpenStreetMap (Nominatim), one request a second. The page then works out the nearest stations itself.
"""
import json, pathlib, sys, time, requests
OUT = pathlib.Path(__file__).resolve().parent.parent / "js/data/areas.js"
# name | Tamil | other spellings
AREAS = """T. Nagar|தி.நகர்|t nagar, tnagar, t.nagar, thyagaraya nagar, theagaraya nagar, தி. நகர், தி நகர், தியாகராய நகர்|Thyagaraya Nagar
Velachery|வேளச்சேரி|velacheri, velacherry
Adyar|அடையாறு|adayar, அடையார்
Mylapore|மயிலாப்பூர்|mylapur, mailapur
Tambaram|தாம்பரம்|thambaram
Chromepet|குரோம்பேட்டை|chrompet, chromepettai
Pallavaram|பல்லாவரம்|
Nungambakkam|நுங்கம்பாக்கம்|
Kodambakkam|கோடம்பாக்கம்|
Royapettah|ராயப்பேட்டை|royapetta, royapet
Royapuram|ராயபுரம்|
Triplicane|திருவல்லிக்கேணி|thiruvallikeni
Alwarpet|ஆழ்வார்பேட்டை|
Besant Nagar|பெசன்ட் நகர்|
Thiruvanmiyur|திருவான்மியூர்|tiruvanmiyur
Perungudi|பெருங்குடி|
Sholinganallur|சோழிங்கநல்லூர்|
Thoraipakkam|துரைப்பாக்கம்|thuraipakkam
Siruseri|சிறுசேரி|
Taramani|தரமணி|tharamani
Medavakkam|மேடவாக்கம்||Medavakkam@
Madipakkam|மடிப்பாக்கம்|
Pallikaranai|பள்ளிக்கரணை|
Adambakkam|ஆதம்பாக்கம்|
K.K. Nagar|கே.கே.நகர்|kk nagar, k k nagar, k.k nagar, kalaignar nagar, கே.கே. நகர்|K.K. Nagar
West Mambalam|மேற்கு மாம்பலம்|mambalam, மாம்பலம்
Saligramam|சாலிகிராமம்|
Virugambakkam|விருகம்பாக்கம்|
Valasaravakkam|வளசரவாக்கம்|
Ramapuram|ராமாபுரம்|
Manapakkam|மணப்பாக்கம்|
Nerkundram|நெற்குன்றம்|
Maduravoyal|மதுரவாயல்|
Mogappair|முகப்பேர்|mugappair, mogappair west, mogappair east
Ambattur|அம்பத்தூர்|ambathur
Avadi|ஆவடி|
Villivakkam|வில்லிவாக்கம்|
Perambur|பெரம்பூர்|
Kolathur|கொளத்தூர்|
Ayanavaram|அயனாவரம்|
Purasaiwakkam|புரசைவாக்கம்|purasawalkam, purasaiwalkam, purasavakkam|Purasawalkam
Vepery|வேப்பேரி|
Chetpet|சேத்துப்பட்டு|chetput
Aminjikarai|அமைந்தகரை|aminjikkarai
Choolaimedu|சூளைமேடு|
Madhavaram|மாதவரம்|
Vyasarpadi|வியாசர்பாடி|
Manali|மணலி|
Kotturpuram|கோட்டூர்புரம்|
Kundrathur|குன்றத்தூர்|
Korattur|கொரட்டூர்|"""
def main():
    out, bad = [], []
    for row in AREAS.splitlines():
        en, ta, al, *q = row.split("|")
        r = requests.get("https://nominatim.openstreetmap.org/search", params={"q": q[0].rstrip("@") + ("" if q[0].endswith("@") else ", Chennai, Tamil Nadu") if q else f"{en}, Chennai, Tamil Nadu", "format": "jsonv2", "limit": 8, "countrycodes": "in", "viewbox": "79.95,13.30,80.35,12.75", "bounded": 1},
                         headers={"User-Agent": "metro-demo-area-builder/1.0"}, timeout=30)
        r.raise_for_status(); hits = r.json(); time.sleep(1.2)
        # a place, not a shop, road or railway station that carries the name
        hit = next((h for h in hits if h["category"] == "place"), None) or next((h for h in hits if h["category"] == "boundary"), None)
        if not hit: bad.append((en, [(h["category"], h["type"], h["display_name"][:50]) for h in hits[:3]])); continue
        out.append([en, ta, round(float(hit["lat"]), 4), round(float(hit["lon"]), 4), [a.strip() for a in al.split(",") if a.strip()]])
        print(f'{en:18} {hit["lat"][:8]} {hit["lon"][:8]} {hit["category"]}/{hit["type"]} {hit["display_name"][:70]}')
    for b in bad: print("NOT FOUND", *b)
    if len(out) < 45: sys.exit("Too few areas found. The old file is kept.")
    OUT.write_text("/* Written by tools/build_areas.py. [area, Tamil, lat, lng, other spellings]. Positions © OpenStreetMap contributors (ODbL). */\nconst AREAS=[\n" + ",\n".join(json.dumps(a, ensure_ascii=False, separators=(",", ":")) for a in out) + "];\n", "utf8")
if __name__ == "__main__": sys.stdout.reconfigure(encoding="utf8"); main()
