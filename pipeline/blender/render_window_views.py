"""Render matched exterior equirectangular plates per tower and floor height for window backing."""
import sys
import argparse
from pathlib import Path

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender.")
    sys.exit(1)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--heights", default="24,51,80")
    parser.add_argument("--out", default="public/assets/window-views")
    args = parser.parse_args(argv)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.resolution_x = 4096
    scene.render.resolution_y = 2048

    cam_data = bpy.data.cameras.new("Cam_WindowPlate")
    cam_data.type = "PANO"
    cam_data.panorama_type = "EQUIRECTANGULAR"
    cam_obj = bpy.data.objects.new("Cam_WindowPlate", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    for h_str in args.heights.split(","):
        hz = float(h_str.strip())
        for tower, cx in [("A", -8.9), ("B", 8.9)]:
            cam_obj.location = (cx, 0.0, hz)
            cam_obj.rotation_euler = (1.5707963, 0.0, 0.0)
            scene.render.filepath = str(out_dir / f"view-{tower}-{int(hz)}m.png")
            bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
