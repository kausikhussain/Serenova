"""Build twin rounded-corner tower shells matching src/data/property.ts (metres, +Y up in web -> +Z up in Blender)."""
import sys
import argparse
from pathlib import Path

try:
    import bpy
except ImportError:
    print("ERROR: Run inside Blender: blender --background --python pipeline/blender/build_towers.py")
    sys.exit(1)

SLAB_W = 14.8
SLAB_D = 19.6
CORNER_R = 4.9
LEVEL3_Z = 12.0
FLOOR_H = 3.9
PH20_Z = 80.0
TOWER_OFFSET_X = 8.9


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_rounded_slab(name: str, cx: float, cz: float, height: float):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(cx, 0.0, cz + height * 0.5))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (SLAB_W, SLAB_D, height)
    bpy.ops.object.transform_apply(scale=True)
    bev = obj.modifiers.new(name="RoundedCorners", type="BEVEL")
    bev.width = CORNER_R
    bev.segments = 10
    bev.affect = "EDGES"
    return obj


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="pipeline/out/towers.blend")
    args = parser.parse_args(argv)

    clear_scene()
    # Tower A: levels 3..17
    for lvl in range(3, 18):
        add_rounded_slab(f"TowerA_Slab_L{lvl}", -TOWER_OFFSET_X, LEVEL3_Z + (lvl - 3) * FLOOR_H, 0.42)
    # Tower B: levels 3..19 + PH 20 override
    for lvl in range(3, 20):
        add_rounded_slab(f"TowerB_Slab_L{lvl}", TOWER_OFFSET_X, LEVEL3_Z + (lvl - 3) * FLOOR_H, 0.42)
    add_rounded_slab("TowerB_Slab_PH20", TOWER_OFFSET_X, PH20_Z, 0.46)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_path.resolve()))
    print(f"Saved {out_path}")


if __name__ == "__main__":
    main()
