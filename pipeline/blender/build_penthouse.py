"""Build Penthouse PH 20 furnished plan (Grand salon, Sky spa, Dining gallery, Master suite)."""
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
    parser.add_argument("--output", default="pipeline/out/penthouse_PH20.blend")
    args = parser.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, -0.05))
    bpy.context.active_object.scale = (13.0, 17.8, 0.1)

    cameras = [
        ("grand-salon", (-0.55, -0.55, 1.62)),
        ("sky-spa", (0.65, -1.65, 1.62)),
        ("dining-gallery", (-4.6, 2.5, 1.62)),
        ("master-suite", (-1.85, -1.25, 1.62)),
    ]
    for room_id, eye in cameras:
        cam_data = bpy.data.cameras.new(f"Cam_{room_id}")
        cam_data.type = "PANO"
        cam_data.panorama_type = "EQUIRECTANGULAR"
        cam_obj = bpy.data.objects.new(f"Cam_{room_id}", cam_data)
        cam_obj.location = eye
        cam_obj.rotation_euler = (1.5708, 0.0, 0.0)
        scene.collection.objects.link(cam_obj)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_path.resolve()))
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
