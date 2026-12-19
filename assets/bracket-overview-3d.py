import bpy
import math
import os
from mathutils import Vector

ROOT = os.path.dirname(os.path.abspath(__file__))
OUTPUT = os.path.join(ROOT, "bracket-overview-3d.png")
WIDTH, HEIGHT = 1400, 900

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = WIDTH
scene.render.resolution_y = HEIGHT
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.filepath = OUTPUT
scene.render.film_transparent = False
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

world = bpy.data.worlds.new("Studio world")
scene.world = world
world.use_nodes = True
background = world.node_tree.nodes.get("Background")
background.inputs["Color"].default_value = (0.035, 0.055, 0.085, 1)
background.inputs["Strength"].default_value = 0.35


def material(name, color, metallic=0.0, roughness=0.45, emission=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    output = nodes.new("ShaderNodeOutputMaterial")
    if emission:
        shader = nodes.new("ShaderNodeEmission")
        shader.inputs["Color"].default_value = (*color, 1)
        shader.inputs["Strength"].default_value = 1.0
    else:
        shader = nodes.new("ShaderNodeBsdfPrincipled")
        shader.inputs["Base Color"].default_value = (*color, 1)
        shader.inputs["Metallic"].default_value = metallic
        shader.inputs["Roughness"].default_value = roughness
    mat.node_tree.links.new(shader.outputs[0], output.inputs["Surface"])
    return mat


ground_mat = material("Ground", (0.055, 0.075, 0.105), roughness=0.8)
bracket_mat = material("Original bracket", (0.56, 0.64, 0.72), metallic=0.25, roughness=0.32)
bracket_top_mat = material("Bracket inset", (0.72, 0.79, 0.84), metallic=0.15, roughness=0.38)
phone_mat = material("Phone case", (0.025, 0.035, 0.055), metallic=0.35, roughness=0.28)
screen_mat = material("Screen", (0.055, 0.12, 0.18), metallic=0.15, roughness=0.25)
tire_mat = material("Tire", (0.018, 0.025, 0.035), roughness=0.72)
rim_mat = material("Rim", (0.48, 0.58, 0.66), metallic=0.75, roughness=0.24)
rim_recess_mat = material("Rim recess", (0.055, 0.085, 0.12), metallic=0.35, roughness=0.5)
hub_mat = material("Hub", (0.20, 0.28, 0.35), metallic=0.7, roughness=0.3)
white_mat = material("White labels", (0.88, 0.94, 1.0), emission=True)
muted_mat = material("Muted labels", (0.48, 0.60, 0.72), emission=True)
orange_mat = material("Measurement orange", (1.0, 0.32, 0.055), emission=True)
blue_mat = material("Direction blue", (0.10, 0.55, 1.0), emission=True)


def cube(name, location, dimensions, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel:
        modifier = obj.modifiers.new("Soft edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
    return obj


def cylinder(name, location, radius, depth, mat, axis="Z", bevel=0.0, vertices=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.object
    obj.name = name
    if axis == "Y":
        obj.rotation_euler = (math.radians(90), 0, 0)
    elif axis == "X":
        obj.rotation_euler = (0, math.radians(90), 0)
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    if bevel:
        modifier = obj.modifiers.new("Rounded edges", "BEVEL")
        modifier.width = bevel
        modifier.segments = 3
    return obj


def torus(name, location, major_radius, minor_radius, mat, axis="Z"):
    rotation = (math.radians(90), 0, 0) if axis == "Y" else (0, 0, 0)
    bpy.ops.mesh.primitive_torus_add(
        major_segments=96,
        minor_segments=16,
        major_radius=major_radius,
        minor_radius=minor_radius,
        location=location,
        rotation=rotation,
    )
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def curve(name, points, mat, radius=0.02, cyclic=False):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 2
    data.bevel_depth = radius
    data.bevel_resolution = 3
    spline = data.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, coordinate in zip(spline.points, points):
        point.co = (*coordinate, 1)
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


# Ground and a perspective camera looking into the outer wheel face.
cube("Ground", (0, 0, -0.10), (200, 200, 0.12), ground_mat)
camera_data = bpy.data.cameras.new("Perspective camera")
camera = bpy.data.objects.new("Perspective camera", camera_data)
scene.collection.objects.link(camera)
camera.location = (10.0, -16.0, 10.0)
target = Vector((1.0, -0.45, 3.10))
camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
camera_data.type = "PERSP"
camera_data.lens = 45
camera_data.sensor_width = 36
camera_data.sensor_fit = "HORIZONTAL"
scene.camera = camera

# Upright wheel, with the rim face toward the camera.
cylinder("Tire", (0, 0, 3.5), 3.5, 1.8, tire_mat, axis="Y", bevel=0.18)
torus("Tire sidewall", (0, -0.91, 3.5), 2.85, 0.55, tire_mat, axis="Y")
cylinder("Rim recess", (0, -0.96, 3.5), 2.0, 0.16, rim_recess_mat, axis="Y", bevel=0.04)
torus("Rim lip", (0, -1.05, 3.5), 2.0, 0.07, rim_mat, axis="Y")
cylinder("Hub", (0, -1.10, 3.5), 0.48, 0.18, hub_mat, axis="Y", bevel=0.03)
for index in range(5):
    angle = math.radians(index * 72 + 18)
    lug_x = 0.58 * math.cos(angle)
    lug_z = 3.5 + 0.58 * math.sin(angle)
    rim_x = 1.82 * math.cos(angle)
    rim_z = 3.5 + 1.82 * math.sin(angle)
    cylinder("Lug %d" % index, (lug_x, -1.16, lug_z), 0.075, 0.10, hub_mat, axis="Y", vertices=32)
    curve(
        "Spoke %d" % index,
        [(0.42 * math.cos(angle), -1.15, 3.5 + 0.42 * math.sin(angle)),
         (rim_x, -1.15, rim_z)],
        rim_mat,
        radius=0.075,
    )

# Original bracket geometry in millimetres, mapped into the render scene.
SCALE = 0.01
BRACKET_Y = -1.75
BRACKET_Z = 5.24


def bracket_point(x, y, z):
    return (x * SCALE, BRACKET_Y + y * SCALE, BRACKET_Z + z * SCALE)


def bracket_cube(name, location, dimensions, mat, bevel=0.0):
    return cube(name, bracket_point(*location), tuple(value * SCALE for value in dimensions), mat, bevel)


def bracket_prism(name, points, z_min, z_max, mat):
    count = len(points)
    vertices = [bracket_point(x, y, z_min) for x, y in points] + [bracket_point(x, y, z_max) for x, y in points]
    faces = [tuple(range(count - 1, -1, -1)), tuple(range(count, count * 2))]
    for index in range(count):
        next_index = (index + 1) % count
        faces.append((index, next_index, next_index + count, index + count))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def arm_points(x_center):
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


bracket_cube("Bracket tray", (0, 0, 3), (210, 184, 6), bracket_mat, bevel=0.04)
bracket_cube("Phone case", (-5, 0, 13), (190, 105, 14), phone_mat, bevel=0.08)
bracket_cube("Phone", (-5, 0, 25), (172, 90, 10), phone_mat, bevel=0.06)
bracket_cube("Phone screen", (-5, 0, 31.25), (148, 68, 2.5), screen_mat, bevel=0.04)
bracket_cube("Front end stop", (86, 0, 19), (6, 120, 26), bracket_mat, bevel=0.025)
bracket_cube("Side rail", (0, 55, 11), (150, 6, 10), bracket_mat, bevel=0.02)
bracket_cube("Phone wedge", (-5, -53, 15), (125, 22, 18), orange_mat, bevel=0.03)
cylinder("Camera lens", bracket_point(-65, 23, 33), 0.065, 0.035, hub_mat, vertices=48)
screen_text = bpy.data.curves.new("Phone screen lettering", "FONT")
screen_text.body = "PLACEHOLDER\nPHONE"
screen_text.align_x = "CENTER"
screen_text.align_y = "CENTER"
screen_text.size = 0.11
screen_text.space_line = 1.1
screen_text_obj = bpy.data.objects.new("Phone screen lettering", screen_text)
scene.collection.objects.link(screen_text_obj)
screen_text_obj.location = bracket_point(-5, 0, 34)
screen_text_obj.data.materials.append(white_mat)

# Flat, chamfered pins share the tray's print plane; there is no lower jaw.
for x in (-98, 98):
    bracket_prism("Flat alignment pin", arm_points(x), 0, 6, bracket_mat)
    bracket_cube("Rim contact pad", (x, 70, 3), (16, 18, 6), orange_mat, bevel=0.01)

# FRONT arrow on the outer edge of the tray.
curve("Front direction", [bracket_point(-70, -96, 7), bracket_point(65, -96, 7)], blue_mat, radius=0.025)
bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.09, radius2=0, depth=0.20, location=bracket_point(76, -96, 7), rotation=(0, math.radians(90), 0))
front_tip = bpy.context.object
front_tip.name = "Front arrow tip"
front_tip.data.materials.append(blue_mat)

# Toe yaw indication on the wheel face.
arc_points = []
for step in range(33):
    angle = math.radians(-55 + step * 2.4)
    arc_points.append((2.55 * math.cos(angle), -1.60, 3.5 + 2.55 * math.sin(angle)))
curve("Toe yaw arrow", arc_points, orange_mat, radius=0.035)

# Upright-phone inset for the camber configuration.
upright = cube("Upright bracket inset", (4.60, -1.65, 0.95), (0.75, 0.10, 1.55), bracket_mat, bevel=0.06)
upright.rotation_euler[1] = math.radians(14)
upright_phone = cube("Upright phone inset", (4.60, -1.78, 0.95), (0.48, 0.14, 1.30), phone_mat, bevel=0.07)
upright_phone.rotation_euler[1] = math.radians(14)
upright_screen = cube("Upright phone screen", (4.60, -1.87, 0.95), (0.36, 0.025, 1.02), screen_mat, bevel=0.04)
upright_screen.rotation_euler[1] = math.radians(14)
for z in (0.15, 0.35, 0.55, 0.75, 0.95, 1.15, 1.35, 1.55, 1.75):
    curve("Vertical guide", [(4.60, -1.78, z), (4.60, -1.78, z + 0.10)], muted_mat, radius=0.012)

# Camera-facing labels remain legible over the 3D scene.
bpy.context.view_layer.update()


def camera_position(pixel_x, pixel_y, depth=10.0):
    view_width = depth * camera_data.sensor_width / camera_data.lens
    view_height = view_width * HEIGHT / WIDTH
    x = (pixel_x / WIDTH - 0.5) * view_width
    y = (0.5 - pixel_y / HEIGHT) * view_height
    return camera.matrix_world @ Vector((x, y, -depth))


def label(text, pixel_x, pixel_y, size_px=24, mat=white_mat, align="LEFT"):
    data = bpy.data.curves.new("Label " + text, "FONT")
    data.body = text
    data.align_x = align
    data.align_y = "CENTER"
    depth = 10.0
    view_height = depth * camera_data.sensor_width / camera_data.lens * HEIGHT / WIDTH
    data.size = size_px / HEIGHT * view_height
    data.extrude = 0.001
    obj = bpy.data.objects.new("Label " + text, data)
    scene.collection.objects.link(obj)
    obj.location = camera_position(pixel_x, pixel_y)
    obj.rotation_euler = camera.rotation_euler
    obj.show_in_front = True
    obj.data.materials.append(mat)
    return obj


label("3D MEASUREMENT SETUP", 58, 52, 34, white_mat)
label("Original flat-pin bracket; perspective illustration", 60, 91, 20, muted_mat)
label("1  BRACKET + PLACEHOLDER PHONE", 82, 158, 23, white_mat)
label("2  WHEEL / RIM CONTACT", 790, 158, 23, white_mat)
label("FRONT / car direction", 330, 199, 19, blue_mat, "CENTER")
label("TOE", 1090, 145, 28, orange_mat, "CENTER")
label("flat on rim; relative yaw", 1090, 179, 18, orange_mat, "CENTER")
label("CAMBER", 1120, 600, 27, orange_mat, "CENTER")
label("upright at side; gravity tilt", 1120, 634, 18, orange_mat, "CENTER")
label("Toe: flat pins bear on the metal rim lip; no supports intended", 60, 820, 21, white_mat)
label("Camber: stand the bracket upright at the wheel side", 60, 854, 19, muted_mat)

# Soft studio lighting.
def area_light(name, location, energy, size, color):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.shape = "DISK"
    data.size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (Vector((0, 0, 2.5)) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


area_light("Key", (-3.5, -4.5, 9.0), 1700, 5.0, (0.82, 0.90, 1.0))
area_light("Fill", (5.0, -1.0, 6.5), 1200, 4.0, (0.55, 0.72, 1.0))
area_light("Rim", (1.0, 5.0, 7.0), 1900, 3.5, (1.0, 0.55, 0.30))

bpy.ops.render.render(write_still=True)
print("Rendered", OUTPUT)
