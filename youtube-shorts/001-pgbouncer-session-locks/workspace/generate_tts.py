"""Generate narration from narration-manifest.json, normalize it, and print Whisper timestamps.

Usage: .venv/bin/python generate_tts.py [--skip-tts]
Writes audio/<clip>.wav, audio/narration_full.wav and public/narration_full.wav.
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parent
AUDIO = ROOT / "audio"
PUBLIC = ROOT / "public"


def generate(manifest):
    import soundfile as sf
    import torch
    from qwen_tts import Qwen3TTSModel

    device = "cuda:0" if torch.cuda.is_available() else "cpu"
    model = Qwen3TTSModel.from_pretrained(
        manifest["model"],
        device_map=device,
        dtype=torch.bfloat16 if device != "cpu" else torch.float32,
        attn_implementation="sdpa",
    )
    for clip in manifest["clips"]:
        wavs, sr = model.generate_custom_voice(
            text=clip["text"],
            language=manifest["language"],
            speaker=manifest["speaker"],
            instruct=manifest["instruction"],
        )
        sf.write(AUDIO / clip["file"], wavs[0], sr)
        print(f"wrote {clip['file']}")


def normalize(manifest):
    # One clip today; if E2E generation fails and we split, join the clips here first.
    raw = AUDIO / manifest["clips"][0]["file"]
    out = AUDIO / "narration_full.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw),
         "-af", "loudnorm=I=-14:LRA=11:TP=-1.5,apad=pad_dur=1.5", "-ar", "44100", str(out)],
        check=True,
    )
    PUBLIC.mkdir(exist_ok=True)
    (PUBLIC / "narration_full.wav").write_bytes(out.read_bytes())
    return out


def transcribe(path):
    import whisper

    cached = sorted(p.stem for p in (Path.home() / ".cache/whisper").glob("*.pt"))
    name = next((m for m in ("base.en", "small.en", "tiny.en", "base") if m in cached), "base.en")
    result = whisper.load_model(name).transcribe(str(path), word_timestamps=False)
    for seg in result["segments"]:
        print(f"{seg['start']:7.2f}s  f{round(seg['start'] * 30):5d}  {seg['text'].strip()}")


if __name__ == "__main__":
    manifest = json.loads((ROOT / "narration-manifest.json").read_text())
    AUDIO.mkdir(exist_ok=True)
    if "--skip-tts" not in sys.argv:
        generate(manifest)
    transcribe(normalize(manifest))
