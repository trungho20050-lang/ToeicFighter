# -*- coding: utf-8 -*-
"""Generate SVG illustrations and WAV audio files for ToeicPulse exam packs."""
from pathlib import Path
import json
import math
import os
import shutil
import struct
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
EXAMS_DIR = ROOT / "exams"
MEDIA_DIR = REPO / "backend" / "src" / "ToeicPulse.Api" / "Media"
IMAGES_DIR = MEDIA_DIR / "images"
AUDIO_DIR = MEDIA_DIR / "audio"

SAMPLE_RATE = 16000
PAUSE_MS = 380


SVG_SCENES = {
    "p1-office-meeting.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#f1f5f9"/>
  <rect x="0" y="310" width="640" height="90" fill="#cbd5e1"/>
  <!-- Screen on wall -->
  <rect x="60" y="45" width="290" height="175" rx="8" fill="#ffffff" stroke="#334155" stroke-width="5"/>
  <rect x="85" y="150" width="38" height="45" fill="#4f46e5"/>
  <rect x="140" y="120" width="38" height="75" fill="#0d9488"/>
  <rect x="195" y="95" width="38" height="100" fill="#4f46e5"/>
  <rect x="250" y="75" width="38" height="120" fill="#f59e0b"/>
  <polyline points="95,140 155,110 215,85 270,65" fill="none" stroke="#ef4444" stroke-width="4"/>
  <!-- Woman standing and pointing at screen -->
  <circle cx="385" cy="125" r="22" fill="#f5c6a5"/>
  <path d="M362,120 Q385,95 408,120 L408,136 Q385,112 362,136 Z" fill="#1e293b"/>
  <path d="M360,152 L410,152 L420,255 L350,255 Z" fill="#0f766e"/>
  <line x1="362" y1="168" x2="295" y2="128" stroke="#f5c6a5" stroke-width="11" stroke-linecap="round"/>
  <line x1="295" y1="128" x2="262" y2="112" stroke="#334155" stroke-width="4"/>
  <!-- Conference table & seated colleague -->
  <rect x="330" y="255" width="260" height="18" rx="4" fill="#78350f"/>
  <rect x="360" y="273" width="14" height="65" fill="#451a03"/>
  <rect x="545" y="273" width="14" height="65" fill="#451a03"/>
  <circle cx="515" cy="185" r="20" fill="#e2b494"/>
  <rect x="492" y="208" width="46" height="48" rx="8" fill="#334155"/>
  <rect x="445" y="241" width="42" height="14" rx="2" fill="#94a3b8"/>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#475569">Conference Room Presentation</text>
</svg>""",
    "p1-warehouse-loading.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#e2e8f0"/>
  <rect x="0" y="305" width="640" height="95" fill="#94a3b8"/>
  <!-- Shelves -->
  <rect x="40" y="60" width="200" height="245" fill="none" stroke="#475569" stroke-width="6"/>
  <line x1="40" y1="140" x2="240" y2="140" stroke="#475569" stroke-width="6"/>
  <line x1="40" y1="220" x2="240" y2="220" stroke="#475569" stroke-width="6"/>
  <rect x="58" y="88" width="55" height="50" fill="#d97706" stroke="#78350f" stroke-width="2"/>
  <rect x="130" y="95" width="65" height="43" fill="#b45309" stroke="#78350f" stroke-width="2"/>
  <rect x="65" y="168" width="70" height="50" fill="#f59e0b" stroke="#78350f" stroke-width="2"/>
  <!-- Worker pushing loaded cart -->
  <circle cx="330" cy="135" r="22" fill="#f5c6a5"/>
  <path d="M308,125 Q330,105 352,125 Z" fill="#eab308"/>
  <rect x="306" y="160" width="48" height="78" rx="6" fill="#1d4ed8"/>
  <rect x="308" y="175" width="44" height="36" fill="#facc15" opacity="0.85"/>
  <line x1="320" y1="238" x2="305" y2="305" stroke="#1e293b" stroke-width="14" stroke-linecap="round"/>
  <line x1="342" y1="238" x2="362" y2="305" stroke="#1e293b" stroke-width="14" stroke-linecap="round"/>
  <line x1="352" y1="175" x2="405" y2="195" stroke="#f5c6a5" stroke-width="11" stroke-linecap="round"/>
  <!-- Cart & boxes -->
  <path d="M405,175 L405,285 L560,285" fill="none" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
  <circle cx="425" cy="298" r="14" fill="#1e293b"/>
  <circle cx="540" cy="298" r="14" fill="#1e293b"/>
  <rect x="420" y="218" width="62" height="62" fill="#d97706" stroke="#78350f" stroke-width="3"/>
  <rect x="488" y="210" width="65" height="70" fill="#b45309" stroke="#78350f" stroke-width="3"/>
  <rect x="445" y="160" width="70" height="54" fill="#f59e0b" stroke="#78350f" stroke-width="3"/>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#334155">Warehouse Logistics</text>
</svg>""",
    "p1-cafe-counter.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#fef3c7"/>
  <rect x="0" y="300" width="640" height="100" fill="#d97706" opacity="0.25"/>
  <!-- Menu board -->
  <rect x="90" y="35" width="220" height="95" rx="6" fill="#1e293b"/>
  <line x1="115" y1="62" x2="265" y2="62" stroke="#fde68a" stroke-width="5"/>
  <line x1="115" y1="84" x2="240" y2="84" stroke="#f8fafc" stroke-width="4"/>
  <line x1="115" y1="106" x2="250" y2="106" stroke="#f8fafc" stroke-width="4"/>
  <!-- Server behind counter -->
  <circle cx="215" cy="160" r="22" fill="#f5c6a5"/>
  <path d="M190,186 L240,186 L246,245 L184,245 Z" fill="#0f766e"/>
  <rect x="200" y="192" width="30" height="50" fill="#115e59"/>
  <!-- Counter -->
  <rect x="85" y="242" width="320" height="82" rx="6" fill="#78350f"/>
  <rect x="75" y="232" width="340" height="16" rx="4" fill="#92400e"/>
  <!-- Beverage cup handed across -->
  <line x1="238" y1="202" x2="330" y2="205" stroke="#f5c6a5" stroke-width="11" stroke-linecap="round"/>
  <rect x="330" y="182" width="26" height="36" rx="3" fill="#ffffff" stroke="#475569" stroke-width="2"/>
  <rect x="328" y="177" width="30" height="6" rx="2" fill="#334155"/>
  <!-- Customer -->
  <circle cx="465" cy="145" r="23" fill="#e2b494"/>
  <rect x="440" y="172" width="52" height="95" rx="10" fill="#4f46e5"/>
  <line x1="442" y1="192" x2="360" y2="204" stroke="#e2b494" stroke-width="11" stroke-linecap="round"/>
  <line x1="452" y1="267" x2="445" y2="330" stroke="#1e293b" stroke-width="14"/>
  <line x1="478" y1="267" x2="486" y2="330" stroke="#1e293b" stroke-width="14"/>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#78350f">Coffee Counter Service</text>
</svg>""",
    "p1-reception-desk.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#eef2ff"/>
  <rect x="0" y="310" width="640" height="90" fill="#c7d2fe"/>
  <!-- Sign -->
  <rect x="210" y="38" width="220" height="48" rx="8" fill="#1e1b4b"/>
  <text x="320" y="68" text-anchor="middle" font-family="Arial,sans-serif" font-size="18" font-weight="bold" fill="#ffffff">RECEPTION</text>
  <!-- Receptionist -->
  <circle cx="210" cy="155" r="22" fill="#f5c6a5"/>
  <rect x="184" y="182" width="52" height="65" rx="8" fill="#0d9488"/>
  <!-- Desk -->
  <rect x="90" y="232" width="275" height="90" rx="6" fill="#475569"/>
  <rect x="82" y="222" width="290" height="16" rx="4" fill="#334155"/>
  <rect x="125" y="188" width="52" height="34" rx="3" fill="#0f172a"/>
  <!-- Handing badge -->
  <line x1="232" y1="198" x2="328" y2="195" stroke="#f5c6a5" stroke-width="11" stroke-linecap="round"/>
  <rect x="330" y="184" width="24" height="32" rx="3" fill="#ffffff" stroke="#4f46e5" stroke-width="3"/>
  <!-- Visitor -->
  <circle cx="475" cy="142" r="23" fill="#e2b494"/>
  <rect x="450" y="170" width="52" height="98" rx="10" fill="#1e293b"/>
  <line x1="452" y1="190" x2="358" y2="198" stroke="#e2b494" stroke-width="11" stroke-linecap="round"/>
  <line x1="463" y1="268" x2="458" y2="330" stroke="#0f172a" stroke-width="14"/>
  <line x1="489" y1="268" x2="495" y2="330" stroke="#0f172a" stroke-width="14"/>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#312e81">Lobby Reception Desk</text>
</svg>""",
    "p1-presentation-screen.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#f8fafc"/>
  <rect x="0" y="310" width="640" height="90" fill="#cbd5e1"/>
  <!-- Large screen -->
  <rect x="160" y="35" width="320" height="150" rx="8" fill="#0f172a" stroke="#64748b" stroke-width="6"/>
  <rect x="182" y="55" width="276" height="110" fill="#ffffff"/>
  <circle cx="245" cy="110" r="34" fill="#4f46e5"/>
  <path d="M245,110 L245,76 A34,34 0 0,1 278,118 Z" fill="#14b8a6"/>
  <line x1="305" y1="88" x2="430" y2="88" stroke="#334155" stroke-width="8"/>
  <line x1="305" y1="112" x2="415" y2="112" stroke="#94a3b8" stroke-width="6"/>
  <line x1="305" y1="134" x2="395" y2="134" stroke="#94a3b8" stroke-width="6"/>
  <!-- Seated audience facing screen -->
  <g fill="#334155">
    <circle cx="170" cy="238" r="18"/><rect x="148" y="258" width="44" height="52" rx="8" fill="#1d4ed8"/>
    <circle cx="270" cy="238" r="18"/><rect x="248" y="258" width="44" height="52" rx="8" fill="#0f766e"/>
    <circle cx="370" cy="238" r="18"/><rect x="348" y="258" width="44" height="52" rx="8" fill="#4f46e5"/>
    <circle cx="470" cy="238" r="18"/><rect x="448" y="258" width="44" height="52" rx="8" fill="#475569"/>
  </g>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#475569">Seminar Audience</text>
</svg>""",
    "p1-delivery-truck.svg": """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#ecfeff"/>
  <rect x="0" y="305" width="640" height="95" fill="#94a3b8"/>
  <!-- Building entrance & door -->
  <rect x="415" y="70" width="185" height="235" fill="#e2e8f0" stroke="#64748b" stroke-width="4"/>
  <rect x="465" y="135" width="88" height="170" fill="#475569"/>
  <circle cx="540" cy="222" r="5" fill="#facc15"/>
  <!-- Delivery truck -->
  <rect x="40" y="150" width="175" height="120" rx="6" fill="#ffffff" stroke="#1e293b" stroke-width="4"/>
  <path d="M215,185 L268,185 L285,222 L285,270 L215,270 Z" fill="#4f46e5" stroke="#1e293b" stroke-width="4"/>
  <rect x="225" y="196" width="38" height="28" fill="#bae6fd"/>
  <circle cx="90" cy="282" r="22" fill="#0f172a"/>
  <circle cx="248" cy="282" r="22" fill="#0f172a"/>
  <!-- Courier carrying package toward door -->
  <circle cx="355" cy="145" r="21" fill="#f5c6a5"/>
  <rect x="333" y="170" width="44" height="75" rx="8" fill="#0d9488"/>
  <line x1="342" y1="245" x2="335" y2="305" stroke="#1e293b" stroke-width="13"/>
  <line x1="368" y1="245" x2="380" y2="305" stroke="#1e293b" stroke-width="13"/>
  <rect x="368" y="182" width="52" height="42" fill="#d97706" stroke="#78350f" stroke-width="3"/>
  <line x1="365" y1="190" x2="388" y2="205" stroke="#f5c6a5" stroke-width="10"/>
  <text x="320" y="378" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" fill="#1e293b">Package Delivery</text>
</svg>""",
}


def write_silence(frames: list[bytes], duration_ms: int) -> None:
    n_samples = int(SAMPLE_RATE * duration_ms / 1000)
    frames.append(b"\x00\x00" * n_samples)


def synthesize_tone_line(duration_ms: int, pitch_hz: float) -> bytes:
    """Pure-Python fallback producing gentle speech-cadence harmonic pulses."""
    n = max(int(SAMPLE_RATE * duration_ms / 1000), SAMPLE_RATE // 4)
    buf = bytearray()
    for i in range(n):
        t = i / SAMPLE_RATE
        env = 0.5 + 0.5 * math.sin(2 * math.pi * 3.8 * t)
        fade = min(1.0, i / 400.0, (n - 1 - i) / 400.0)
        val = 0.14 * env * fade * (
            0.7 * math.sin(2 * math.pi * pitch_hz * t)
            + 0.3 * math.sin(2 * math.pi * (pitch_hz * 1.45) * t)
        )
        buf.extend(struct.pack("<h", int(max(-1.0, min(1.0, val)) * 32767)))
    return bytes(buf)


def read_wav_resampled_16k_mono(path: Path) -> tuple[bytes, int]:
    with wave.open(str(path), "rb") as w:
        ch = w.getnchannels()
        sw = w.getsampwidth()
        sr = w.getframerate()
        raw = w.readframes(w.getnframes())

    if sw != 2:
        raise ValueError(f"Unsupported sample width {sw}")
    samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    if ch > 1:
        samples = samples[::ch]
    if sr != SAMPLE_RATE:
        ratio = sr / SAMPLE_RATE
        out_len = max(1, int(len(samples) / ratio))
        samples = [samples[min(len(samples) - 1, int(i * ratio))] for i in range(out_len)]
    out_bytes = struct.pack(f"<{len(samples)}h", *samples)
    dur_ms = int(len(samples) * 1000 / SAMPLE_RATE)
    return out_bytes, dur_ms


def batch_sapi_synthesize(tasks: list[tuple[str, str, int]]) -> bool:
    """Synthesize [(out_wav_path, text, rate)] in a single PowerShell System.Speech process."""
    if os.name != "nt" or not tasks:
        return False
    ps_script = Path(tempfile.mkdtemp(prefix="tp_sapi_")) / "tts.ps1"
    manifest = ps_script.parent / "manifest.json"
    manifest.write_text(
        json.dumps([{"out": o, "text": t, "rate": r} for o, t, r in tasks], ensure_ascii=False),
        encoding="utf-8",
    )
    ps_script.write_text(
        """param([string]$ManifestPath)
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'en*' }
$items = Get-Content -Raw -Encoding UTF8 $ManifestPath | ConvertFrom-Json
$i = 0
foreach ($it in $items) {
  if ($voices.Count -gt 0) {
    $v = $voices[$i % $voices.Count].VoiceInfo.Name
    $synth.SelectVoice($v)
  }
  $synth.Rate = [int]$it.rate
  $synth.SetOutputToWaveFile($it.out)
  $synth.Speak($it.text)
  $synth.SetOutputToNull()
  $i++
}
""",
        encoding="utf-8",
    )
    try:
        res = subprocess.run(
            ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(ps_script), str(manifest)],
            capture_output=True,
            text=True,
            timeout=120,
        )
        return res.returncode == 0
    except Exception:
        return False


def main() -> None:
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    exam_files = sorted(EXAMS_DIR.glob("*.json"))
    exams = [(f, json.loads(f.read_text(encoding="utf-8"))) for f in exam_files]

    # 1. Generate SVG images
    svg_count = 0
    for _, exam in exams:
        for p in exam["parts"]:
            for g in p["groups"]:
                img = g.get("imageFile")
                if not img:
                    continue
                name = Path(img).name
                dest = IMAGES_DIR / name
                content = SVG_SCENES.get(
                    name,
                    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><rect width="640" height="400" fill="#eef2ff"/><text x="320" y="205" text-anchor="middle" font-family="Arial" font-size="22" fill="#312e81">{name}</text></svg>',
                )
                dest.write_text(content, encoding="utf-8")
                svg_count += 1
    print(f"Generated {svg_count} SVG image assets in {IMAGES_DIR}")

    # 2. Collect all transcript lines for batch SAPI synthesis
    tmp_dir = Path(tempfile.mkdtemp(prefix="tp_audio_"))
    try:
        tasks = []
        line_map = []
        for exam_path, exam in exams:
            for p in exam["parts"]:
                for g in p["groups"]:
                    aud = g.get("audioFile")
                    tr = g.get("transcript") or []
                    if not aud or not tr:
                        continue
                    rate = 0 if g.get("accent") in ("US", "CA") else -1
                    for idx, line in enumerate(tr):
                        tmp_wav = tmp_dir / f"{exam['code']}_{g['key']}_{idx}.wav"
                        tasks.append((str(tmp_wav), line["text"], rate))
                        line_map.append((exam_path, g["key"], idx, tmp_wav, line["text"]))

        sapi_ok = batch_sapi_synthesize(tasks)
        print(f"SAPI TTS batch synthesis: {'SUCCESS' if sapi_ok else 'FALLBACK (pure-Python WAV)'} ({len(tasks)} lines)")

        # Index synthesized chunks
        chunk_lookup = {}
        for _, _, _, tmp_wav, text in line_map:
            if sapi_ok and tmp_wav.exists() and tmp_wav.stat().st_size > 100:
                pcm, dur_ms = read_wav_resampled_16k_mono(tmp_wav)
            else:
                dur_ms = max(1100, int(len(text.split()) * 360))
                pcm = synthesize_tone_line(dur_ms, 220.0 + (hash(text) % 90))
            chunk_lookup[str(tmp_wav)] = (pcm, dur_ms)

        # Assemble per-group WAVs and update transcript timestamps in JSON
        audio_count = 0
        for exam_path, exam in exams:
            for p in exam["parts"]:
                for g in p["groups"]:
                    aud = g.get("audioFile")
                    tr = g.get("transcript") or []
                    if not aud or not tr:
                        continue
                    frames: list[bytes] = []
                    cursor_ms = 0
                    for idx, line in enumerate(tr):
                        tmp_wav = tmp_dir / f"{exam['code']}_{g['key']}_{idx}.wav"
                        pcm, dur_ms = chunk_lookup[str(tmp_wav)]
                        line["startMs"] = cursor_ms
                        line["endMs"] = cursor_ms + dur_ms
                        frames.append(pcm)
                        cursor_ms += dur_ms
                        if idx < len(tr) - 1:
                            write_silence(frames, PAUSE_MS)
                            cursor_ms += PAUSE_MS

                    dest_wav = MEDIA_DIR / aud
                    dest_wav.parent.mkdir(parents=True, exist_ok=True)
                    with wave.open(str(dest_wav), "wb") as w:
                        w.setnchannels(1)
                        w.setsampwidth(2)
                        w.setframerate(SAMPLE_RATE)
                        w.writeframes(b"".join(frames))
                    audio_count += 1

            exam_path.write_text(json.dumps(exam, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Generated {audio_count} WAV audio files in {AUDIO_DIR} and synced timestamps.")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
