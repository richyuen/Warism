"""
The battle diorama's models (ADR-1265, ADR-1266): the land, what grows and stands on it, and the countryballs,
made in Blender by this script and exported as GLB, one file a piece, beside the page that loads them
(`src/app/diorama/models/`).

    blender --background --factory-startup --python tools/diorama/build_assets.py -- [--out DIR] [--only NAME ...]

(`npm run diorama:assets` runs it with the Blender on the PATH, or the one `BLENDER` names.)

Everything is built from code: bmesh primitives and arrays of numbers, no file read, no texture. What the page
needs to know of a piece (a ball's radius, its clips, a tree's height) is written to `manifest.json`. A map's
ground is written twice from the same figures: the mesh the page draws (`land-<name>.glb`) and the account of
it the battle is fought on (`land-<name>.json`: its heights, its kinds, what stands in the way), and the
second is checked against the first as it is written.

Conventions, as the page reads them (`src/app/diorama/assets.ts`):
  - Blender's units are the page's, and a model's origin is the middle of its base, the ground at z = 0.
    Blender's X is the page's x (east), its Y the page's -z (north), its Z the page's y (up): glTF is Y up.
    A ball faces -Y here, which is +Z in the GLB.
  - Materials are flat colours, named. `Outline` is a shell: the mesh again, pushed out along its normals
    and turned inside out, so that only its far side is drawn, as a dark line round the part. `Flag` is
    the ball's skin: white here, the nation's flag in the page, laid flat across the ball's front (its UVs).
    Only the balls and the flagpole have a line round them: the country is drawn without.
  - A vertex colour is no colour. The land's are four weights of what is painted on the ground (bare earth,
    crop, woodland floor, wet), which the page's shader mixes the ground's colours by; a crown's and a
    cloud's are a shade, dark under and light on top.
  - A ball's motion is baked a key a frame into one action a clip (a slot an object), which the exporter
    writes as one glTF animation: Idle, March, Fire, Hit, Die, Cheer. The clips move `Rig` (the whole
    piece), `Ball` (the ball on its base) and the props. The page turns `Body` (the flag to the camera),
    `Head` and `Face` (the eyes to the camera, a glance to where it goes) and `Turret` (a tank's gun to its
    target), and shows or hides the brows of an angry ball, the crossed eyes of a dead one and its plasters.
"""
import base64
import json
import math
import os
import random
import struct
import sys
import zlib

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.normpath(os.path.join(HERE, "..", "..", "src", "app", "diorama", "models"))

# ---------------------------------------------------------------------------------------------------
# Colours (sRGB hex, as the page shows them)
# ---------------------------------------------------------------------------------------------------

PALETTE = {
    # The balls and their props: the game's own (`src/render/units/ballShader.ts`: OUTLINE_RGB, HELMET_RGB,
    # TREAD_RGB, STEEL_RGB, PLASTER_RGB).
    "Outline": "#1a1a1c",
    "Flag": "#ffffff",
    "Eye": "#ffffff",
    "Helmet": "#5c6645",
    "HelmetBand": "#4a5338",
    "Tread": "#424547",
    "Steel": "#6b7073",
    "SteelDark": "#4a4e52",
    "Hull": "#6f7a52",
    "Wood": "#9a6a3c",
    "WoodDark": "#6f4a2a",
    "Plaster": "#f0dbb3",
    # The land: white, for the page's shader to colour by what is painted on it.
    "Land": "#ffffff",
    # What stands on it.
    "Rock": "#8f8a83",
    "RockDark": "#6f6b66",
    "Stone": "#a8a39a",
    "StoneDark": "#7d7870",
    "Paving": "#a39c8f",
    "Wall": "#eadfc6",
    "WallWarm": "#dcc39a",
    "Roof": "#b5533b",
    "RoofDark": "#8c4636",
    "RoofSlate": "#5a6873",
    "Thatch": "#b39a5c",
    "Timber": "#5d4630",
    "Window": "#3b3530",
    "Hay": "#d9b85a",
    "Canvas": "#efe7d3",
    # What grows on it. A blade and a petal are white: the page colours each by where it grows.
    "Bark": "#6b4e36",
    "BarkDark": "#4f3b2b",
    "BarkPale": "#d9d4c6",
    "Leaf": "#4f8f3a",
    "LeafPale": "#86b34d",
    "LeafBush": "#5b8f3f",
    "Needle": "#2f6b47",
    "NeedleDark": "#275a3d",
    "Blade": "#ffffff",
    "Petal": "#ffffff",
    # The props.
    "Pole": "#efe9dc",
    "Brass": "#d0ad4f",
    "Cloth": "#ffffff",
    "Cloud": "#ffffff",
}

# Seen from both sides.
TWO_SIDED = {"Cloth"}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_linear(h):
    h = h.lstrip("#")
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def material(name):
    """The flat material of that name, made on first use."""
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    r, g, b = hex_to_linear(PALETTE[name])
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Metallic"].default_value = 0.0
    # Single-sided in the GLB: a shell is seen from inside only.
    m.use_backface_culling = name not in TWO_SIDED
    return m


# ---------------------------------------------------------------------------------------------------
# Meshes
# ---------------------------------------------------------------------------------------------------

def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def S(x=1.0, y=None, z=None):
    y = x if y is None else y
    z = x if z is None else z
    return Matrix.Diagonal((x, y, z, 1.0))


def R(deg, axis):
    return Matrix.Rotation(math.radians(deg), 4, axis)


class Part:
    """One mesh under construction: primitives by material, each with its outline shell if asked."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.slots = []

    def slot(self, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        return self.slots.index(mat)

    def _take(self, tmp, mat, outline=0.0, bevel=0.0, segments=2, uv=None, edges=None, warp=None, flat=False):
        """Warps, bevels, colours and shells a primitive built alone in `tmp`, and adds it to the part."""
        if warp is not None:
            for v in tmp.verts:
                v.co = warp(v.co)
        if bevel > 0:
            geom = [e for e in tmp.edges if edges(e)] if edges else tmp.edges[:]
            bmesh.ops.bevel(tmp, geom=geom, offset=bevel, offset_type="OFFSET", segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
        idx = self.slot(mat)
        for f in tmp.faces:
            f.material_index = idx
            f.smooth = not flat
        if uv is not None:
            layer = tmp.loops.layers.uv.new("UVMap")
            for f in tmp.faces:
                for loop in f.loops:
                    loop[layer].uv = uv(loop.vert.co)
        if outline > 0:
            shell = self.slot("Outline")
            made = bmesh.ops.duplicate(tmp, geom=tmp.faces[:])["geom"]
            faces = [g for g in made if isinstance(g, bmesh.types.BMFace)]
            verts = {v for f in faces for v in f.verts}
            tmp.normal_update()
            # Even at a corner: further along the normal where the faces about a vertex turn away from it.
            for v in verts:
                v.co += v.normal * outline * min(v.calc_shell_factor(), 2.2)
            bmesh.ops.reverse_faces(tmp, faces=faces)
            for f in faces:
                f.material_index = shell
                f.smooth = True
        me = bpy.data.meshes.new("tmp")
        tmp.to_mesh(me)
        tmp.free()
        self.bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    def sphere(self, mat, m, outline=0.0, segs=20, rings=10, **kw):
        """A unit sphere (radius 1) through the matrix `m`."""
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=segs, v_segments=rings, radius=1.0, matrix=m, calc_uvs=False)
        self._take(tmp, mat, outline, **kw)

    def box(self, mat, m, outline=0.0, bevel=0.0, segments=2, **kw):
        """A cube of side 1 about the origin through `m`."""
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=m, calc_uvs=False)
        self._take(tmp, mat, outline, bevel, segments, **kw)

    def cyl(self, mat, m, outline=0.0, segs=16, top=1.0, bevel=0.0, segments=2, **kw):
        """
        A cylinder of radius 1 and height 1 along Z about the origin through `m`; `top` is its upper radius
        (0: a cone). A bevel rounds its rims only.
        """
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=segs, radius1=1.0, radius2=top, depth=1.0, matrix=m, calc_uvs=False)
        rims = (lambda e: any(len(f.verts) > 4 for f in e.link_faces)) if segs > 4 else None
        self._take(tmp, mat, outline, bevel, segments, edges=rims, **kw)

    def ico(self, mat, m, outline=0.0, subdivisions=2, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_icosphere(tmp, subdivisions=subdivisions, radius=1.0, matrix=m, calc_uvs=False)
        self._take(tmp, mat, outline, **kw)

    def grid(self, mat, m, x_segments, y_segments, **kw):
        """A flat sheet of side 1 in XY about the origin through `m`."""
        tmp = bmesh.new()
        bmesh.ops.create_grid(tmp, x_segments=x_segments, y_segments=y_segments, size=0.5, matrix=m, calc_uvs=False)
        self._take(tmp, mat, 0.0, **kw)

    def prism(self, mat, m, **kw):
        """
        A roof: a prism of side 1 through `m`, its ridge along X at z = 1 over the middle of a base 1 by 1 at
        z = 0.
        """
        tmp = bmesh.new()
        v = [tmp.verts.new(co) for co in ((-0.5, -0.5, 0.0), (0.5, -0.5, 0.0), (0.5, 0.5, 0.0), (-0.5, 0.5, 0.0), (-0.5, 0.0, 1.0), (0.5, 0.0, 1.0))]
        for face in ((0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (3, 2, 1, 0)):
            tmp.faces.new([v[k] for k in face])
        bmesh.ops.transform(tmp, matrix=m, verts=v)
        self._take(tmp, mat, flat=True, **kw)

    def build(self, parent=None, at=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0), sharp=38.0, normals=None, tint=None):
        """
        The part as an object: smooth but at edges sharper than `sharp` degrees. `normals`: of a vertex's
        place and its normal, the normal it is lit by; `tint`: of its place, its vertex colour.
        """
        bm = self.bm
        bm.normal_update()
        limit = math.radians(sharp)
        for e in bm.edges:
            e.smooth = len(e.link_faces) != 2 or e.calc_face_angle(0.0) < limit
        me = bpy.data.meshes.new(self.name)
        bm.to_mesh(me)
        bm.free()
        for s in self.slots:
            me.materials.append(material(s))
        if normals is not None:
            me.normals_split_custom_set_from_vertices([tuple(normals(v.co, v.normal)) for v in me.vertices])
        if tint is not None:
            attr = me.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
            attr.data.foreach_set("color", [c for v in me.vertices for c in tint(v.co)])
            me.color_attributes.active_color = attr
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = parent
        ob.location = at
        ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot))
        return ob


def empty(name, parent=None, at=(0.0, 0.0, 0.0), rot=(0.0, 0.0, 0.0)):
    ob = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    ob.location = at
    ob.rotation_euler = Euler(tuple(math.radians(a) for a in rot))
    return ob


def jitter(rng, amount):
    """A warp that moves each vertex by up to `amount` of its distance from the origin, the same for the same place."""
    seed = rng.random() * 1000

    def warp(co):
        h = math.sin(co.x * 12.9898 + co.y * 78.233 + co.z * 37.719 + seed) * 43758.5453
        k = 1 + amount * ((h - math.floor(h)) * 2 - 1)
        return Vector((co.x * k, co.y * k, co.z * (1 + (k - 1) * 0.5)))

    return warp


def warped_at(at, warp):
    """A warp about a place of its own: for a piece that is made where it stands, not at the origin."""
    c = Vector(at)
    return lambda co: c + warp(co - c)


# ---------------------------------------------------------------------------------------------------
# Motion: a clip is one action, a slot an object, a key a frame
# ---------------------------------------------------------------------------------------------------

def bake(name, seconds, tracks):
    """
    Bakes the clip `name`: for each object a function of t (0 to 1 over the clip) that gives what to add
    to its resting place (`loc`), to its resting turn in degrees (`rot`) and to multiply its size by
    (`scale`). A looping clip's function gives at 1 what it gives at 0.
    """
    act = bpy.data.actions.new(name)
    frames = max(1, round(seconds * FPS))
    for ob, fn in tracks.items():
        rest = (ob.location.copy(), ob.rotation_euler.copy(), ob.scale.copy())
        ad = ob.animation_data_create()
        ad.action = act
        for f in range(frames + 1):
            pose = fn(f / frames)
            if "loc" in pose:
                ob.location = rest[0] + Vector(pose["loc"])
                ob.keyframe_insert("location", frame=f)
            if "rot" in pose:
                ob.rotation_euler = Euler(tuple(rest[1][i] + math.radians(pose["rot"][i]) for i in range(3)))
                ob.keyframe_insert("rotation_euler", frame=f)
            if "scale" in pose:
                ob.scale = Vector(tuple(rest[2][i] * pose["scale"][i] for i in range(3)))
                ob.keyframe_insert("scale", frame=f)
        ob.location, ob.rotation_euler, ob.scale = rest
        ad.action = None
    return act


def stash_actions():
    """Every action on a track of each object it moves, so that the exporter writes them all."""
    for act in bpy.data.actions:
        for slot in act.slots:
            ob = bpy.data.objects.get(slot.name_display)
            if ob is None:
                raise RuntimeError("no object for the slot %s of %s" % (slot.identifier, act.name))
            track = ob.animation_data.nla_tracks.new()
            track.name = act.name
            strip = track.strips.new(act.name, 0, act)
            strip.action_slot = slot


# Shapes of motion, t in 0..1.

def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def ramp(t, a, b):
    """0 until a, 1 from b, eased between."""
    return smooth((t - a) / (b - a))


def pulse(t, a, b, c):
    """0 until a, up to 1 at b, back to 0 at c."""
    if t <= a or t >= c:
        return 0.0
    return smooth((t - a) / (b - a)) if t < b else 1 - smooth((t - b) / (c - b))


def squash(k):
    """A ball squashed by k (down for k > 0, tall for k < 0), its volume kept."""
    z = 1 - k
    xy = 1 / math.sqrt(max(0.2, z))
    return (xy, xy, z)


def wave(t, cycles=1.0, phase=0.0):
    return math.sin((t * cycles + phase) * math.tau)


def shake(t, cycles=3.0, phase=0.0):
    """A shake that dies away over the clip."""
    return math.sin((t * cycles + phase) * math.tau) * (1 - t) ** 2


def hop(t, hops=2.0, phase=0.0):
    """Hops over the clip: 0 on the ground, 1 at the top."""
    return math.sin(((t * hops + phase) % 1.0) * math.pi)


def landing(t, hops=2.0):
    """1 as a hop lands and takes off, 0 in the air."""
    u = (t * hops) % 1.0
    return max(pulse(u, -0.001, 0.08, 0.3), ramp(u, 0.85, 1.0))


def tipped(r, angle, y, z):
    """Where `Rig` goes for the ball's middle to be at (0, y, z) when it is turned by `angle` degrees about X."""
    a = math.radians(angle)
    return (0.0, y + r * math.sin(a), z - r * math.cos(a))


# ---------------------------------------------------------------------------------------------------
# Balls
# ---------------------------------------------------------------------------------------------------

# The face, as the game's 2D ball has it (`ballShader.ts`, in shares of the ball's radius there of 0.9).
EYE_GAP = 0.21 / 0.9
EYE_UP = 0.12 / 0.9
EYE_RX = 0.14 / 0.9
EYE_RZ = 0.2 / 0.9
OUTLINE = 0.08 / 0.9


def on_ball(r, yaw, pitch, lift=0.0):
    """The frame of a thing laid on a ball of radius r at `yaw` (to its left) and `pitch` (up) of its front: local -Y out, Z up."""
    y, p = math.radians(yaw), math.radians(pitch)
    out = Vector((math.sin(y) * math.cos(p), -math.cos(y) * math.cos(p), math.sin(p)))
    up = Vector((0, 0, 1)) - out * out.z
    up.normalize()
    right = (-out).cross(up)
    return Matrix((
        (right.x, -out.x, up.x, out.x * (r + lift)),
        (right.y, -out.y, up.y, out.y * (r + lift)),
        (right.z, -out.z, up.z, out.z * (r + lift)),
        (0, 0, 0, 1),
    ))


def ball(root_name, r, lift=0.0):
    """
    A ball's frame: `Rig` at the base of the piece, `Ball` at the base of the ball (so that a squash keeps
    it on its feet), in it `Body` (the flag across its front, and its outline) and `Head` with the `Face`.
    """
    root = empty(root_name)
    rig = empty("Rig", root)
    base = empty("Ball", rig, at=(0, 0, lift))
    body = Part("Body")
    body.sphere("Flag", S(r), outline=OUTLINE * r, segs=32, rings=16, uv=lambda co: (0.5 + co.x / (2 * r), 0.5 + co.z / (2 * r)))
    body.build(base, at=(0, 0, r))
    head = empty("Head", base, at=(0, 0, r))
    face = empty("Face", head)
    gap = math.degrees(math.asin(EYE_GAP))
    up = math.degrees(math.asin(EYE_UP))
    for side, tag in ((1, "L"), (-1, "R")):
        eye = Part("Eye" + tag)
        eye.sphere("Eye", S(EYE_RX * r, 0.075 * r, EYE_RZ * r), outline=0.045 * r, segs=12, rings=6)
        eye.build(face).matrix_local = on_ball(r, side * gap, up, lift=-0.012 * r)
        # A brow: a dark bar across the eye's top, falling toward the other eye.
        brow = Part("Brow" + tag)
        brow.box("Outline", R(-side * 24, "Y") @ S(0.46 * r, 0.11 * r, 0.15 * r), bevel=0.02 * r, segments=1)
        brow.build(face).matrix_local = on_ball(r, side * gap, up) @ T(0, -0.035 * r, 0.2 * r)
        # A dead ball's eye: a cross.
        dead = Part("Dead" + tag)
        for turn in (45, -45):
            dead.box("Outline", R(turn, "Y") @ S(0.42 * r, 0.07 * r, 0.09 * r), bevel=0.015 * r, segments=1)
        dead.build(face).matrix_local = on_ball(r, side * gap, up)
    # Plasters, as the game's hurt ball wears them: two strips crossed, on a cheek and then on the other.
    for i, (yaw, pitch, turn) in enumerate(((-46, -26, 25), (44, -38, -30))):
        pl = Part("Plaster%d" % (i + 1))
        pl.box("Plaster", R(turn, "Y") @ S(0.5 * r, 0.035 * r, 0.17 * r), outline=0.02 * r, bevel=0.012 * r, segments=1)
        pl.box("Plaster", R(turn + 90, "Y") @ S(0.5 * r, 0.036 * r, 0.17 * r), outline=0.02 * r, bevel=0.012 * r, segments=1)
        pl.build(face).matrix_local = on_ball(r, yaw, pitch, lift=-0.004 * r)
    return root, rig, base, head


def infantry(rng):
    """A rifleman: the ball under a steel helmet tipped back, its rifle afloat at its right."""
    r = 0.3
    root, rig, base, head = ball("Infantry", r)

    helmet = Part("Helmet")
    helmet.sphere("Helmet", T(0, 0, 0.5 * r) @ S(0.86 * r, 0.86 * r, 0.6 * r), outline=OUTLINE * r * 0.85, segs=24, rings=12)
    helmet.cyl("Helmet", T(0, 0, 0.5 * r) @ S(1.1 * r, 1.1 * r, 0.1 * r), outline=OUTLINE * r * 0.85, segs=24, bevel=0.035 * r, segments=1)
    helmet.cyl("HelmetBand", T(0, 0, 0.6 * r) @ S(0.87 * r, 0.87 * r, 0.1 * r), segs=24)
    helmet_ob = helmet.build(head, rot=(-16, 0, 0))

    rifle = Part("Rifle")
    rifle.box("Wood", T(0, 0.3 * r, -0.07 * r) @ R(-12, "X") @ S(0.15 * r, 0.75 * r, 0.24 * r), outline=0.045 * r, bevel=0.035 * r, segments=1)
    rifle.box("Wood", T(0, -0.25 * r, 0.0) @ S(0.13 * r, 0.6 * r, 0.14 * r), outline=0.045 * r, bevel=0.03 * r, segments=1)
    rifle.cyl("SteelDark", T(0, -0.72 * r, 0.035 * r) @ R(90, "X") @ S(0.05 * r, 0.05 * r, 0.75 * r), outline=0.04 * r, segs=8)
    rifle_ob = rifle.build(rig, at=(-1.2 * r, -0.15 * r, 0.7 * r))
    empty("Muzzle", rifle_ob, at=(0, -1.1 * r, 0.035 * r))

    # Idle: it breathes.
    bake("Idle", 2.0, {
        base: lambda t: {"scale": squash(0.035 * wave(t))},
        helmet_ob: lambda t: {"loc": (0, 0, 0.012 * r * wave(t, phase=-0.08))},
        rifle_ob: lambda t: {"loc": (0, 0, 0.05 * r * wave(t, phase=-0.15)), "rot": (2 * wave(t, phase=-0.15), 0, 0)},
    })
    # March: two hops, squashed on landing and long in the air, leaning into it; the helmet a beat late.
    bake("March", 0.8, {
        rig: lambda t: {"loc": (0, 0, 0.42 * r * hop(t)), "rot": (8 - 4 * hop(t), 5 * wave(t), 0)},
        base: lambda t: {"scale": squash(0.16 * landing(t) - 0.1 * hop(t))},
        helmet_ob: lambda t: {"loc": (0, 0, 0.1 * r * hop(t, phase=-0.12)), "rot": (-5 * hop(t, phase=-0.12), 0, 0)},
        rifle_ob: lambda t: {"loc": (0, 0, 0.12 * r * hop(t, phase=-0.2)), "rot": (8 * wave(t, 2), 0, 0)},
    })
    # Fire: the rifle kicks and climbs, the ball rocks back on its heels.
    bake("Fire", 0.5, {
        rig: lambda t: {"loc": (0, 0.14 * r * pulse(t, 0, 0.12, 0.7), 0), "rot": (-9 * pulse(t, 0, 0.14, 0.75), 0, 0)},
        base: lambda t: {"scale": squash(0.12 * pulse(t, 0, 0.1, 0.4) - 0.04 * pulse(t, 0.35, 0.55, 0.9))},
        helmet_ob: lambda t: {"loc": (0, 0, 0.05 * r * pulse(t, 0.04, 0.2, 0.7)), "rot": (-9 * pulse(t, 0.04, 0.22, 0.8), 0, 0)},
        rifle_ob: lambda t: {"loc": (0, 0.32 * r * pulse(t, 0, 0.08, 0.55), 0.04 * r * pulse(t, 0, 0.1, 0.6)), "rot": (-16 * pulse(t, 0, 0.1, 0.6), 0, 0)},
    })
    # Hit: it ducks and shakes, the helmet rattling after.
    bake("Hit", 0.45, {
        rig: lambda t: {"loc": (0.06 * r * shake(t), 0, 0), "rot": (0, 10 * shake(t), 0)},
        base: lambda t: {"scale": squash(0.22 * pulse(t, 0, 0.12, 0.6))},
        helmet_ob: lambda t: {"loc": (0, 0, 0.07 * r * pulse(t, 0.05, 0.22, 0.7)), "rot": (0, 15 * shake(t, phase=-0.1), 0)},
        rifle_ob: lambda t: {"rot": (0, 12 * shake(t, phase=-0.2), 0)},
    })

    # Die: a hop, over on its back, flat; the helmet askew and the rifle dropped.
    def die_rig(t):
        angle = -92 * ramp(t, 0.08, 0.5) + 4 * pulse(t, 0.5, 0.62, 0.8)
        y = 0.55 * r * ramp(t, 0.05, 0.55)
        z = r + 0.55 * r * pulse(t, 0, 0.22, 0.5)
        return {"loc": tipped(r, angle, y, z), "rot": (angle, 0, 0)}

    bake("Die", 1.1, {
        rig: die_rig,
        base: lambda t: {"scale": squash(0.26 * pulse(t, 0.44, 0.54, 0.8) + 0.12 * ramp(t, 0.7, 1.0) - 0.1 * pulse(t, 0, 0.2, 0.44))},
        helmet_ob: lambda t: {"loc": (0.3 * r * ramp(t, 0.3, 0.7), 0, 0.35 * r * pulse(t, 0.1, 0.3, 0.6) + 0.08 * r * ramp(t, 0.5, 0.8)), "rot": (-20 * ramp(t, 0.2, 0.7), 28 * ramp(t, 0.3, 0.75), 0)},
        rifle_ob: lambda t: {"loc": (-0.35 * r * ramp(t, 0.1, 0.6), 0.2 * r * ramp(t, 0.1, 0.6), 0.5 * r * pulse(t, 0, 0.25, 0.7)), "rot": (-60 * ramp(t, 0.05, 0.6), 50 * ramp(t, 0.1, 0.7), 0)},
    })
    # Cheer: it leaps, the rifle held high.
    bake("Cheer", 0.9, {
        rig: lambda t: {"loc": (0, 0, 0.75 * r * hop(t, 1)), "rot": (-5 * hop(t, 1), 0, 0)},
        base: lambda t: {"scale": squash(0.18 * landing(t, 1) - 0.14 * hop(t, 1))},
        helmet_ob: lambda t: {"loc": (0, 0, 0.22 * r * hop(t, 1, phase=-0.1)), "rot": (-7 * hop(t, 1, phase=-0.1), 0, 0)},
        rifle_ob: lambda t: {"loc": (0, 0.1 * r, 0.45 * r + 0.3 * r * hop(t, 1, phase=-0.08)), "rot": (-68 - 10 * hop(t, 1), 0, 0)},
    })
    return {"kind": "ball", "radius": r, "centre": r, "top": 2.2 * r, "flag": [0.0, 0.64], "faceMax": 14}


def armour(rng):
    """A tank: the ball in a hull on tracks, its gun out of the ball under the eyes, turning on `Turret`."""
    r = 0.3
    lift = 0.44 * r
    root, rig, base, head = ball("Armour", r, lift)

    hull = Part("Hull")
    for side in (1, -1):
        x = side * 0.84 * r
        # A track: a long block with a drum at each end, its road wheels on the outside.
        hull.box("Tread", T(x, 0, 0.31 * r) @ S(0.44 * r, 1.75 * r, 0.62 * r), outline=0.055 * r, bevel=0.04 * r)
        for end in (1, -1):
            hull.cyl("Tread", T(x, end * 0.875 * r, 0.31 * r) @ R(90, "Y") @ S(0.31 * r, 0.31 * r, 0.44 * r), outline=0.055 * r, segs=12, bevel=0.04 * r, segments=1)
        for k in range(4):
            y = (k - 1.5) * 0.52 * r
            hull.cyl("Steel", T(x + side * 0.225 * r, y, 0.29 * r) @ R(90, "Y") @ S(0.2 * r, 0.2 * r, 0.06 * r), outline=0.025 * r, segs=8)
    hull.box("Hull", T(0, 0, 0.47 * r) @ S(1.3 * r, 2.05 * r, 0.5 * r), outline=0.055 * r, bevel=0.07 * r)
    hull.box("Hull", T(0, -0.86 * r, 0.6 * r) @ R(28, "X") @ S(1.24 * r, 0.5 * r, 0.3 * r), outline=0.05 * r, bevel=0.05 * r)
    hull.build(rig)

    # The gun: low on the ball's front, its mantlet on the skin, the barrel out to a brake.
    low = -26
    out = on_ball(r, 0, low)
    turret = empty("Turret", base, at=(0, 0, r))
    barrel = Part("Barrel")
    barrel.sphere("Steel", S(0.3 * r, 0.2 * r, 0.26 * r), outline=0.05 * r, segs=12, rings=6)
    barrel.cyl("SteelDark", T(0, -0.62 * r, 0) @ R(90, "X") @ S(0.105 * r, 0.105 * r, 1.2 * r), outline=0.045 * r, segs=10)
    barrel.cyl("Steel", T(0, -1.2 * r, 0) @ R(90, "X") @ S(0.15 * r, 0.15 * r, 0.24 * r), outline=0.045 * r, segs=10, bevel=0.02 * r, segments=1)
    barrel_ob = barrel.build(turret)
    barrel_ob.matrix_local = T(*out.translation) @ R(3, "X")
    empty("Muzzle", barrel_ob, at=(0, -1.36 * r, 0))

    # Idle: the engine turns over.
    bake("Idle", 1.2, {
        rig: lambda t: {"loc": (0, 0, 0.012 * r * wave(t, 6))},
        base: lambda t: {"scale": squash(0.03 * wave(t)), "loc": (0, 0, 0.012 * r * wave(t, 6, 0.3))},
        barrel_ob: lambda t: {"rot": (1.5 * wave(t), 0, 0)},
    })
    # March: the hull pitches over the ground, the ball bobbing in it.
    bake("March", 0.6, {
        rig: lambda t: {"loc": (0, 0, 0.03 * r * (0.5 + 0.5 * wave(t, 2))), "rot": (2.4 * wave(t), 1.2 * wave(t, 2, 0.1), 0)},
        base: lambda t: {"scale": squash(0.06 * wave(t, 2, 0.25)), "loc": (0, 0, 0.09 * r * (0.5 + 0.5 * wave(t, 2, 0.2)))},
        barrel_ob: lambda t: {"rot": (3.5 * wave(t, 1, 0.2), 0, 0)},
    })
    # Fire: the barrel slams back into the ball, the hull rocks on its tracks.
    bake("Fire", 0.7, {
        rig: lambda t: {"loc": (0, 0.22 * r * pulse(t, 0, 0.08, 0.6), 0), "rot": (-6 * pulse(t, 0, 0.1, 0.65) + 2 * pulse(t, 0.55, 0.72, 1.0), 0, 0)},
        base: lambda t: {"scale": squash(0.15 * pulse(t, 0, 0.09, 0.4) - 0.05 * pulse(t, 0.35, 0.5, 0.85)), "loc": (0, 0.1 * r * pulse(t, 0, 0.1, 0.6), 0)},
        barrel_ob: lambda t: {"loc": (0, 0.42 * r * pulse(t, 0, 0.06, 0.6), 0), "rot": (-3 * pulse(t, 0, 0.08, 0.5), 0, 0)},
    })
    bake("Hit", 0.45, {
        rig: lambda t: {"rot": (0, 5 * shake(t), 0), "loc": (0.03 * r * shake(t), 0, 0)},
        base: lambda t: {"scale": squash(0.2 * pulse(t, 0, 0.12, 0.6)), "loc": (0.06 * r * shake(t, phase=-0.1), 0, 0)},
        barrel_ob: lambda t: {"rot": (6 * shake(t, phase=-0.15), 0, 0)},
    })
    # Die: the hull settles and lists, the ball pops and slumps, the gun droops.
    bake("Die", 1.2, {
        rig: lambda t: {"loc": (0, 0, -0.1 * r * ramp(t, 0.25, 0.7)), "rot": (3 * ramp(t, 0.2, 0.7), 7 * ramp(t, 0.2, 0.75), 0)},
        base: lambda t: {"loc": (0, 0.12 * r * ramp(t, 0.2, 0.7), 0.45 * r * pulse(t, 0, 0.2, 0.5) - 0.16 * r * ramp(t, 0.45, 0.8)), "rot": (-24 * ramp(t, 0.15, 0.7), 0, 0), "scale": squash(0.24 * ramp(t, 0.45, 0.85) - 0.12 * pulse(t, 0, 0.18, 0.45))},
        barrel_ob: lambda t: {"rot": (40 * ramp(t, 0.15, 0.6) - 5 * pulse(t, 0.6, 0.72, 0.9), 0, 0)},
    })
    bake("Cheer", 0.9, {
        rig: lambda t: {"rot": (2.5 * wave(t, 2), 0, 0)},
        base: lambda t: {"loc": (0, 0, 0.55 * r * hop(t, 1)), "scale": squash(0.16 * landing(t, 1) - 0.12 * hop(t, 1))},
        barrel_ob: lambda t: {"rot": (-14 - 12 * wave(t, 2), 0, 0)},
    })
    return {"kind": "ball", "radius": r, "centre": lift + r, "top": lift + 2.05 * r, "flag": [0.08, 1.0], "faceMax": 40}


def artillery(rng):
    """A field gun: the ball between two wheels, the barrel out of its brow, a trail behind."""
    r = 0.27
    wheel_r = 0.9 * r
    lift = 0.2 * r
    root, rig, base, head = ball("Artillery", r, lift)
    axle = lift + 0.72 * r

    wheels = []
    for side, tag in ((1, "L"), (-1, "R")):
        w = Part("Wheel" + tag)
        w.cyl("Tread", R(90, "Y") @ S(wheel_r, wheel_r, 0.2 * r), outline=0.05 * r, segs=16, bevel=0.03 * r, segments=1)
        w.cyl("Wood", R(90, "Y") @ S(0.72 * wheel_r, 0.72 * wheel_r, 0.23 * r), segs=16)
        w.cyl("Steel", R(90, "Y") @ S(0.22 * wheel_r, 0.22 * wheel_r, 0.32 * r), outline=0.03 * r, segs=8)
        # Spokes: dark bars across the wooden disc, on both of its sides.
        for k in range(3):
            w.box("WoodDark", R(k * 60, "X") @ S(0.245 * r, 0.08 * wheel_r, 1.4 * wheel_r))
        wheels.append(w.build(rig, at=(side * 1.12 * r, 0, wheel_r)))

    carriage = Part("Carriage")
    carriage.cyl("SteelDark", T(0, 0, wheel_r) @ R(90, "Y") @ S(0.07 * r, 0.07 * r, 2.2 * r), segs=8)
    for side in (1, -1):
        # A trail leg: from under the ball back to the ground, a spade at its end.
        carriage.box("Hull", T(side * 0.34 * r, 1.05 * r, 0.3 * r) @ R(side * -11, "Z") @ R(-17, "X") @ S(0.15 * r, 1.5 * r, 0.14 * r), outline=0.045 * r, bevel=0.03 * r)
        carriage.box("SteelDark", T(side * 0.5 * r, 1.78 * r, 0.1 * r) @ S(0.3 * r, 0.08 * r, 0.22 * r), outline=0.04 * r, bevel=0.02 * r)
    carriage.build(rig)

    # The barrel: out of the ball above its eyes, raised; a collar where it leaves the skin.
    rise = 24
    up = 44
    seat = on_ball(r, 0, up)
    barrel = Part("Barrel")
    barrel.sphere("Steel", S(0.34 * r, 0.26 * r, 0.3 * r), outline=0.05 * r, segs=12, rings=6)
    barrel.cyl("SteelDark", T(0, -0.85 * r, 0) @ R(90, "X") @ S(0.15 * r, 0.15 * r, 1.75 * r), outline=0.05 * r, segs=12, top=0.82)
    barrel.cyl("Steel", T(0, -1.7 * r, 0) @ R(90, "X") @ S(0.17 * r, 0.17 * r, 0.2 * r), outline=0.045 * r, segs=12, bevel=0.02 * r, segments=1)
    barrel_ob = barrel.build(base)
    barrel_ob.matrix_local = T(0, 0, r) @ T(*seat.translation) @ R(-rise, "X")
    empty("Muzzle", barrel_ob, at=(0, -1.85 * r, 0))
    e = math.radians(rise)
    back = Vector((0, math.cos(e), -math.sin(e)))  # back along the barrel

    bake("Idle", 2.2, {
        base: lambda t: {"scale": squash(0.035 * wave(t))},
        barrel_ob: lambda t: {"rot": (1.6 * wave(t, phase=-0.1), 0, 0)},
    })
    # March: it trundles, the wheels turning a full round.
    bake("March", 0.8, {
        rig: lambda t: {"loc": (0, 0, 0.1 * r * hop(t)), "rot": (3 - 2 * hop(t), 2.5 * wave(t), 0)},
        base: lambda t: {"scale": squash(0.1 * landing(t) - 0.06 * hop(t)), "loc": (0, 0, 0.1 * r * hop(t, phase=-0.1))},
        barrel_ob: lambda t: {"rot": (5 * wave(t, 2, 0.2), 0, 0)},
        wheels[0]: lambda t: {"rot": (360 * t, 0, 0)},
        wheels[1]: lambda t: {"rot": (360 * t, 0, 0)},
    })
    # Fire: the barrel runs back, the whole gun jumps and rolls back on its wheels.
    bake("Fire", 0.9, {
        rig: lambda t: {"loc": (0, 0.42 * r * pulse(t, 0, 0.07, 0.7), 0.1 * r * pulse(t, 0, 0.08, 0.3)), "rot": (-10 * pulse(t, 0, 0.09, 0.6) + 2.5 * pulse(t, 0.5, 0.68, 1.0), 0, 0)},
        base: lambda t: {"scale": squash(0.22 * pulse(t, 0, 0.08, 0.4) - 0.06 * pulse(t, 0.3, 0.45, 0.8))},
        barrel_ob: lambda t: {"loc": tuple(back * (0.6 * r * pulse(t, 0, 0.05, 0.62)))},
        wheels[0]: lambda t: {"rot": (-48 * pulse(t, 0, 0.09, 0.75), 0, 0)},
        wheels[1]: lambda t: {"rot": (-48 * pulse(t, 0, 0.09, 0.75), 0, 0)},
    })
    bake("Hit", 0.45, {
        rig: lambda t: {"rot": (0, 7 * shake(t), 0), "loc": (0.05 * r * shake(t), 0, 0)},
        base: lambda t: {"scale": squash(0.2 * pulse(t, 0, 0.12, 0.6))},
        barrel_ob: lambda t: {"rot": (7 * shake(t, phase=-0.15), 0, 0)},
    })
    # Die: the wheels splay, the gun sits down, the barrel drops.
    bake("Die", 1.2, {
        rig: lambda t: {"loc": (0, 0, 0.3 * r * pulse(t, 0, 0.18, 0.45) - 0.22 * r * ramp(t, 0.4, 0.75))},
        base: lambda t: {"rot": (-18 * ramp(t, 0.2, 0.7), 0, 0), "scale": squash(0.22 * ramp(t, 0.45, 0.85) - 0.1 * pulse(t, 0, 0.18, 0.45))},
        barrel_ob: lambda t: {"rot": (52 * ramp(t, 0.2, 0.65) - 5 * pulse(t, 0.65, 0.77, 0.95), 0, 0)},
        wheels[0]: lambda t: {"rot": (0, 50 * ramp(t, 0.3, 0.7), 0), "loc": (0.25 * r * ramp(t, 0.3, 0.7), 0, -0.05 * r * ramp(t, 0.3, 0.7))},
        wheels[1]: lambda t: {"rot": (0, -50 * ramp(t, 0.3, 0.7), 0), "loc": (-0.25 * r * ramp(t, 0.3, 0.7), 0, -0.05 * r * ramp(t, 0.3, 0.7))},
    })
    bake("Cheer", 0.9, {
        rig: lambda t: {"loc": (0, 0, 0.4 * r * hop(t, 1)), "rot": (-4 * hop(t, 1), 0, 0)},
        base: lambda t: {"scale": squash(0.16 * landing(t, 1) - 0.12 * hop(t, 1))},
        barrel_ob: lambda t: {"rot": (-10 - 10 * wave(t, 2), 0, 0)},
        wheels[0]: lambda t: {"rot": (20 * wave(t, 1), 0, 0)},
        wheels[1]: lambda t: {"rot": (-20 * wave(t, 1), 0, 0)},
    })
    return {"kind": "ball", "radius": r, "centre": lift + r, "top": lift + 2.5 * r, "flag": [0.0, 1.0], "faceMax": 30}


# ---------------------------------------------------------------------------------------------------
# What grows and stands on the land: trees, grass, a flower, the town's flag, a cloud
# ---------------------------------------------------------------------------------------------------

def crown_normals(centre, soft=0.82):
    """Normals for foliage: mostly out from the crown's middle, so that a crown of lumps is lit as one soft mass."""
    c = Vector(centre)

    def fn(co, normal):
        out = co - c
        if out.length < 1e-6:
            return normal
        return (normal * (1 - soft) + out.normalized() * soft).normalized()

    return fn


def crown_tint(z0, z1, low=0.58):
    """A crown's shade: dark under, light on top (the page multiplies the leaf's colour by it)."""

    def fn(co):
        k = min(1.0, max(0.0, (co.z - z0) / (z1 - z0)))
        k = k * k * (3 - 2 * k)
        v = low + (1 - low) * k
        return (v, v, v, 1.0)

    return fn


def oak(rng):
    """A broad tree of the meadows: a short bole, a round crown of lumps."""
    root = empty("Oak")
    trunk = Part("Trunk")
    bend = rng.uniform(-0.05, 0.05)
    trunk.cyl("Bark", T(0, 0, 0.55) @ S(0.12, 0.12, 1.1), segs=8, top=0.6, warp=lambda co: Vector((co.x + bend * co.z * co.z, co.y, co.z)))
    # The root's flare, and two boughs into the crown.
    trunk.cyl("Bark", T(0, 0, 0.07) @ S(0.19, 0.19, 0.14), segs=8, top=0.62)
    trunk.cyl("Bark", T(0.16, 0.03, 1.12) @ R(38, "Y") @ S(0.05, 0.05, 0.5), segs=6, top=0.6)
    trunk.cyl("Bark", T(-0.14, -0.06, 1.16) @ R(-34, "Y") @ S(0.045, 0.045, 0.46), segs=6, top=0.6)
    trunk.build(root, sharp=80)
    leaves = Part("Leaves")
    lumps = ((0.0, 0.0, 1.72, 0.66), (0.5, 0.1, 1.5, 0.48), (-0.46, 0.16, 1.52, 0.5), (0.08, -0.48, 1.48, 0.46), (-0.06, 0.5, 1.56, 0.44), (0.26, 0.24, 2.02, 0.42), (-0.24, -0.2, 2.06, 0.4))
    for x, y, z, r in lumps:
        at = (x + rng.uniform(-0.05, 0.05), y + rng.uniform(-0.05, 0.05), z)
        leaves.ico("Leaf", T(*at) @ R(rng.uniform(0, 360), "Z") @ S(r, r, r * 0.86), subdivisions=2, warp=warped_at(at, jitter(rng, 0.16)))
    leaves.build(root, sharp=180, normals=crown_normals((0, 0, 1.5)), tint=crown_tint(1.0, 2.35))
    # From afar: the bole and three lumps.
    far = empty("Far", root)
    trunk = Part("FarTrunk")
    trunk.cyl("Bark", T(0, 0, 0.6) @ S(0.11, 0.11, 1.2), segs=5, top=0.6)
    trunk.build(far, sharp=80)
    leaves = Part("FarLeaves")
    for x, y, z, r in ((0.0, 0.0, 1.8, 0.82), (0.44, 0.12, 1.52, 0.6), (-0.4, -0.1, 1.56, 0.62)):
        leaves.ico("Leaf", T(x, y, z) @ R(rng.uniform(0, 360), "Z") @ S(r, r, r * 0.86), subdivisions=1, warp=warped_at((x, y, z), jitter(rng, 0.12)))
    leaves.build(far, sharp=180, normals=crown_normals((0, 0, 1.5)), tint=crown_tint(1.0, 2.35))
    return {"kind": "tree", "height": 2.45, "_colors": True}


def pine(rng):
    """A fir of the woods: tiers of boughs that hang, dark."""
    root = empty("Pine")
    trunk = Part("Trunk")
    trunk.cyl("BarkDark", T(0, 0, 1.3) @ S(0.085, 0.085, 2.6), segs=7, top=0.25)
    trunk.build(root, sharp=80)
    leaves = Part("Leaves")
    tiers = ((0.62, 0.66, 0.78), (1.0, 0.56, 0.74), (1.42, 0.46, 0.7), (1.86, 0.36, 0.66), (2.3, 0.25, 0.62), (2.72, 0.14, 0.5))
    for k, (z, r, h) in enumerate(tiers):
        def droop(co, z=z, h=h, r=r, turn=rng.uniform(0, math.tau)):
            # The skirt of a tier hangs and is ragged.
            d = math.hypot(co.x, co.y) / r
            a = math.atan2(co.y, co.x) + turn
            return Vector((co.x * (1 + 0.1 * math.sin(a * 5)), co.y * (1 + 0.1 * math.sin(a * 5)), co.z - 0.16 * h * d * d - 0.05 * h * d * math.sin(a * 7)))
        leaves.cyl("Needle" if k % 2 == 0 else "NeedleDark", T(0, 0, z + h / 2) @ R(rng.uniform(0, 60), "Z") @ S(r, r, h), segs=10, top=0.08, warp=droop)
    leaves.build(root, sharp=60, tint=crown_tint(0.5, 3.1, 0.62))
    # From afar: three tiers of six sides.
    far = empty("Far", root)
    trunk = Part("FarTrunk")
    trunk.cyl("BarkDark", T(0, 0, 0.5) @ S(0.08, 0.08, 1.0), segs=4, top=0.7)
    trunk.build(far, sharp=80)
    leaves = Part("FarLeaves")
    for k, (z, r, h) in enumerate(((0.62, 0.68, 1.15), (1.5, 0.48, 1.05), (2.3, 0.28, 0.95))):
        leaves.cyl("Needle" if k % 2 == 0 else "NeedleDark", T(0, 0, z + h / 2) @ R(k * 30, "Z") @ S(r, r, h), segs=6, top=0.06)
    leaves.build(far, sharp=60, tint=crown_tint(0.5, 3.1, 0.62))
    return {"kind": "tree", "height": 3.25, "_colors": True}


def birch(rng):
    """A slender tree of the water's edge: a pale stem, a tall light crown."""
    root = empty("Birch")
    trunk = Part("Trunk")
    bend = rng.uniform(0.02, 0.05)
    trunk.cyl("BarkPale", T(0, 0, 0.95) @ S(0.06, 0.06, 1.9), segs=7, top=0.45, warp=lambda co: Vector((co.x + bend * co.z * co.z, co.y, co.z)))
    trunk.build(root, sharp=80)
    leaves = Part("Leaves")
    lumps = ((0.1, 0.0, 1.5, 0.36, 0.5), (-0.14, 0.1, 1.95, 0.38, 0.52), (0.2, -0.08, 2.3, 0.33, 0.5), (0.06, 0.12, 2.72, 0.26, 0.42), (-0.2, -0.16, 1.4, 0.26, 0.34))
    for x, y, z, r, h in lumps:
        leaves.ico("LeafPale", T(x, y, z) @ R(rng.uniform(0, 360), "Z") @ S(r, r, h), subdivisions=2, warp=warped_at((x, y, z), jitter(rng, 0.16)))
    leaves.build(root, sharp=180, normals=crown_normals((0.05, 0, 2.0)), tint=crown_tint(1.0, 3.0, 0.62))
    # From afar: the stem and two lumps.
    far = empty("Far", root)
    trunk = Part("FarTrunk")
    trunk.cyl("BarkPale", T(0, 0, 0.95) @ S(0.055, 0.055, 1.9), segs=4, top=0.5)
    trunk.build(far, sharp=80)
    leaves = Part("FarLeaves")
    for x, y, z, r, h in ((0.02, 0.02, 1.7, 0.44, 0.62), (0.08, 0.0, 2.5, 0.36, 0.56)):
        leaves.ico("LeafPale", T(x, y, z) @ R(rng.uniform(0, 360), "Z") @ S(r, r, h), subdivisions=1, warp=warped_at((x, y, z), jitter(rng, 0.12)))
    leaves.build(far, sharp=180, normals=crown_normals((0.05, 0, 2.0)), tint=crown_tint(1.0, 3.0, 0.62))
    return {"kind": "tree", "height": 3.05, "_colors": True}


def bush(rng):
    """A low bush of a wood's edge and a bank."""
    root = empty("Bush")
    leaves = Part("Leaves")
    for x, y, z, r in ((0.0, 0.0, 0.2, 0.27), (0.24, 0.06, 0.15, 0.2), (-0.2, -0.1, 0.16, 0.21), (0.02, 0.22, 0.14, 0.18)):
        leaves.ico("LeafBush", T(x, y, z) @ R(rng.uniform(0, 360), "Z") @ S(r, r, r * 0.8), subdivisions=2, warp=warped_at((x, y, z), jitter(rng, 0.18)))
    leaves.build(root, sharp=180, normals=crown_normals((0, 0, 0.05)), tint=crown_tint(0.0, 0.45, 0.6))
    # From afar: one lump.
    far = empty("Far", root)
    leaves = Part("FarLeaves")
    leaves.ico("LeafBush", T(0.02, 0.03, 0.17) @ S(0.36, 0.34, 0.25), subdivisions=1, warp=warped_at((0.02, 0.03, 0.17), jitter(rng, 0.14)))
    leaves.build(far, sharp=180, normals=crown_normals((0, 0, 0.05)), tint=crown_tint(0.0, 0.45, 0.6))
    return {"kind": "tree", "height": 0.46, "_colors": True}


TUFT_HEIGHT = 0.2


def tuft(rng):
    """
    A tuft of grass: a few blades from one root, each a tapered strip that leans out and bends. The page sets
    thousands of them, colours each by the ground under it and blows them; their normals are the ground's
    (up), so that a meadow is lit as one.
    """
    root = empty("Tuft")
    bm = bmesh.new()
    blades = 5
    for k in range(blades):
        a = (k + rng.uniform(-0.3, 0.3)) / blades * math.tau
        h = TUFT_HEIGHT * rng.uniform(0.62, 1.0)
        w = rng.uniform(0.036, 0.052)
        lean = rng.uniform(0.12, 0.42)
        out = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-math.sin(a), math.cos(a), 0))
        foot = out * rng.uniform(0.0, 0.045)
        rows = []
        for t, wide in ((0.0, 1.0), (0.58, 0.7)):
            mid = foot + out * (lean * h * t * t) + Vector((0, 0, h * t))
            rows.append((bm.verts.new(mid - side * (w * wide / 2)), bm.verts.new(mid + side * (w * wide / 2))))
        tip = bm.verts.new(foot + out * (lean * h) + Vector((0, 0, h)))
        for (a0, b0), (a1, b1) in zip(rows, rows[1:]):
            bm.faces.new((a0, b0, b1, a1))
        bm.faces.new((rows[-1][0], rows[-1][1], tip))
    me = bpy.data.meshes.new("Tuft")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(material("Blade"))
    me.normals_split_custom_set_from_vertices([(0.0, 0.0, 1.0)] * len(me.vertices))
    ob = bpy.data.objects.new("Blades", me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = root
    return {"kind": "tuft", "height": TUFT_HEIGHT}


def flower(rng):
    """A flower of the meadow: a head on a stalk (the page colours the head)."""
    root = empty("Flower")
    p = Part("Bloom")
    p.cyl("Blade", T(0, 0, 0.07) @ S(0.006, 0.006, 0.14), segs=4)
    p.ico("Petal", T(0, 0, 0.15) @ S(0.034, 0.034, 0.02), subdivisions=1)
    p.build(root, sharp=180)
    return {"kind": "tuft", "height": 0.17}


def flagpole(rng):
    """A pole with a flag on it (the page lays the nation's flag on `Cloth` and blows it)."""
    h = 1.5
    cw, ch = 0.62, 0.4
    root = empty("Flagpole")
    pole = Part("Pole")
    pole.cyl("Pole", T(0, 0, h / 2) @ S(0.02, 0.02, h), outline=0.012, segs=8)
    pole.sphere("Brass", T(0, 0, h + 0.02) @ S(0.042), outline=0.012, segs=10, rings=6)
    pole.cyl("Stone", T(0, 0, 0.03) @ S(0.1, 0.1, 0.06), segs=10)
    pole.build(root)
    cloth = Part("Cloth")
    cloth.grid("Cloth", T(0.02 + cw / 2, 0, h - 0.03 - ch / 2) @ R(90, "X") @ S(cw, ch, 1), 12, 6, uv=lambda co: ((co.x - 0.02) / cw, (co.z - (h - 0.03 - ch)) / ch))
    cloth.build(root)
    return {"kind": "prop", "cloth": [cw, ch]}


def cloud(rng):
    """A cloud of the far sky."""
    root = empty("Cloud")
    p = Part("Puffs")
    for x, y, z, s in ((0, 0, 0.1, 0.62), (-0.62, 0.05, 0.0, 0.46), (0.66, -0.04, 0.02, 0.5), (0.24, 0.2, 0.32, 0.4), (-0.28, -0.14, 0.26, 0.38), (1.08, 0.02, -0.06, 0.3), (-1.02, 0.0, -0.08, 0.28)):
        p.ico("Cloud", T(x, y, z) @ S(s, s * 0.8, s * 0.62), subdivisions=2)
    p.build(root, sharp=180, tint=crown_tint(-0.4, 0.5, 0.72))
    return {"kind": "prop", "_colors": True}


# ---------------------------------------------------------------------------------------------------
# The land: one piece of country a map, with no tile to it
# ---------------------------------------------------------------------------------------------------
#
# A map is a height at every point (the page's x east and z south, the field's middle at 0, 0, the water
# at height 0), what is painted on the ground there, and what stands on it. It is written twice from the
# same figures: `land-<name>.glb`, which the page draws, and `land-<name>.json`, by which the battle is
# fought on it (`src/app/diorama/land.ts`): the heights and the ground's kinds on the grid of the field,
# the bridge, the trees, what stands in the way, where each side forms up.
#
# A map is the same turned half about its middle, to the last lump of its ground and the last tree: what
# one side has of hill, wood, ford and town, the other has. One bank's village has the church and the
# other's the mill, in a walled yard of the church's ground: the ground no one can stand on is the same
# too (a church's nave gave one side three places under cover that the other had not, and that side won
# eighteen battles of twenty).

# The field: across and deep. The grid's cell; how far past the field the grid runs fine, and the land runs.
FIELD = (20.0, 14.0)
CELL = 0.25
MARGIN = 4.0
FAR = 112.0
STEP_GROWS = 1.22
STEP_MAX = 6.0
HEIGHT_STEP = 0.0005
# The bridge: half its deck's width as it is walked and as it is built, the height of its ends, its rise.
BRIDGE_WALK = 0.6
BRIDGE_WIDE = 0.92
BRIDGE_ENDS = 0.3
BRIDGE_HUMP = 0.3
# Under this much water a ball wades; under more it cannot go.
WADE = 0.14
# The ground's kinds, in the page's code order (`rules.ts`, TERRAIN_IDS).
KINDS = ("plains", "grassland", "forest", "hills", "mountains", "marsh", "urban", "water", "crossing", "solid")
K = {name: i for i, name in enumerate(KINDS)}
TREES = ("oak", "pine", "birch", "bush")

MAPS = {
    # A river through water meadows, a stone bridge and a village on both banks, a ford above and below.
    "meadow": {
        "seed": 11,
        "river": True,
        "fords": (4.75,),
        "hills": ((-6.3, 3.5, 3.1, 1.15),),
        "woods": ((-5.6, -4.8, 2.4), (-8.9, 5.6, 1.8), (-3.1, 6.0, 1.4)),
        "marsh": ((-2.45, 3.35, 1.25),),
        "ponds": (),
        "crops": ((-7.9, -1.8, 1.45, 1.0, 8.0),),
        "houses": ((-3.45, -1.5, 14.0, "Roof", "Wall"), (-4.35, 1.35, -76.0, "RoofDark", "WallWarm"), (-3.0, 1.85, 22.0, "Thatch", "Wall")),
        "church": (-5.1, -2.2, 8.0),
        "millTurn": 24.0,
        "rocks": ((-6.2, 3.1, 0.3), (-7.1, 4.2, 0.22), (-5.4, 4.4, 0.26), (-1.9, -3.5, 0.24), (-9.1, -4.0, 0.3), (-4.2, 3.7, 0.2)),
        "deploy": (-6.9, 0.0),
        "town": (-2.75, -0.62),
    },
    # A ridge across the middle with a saddle in it and a hamlet in the saddle, a pond on each side.
    "ridge": {
        "seed": 23,
        "river": False,
        "fords": (),
        "hills": ((-0.7, -4.3, 2.9, 1.35), (-1.9, -0.2, 2.0, 0.42), (-7.4, 4.6, 2.6, 0.8)),
        "woods": ((-3.9, -5.0, 2.0), (-4.6, 3.1, 2.1), (-9.0, -1.8, 1.5)),
        "marsh": ((-5.9, -1.9, 0.9),),
        "ponds": ((-6.9, -3.4, 1.25),),
        "crops": ((-7.6, 1.4, 1.3, 1.0, -12.0),),
        "houses": ((-1.5, -0.9, 20.0, "Roof", "Wall"), (-1.75, 1.0, -70.0, "Thatch", "WallWarm"), (-0.4, 1.6, 8.0, "RoofDark", "Wall")),
        "church": (-2.9, -1.4, -10.0),
        "millTurn": 20.0,
        "rocks": ((-0.9, -4.6, 0.32), (0.1, -3.7, 0.24), (-1.6, -5.4, 0.26), (-7.2, 4.9, 0.28), (-3.0, 2.0, 0.2), (-8.4, -5.2, 0.3)),
        "deploy": (-6.9, 0.0),
        "town": (-0.75, -0.2),
    },
}


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


class Noise:
    """Gradient noise in two dimensions (Perlin's, with a table of its own): the same for the same seed, on any machine."""

    def __init__(self, seed):
        rng = np.random.RandomState(seed)
        perm = rng.permutation(256).astype(np.int64)
        self.perm = np.concatenate([perm, perm])
        angle = rng.uniform(0.0, 2.0 * np.pi, 256)
        self.gx = np.cos(angle)
        self.gy = np.sin(angle)

    def at(self, x, y):
        x = np.asarray(x, dtype=np.float64)
        y = np.asarray(y, dtype=np.float64)
        xi = np.floor(x).astype(np.int64)
        yi = np.floor(y).astype(np.int64)
        xf = x - xi
        yf = y - yi
        u = xf * xf * xf * (xf * (xf * 6 - 15) + 10)
        v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)

        def corner(ix, iy, dx, dy):
            h = self.perm[self.perm[ix & 255] + (iy & 255)]
            return self.gx[h] * dx + self.gy[h] * dy

        a = corner(xi, yi, xf, yf)
        b = corner(xi + 1, yi, xf - 1, yf)
        c = corner(xi, yi + 1, xf, yf - 1)
        d = corner(xi + 1, yi + 1, xf - 1, yf - 1)
        return ((a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 1.5

    def fbm(self, x, y, octaves=4, gain=0.5):
        total = 0.0
        amp = 1.0
        norm = 0.0
        f = 1.0
        for o in range(octaves):
            total = total + amp * self.at(x * f + o * 17.3, y * f + o * 31.7)
            norm += amp
            amp *= gain
            f *= 2.0
        return total / norm

    def even(self, x, y, f, octaves=1, ox=0.0, oy=0.0):
        """
        Noise over the land at the scale `f` (`octaves` of it, from the offset `ox`, `oy`), the same at a place
        and at that place turned half about the middle: of two readings, as rough as one.
        """
        def raw(u, v):
            return self.fbm(u, v, octaves) if octaves > 1 else self.at(u, v)

        return (raw(x * f + ox, y * f + oy) + raw(-x * f + ox, -y * f + oy)) * 0.7071


def about(rows):
    """Each feature and its like turned half about the middle (one at the middle is its own)."""
    out = []
    for r in rows:
        out.append(tuple(r))
        if abs(r[0]) + abs(r[1]) > 1e-6:
            out.append((-r[0], -r[1]) + tuple(r[2:]))
    return out


class Country:
    """A map's ground as figures of a place: its height, what is painted on it, its kind."""

    def __init__(self, name):
        spec = MAPS[name]
        self.name = name
        self.spec = spec
        self.n = [Noise(spec["seed"] * 101 + k) for k in range(9)]
        self.river = spec["river"]
        self.fords = sorted(list(spec["fords"]) + [-z for z in spec["fords"]])
        self.hills = about(spec["hills"])
        self.woods = about(spec["woods"])
        self.marsh = about(spec["marsh"])
        self.ponds = about(spec["ponds"])
        self.crops = about(spec["crops"])
        # A house turned about faces the other way.
        self.houses = [h for x, z, turn, roof, wall in spec["houses"] for h in ((x, z, turn, roof, wall), (-x, -z, turn + 180.0, roof, wall))]
        self.church = spec["church"]
        # The mill's yard is the church's ground turned half about: what one side cannot stand on, nor can the
        # other. The mill is at the yard's end.
        cx, cz, ct = spec["church"]
        self.yard = (-cx, -cz, ct + 180.0)
        a = math.radians(ct + 180.0)
        self.mill = (round(-cx + MILL_OFF * math.cos(a), 3), round(-cz - MILL_OFF * math.sin(a), 3), spec["millTurn"])
        self.rocks = about(spec["rocks"])
        # Half the bridge's length: over the water and a little of each bank.
        self.bridge_half = float(self.river_half(np.array(0.0))) + 0.85 if self.river else 0.0

    # The river: from the north to the south through the middle, under the bridge square on.
    def river_x(self, z):
        s = np.sin(0.4 * z)
        return 1.6 * s ** 3 + 0.25 * np.sin(1.3 * z) * z * z / (z * z + 4.0) + 7.0 * np.sin(0.045 * z) * smoothstep(9.0, 30.0, np.abs(z))

    def ford(self, z):
        f = np.zeros_like(np.asarray(z, dtype=np.float64))
        for zf in self.fords:
            f = f + np.exp(-(((z - zf) / 1.5) ** 2))
        return np.clip(f, 0.0, 1.0)

    def river_half(self, z):
        return (1.05 + 0.18 * np.cos(0.9 * z)) * (1.0 + 0.5 * self.ford(z)) + 8.0 * smoothstep(16.0, 44.0, np.abs(z))

    def road_z(self, x):
        return 0.9 * np.sin(0.35 * x) * smoothstep(self.bridge_half, self.bridge_half + 3.5, np.abs(x))

    def figures(self, x, z):
        """The ground at the places (x, z), arrays of one shape: its height and what is painted on it."""
        n = self.n
        x = np.asarray(x, dtype=np.float64)
        z = np.asarray(z, dtype=np.float64)
        h = 0.36 + 0.2 * n[0].even(x, z, 0.09, 4) + 0.07 * n[1].even(x, z, 0.22, 3) + 0.02 * n[1].even(x, z, 0.6, 2, 9.0)
        for hx, hz, r, hh in self.hills:
            d2 = ((x - hx) ** 2 + (z - hz) ** 2) / (r * r)
            h = h + hh * np.exp(-1.3 * d2) * (0.92 + 0.22 * n[2].even(x, z, 0.3, 3, abs(hx), abs(hz)))
        # Past the field the land rises: hills about it, mountains far off.
        out = np.maximum(np.maximum(np.abs(x) - (FIELD[0] / 2 + MARGIN), np.abs(z) - (FIELD[1] / 2 + MARGIN)), 0.0)
        rise = smoothstep(0.0, 24.0, out)
        peak = smoothstep(16.0, 78.0, out)
        h = h + rise * (0.5 + 1.0 * (0.5 + 0.5 * n[3].even(x, z, 0.06, 3)))
        ridge = (1.0 - np.abs(n[4].even(x, z, 0.017, 4))) ** 2
        h = h + peak * (2.0 + 14.0 * ridge)
        upland = h

        # Water: the river and the ponds. `s` is 1 at the water's edge, less in it; `beyond`, the way past the edge.
        s = np.full(x.shape, 99.0)
        depth = np.full(x.shape, 0.5)
        half = np.full(x.shape, 1.0)
        ford = np.zeros(x.shape)
        if self.river:
            slope = (self.river_x(z + 0.05) - self.river_x(z - 0.05)) / 0.1
            dr = np.abs(x - self.river_x(z)) / np.sqrt(1.0 + slope * slope)
            half = self.river_half(z)
            ford = self.ford(z)
            s = dr / half
            depth = 0.5 * (1.0 - ford) + 0.065 * ford
        for px, pz, r in self.ponds:
            d = np.hypot(x - px, z - pz) * (1.0 + 0.16 * n[6].even(x, z, 0.5, 1, abs(px), abs(pz)))
            sp = d / r
            take = sp < s
            s = np.where(take, sp, s)
            depth = np.where(take, 0.42, depth)
            half = np.where(take, r, half)
        beyond = (s - 1.0) * half
        plain = 0.15 + 0.04 * n[1].even(x, z, 0.3)
        h = plain + (h - plain) * smoothstep(0.0, 3.0 + 10.0 * rise, beyond)
        bed = -depth * (1.0 - smoothstep(0.42, 1.0, s))
        bank = smoothstep(0.86, 1.55, s)
        h = bed * (1.0 - bank) + h * bank

        # The bridge's ends: level ground to step on to it from.
        pad = np.zeros(x.shape)
        if self.river:
            pad = np.exp(-((((np.abs(x) - (self.bridge_half + 0.25)) / 0.95) ** 2) + (z / 1.0) ** 2))
            pad = np.clip(pad * 1.25, 0.0, 1.0) * smoothstep(1.0, 1.5, s)
            h = h + (BRIDGE_ENDS - h) * pad

        # What is painted on it. Bare earth: the road, the village, a ford's banks.
        wobble = n[7].even(x, z, 0.9)
        rs = (self.road_z(x + 0.05) - self.road_z(x - 0.05)) / 0.1
        road = 1.0 - smoothstep(0.2, 0.44, np.abs(z - self.road_z(x)) / np.sqrt(1.0 + rs * rs) + 0.07 * wobble)
        road = road * smoothstep(1.05, 1.3, s) * (np.abs(x) > self.bridge_half - 0.3)
        village = np.zeros(x.shape)
        nearest = np.full(x.shape, 99.0)
        for hx, hz, *_ in self.houses + [self.church, self.yard]:
            d = np.hypot(x - hx, z - hz)
            nearest = np.minimum(nearest, d)
        village = (1.0 - smoothstep(0.85, 1.9, nearest + 0.3 * wobble)) * smoothstep(1.0, 1.3, s)
        shingle = ford * (1.0 - smoothstep(1.0, 2.0, s)) * (s > 0.9)
        dirt = np.clip(np.maximum(np.maximum(road, village * 0.85), np.maximum(shingle * 0.75, pad * 0.8)), 0.0, 1.0)

        crop = np.zeros(x.shape)
        for cx, cz, hw, hd, turn in self.crops:
            c, sn = math.cos(math.radians(turn)), math.sin(math.radians(turn))
            u = (x - cx) * c + (z - cz) * sn
            v = -(x - cx) * sn + (z - cz) * c
            crop = np.maximum(crop, (1.0 - smoothstep(hw - 0.14, hw, np.abs(u))) * (1.0 - smoothstep(hd - 0.14, hd, np.abs(v))))
        crop = crop * (1.0 - smoothstep(0.2, 0.5, dirt))

        # Woods: those of the field, and the forest that frames it past its edge.
        wood = np.zeros(x.shape)
        ragged = n[5].even(x, z, 0.6)
        for wx, wz, r in self.woods:
            d = np.hypot(x - wx, z - wz) + 0.5 * ragged
            wood = np.maximum(wood, 1.0 - smoothstep(r * 0.72, r * 1.05, d))
        past = np.maximum(np.abs(x) - FIELD[0] / 2, np.abs(z) - FIELD[1] / 2)
        frame = smoothstep(0.6, 3.2, past) * smoothstep(-0.12, 0.2, n[5].even(x, z, 0.07, 3, 40.0))
        wood = np.maximum(wood, frame)
        wood = wood * smoothstep(1.35, 2.4, s) * (1.0 - smoothstep(0.1, 0.5, dirt)) * (1.0 - smoothstep(0.1, 0.5, crop)) * (1.0 - smoothstep(5.0, 9.0, upland))

        wet = np.zeros(x.shape)
        for mx, mz, r in self.marsh:
            d = np.hypot(x - mx, z - mz) + 0.3 * ragged
            wet = np.maximum(wet, 1.0 - smoothstep(r * 0.6, r, d))
        wet = wet * smoothstep(0.98, 1.1, s) * (1.0 - smoothstep(0.2, 0.6, dirt))
        wood = wood * (1.0 - wet)

        return {"h": h, "s": s, "dirt": dirt, "crop": crop, "wood": wood, "wet": wet, "village": village, "nearest": nearest, "past": past, "out": out}

    def height(self, x, z):
        """The ground's height at one place."""
        return float(self.figures(np.array([x]), np.array([z]))["h"][0])


def axis_lines(half):
    """The grid's lines along one axis: `CELL` apart over the field and its margin, then farther and farther apart."""
    n = int(round((half + MARGIN) / CELL))
    inner = [k * CELL for k in range(-n, n + 1)]
    far = []
    step = CELL
    at = half + MARGIN
    while at < FAR:
        step = min(STEP_MAX, step * STEP_GROWS)
        at += step
        far.append(at)
    return [-v for v in reversed(far)] + inner + far, len(far), len(inner)


def footprint(x, z, hx, hz, turn, w, d, pad):
    """Whether the places (x, z) are within `pad` of a house's walls: it stands at (hx, hz), turned `turn` degrees as Blender turns it."""
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    bx = x - hx
    by = -(z - hz)
    u = bx * c + by * s
    v = -bx * s + by * c
    return (np.abs(u) < w / 2 + pad) & (np.abs(v) < d / 2 + pad)


HOUSE = (0.95, 0.72, 0.5)     # a cottage: along, across, to the eaves
CHURCH = (1.25, 0.72, 0.62)
CHURCH_GROUND = (CHURCH[0] + 0.4, CHURCH[1], 0.26)   # the ground a church keeps: along, across, and about it
MILL_R = 0.5
MILL_OFF = 0.5                # the mill's middle from its yard's, along it


def cottage(p, rng, x, y, z, turn, roof, wall, size=HOUSE):
    """A cottage: plastered walls on a stone footing, a steep roof with eaves, a chimney, a door and windows."""
    w, d, h = size
    m = T(x, y, z) @ R(turn, "Z")
    p.box("Stone", m @ T(0, 0, -0.2) @ S(w + 0.05, d + 0.05, 0.56), bevel=0.012, segments=1)
    p.box(wall, m @ T(0, 0, 0.08 + h / 2) @ S(w, d, h), bevel=0.01, segments=1)
    # A gabled roof: a prism along the house, its ridge up, over the eaves.
    rh = 0.78 * d
    p.prism(roof, m @ T(0, 0, 0.08 + h - 0.006) @ S(w + 0.12, d + 0.16, rh))
    p.box("Stone", m @ T(w * 0.28, 0.0, 0.08 + h + rh * 0.62) @ S(0.12, 0.12, 0.3))
    p.box("Timber", m @ T(-0.2 * w, -d / 2 - 0.004, 0.08 + 0.19) @ S(0.17, 0.014, 0.36))
    for wx in (0.14, 0.34):
        p.box("Window", m @ T(wx * w, -d / 2 - 0.004, 0.08 + 0.3) @ S(0.11, 0.012, 0.13))
    p.box("Window", m @ T(0.0, d / 2 + 0.004, 0.08 + 0.3) @ S(0.11, 0.012, 0.13))


def church(p, rng, x, y, z, turn):
    """A church: a nave, a tower at its west end with a spire. It stands in the middle of its ground."""
    w, d, h = CHURCH
    m = T(x, y, z) @ R(turn, "Z") @ T(0.2, 0, 0)
    p.box("Stone", m @ T(0, 0, -0.2) @ S(w + 0.06, d + 0.06, 0.56), bevel=0.012, segments=1)
    p.box("Wall", m @ T(0, 0, 0.08 + h / 2) @ S(w, d, h), bevel=0.01, segments=1)
    rh = 0.8 * d
    p.prism("RoofSlate", m @ T(0, 0, 0.08 + h - 0.006) @ S(w + 0.1, d + 0.14, rh))
    # The tower at its west end, a spire on it.
    tw = 0.5
    th = 1.45
    tx = -w / 2 - tw / 2 + 0.1
    p.box("Wall", m @ T(tx, 0, 0.08 + th / 2) @ S(tw, tw, th), bevel=0.012, segments=1)
    p.cyl("RoofSlate", m @ T(tx, 0, 0.08 + th + 0.36) @ R(45, "Z") @ S(tw * 0.78, tw * 0.78, 0.76), segs=4, top=0.0, flat=True)
    p.box("Window", m @ T(tx, -tw / 2 - 0.004, 0.08 + th - 0.3) @ S(0.12, 0.012, 0.22))
    p.box("Timber", m @ T(tx, -tw / 2 - 0.004, 0.08 + 0.2) @ S(0.18, 0.014, 0.38))
    for wx in (-0.2, 0.2):
        p.box("Window", m @ T(wx * w + 0.1, -d / 2 - 0.004, 0.08 + 0.34) @ S(0.1, 0.012, 0.26))


def mill(rng, x, y, z, turn):
    """A windmill: a tower that tapers, a cap, and its sails on their own node (`Sails`: the page turns them about its Y here, its Z there)."""
    root = empty("Mill", None, (x, y, z), (0, 0, turn))
    body = Part("MillBody")
    body.cyl("Stone", T(0, 0, -0.1) @ S(MILL_R + 0.04, MILL_R + 0.04, 0.5), segs=12)
    body.cyl("Wall", T(0, 0, 0.9) @ S(MILL_R, MILL_R, 1.6), segs=12, top=0.68)
    body.cyl("RoofDark", T(0, 0, 1.92) @ S(0.42, 0.42, 0.46), segs=12, top=0.1)
    body.box("Timber", T(0, -MILL_R + 0.02, 0.24) @ S(0.2, 0.03, 0.4))
    body.box("Window", T(0, -0.42, 1.0) @ S(0.11, 0.03, 0.14))
    body.cyl("Timber", T(0, -0.42, 1.62) @ R(90, "X") @ S(0.045, 0.045, 0.3), segs=8)
    body.build(root)
    sails = Part("Sails")
    for k in range(4):
        m = R(90 * k + 12, "Y")
        sails.box("Timber", m @ T(0, 0, 0.5) @ S(0.035, 0.03, 1.0))
        sails.box("Canvas", m @ T(0.12, 0.0, 0.58) @ S(0.2, 0.012, 0.74))
    sails.build(root, at=(0, -0.58, 1.62))
    return root


def mill_yard(p, rng, x, y, z, turn, height):
    """
    The mill's yard: a low wall of stone about the ground the church has on the other side, the mill at its
    end (`MILL_OFF` along it), a rick and sacks in it. `height`: of a place in the yard's own frame, the ground's.
    """
    w, d, pad = CHURCH_GROUND
    half = w / 2 + pad - 0.06
    side = d / 2 + pad - 0.06
    m = T(x, y, 0) @ R(turn, "Z")

    def wall(u0, v0, u1, v1):
        # A run of wall in short lengths, each on the ground under it.
        n = max(1, round(math.hypot(u1 - u0, v1 - v0) / 0.3))
        for k in range(n):
            ua, va = u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n
            ub, vb = u0 + (u1 - u0) * (k + 1) / n, v0 + (v1 - v0) * (k + 1) / n
            um, vm = (ua + ub) / 2, (va + vb) / 2
            long = math.hypot(ub - ua, vb - va) + 0.02
            p.box("Stone", m @ T(um, vm, height(um, vm) + 0.07) @ R(math.degrees(math.atan2(vb - va, ub - ua)), "Z") @ S(long, 0.085, rng.uniform(0.3, 0.36)), bevel=0.012, segments=1)

    # All round, the mill built into its end; a gap in the long side to the south for a gate.
    wall(-half, -side, half, -side)
    wall(-half, -side, -half, side)
    wall(half, -side, half, side)
    wall(-half, side, -0.62, side)
    wall(-0.28, side, half, side)
    for u, v, r in ((-0.72, 0.22, 0.2), (-0.33, -0.2, 0.15)):
        p.cyl("Hay", m @ T(u, v, height(u, v) + r * 0.8) @ S(r, r, r * 1.7), segs=9, top=0.3)
    for u, v, t in ((-0.86, -0.3, 20), (-0.7, -0.36, -15), (-0.24, 0.3, 40)):
        p.box("Canvas", m @ T(u, v, height(u, v) + 0.07) @ R(t, "Z") @ S(0.17, 0.11, 0.12), bevel=0.03, segments=2)


def bridge(p, half):
    """A stone bridge along X over the river: a deck that rises to its middle, parapets, piers in the water."""
    parts = 14

    def deck(t):
        return BRIDGE_ENDS + BRIDGE_HUMP * math.sin(math.pi * t)

    for k in range(parts):
        t0, t1 = k / parts, (k + 1) / parts
        x0, x1 = -half + 2 * half * t0, -half + 2 * half * t1
        z0, z1 = deck(t0), deck(t1)
        mid = (x0 + x1) / 2
        length = math.hypot(x1 - x0, z1 - z0) + 0.012
        tilt = -math.degrees(math.atan2(z1 - z0, x1 - x0))
        at = T(mid, 0, (z0 + z1) / 2) @ R(tilt, "Y")
        p.box("Paving", at @ T(0, 0, -0.07) @ S(length, 2 * BRIDGE_WIDE, 0.14))
        for side in (-1, 1):
            p.box("Stone", at @ T(0, side * (BRIDGE_WIDE - 0.045), 0.06) @ S(length, 0.09, 0.26), bevel=0.012, segments=1)
        # Under the deck: the banks' abutments are whole, the water's span is carried on two piers.
        low = (z0 + z1) / 2 - 0.12
        if abs(mid) > half * 0.62:
            p.box("StoneDark", T(mid, 0, (low - 0.7) / 2) @ S(x1 - x0 + 0.01, 2 * BRIDGE_WIDE - 0.1, low + 0.7))
    for px in (-half * 0.24, half * 0.24):
        top = deck(0.5 + px / (2 * half)) - 0.12
        p.box("StoneDark", T(px, 0, (top - 0.7) / 2) @ S(0.3, 2 * BRIDGE_WIDE + 0.14, top + 0.7), bevel=0.02, segments=1)
    # A post at each corner.
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box("Stone", T(sx * (half - 0.06), sy * (BRIDGE_WIDE - 0.045), BRIDGE_ENDS + 0.16) @ S(0.16, 0.16, 0.4), bevel=0.015, segments=1)


def land(name):
    def make(rng):
        return build_land(name, rng)
    return make


def build_land(name, rng):
    c = Country(name)
    xs, far_x, nx = axis_lines(FIELD[0] / 2)
    zs, far_z, nz = axis_lines(FIELD[1] / 2)
    X, Z = np.meshgrid(np.array(xs), np.array(zs))
    f = c.figures(X, Z)
    H = f["h"].copy()

    # The fine grid: its heights as the sidecar has them, to the sixteen bits of its step.
    fine = (slice(far_z, far_z + nz), slice(far_x, far_x + nx))
    h_min = math.floor(float(H[fine].min()) * 100.0) / 100.0
    q = np.clip(np.rint((H[fine] - h_min) / HEIGHT_STEP), 0, 65535).astype(np.uint16)
    H[fine] = h_min + q.astype(np.float64) * HEIGHT_STEP

    # Its kinds.
    hf = H[fine]
    gz, gx = np.gradient(hf, CELL)
    slope = np.hypot(gx, gz)
    fx, fz = X[fine], Z[fine]
    kind = np.full(hf.shape, K["grassland"], dtype=np.uint8)
    kind[(f["crop"][fine] > 0.5) | (f["dirt"][fine] > 0.5)] = K["plains"]
    kind[hf > 0.92] = K["hills"]
    kind[slope > 0.8] = K["mountains"]
    kind[f["wood"][fine] > 0.5] = K["forest"]
    kind[f["wet"][fine] > 0.5] = K["marsh"]
    kind[(f["nearest"][fine] < 1.45) & (hf > 0.0)] = K["urban"]
    kind[hf < -0.004] = K["crossing"]
    kind[hf < -WADE] = K["water"]
    for hx, hz, turn, _roof, _wall in c.houses:
        kind[footprint(fx, fz, hx, hz, turn, HOUSE[0], HOUSE[1], 0.26)] = K["solid"]
    # The church's ground, and the same ground turned half about: the mill's yard.
    hx, hz, turn = c.church
    ground = footprint(fx, fz, hx, hz, turn, *CHURCH_GROUND)
    kind[ground | ground[::-1, ::-1]] = K["solid"]
    # A battle is fair: what one side has, the other has, to the point.
    if not np.array_equal(kind, kind[::-1, ::-1]) or not np.array_equal(q, q[::-1, ::-1]):
        raise SystemExit("%s: the field is not the same turned half about" % name)

    # The mesh: a vertex a crossing of the grid's lines; each square two triangles, cut from its north-west
    # corner to its south-east (`land.ts` reads a height the same way).
    cols, rows = len(xs), len(zs)
    verts = np.stack([X.ravel(), -Z.ravel(), H.ravel()], axis=1)
    i, j = np.meshgrid(np.arange(cols - 1), np.arange(rows - 1))
    a = (j * cols + i).ravel()
    b = a + 1
    cc = a + cols
    d = cc + 1
    faces = np.concatenate([np.stack([a, cc, d], axis=1), np.stack([a, d, b], axis=1)])
    me = bpy.data.meshes.new("Land")
    me.from_pydata(verts.tolist(), [], faces.tolist())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    # What is painted on the ground, a weight a channel: bare earth, crop, woodland floor, wet.
    paint = np.stack([f["dirt"].ravel(), f["crop"].ravel(), f["wood"].ravel(), f["wet"].ravel()], axis=1).astype(np.float32)
    attr = me.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="POINT")
    attr.data.foreach_set("color", paint.ravel())
    me.color_attributes.active_color = attr
    me.materials.append(material("Land"))
    ob = bpy.data.objects.new("Land", me)
    bpy.context.scene.collection.objects.link(ob)

    # What stands on it.
    scenery = Part("Scenery")
    for hx, hz, turn, roof, wall in c.houses:
        cottage(scenery, rng, hx, -hz, c.height(hx, hz), turn, roof, wall)
    church(scenery, rng, c.church[0], -c.church[1], c.height(c.church[0], c.church[1]), c.church[2])
    if c.river:
        bridge(scenery, c.bridge_half)
    solids = []
    for rx, rz, r in c.rocks:
        z0 = c.height(rx, rz)
        at = (rx, -rz, z0 + r * 0.3)
        scenery.ico("Rock", T(*at) @ R(rng.uniform(0, 360), "Z") @ S(r * 1.15, r * rng.uniform(0.85, 1.1), r * rng.uniform(0.62, 0.85)), subdivisions=2, warp=warped_at(at, jitter(rng, 0.2)))
        at = (rx + r * 0.9, -rz + r * 0.4, z0 + r * 0.12)
        scenery.ico("RockDark", T(*at) @ R(rng.uniform(0, 360), "Z") @ S(r * 0.5, r * 0.42, r * 0.34), subdivisions=1, warp=warped_at(at, jitter(rng, 0.2)))
        solids += [rx, rz, r]
    # Stooks in the crop.
    for cx, cz, hw, hd, turn in MAPS[name]["crops"]:
        for k in range(3):
            ox, oz = rng.uniform(-hw * 0.6, hw * 0.6), rng.uniform(-hd * 0.6, hd * 0.6)
            for sx, sz in ((cx + ox, cz + oz), (-cx - ox, -cz - oz)):
                sx, sz = round(sx, 3), round(sz, 3)
                scenery.cyl("Hay", T(sx, -sz, c.height(sx, sz) + 0.17) @ S(0.2, 0.2, 0.36), segs=9, top=0.25)
                solids += [sx, sz, 0.17]
    yx, yz, yt = c.yard
    ya = math.radians(yt)

    def yard_height(u, v):
        # From the yard's own frame (Blender's, turned) to the land's.
        bx = yx + u * math.cos(ya) - v * math.sin(ya)
        by = -yz + u * math.sin(ya) + v * math.cos(ya)
        return c.height(bx, -by)

    mill_yard(scenery, rng, yx, -yz, 0.0, yt, yard_height)
    scenery.build(None, sharp=42)
    mill(rng, c.mill[0], -c.mill[1], c.height(c.mill[0], c.mill[1]), c.mill[2])

    # Trees: where the woods are, well apart on the field (a tank passes between two), and a few alone.
    trees = []
    placed = {}

    def clear(x, z, gap):
        gx0, gz0 = int(math.floor(x / 2.7)), int(math.floor(z / 2.7))
        for gi in range(gx0 - 1, gx0 + 2):
            for gj in range(gz0 - 1, gz0 + 2):
                for px, pz, pg in placed.get((gi, gj), ()):
                    if math.hypot(px - x, pz - z) < max(gap, pg):
                        return False
        return True

    # Each with its twin, turned half about the middle: the places are tried over the western half.
    count = 3600
    cx = np.array([rng.uniform(-32.0, 0.0) for _ in range(count)])
    cz = np.array([rng.uniform(-28.0, 28.0) for _ in range(count)])
    cf = c.figures(cx, cz)
    pines = c.n[8].even(cx, cz, 0.11)
    deploy = MAPS[name]["deploy"]
    for k in range(count):
        x, z = float(cx[k]), float(cz[k])
        wood, s, past = float(cf["wood"][k]), float(cf["s"][k]), float(cf["past"][k])
        on_field = past < 0.6
        u = rng.random()
        lone = wood < 0.08 and s > 2.2 and float(cf["dirt"][k]) < 0.05 and float(cf["crop"][k]) < 0.05 and float(cf["nearest"][k]) > 2.4 and float(cf["h"][k]) < 4.0
        if lone and on_field and abs(abs(x) - abs(deploy[0])) < 3.2 and abs(z) < 4.6:
            lone = False
        if wood > 0.45 and u < 0.9:
            gap = 1.3 if on_field else 1.15 + 0.9 * smoothstep(0.0, 14.0, float(cf["out"][k]))
            which = 1 if pines[k] > 0.12 else (2 if rng.random() < 0.22 else 0)
        elif lone and u < 0.012:
            gap = 2.6
            which = 2 if rng.random() < 0.3 else 0
        elif (0.12 < wood <= 0.45 or (1.12 < s < 1.7 and float(cf["dirt"][k]) < 0.2)) and u < 0.3 and float(cf["nearest"][k]) > 1.6:
            gap = 0.75
            which = 3
        else:
            continue
        if not clear(x, z, gap) or not clear(-x, -z, gap) or 2.0 * math.hypot(x, z) < gap:
            continue
        size = rng.uniform(0.82, 1.22) * (1.0 + 0.25 * smoothstep(0.0, 10.0, float(cf["out"][k])))
        for px, pz in ((x, z), (-x, -z)):
            px, pz = round(px, 3), round(pz, 3)
            placed.setdefault((int(math.floor(px / 2.7)), int(math.floor(pz / 2.7))), []).append((px, pz, gap))
            # The twin is as big, turned and leaning its own way.
            trees += [px, pz, round(float(cf["h"][k]) - 0.03, 3), which, round(size, 3), round(rng.uniform(0, math.tau), 3)]
            if which != 3 and abs(px) < FIELD[0] / 2 + 1.0 and abs(pz) < FIELD[1] / 2 + 1.0:
                solids += [px, pz, round(0.1 * size, 3)]

    sidecar = {
        "name": name,
        "size": list(FIELD),
        "cell": CELL,
        "cols": nx,
        "rows": nz,
        "origin": [xs[far_x], zs[far_z]],
        "heights": {"min": h_min, "step": HEIGHT_STEP, "data": base64.b64encode(q.astype("<u2").tobytes()).decode("ascii")},
        "kinds": base64.b64encode(kind.tobytes()).decode("ascii"),
        "bridge": {"at": [0.0, 0.0], "half": [round(c.bridge_half, 4), BRIDGE_WALK], "ends": BRIDGE_ENDS, "hump": BRIDGE_HUMP} if c.river else None,
        "deploy": [[deploy[0], deploy[1]], [-deploy[0], -deploy[1]]],
        "town": list(MAPS[name]["town"]),
        "mill": [c.mill[0], c.mill[1], math.radians(c.mill[2])],
        "trees": trees,
        "treeKinds": list(TREES),
        "solids": [round(v, 3) for v in solids],
    }
    counts = {KINDS[k]: int((kind == k).sum()) for k in range(len(KINDS)) if (kind == k).any()}
    return {
        "kind": "land",
        "_colors": True,
        "_sidecar": sidecar,
        "_check": {"x": X.ravel(), "z": Z.ravel(), "h": H.ravel(), "paint": paint},
        "_note": "grid %d by %d, %d trees, %d solids, kinds %s" % (nx, nz, len(trees) // 6, len(solids) // 3, counts),
    }


# ---------------------------------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------------------------------

ASSETS = {
    "infantry": infantry,
    "armour": armour,
    "artillery": artillery,
    "oak": oak,
    "pine": pine,
    "birch": birch,
    "bush": bush,
    "tuft": tuft,
    "flower": flower,
    "flagpole": flagpole,
    "cloud": cloud,
}
for _name in MAPS:
    ASSETS["land-" + _name] = land(_name)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


def export(path, colors=False):
    """Writes the scene as a GLB; `colors`: with each mesh's vertex colours (weights and shades: see the head of this file)."""
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE" if colors else "NONE",
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_merge_animation="ACTION",
        export_force_sampling=True,
        export_optimize_animation_size=False,
        export_frame_range=False,
    )


def open_glb(path):
    """A GLB's JSON and its binary chunk."""
    with open(path, "rb") as f:
        data = f.read()
    length = struct.unpack_from("<I", data, 12)[0]
    j = json.loads(data[20:20 + length])
    at = 20 + length
    blob = data[at + 8:at + 8 + struct.unpack_from("<I", data, at)[0]] if at < len(data) else b""
    return len(data), j, blob


COMPONENT = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def accessor(j, blob, index):
    """An accessor of a GLB as rows of floats (a normalized one as shares of 1)."""
    acc = j["accessors"][index]
    view = j["bufferViews"][acc["bufferView"]]
    dtype = np.dtype(COMPONENT[acc["componentType"]])
    width = WIDTH[acc["type"]]
    start = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = view.get("byteStride") or dtype.itemsize * width
    count = acc["count"]
    raw = np.frombuffer(blob, dtype=np.uint8, count=stride * (count - 1) + dtype.itemsize * width, offset=start)
    rows = np.lib.stride_tricks.as_strided(raw, shape=(count, dtype.itemsize * width), strides=(stride, 1))
    out = np.frombuffer(np.ascontiguousarray(rows).tobytes(), dtype=dtype).reshape(count, width).astype(np.float64)
    if acc.get("normalized"):
        out = out / float(np.iinfo(dtype).max)
    return out


def read_glb(path):
    """What a GLB holds, from its JSON chunk: for the manifest, and a check of what was written."""
    size, j, _blob = open_glb(path)
    lo = [math.inf] * 3
    hi = [-math.inf] * 3
    tris = 0
    coloured = 0
    for mesh in j.get("meshes", []):
        for prim in mesh["primitives"]:
            acc = j["accessors"][prim["attributes"]["POSITION"]]
            if "indices" in prim:
                tris += j["accessors"][prim["indices"]]["count"] // 3
            if "COLOR_0" in prim["attributes"]:
                coloured += 1
            for i in range(3):
                lo[i] = min(lo[i], acc["min"][i])
                hi[i] = max(hi[i], acc["max"][i])
    clips = {}
    for a in j.get("animations", []):
        end = max(j["accessors"][s["input"]]["max"][0] for s in a["samplers"])
        start = min(j["accessors"][s["input"]]["min"][0] for s in a["samplers"])
        clips[a["name"]] = {"seconds": round(end, 4), "from": round(start, 4), "channels": len(a["channels"])}
    return {
        "bytes": size,
        "nodes": [n.get("name", "?") for n in j.get("nodes", [])],
        "materials": [m.get("name", "?") for m in j.get("materials", [])],
        "triangles": tris,
        "coloured": coloured,
        "clips": clips,
        "meshBounds": [[round(v, 3) for v in lo], [round(v, 3) for v in hi]],
    }


def check_land(path, check):
    """
    The land as its GLB holds it against the figures it was made from: every vertex at its place and height,
    with its four weights. The sidecar's heights are the same figures: what the battle is fought on is what
    is drawn.
    """
    _size, j, blob = open_glb(path)
    mesh = next(m for m in j["meshes"] if m.get("name") == "Land")
    if len(mesh["primitives"]) != 1:
        raise SystemExit("%s: the land in %d primitives" % (path, len(mesh["primitives"])))
    attrs = mesh["primitives"][0]["attributes"]
    if "COLOR_0" not in attrs:
        raise SystemExit("%s: the land has no vertex colours" % path)
    pos = accessor(j, blob, attrs["POSITION"])
    col = accessor(j, blob, attrs["COLOR_0"])
    if col.shape[1] != 4:
        raise SystemExit("%s: the land's vertex colours have %d channels, not 4" % (path, col.shape[1]))
    want = {}
    for k in range(len(check["x"])):
        want[(round(float(check["x"][k]) * 1000), round(float(check["z"][k]) * 1000))] = k
    if len(pos) != len(want):
        raise SystemExit("%s: %d vertices of land for a grid of %d" % (path, len(pos), len(want)))
    worst_h = 0.0
    worst_c = 0.0
    for k in range(len(pos)):
        i = want.get((round(float(pos[k][0]) * 1000), round(float(pos[k][2]) * 1000)))
        if i is None:
            raise SystemExit("%s: a vertex at %s is on no line of the grid" % (path, pos[k].tolist()))
        worst_h = max(worst_h, abs(float(pos[k][1]) - float(check["h"][i])))
        worst_c = max(worst_c, float(np.abs(col[k] - check["paint"][i]).max()))
    if worst_h > 2e-4 or worst_c > 2e-3:
        raise SystemExit("%s: the GLB is off its figures by %.6f in height, %.6f in a weight" % (path, worst_h, worst_c))
    return "checked %d vertices against their figures: off by %.1e in height, %.1e in a weight" % (len(pos), worst_h, worst_c)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = DEFAULT_OUT
    only = []
    i = 0
    while i < len(argv):
        if argv[i] == "--out":
            out = os.path.abspath(argv[i + 1])
            i += 2
        elif argv[i] == "--only":
            i += 1
            while i < len(argv) and not argv[i].startswith("--"):
                only.append(argv[i])
                i += 1
        else:
            raise SystemExit("unknown argument " + argv[i])
    unknown = [n for n in only if n not in ASSETS]
    if unknown:
        raise SystemExit("no such model: " + ", ".join(unknown))
    os.makedirs(out, exist_ok=True)
    manifest_path = os.path.join(out, "manifest.json")
    manifest = {"fps": FPS, "field": list(FIELD), "maps": list(MAPS), "models": {}}
    if only and os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf8") as f:
            manifest["models"] = {k: v for k, v in json.load(f)["models"].items() if k in ASSETS}
    total = 0
    for name, make in ASSETS.items():
        if only and name not in only:
            continue
        reset()
        # The same piece from the same name: no clock, no machine in it.
        info = make(random.Random(zlib.crc32(name.encode())))
        colors = info.pop("_colors", False)
        sidecar = info.pop("_sidecar", None)
        check = info.pop("_check", None)
        note = info.pop("_note", None)
        stash_actions()
        path = os.path.join(out, name + ".glb")
        export(path, colors)
        got = read_glb(path)
        total += got["bytes"]
        info["clips"] = {k: v["seconds"] for k, v in got["clips"].items()}
        manifest["models"][name] = info
        print("== %s: %d bytes, %d triangles, bounds %s" % (name, got["bytes"], got["triangles"], got["meshBounds"]))
        print("   nodes: %s" % ", ".join(got["nodes"]))
        print("   materials: %s" % ", ".join(got["materials"]))
        if colors and got["coloured"] == 0:
            raise SystemExit("%s: no vertex colours were written" % name)
        if note:
            print("   " + note)
        if check is not None:
            print("   " + check_land(path, check))
        if sidecar is not None:
            side = os.path.join(out, name + ".json")
            with open(side, "w", encoding="utf8", newline="\n") as f:
                json.dump(sidecar, f, separators=(",", ":"))
                f.write("\n")
            print("   wrote %s (%d bytes)" % (side, os.path.getsize(side)))
        for clip, c in got["clips"].items():
            print("   clip %s: %.3f s from %.3f, %d channels" % (clip, c["seconds"], c["from"], c["channels"]))
    with open(manifest_path, "w", encoding="utf8", newline="\n") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)
        f.write("\n")
    print("wrote %s (%d models, %d bytes of GLB)" % (manifest_path, len(manifest["models"]), total))


main()
