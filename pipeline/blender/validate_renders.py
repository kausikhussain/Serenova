"""Validate offline panorama batch outputs against the 56-render matrix (14 views x 4 hours)."""
import argparse
import json
from pathlib import Path

MATRIX_B = ["living", "master", "kitchen", "guest", "bath"]
MATRIX_A = ["living", "master", "kitchen", "guest", "bath"]
MATRIX_PH = ["grand-salon", "sky-spa", "dining-gallery", "master-suite"]
HOURS = ["15-30", "17-40", "19-45", "21-40"]
EXTENSIONS = [".avif", ".webp", ".png", ".ktx2"]


def build_expected_keys():
    entries = []
    for room in MATRIX_B:
        for h in HOURS:
            entries.append(("B", room, h))
    for room in MATRIX_A:
        for h in HOURS:
            entries.append(("A", room, h))
    for room in MATRIX_PH:
        for h in HOURS:
            entries.append(("PH20", room, h))
    return entries


def validate_directory(out_dir: Path, manifest_path: Path):
    expected = build_expected_keys()
    manifest = {"totalExpected": len(expected), "completed": 0, "missing": 0, "entries": []}

    for tower, room, hour in expected:
        stem = f"{tower}-{room}-{hour}"
        found = None
        for ext in EXTENSIONS:
            cand = out_dir / f"{stem}{ext}"
            if cand.exists() and cand.stat().st_size > 1024:
                found = cand
                break
        status = "complete" if found else "pending"
        if found:
            manifest["completed"] += 1
        else:
            manifest["missing"] += 1
        manifest["entries"].append(
            {
                "id": stem,
                "tower": tower,
                "roomId": room,
                "timePreset": hour,
                "targetResolution": "4096x2048",
                "outputPath": str(found) if found else str(out_dir / f"{stem}.avif"),
                "fileSizeBytes": found.stat().st_size if found else 0,
                "status": status,
            }
        )

    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", default="public/assets/panoramas")
    parser.add_argument("--manifest", default="pipeline/blender/render_manifest.json")
    parser.add_argument("--strict", action="store_true", help="Exit 1 if any of the 56 panoramas are pending.")
    args = parser.parse_args()

    manifest = validate_directory(Path(args.dir), Path(args.manifest))
    print(
        f"Panorama manifest written to {args.manifest}: "
        f"{manifest['completed']}/{manifest['totalExpected']} complete, {manifest['missing']} pending."
    )
    if args.strict and manifest["missing"] > 0:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
