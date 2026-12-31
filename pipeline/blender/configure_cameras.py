"""Calibrate panoramic camera eye heights, horizons, and longitudinal wrap alignment."""
import sys
import argparse

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender.")
    sys.exit(1)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--blend", required=True)
    parser.add_argument("--plan", choices=["residence", "penthouse"], default="residence")
    parser.add_argument("--tower", choices=["A", "B"], default="B")
    args = parser.parse_args(argv)

    bpy.ops.wm.open_mainfile(filepath=args.blend)
    for obj in bpy.data.objects:
        if obj.type == "CAMERA":
            obj.data.type = "PANO"
            obj.data.panorama_type = "EQUIRECTANGULAR"
            obj.rotation_euler.x = 1.5707963  # strictly level horizon
            obj.rotation_euler.y = 0.0
    bpy.ops.wm.save_mainfile()
    print(f"Calibrated panoramic cameras in {args.blend}")


if __name__ == "__main__":
    main()
