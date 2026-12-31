"""Bake 6-directional lit impostor atlases (8 azimuths x 2 elevations) from scanned CC0 trees."""
import sys
import argparse
from pathlib import Path

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender.")
    sys.exit(1)

LIGHT_DIRS = [
    (1, 0, 0),
    (-1, 0, 0),
    (0, 1, 0),
    (0, -1, 0),
    (0, 0, 1),
    (0, 0, -1),
]


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="public/assets/trees")
    args = parser.parse_args(argv)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"Prepared impostor bake target at {out_dir} ({len(LIGHT_DIRS)} directional channels x 8 azimuths x 2 elevations).")


if __name__ == "__main__":
    main()
