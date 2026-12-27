#!/usr/bin/env python3
"""Extrait la piste audio d'une video et la convertit en MP3."""
import argparse
import shutil
import sys
from pathlib import Path
import yt_dlp


def extraire_mp3(url: str, dossier: Path, qualite: str) -> Path:
    dossier.mkdir(parents=True, exist_ok=True)
    options = {
        "format": "bestaudio/best",
        "outtmpl": str(dossier / "%(title).150B [%(id)s].%(ext)s"),
        "noplaylist": True,
        "windowsfilenames": True,
        "postprocessors": [
            {"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": qualite},
            {"key": "FFmpegMetadata"},
        ],
    }
    with yt_dlp.YoutubeDL(options) as ydl:
        info = ydl.extract_info(url, download=True)
        return Path(ydl.prepare_filename(info)).with_suffix(".mp3")


def main() -> int:
    p = argparse.ArgumentParser(description="Extrait l'audio d'une video en MP3.")
    p.add_argument("url", help="adresse de la video")
    p.add_argument("-o", "--dossier", type=Path, default=Path("audio"))
    p.add_argument("-q", "--qualite", default="192", choices=["128", "192", "256", "320"])
    args = p.parse_args()

    if not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        print("ffmpeg et ffprobe sont introuvables : installe ffmpeg.", file=sys.stderr)
        return 1
    try:
        fichier = extraire_mp3(args.url, args.dossier, args.qualite)
    except yt_dlp.utils.DownloadError as e:
        print(f"Echec : {e}", file=sys.stderr)
        return 1
    print(f"MP3 enregistre : {fichier}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
