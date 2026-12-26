#!/usr/bin/env python3
"""Records the example stories with a natural storyteller voice (free, runs on GitHub, see .github/workflows/voices.yml).

Voice: Supertonic 3 by Supertone Inc., BigScience Open RAIL-M license (commercial use allowed; the
voice must be marked as computer-made, the voice menu says so).
Input  voices.json (written by build.py from src/js/60-examples.js)
Output voice/<story>-<lang>-<page>.mp3 and voice/times.json (start of every sentence, for the highlight)
Check  every recording is written down again by Whisper and compared with the text: voice/check.md
"""
import difflib, json, os, re, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from supertonic import TTS

VOICE, SPEED, STEPS = "M5", 0.92, 12
ITEMS = json.load(open("voices.json", encoding="utf-8"))
os.makedirs("voice", exist_ok=True)
tts = TTS(model="supertonic-3", auto_download=True)
style = tts.get_voice_style(voice_name=VOICE)
rate = tts.sample_rate
times = {}


def clean(t):
    return re.sub(r"\s+", " ", re.sub(r"[«»“”„\"]", "", t)).strip()


def trim(w):
    a = np.abs(w); on = np.where(a > 0.008)[0]
    if not len(on):
        return w
    return w[max(0, on[0] - int(.03 * rate)):on[-1] + int(.08 * rate)]


for it in ITEMS:
    out, marks, at = [], [], 0.0
    for k, p in enumerate(it["pieces"]):
        t = clean(p["t"])
        if not re.search(r"\w", t):
            marks.append(round(at, 2)); continue
        w, _ = tts.synthesize(t, voice_style=style, lang=it["lang"], speed=SPEED, total_steps=STEPS)
        w = trim(np.asarray(w, dtype=np.float32).reshape(-1))
        marks.append(round(at, 2))
        gap = np.zeros(int((.55 if re.search(r"[.!?؟]\W*$", p["t"]) else .28) * rate), np.float32)
        out += [w, gap]; at += (len(w) + len(gap)) / rate
    wav = tempfile.mktemp(suffix=".wav"); sf.write(wav, np.concatenate(out), rate)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ac", "1", "-ar", "44100", "-b:a", "56k", f"voice/{it['file']}.mp3"], check=True)
    times[it["file"]] = marks
    print(it["file"], round(at, 1), "s", flush=True)
json.dump(times, open("voice/times.json", "w"), separators=(",", ":"))

from faster_whisper import WhisperModel
asr = WhisperModel("small", device="cpu", compute_type="int8")
norm = lambda s: re.sub(r"[\W_ـ]+", " ", re.sub(r"[\u064B-\u0652]", "", s.lower()).translate(str.maketrans("أإآىة", "اااية"))).strip()
rows = []
for it in ITEMS:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"voice/{it['file']}.mp3", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    seg, _ = asr.transcribe(np.frombuffer(raw, np.float32), language=it["lang"], beam_size=5)
    heard = " ".join(s.text.strip() for s in seg); want = " ".join(clean(p["t"]) for p in it["pieces"])
    rows.append((difflib.SequenceMatcher(None, norm(want), norm(heard)).ratio(), it["file"], want, heard))
rows.sort()
md = "# Storyteller recordings, checked by speech recognition\n\n| match | file | text | heard |\n|---|---|---|---|\n" + "".join(f"| {r:.2f} | {f} | {w} | {h} |\n" for r, f, w, h in rows)
open("voice/check.md", "w", encoding="utf-8").write(md); print(md)
