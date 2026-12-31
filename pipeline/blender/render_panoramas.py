"""Resumable Cycles batch renderer for 56 equirectangular room panoramas (14 views x 4 hours)."""
import sys
import argparse
from pathlib import Path

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender.")
    sys.exit(1)

TIME_PRESETS = ["15-30", "17-40", "19-45", "21-40"]


def render_single(room_id: str, tower: str, time_slug: str, res_w: int, res_h: int, samples: int, out_dir: Path, resume: bool):
    target_file = out_dir / f"{tower}-{room_id}-{time_slug}.avif"
    if resume and target_file.exists():
        print(f"SKIP existing {target_file}")
        return
    cam = bpy.data.objects.get(f"Cam_{room_id}")
    if not cam:
        print(f"WARN: Missing camera Cam_{room_id}")
        return
    scene = bpy.context.scene
    scene.camera = cam
    scene.render.resolution_x = res_w
    scene.render.resolution_y = res_h
    scene.cycles.samples = samples
    scene.render.film_transparent = True  # preserve transparent glass for exterior window plates
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(out_dir / f"{tower}-{room_id}-{time_slug}.png")
    bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--room")
    parser.add_argument("--tower", default="B")
    parser.add_argument("--time", default="19-45")
    parser.add_argument("--res", default="4096x2048")
    parser.add_argument("--preview-res", default="1024x512")
    parser.add_argument("--samples", type=int, default=256)
    parser.add_argument("--batch-all", action="store_true")
    parser.add_argument("--resume", action="store_true")
    parser.add_argument("--out", default="public/assets/panoramas")
    args = parser.parse_args(argv)

    w, h = [int(v) for v in args.res.lower().split("x")]
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    if args.batch_all:
        plan_files = [
            ("B", "pipeline/out/residence_B.blend", ["living", "master", "kitchen", "guest", "bath"]),
            ("A", "pipeline/out/residence_A.blend", ["living", "master", "kitchen", "guest", "bath"]),
            ("B", "pipeline/out/penthouse_PH20.blend", ["grand-salon", "sky-spa", "dining-gallery", "master-suite"]),
        ]
        for tower, blend, rooms in plan_files:
            if not Path(blend).exists():
                print(f"SKIP missing blend {blend}")
                continue
            bpy.ops.wm.open_mainfile(filepath=blend)
            for room in rooms:
                for ts in TIME_PRESETS:
                    render_single(room, tower, ts, w, h, args.samples, out_dir, args.resume)
    elif args.room:
        render_single(args.room, args.tower, args.time, w, h, args.samples, out_dir, args.resume)


if __name__ == "__main__":
    main()
