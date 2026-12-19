"""Build an original flat-pin bracket for support-free FDM printing.

Run with Blender:
  blender -b --python make_bracket.py

Dimensions are millimetres. The tray back is the print bed; all pin arms are
in the tray plane and the phone rails are vertical prisms.
"""

import bpy
import bmesh
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUTPUT_STL = os.path.join(HERE, "bracket-support-free.stl")
OUTPUT_METADATA = os.path.join(HERE, "bracket-support-free.json")

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)


def cube(name, location, dimensions):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return obj


def prism(name, points, z_min, z_max):
    count = len(points)
    vertices = [(x, y, z_min) for x, y in points] + [(x, y, z_max) for x, y in points]
    faces = [tuple(range(count - 1, -1, -1)), tuple(range(count, count * 2))]
    for index in range(count):
        next_index = (index + 1) % count
        faces.append((index, next_index, next_index + count, index + count))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def arm_points(x_center):
    # The 6 mm tip taper is 45 degrees in plan and has no downward overhang.
    return [
        (x_center - 5, -116),
        (x_center - 2, -124),
        (x_center + 2, -124),
        (x_center + 5, -116),
        (x_center + 5, 116),
        (x_center + 2, 124),
        (x_center - 2, 124),
        (x_center - 5, 116),
    ]


parts = [
    cube("Tray", (0, 0, 3), (210, 184, 6)),
    prism("Left flat pin", arm_points(-98), 0, 6),
    prism("Right flat pin", arm_points(98), 0, 6),
    # Slight overlap with the tray makes the union robust; exposed walls are vertical.
    cube("Front end stop", (86, 0, 18.95), (6, 120, 26.1)),
    cube("Side rail", (0, 55, 10.95), (150, 6, 10.1)),
]

# Bake each part's transform before the union so the exported mesh uses the
# same millimetre coordinates as the print-bed orientation.
for part in parts:
    bpy.ops.object.select_all(action="DESELECT")
    part.select_set(True)
    bpy.context.view_layer.objects.active = part
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

bracket = parts[0]
for part in parts[1:]:
    bpy.context.view_layer.objects.active = bracket
    modifier = bracket.modifiers.new("Union " + part.name, "BOOLEAN")
    modifier.operation = "UNION"
    modifier.solver = "MANIFOLD"
    modifier.object = part
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.data.objects.remove(part, do_unlink=True)

bracket.name = "Support-free flat-pin bracket"
bm = bmesh.new()
bm.from_mesh(bracket.data)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
bm.normal_update()

non_manifold_edges = sum(1 for edge in bm.edges if not edge.is_manifold)
boundary_edges = sum(1 for edge in bm.edges if edge.is_boundary)
# A face on the bed is allowed. Above the bed, flag downward faces steeper
# than 45 degrees from vertical as possible support-requiring overhangs.
overhang_faces = []
for face in bm.faces:
    center = face.calc_center_median()
    if face.normal.z < -0.7071 and center.z > 0.05:
        overhang_faces.append({
            "center": [round(value, 3) for value in center],
            "normal_z": round(face.normal.z, 4),
        })

vertices = [vertex.co for vertex in bm.verts]
minimum = [round(min(vertex[axis] for vertex in vertices), 3) for axis in range(3)]
maximum = [round(max(vertex[axis] for vertex in vertices), 3) for axis in range(3)]
mesh_stats = {
    "vertices": len(bm.verts),
    "faces": len(bm.faces),
    "non_manifold_edges": non_manifold_edges,
    "boundary_edges": boundary_edges,
    "bounds_min_mm": minimum,
    "bounds_max_mm": maximum,
    "downward_overhang_faces_above_bed": overhang_faces,
}
bm.free()

bpy.ops.object.select_all(action="DESELECT")
bracket.select_set(True)
bpy.context.view_layer.objects.active = bracket
bpy.ops.wm.stl_export(filepath=OUTPUT_STL)

metadata = {
    "design": "Original flat-pin bracket concept",
    "units": "mm",
    "print_orientation": "Tray back on bed, +Z up",
    "pin_design": "Single flat arms with 45-degree chamfered tips; no lower jaw or closed hook",
    "support_intent": "No supports; vertical rails and coplanar pin arms",
    "mesh": mesh_stats,
    "validation_note": "Geometric check only. Run a slicer and physical print/fit test before use.",
}
with open(OUTPUT_METADATA, "w", encoding="utf-8") as handle:
    json.dump(metadata, handle, indent=2)

print("Wrote", OUTPUT_STL)
print(json.dumps(mesh_stats, indent=2))
