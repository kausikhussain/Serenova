"""Build standard furnished residence plan (Tower B or mirrored Tower A) in Blender Cycles."""
import sys
import argparse
from pathlib import Path

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender.")
    sys.exit(1)

ROOM_SPECS = [
    ("living", (-0.85, -0.35, 1.55), (2.35, 3.85, 1.40)),
    ("master", (-0.75, -3.25, 1.55), (3.20, -5.45, 1.42)),
    ("kitchen", (-2.85, -0.15, 1.55), (-1.45, 5.20, 1.38)),
    ("guest", (-1.60, -0.90, 1.55), (-4.45, -4.20, 1.38)),
    ("bath", (-0.70, -2.30, 1.55), (-0.55, -6.60, 1.25)),
]


def add_box(name, loc, dim, color=(0.8, 0.76, 0.7, 1.0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = dim
    mat = bpy.data.materials.new(name=f"Mat_{name}")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = color
    obj.data.materials.append(mat)
    return obj


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--tower", choices=["A", "B"], default="B")
    parser.add_argument("--output", default="pipeline/out/residence_B.blend")
    args = parser.parse_args(argv)

    mirror = -1.0 if args.tower == "A" else 1.0
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"

    # Floor plate & ceiling matching src/data/property.ts
    add_box("Floor_Travertine", (0, 0, -0.05), (13.0, 17.8, 0.1), (0.85, 0.80, 0.72, 1.0))
    add_box("Ceiling", (0, 0, 3.50), (13.0, 17.8, 0.1), (0.94, 0.91, 0.86, 1.0))
    add_box("LiftCore", (-4.4 * mirror, 5.2, 1.55), (3.9, 4.1, 3.1), (0.11, 0.09, 0.08, 1.0))
    add_box("KitchenIsland_GreenOnyx", (-1.4 * mirror, 4.9, 0.48), (3.45, 1.18, 0.96), (0.08, 0.34, 0.24, 1.0))
    add_box("MasterOnyxWall", (2.8 * mirror, -1.4, 1.68), (3.4, 0.15, 2.8), (0.95, 0.68, 0.24, 1.0))

    # Equirectangular cameras
    for room_id, eye, _ in ROOM_SPECS:
        cam_data = bpy.data.cameras.new(f"Cam_{room_id}")
        cam_data.type = "PANO"
        cam_data.panorama_type = "EQUIRECTANGULAR"
        cam_obj = bpy.data.objects.new(f"Cam_{room_id}", cam_data)
        cam_obj.location = (eye[0] * mirror, eye[1], eye[2])
        cam_obj.rotation_euler = (1.5708, 0.0, 0.0)
        scene.collection.objects.link(cam_obj)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_path.resolve()))
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
