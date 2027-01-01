"""
The battle diorama's models (ADR-1265 to ADR-1269): what grows and stands on the land, and the countryballs,
made in Blender by this script and exported as GLB, one file a piece, beside the page that loads them
(`src/app/diorama/models/`).

    blender --background --factory-startup --python tools/diorama/build_assets.py -- [--out DIR] [--only NAME ...]

(`npm run diorama:assets` runs it with the Blender on the PATH, or the one `BLENDER` names.)

Everything is built from code: bmesh primitives and arrays of numbers, no file read, no texture. What the page
needs to know of a piece (a ball's radius, its clips, a tree's height) is written to `manifest.json`. The ground
itself is the page's to make (`src/app/diorama/terrain.ts`, ADR-1268): a house, a bridge or a mill here is a
piece it sets where its country has one.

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
  - A hero (ADR-1336) is a ball too, its crew's, up through the roof of the vehicle it is named for: the same
    nodes and clips, its turret's piece `House` under `Turret` (the clips move the one, the page turns the other).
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
    "Beret": "#b8352a",
    "BeretBand": "#3a2a26",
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
    "Pane": "#9fc0cf",
    "Shutter": "#3f6f66",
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
    # The ships (ADR-1293).
    "ShipGrey": "#93a0a8",
    "ShipDark": "#5f6a72",
    "ShipRed": "#a8483c",
    "Deck": "#c6a26c",
    "FlightDeck": "#77735f",
    "DeckLine": "#f1ead6",
    "Funnel": "#3d4348",
    "Cargo": "#8a7350",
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

    def ring(self, mat, m, inner, outline=0.0, segs=24, **kw):
        """A ring of radius 1 and height 1 along Z about the origin through `m`, open to `inner` of its radius: a wheel's rim."""
        tmp = bmesh.new()
        rows = []
        for i in range(segs):
            c, s = math.cos(math.tau * i / segs), math.sin(math.tau * i / segs)
            rows.append([tmp.verts.new((c * k, s * k, z)) for k, z in ((1.0, 0.5), (inner, 0.5), (inner, -0.5), (1.0, -0.5))])
        for i in range(segs):
            a, b = rows[i], rows[(i + 1) % segs]
            for k in range(4):
                tmp.faces.new([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]])
        bmesh.ops.transform(tmp, matrix=m, verts=tmp.verts[:])
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        self._take(tmp, mat, outline, **kw)

    def _sheet(self, tmp, mat, m, thick, outline):
        """A sheet of `tmp` through `m`, `thick` through, with its line."""
        bmesh.ops.transform(tmp, matrix=m, verts=tmp.verts[:])
        tmp.normal_update()
        bmesh.ops.solidify(tmp, geom=tmp.faces[:], thickness=thick)
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        self._take(tmp, mat, outline)

    def sail(self, mat, m, belly, foot=1.0, thick=0.012, outline=0.01):
        """A square sail of side 1 in YZ about the origin through `m`, blown out by `belly` to +X; `foot`: how much wider it is at its foot."""
        tmp = bmesh.new()
        bmesh.ops.create_grid(tmp, x_segments=6, y_segments=5, size=0.5, matrix=Matrix(), calc_uvs=False)
        for v in tmp.verts:
            y, z = v.co.x, v.co.y
            v.co = Vector((belly * (1 - (2 * y) ** 2) * (1 - (2 * z) ** 2), y * (1 + (foot - 1) * (0.5 - z)), z))
        self._sheet(tmp, mat, m, thick, outline)

    def jib(self, mat, a, b, c, thick=0.01, outline=0.008):
        """A three-cornered sail by its corners."""
        tmp = bmesh.new()
        tmp.faces.new([tmp.verts.new(v) for v in (a, b, c)])
        self._sheet(tmp, mat, Matrix(), thick, outline)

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
        # As round as the ball's own line: twelve sides showed as corners in a close view. Its line is a dark
        # eye a little larger under the white one, not a shell about it: a shell sunk in the ball showed as a
        # crescent on one side and nothing on the other.
        eye.sphere("Outline", S((EYE_RX + 0.03) * r, 0.062 * r, (EYE_RZ + 0.03) * r), segs=28, rings=14)
        eye.sphere("Eye", S(EYE_RX * r, 0.075 * r, EYE_RZ * r), segs=28, rings=14)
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


def foot_clips(r, rig, base, helmet_ob, rifle_ob):
    """How one on foot moves: a ball of radius `r`, what it wears and what it carries."""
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


def infantry(rng, grenadier=False):
    """
    A rifleman: the ball under a steel helmet tipped back, its rifle afloat at its right. A grenadier (the
    game's anti-tank troops, drawn as the diorama's own) is told from it at a glance and from above: a red beret
    for the helmet, a launcher's fat tube for the rifle, stick grenades at its side.
    """
    r = 0.3
    root, rig, base, head = ball("Grenadier" if grenadier else "Infantry", r)

    helmet = Part("Helmet")
    if grenadier:
        # A beret pulled down to one side, its band, a badge at the front.
        helmet.sphere("Beret", T(0.1 * r, 0.04 * r, 0.7 * r) @ R(-14, "Y") @ S(1.02 * r, 0.98 * r, 0.3 * r), outline=OUTLINE * r * 0.85, segs=24, rings=10)
        helmet.cyl("BeretBand", T(0, 0, 0.56 * r) @ S(0.84 * r, 0.84 * r, 0.1 * r), outline=OUTLINE * r * 0.6, segs=24)
        helmet.cyl("Brass", T(-0.3 * r, -0.74 * r, 0.62 * r) @ R(78, "X") @ S(0.13 * r, 0.13 * r, 0.04 * r), outline=0.02 * r, segs=10)
        # Two stick grenades in its belt, at its left.
        for k, lean in enumerate((16, -12)):
            m = T((0.98 + 0.05 * k) * r, (-0.12 + 0.26 * k) * r, -0.2 * r) @ R(lean, "X") @ R(12, "Y")
            helmet.cyl("Wood", m @ S(0.05 * r, 0.05 * r, 0.6 * r), outline=0.03 * r, segs=6)
            helmet.cyl("SteelDark", m @ T(0, 0, 0.38 * r) @ S(0.11 * r, 0.11 * r, 0.26 * r), outline=0.035 * r, segs=8)
    else:
        helmet.sphere("Helmet", T(0, 0, 0.5 * r) @ S(0.86 * r, 0.86 * r, 0.6 * r), outline=OUTLINE * r * 0.85, segs=24, rings=12)
        helmet.cyl("Helmet", T(0, 0, 0.5 * r) @ S(1.1 * r, 1.1 * r, 0.1 * r), outline=OUTLINE * r * 0.85, segs=24, bevel=0.035 * r, segments=1)
        helmet.cyl("HelmetBand", T(0, 0, 0.6 * r) @ S(0.87 * r, 0.87 * r, 0.1 * r), segs=24)
    helmet_ob = helmet.build(head, rot=(-16, 0, 0))

    rifle = Part("Rifle")
    if grenadier:
        # A launcher: a fat tube half as long again as a rifle, a shield at its mouth, a flare at its tail, a grip under it.
        rifle.cyl("Helmet", T(0, -0.35 * r, 0.06 * r) @ R(90, "X") @ S(0.15 * r, 0.15 * r, 2.3 * r), outline=0.045 * r, segs=12)
        rifle.cyl("SteelDark", T(0, -1.5 * r, 0.06 * r) @ R(90, "X") @ S(0.19 * r, 0.19 * r, 0.16 * r), outline=0.04 * r, segs=12)
        rifle.cyl("SteelDark", T(0, 0.86 * r, 0.06 * r) @ R(-90, "X") @ S(0.24 * r, 0.24 * r, 0.3 * r), outline=0.04 * r, segs=12, top=0.55)
        rifle.box("Steel", T(0, -0.95 * r, 0.3 * r) @ S(0.36 * r, 0.05 * r, 0.3 * r), outline=0.035 * r, bevel=0.02 * r, segments=1)
        rifle.box("Wood", T(0, -0.3 * r, -0.2 * r) @ R(-14, "X") @ S(0.11 * r, 0.14 * r, 0.3 * r), outline=0.04 * r, bevel=0.03 * r, segments=1)
        rifle_ob = rifle.build(rig, at=(-1.22 * r, -0.15 * r, 0.78 * r))
        empty("Muzzle", rifle_ob, at=(0, -1.6 * r, 0.06 * r))
    else:
        rifle.box("Wood", T(0, 0.3 * r, -0.07 * r) @ R(-12, "X") @ S(0.15 * r, 0.75 * r, 0.24 * r), outline=0.045 * r, bevel=0.035 * r, segments=1)
        rifle.box("Wood", T(0, -0.25 * r, 0.0) @ S(0.13 * r, 0.6 * r, 0.14 * r), outline=0.045 * r, bevel=0.03 * r, segments=1)
        rifle.cyl("SteelDark", T(0, -0.72 * r, 0.035 * r) @ R(90, "X") @ S(0.05 * r, 0.05 * r, 0.75 * r), outline=0.04 * r, segs=8)
        rifle_ob = rifle.build(rig, at=(-1.2 * r, -0.15 * r, 0.7 * r))
        empty("Muzzle", rifle_ob, at=(0, -1.1 * r, 0.035 * r))

    foot_clips(r, rig, base, helmet_ob, rifle_ob)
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


def gun_clips(r, rig, base, barrel_ob, wheels, rise):
    """How a gun on two wheels moves, its barrel laid `rise` degrees high."""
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


def artillery(rng, name="Artillery", rise=24, twin=False):
    """A field gun: the ball between two wheels, the barrel out of its brow, a trail behind. `twin`: an anti-aircraft
    gun, two thin barrels laid high."""
    r = 0.27
    wheel_r = 0.9 * r
    lift = 0.2 * r
    root, rig, base, head = ball(name, r, lift)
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
    up = 44 if not twin else 58
    seat = on_ball(r, 0, up)
    barrel = Part("Barrel")
    barrel.sphere("Steel", S(0.34 * r, 0.26 * r, 0.3 * r), outline=0.05 * r, segs=12, rings=6)
    for off in ((-0.14, 0.14) if twin else (0.0,)):
        wide = 0.085 if twin else 0.15
        barrel.cyl("SteelDark", T(off * r, -0.85 * r, 0) @ R(90, "X") @ S(wide * r, wide * r, 1.75 * r), outline=0.05 * r, segs=12, top=0.82)
        barrel.cyl("Steel", T(off * r, -1.7 * r, 0) @ R(90, "X") @ S((wide + 0.03) * r, (wide + 0.03) * r, 0.2 * r), outline=0.045 * r, segs=12, bevel=0.02 * r, segments=1)
    if twin:
        # A ring sight over the breech.
        barrel.cyl("Steel", T(0, 0.05 * r, 0.3 * r) @ R(90, "X") @ S(0.14 * r, 0.14 * r, 0.03 * r), outline=0.03 * r, segs=10)
    barrel_ob = barrel.build(base)
    barrel_ob.matrix_local = T(0, 0, r) @ T(*seat.translation) @ R(-rise, "X")
    empty("Muzzle", barrel_ob, at=(0, -1.85 * r, 0))
    gun_clips(r, rig, base, barrel_ob, wheels, rise)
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


def palm(rng):
    """A palm of a dry country's pools: a leaning stem, a crown of fronds that hang."""
    root = empty("Palm")
    trunk = Part("Trunk")
    bend = rng.uniform(0.04, 0.07)
    lean = lambda co: Vector((co.x + bend * co.z * co.z, co.y, co.z))
    trunk.cyl("Bark", T(0, 0, 1.15) @ S(0.075, 0.075, 2.3), segs=7, top=0.6, warp=lean)
    trunk.build(root, sharp=80)
    top = (bend * 2.3 * 2.3, 0.0, 2.3)
    leaves = Part("Leaves")
    for k in range(8):
        a = k * 45 + rng.uniform(-12, 12)
        def hang(co, a=math.radians(a)):
            # A frond runs out from the crown and droops the farther it goes.
            out = co.x * math.cos(a) + co.y * math.sin(a)
            return Vector((co.x, co.y, co.z - 0.55 * max(0.0, out) ** 2))
        m = T(*top) @ R(a, "Z") @ T(0.42, 0, 0.06) @ S(0.84, 0.2, 0.05)
        leaves.ico("Leaf" if k % 2 == 0 else "LeafPale", m, subdivisions=1, warp=lambda co, hang=hang, top=top: hang(co - Vector(top)) + Vector(top))
    leaves.build(root, sharp=180, tint=crown_tint(1.8, 2.6, 0.7))
    # From afar: the stem and a flat crown.
    far = empty("Far", root)
    trunk = Part("FarTrunk")
    trunk.cyl("Bark", T(0, 0, 1.15) @ S(0.07, 0.07, 2.3), segs=4, top=0.6, warp=lean)
    trunk.build(far, sharp=80)
    leaves = Part("FarLeaves")
    leaves.cyl("Leaf", T(top[0], 0, 2.25) @ S(0.8, 0.8, 0.22), segs=8, top=0.15)
    leaves.build(far, sharp=180, tint=crown_tint(1.8, 2.6, 0.7))
    return {"kind": "tree", "height": 2.6, "_colors": True}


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
# What stands on the land (ADR-1268): the page makes the ground itself (`src/app/diorama/terrain.ts`) and
# sets these on it, each on ground it has levelled for it. Their sizes here are the page's too (`terrain.ts`).
# ---------------------------------------------------------------------------------------------------

# The bridge: half its length, half its deck's width as it is built, the height of its ends, its rise.
BRIDGE_HALF = 2.0
BRIDGE_WIDE = 0.92
BRIDGE_ENDS = 0.3
BRIDGE_HUMP = 0.3

HOUSE = (0.95, 0.72, 0.5)     # a cottage: along, across, to the eaves
CHURCH = (1.25, 0.72, 0.62)
CHURCH_GROUND = (CHURCH[0] + 0.4, CHURCH[1], 0.26)   # the ground a church keeps: along, across, and about it
MILL_R = 0.5
MILL_OFF = 0.5                # the mill's middle from its yard's, along it


def cottage(p, rng, x, y, z, turn, roof, wall, size=HOUSE, storeys=1):
    """A cottage: plastered walls on a stone footing, a steep roof with eaves, a chimney, a door and windows.
    Of more storeys than one it is a town's house: as long and as wide, a floor of windows over each."""
    w, d, floor = size
    h = floor * storeys
    m = T(x, y, z) @ R(turn, "Z")
    p.box("Stone", m @ T(0, 0, -0.2) @ S(w + 0.05, d + 0.05, 0.56), bevel=0.012, segments=1)
    p.box(wall, m @ T(0, 0, 0.08 + h / 2) @ S(w, d, h), bevel=0.01, segments=1)
    # A gabled roof: a prism along the house, its ridge up, over the eaves.
    rh = 0.78 * d
    p.prism(roof, m @ T(0, 0, 0.08 + h - 0.006) @ S(w + 0.12, d + 0.16, rh))
    p.box("RoofDark", m @ T(0, 0, 0.08 + h + rh - 0.012) @ S(w + 0.14, 0.07, 0.04))
    # The chimney and its pot.
    p.box("Stone", m @ T(w * 0.28, 0.0, 0.08 + h + rh * 0.62) @ S(0.12, 0.12, 0.3))
    p.box("StoneDark", m @ T(w * 0.28, 0.0, 0.08 + h + rh * 0.62 + 0.16) @ S(0.15, 0.15, 0.035))
    p.cyl("Roof", m @ T(w * 0.28, 0.0, 0.08 + h + rh * 0.62 + 0.21) @ S(0.035, 0.035, 0.07), segs=6, top=0.8)
    # Its frame of timber: a post at each corner, a beam under the eaves.
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box("Timber", m @ T(sx * (w / 2 - 0.02), sy * (d / 2 - 0.02), 0.08 + h / 2) @ S(0.055, 0.055, h))
    for sy in (-1, 1):
        for k in range(1, storeys + 1):
            p.box("Timber", m @ T(0, sy * (d / 2 + 0.003), 0.08 + floor * k - 0.03) @ S(w, 0.012, 0.05))
    # The door: its frame, its step, a knob.
    p.box("Stone", m @ T(-0.2 * w, -d / 2 - 0.003, 0.08 + 0.2) @ S(0.22, 0.012, 0.4))
    p.box("Timber", m @ T(-0.2 * w, -d / 2 - 0.008, 0.08 + 0.19) @ S(0.17, 0.014, 0.36))
    p.box("Stone", m @ T(-0.2 * w, -d / 2 - 0.05, 0.08 + 0.012) @ S(0.24, 0.1, 0.03))
    p.box("Brass", m @ T(-0.2 * w + 0.055, -d / 2 - 0.017, 0.08 + 0.19) @ S(0.018, 0.012, 0.018))

    def window(wx, sy, up=0):
        # A window: its frame and sill, two panes of glass behind a cross, a shutter on either side.
        y = sy * (d / 2 + 0.003)
        out = sy * 0.005
        z = 0.08 + 0.3 + floor * up
        p.box("Timber", m @ T(wx, y, z) @ S(0.14, 0.012, 0.16))
        p.box("Window", m @ T(wx, y + out, z) @ S(0.11, 0.012, 0.13))
        for px in (-0.027, 0.027):
            p.box("Pane", m @ T(wx + px, y + out * 1.6, z + 0.03) @ S(0.035, 0.012, 0.045))
        p.box("Stone", m @ T(wx, y + out * 3, z - 0.085) @ S(0.17, 0.03, 0.022))
        for sx in (-1, 1):
            p.box("Shutter", m @ T(wx + sx * 0.094, y + out, z) @ S(0.045, 0.014, 0.15))

    for wx in (0.14, 0.4):
        window(wx * w, -1)
    window(0.0, 1)
    for up in range(1, storeys):
        for wx in (-0.3, 0.02, 0.34):
            window(wx * w, -1, up)
        for wx in (-0.22, 0.22):
            window(wx * w, 1, up)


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
    p.box("StoneDark", m @ T(tx, 0, 0.08 + th + 0.01) @ S(tw + 0.05, tw + 0.05, 0.05))
    p.box("Brass", m @ T(tx, 0, 0.08 + th + 0.36 + 0.44) @ S(0.02, 0.02, 0.16))
    p.box("Brass", m @ T(tx, 0, 0.08 + th + 0.36 + 0.46) @ S(0.02, 0.09, 0.02))
    # The belfry's opening with its louvres, a clock under it, the west door in its stone.
    p.box("Stone", m @ T(tx, -tw / 2 - 0.003, 0.08 + th - 0.3) @ S(0.17, 0.012, 0.27))
    p.box("Window", m @ T(tx, -tw / 2 - 0.008, 0.08 + th - 0.3) @ S(0.12, 0.012, 0.22))
    for k in range(4):
        p.box("Timber", m @ T(tx, -tw / 2 - 0.013, 0.08 + th - 0.38 + 0.055 * k) @ S(0.12, 0.012, 0.018))
    p.cyl("Canvas", m @ T(tx, -tw / 2 - 0.006, 0.08 + th - 0.62) @ R(90, "X") @ S(0.085, 0.085, 0.014), segs=14)
    p.box("Window", m @ T(tx, -tw / 2 - 0.015, 0.08 + th - 0.6) @ S(0.012, 0.006, 0.06))
    p.box("Window", m @ T(tx + 0.02, -tw / 2 - 0.015, 0.08 + th - 0.62) @ S(0.045, 0.006, 0.012))
    p.box("Stone", m @ T(tx, -tw / 2 - 0.003, 0.08 + 0.21) @ S(0.24, 0.012, 0.43))
    p.box("Timber", m @ T(tx, -tw / 2 - 0.008, 0.08 + 0.2) @ S(0.18, 0.014, 0.38))
    # The nave: tall windows of coloured glass in stone, a buttress between them.
    for wx in (-0.2, 0.2):
        for sy in (-1, 1):
            y = sy * (d / 2 + 0.003)
            p.box("Stone", m @ T(wx * w + 0.1, y, 0.08 + 0.34) @ S(0.14, 0.012, 0.31))
            p.box("Window", m @ T(wx * w + 0.1, y + sy * 0.005, 0.08 + 0.34) @ S(0.1, 0.012, 0.26))
            p.box("Pane", m @ T(wx * w + 0.1, y + sy * 0.008, 0.08 + 0.38) @ S(0.06, 0.012, 0.12))
    for bx in (-0.42, 0.0, 0.42):
        for sy in (-1, 1):
            p.box("Stone", m @ T(bx * w + 0.1, sy * (d / 2 + 0.03), 0.08 + h * 0.36) @ S(0.07, 0.08, h * 0.72))
    p.box("RoofSlate", m @ T(0, 0, 0.08 + h + rh - 0.012) @ S(w + 0.12, 0.07, 0.04))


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


def house(roof, wall, storeys=1):
    def make(rng):
        p = Part("House")
        cottage(p, rng, 0.0, 0.0, 0.0, 0.0, roof, wall, storeys=storeys)
        p.build(None, sharp=42)
        return {"kind": "scenery"}
    return make


def church_prop(rng):
    p = Part("Church")
    church(p, rng, 0.0, 0.0, 0.0, 0.0)
    p.build(None, sharp=42)
    return {"kind": "scenery"}


def mill_prop(rng):
    """The mill in its yard, the yard's middle at the origin: the ground a church keeps, walled."""
    p = Part("Yard")
    mill_yard(p, rng, 0.0, 0.0, 0.0, 0.0, lambda u, v: 0.0)
    p.build(None, sharp=42)
    mill(rng, MILL_OFF, 0.0, 0.0, 30.0)
    return {"kind": "scenery"}


def bridge_prop(rng):
    p = Part("Bridge")
    bridge(p, BRIDGE_HALF)
    p.build(None, sharp=42)
    return {"kind": "scenery", "half": BRIDGE_HALF}


def barge(rng):
    """A landing barge, its bow (+X) on the beach and its ramp down: a steel box of a hull, open on top."""
    p = Part("Barge")
    p.box("Steel", T(-0.55, 0, 0.02) @ S(1.9, 0.9, 0.16))
    for side in (-1, 1):
        p.box("Steel", T(-0.55, side * 0.42, 0.24) @ S(1.9, 0.07, 0.36), bevel=0.012, segments=1)
    p.box("Steel", T(-1.47, 0, 0.24) @ S(0.07, 0.9, 0.36), bevel=0.012, segments=1)
    p.box("StoneDark", T(-1.2, 0, 0.42) @ S(0.4, 0.5, 0.3), bevel=0.02, segments=1)
    p.box("Wood", T(-0.4, 0, 0.11) @ S(1.5, 0.76, 0.03))
    p.box("Steel", T(0.68, 0, 0.1) @ R(14, "Y") @ S(0.62, 0.8, 0.05))
    p.build(None, sharp=42)
    return {"kind": "scenery"}


def flak(rng):
    """An anti-aircraft gun: the field gun's carriage, two thin barrels laid high (ADR-1277)."""
    return artillery(rng, "Flak", rise=60, twin=True)


def plane(rng):
    """A low-winged aeroplane, nose to -Y, a span of 1: a strike's aircraft as it passes over (ADR-1277)."""
    p = Part("Plane")
    p.ico("Hull", S(0.16, 0.9, 0.15), subdivisions=2)
    p.box("Hull", T(0, -0.02, -0.03) @ S(1.0, 0.24, 0.03), bevel=0.012, segments=1)
    p.box("Hull", T(0, 0.38, 0.02) @ S(0.4, 0.13, 0.025), bevel=0.01, segments=1)
    p.box("Hull", T(0, 0.4, 0.1) @ S(0.025, 0.14, 0.18), bevel=0.01, segments=1)
    p.ico("Steel", T(0, -0.16, 0.07) @ S(0.11, 0.2, 0.08), subdivisions=1)
    p.cyl("SteelDark", T(0, -0.46, 0) @ R(90, "X") @ S(0.05, 0.05, 0.06), segs=8)
    p.build(None, sharp=42)
    return {"kind": "scenery"}


def rock(rng):
    """A rock a unit across, a smaller one against it."""
    p = Part("Rock")
    at = (0.0, 0.0, 0.3)
    p.ico("Rock", T(*at) @ S(1.15, 0.97, 0.74), subdivisions=2, warp=warped_at(at, jitter(rng, 0.2)))
    at = (0.9, 0.4, 0.12)
    p.ico("RockDark", T(*at) @ S(0.5, 0.42, 0.34), subdivisions=1, warp=warped_at(at, jitter(rng, 0.2)))
    p.build(None, sharp=42)
    return {"kind": "scenery"}


def stook(rng):
    p = Part("Stook")
    p.cyl("Hay", T(0, 0, 0.17) @ S(0.2, 0.2, 0.36), segs=9, top=0.25)
    p.build(None, sharp=42)
    return {"kind": "scenery"}


# ---------------------------------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------------------------------

ASSETS = {
    "infantry": infantry,
    "grenadier": lambda rng: infantry(rng, True),
    "armour": armour,
    "artillery": artillery,
    "flak": flak,
    "plane": plane,
    "oak": oak,
    "pine": pine,
    "birch": birch,
    "bush": bush,
    "palm": palm,
    "tuft": tuft,
    "flower": flower,
    "flagpole": flagpole,
    "cloud": cloud,
}
ASSETS.update({
    "house-red": house("Roof", "Wall"),
    "house-dark": house("RoofDark", "WallWarm"),
    "house-thatch": house("Thatch", "Wall"),
    "town-red": house("Roof", "WallWarm", 2),
    "town-slate": house("RoofSlate", "Wall", 3),
    "church": church_prop,
    "mill": mill_prop,
    "bridge": bridge_prop,
    "barge": barge,
    "rock": rock,
    "stook": stook,
})


# ---------------------------------------------------------------------------------------------------
# Ships (ADR-1293): the diorama's sea
# ---------------------------------------------------------------------------------------------------


def hull(root, length, beam, height, draft, bow=0.34, stern=0.14, deck="Deck", side="ShipGrey", sheer=0.25, stations=14, step=None):
    """
    A hull, its bow to +X and its waterline at z = 0: the topsides in `side` with a line round them, the bottom
    red, a deck over it. `bow` and `stern`: the shares of its length it narrows over; `sheer`: how much higher
    the deck is at the stem, in shares of `height`.
    """
    def half(t):
        if t > 1 - bow:
            u = (t - (1 - bow)) / bow
            return max(0.03, 1 - u ** 1.7)
        if t < stern:
            return 0.7 + 0.3 * math.sin(0.5 * math.pi * t / stern)
        return 1.0

    def rise(t):
        # `step`: (how far along from the stern, how much lower) a quarterdeck a step down is, eased over a twentieth of the length.
        low = step[1] * (1 - smooth((t - step[0]) / 0.05)) if step else 0.0
        return height * (1 + sheer * max(0.0, (t - 0.6) / 0.4) ** 2) - low

    ts = [i / (stations - 1) for i in range(stations)]

    def strip(mat, level_a, level_b, outline=0.0):
        """The two sides between two levels (each a function of t giving (half beam, z)), closed at the stern."""
        tmp = bmesh.new()
        rows = []
        for t in ts:
            x = (t - 0.5) * length
            (ba, za), (bb, zb) = level_a(t), level_b(t)
            rows.append([tmp.verts.new((x, -ba, za)), tmp.verts.new((x, -bb, zb)), tmp.verts.new((x, bb, zb)), tmp.verts.new((x, ba, za))])
        for a, b in zip(rows, rows[1:]):
            tmp.faces.new([a[0], b[0], b[1], a[1]])
            tmp.faces.new([a[2], b[2], b[3], a[3]])
        first, last = rows[0], rows[-1]
        tmp.faces.new([first[0], first[1], first[2], first[3]])
        tmp.faces.new([last[3], last[2], last[1], last[0]])
        bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
        p._take(tmp, mat, outline)

    def cap(mat, level, up):
        tmp = bmesh.new()
        rows = []
        for t in ts:
            x = (t - 0.5) * length
            b, z = level(t)
            rows.append([tmp.verts.new((x, -b, z)), tmp.verts.new((x, b, z))])
        for a, b in zip(rows, rows[1:]):
            tmp.faces.new([a[0], b[0], b[1], a[1]] if up else [a[1], b[1], b[0], a[0]])
        p._take(tmp, mat, flat=True)

    p = Part("Hull")
    top = lambda t: (0.5 * beam * half(t), rise(t))
    water = lambda t: (0.5 * beam * half(t) * 0.93, 0.0)
    keel = lambda t: (0.5 * beam * half(t) * 0.5, -draft)
    strip(side, top, water, outline=0.022)
    strip("ShipRed", water, keel)
    cap(deck, top, True)
    cap("ShipRed", keel, False)
    p.build(root, sharp=50)
    return rise


def crew(root, r, at, cap=True):
    """The ship's countryball: `Crew`, which the page turns to the camera; its flag across its front (-Y here); `cap`: a sailor's, white."""
    node = empty("Crew", root, at=at)
    body = Part("Body")
    body.sphere("Flag", S(r), outline=OUTLINE * r, segs=28, rings=14, uv=lambda co: (0.5 + co.x / (2 * r), 0.5 + co.z / (2 * r)))
    body.build(node, at=(0, 0, r))
    face = empty("Face", node, at=(0, 0, r))
    gap = math.degrees(math.asin(EYE_GAP))
    up = math.degrees(math.asin(EYE_UP))
    for side, tag in ((1, "L"), (-1, "R")):
        eye = Part("Eye" + tag)
        eye.sphere("Outline", S((EYE_RX + 0.03) * r, 0.062 * r, (EYE_RZ + 0.03) * r), segs=20, rings=10)
        eye.sphere("Eye", S(EYE_RX * r, 0.075 * r, EYE_RZ * r), segs=20, rings=10)
        eye.build(face).matrix_local = on_ball(r, side * gap, up, lift=-0.012 * r)
    if not cap:
        return node
    # A sailor's cap: a white disc and its band.
    white = Part("Cap")
    white.cyl("Pole", T(0, 0, 0.93 * r) @ S(0.62 * r, 0.62 * r, 0.16 * r), outline=0.02 * r, segs=20, bevel=0.02 * r, segments=1)
    white.cyl("ShipDark", T(0, 0, 0.84 * r) @ S(0.5 * r, 0.5 * r, 0.08 * r), segs=20)
    white.build(node, at=(0, 0, r))
    return node


def turret(root, k, x, z, size, barrels, aft=False, long=1.0):
    """`Turret<k>`: a gun house at (x, 0, z), its barrels along +X (to the stern for an after one); the page lays it on its target."""
    p = Part("Turret%d" % k)
    p.box("ShipDark", T(0, 0, 0.3 * size) @ S(size, 0.86 * size, 0.6 * size), outline=0.018, bevel=0.12 * size, segments=1)
    for i in range(barrels):
        y = (i - (barrels - 1) / 2) * 0.26 * size
        p.cyl("Funnel", T(0.5 * size + 0.5 * long * size, y, 0.36 * size) @ R(90, "Y") @ S(0.055 * size, 0.055 * size, long * size), segs=8)
    return p.build(root, at=(x, 0, z), rot=(0, 0, 180 if aft else 0))


def funnel(p, x, z, r, h, rake=8):
    p.cyl("Funnel", T(x, 0, z + 0.5 * h) @ R(-rake, "Y") @ S(r, 0.8 * r, h), outline=0.016, segs=12, top=0.9)
    p.cyl("ShipRed", T(x - math.tan(math.radians(rake)) * 0.36 * h, 0, z + 0.86 * h) @ R(-rake, "Y") @ S(1.03 * r, 0.83 * r, 0.14 * h), segs=12)


def mast(p, x, z, h):
    p.cyl("ShipDark", T(x, 0, z + 0.5 * h) @ S(0.018, 0.018, h), segs=6)
    p.box("ShipDark", T(x, 0, z + 0.78 * h) @ S(0.02, 0.26 * h, 0.02))


def warship(name, length, beam, height, draft, ball, guns, funnels, tower):
    """
    A ship of the line of battle. `guns`: each (x as a share of the length from its middle, size, barrels, aft,
    raised); `funnels`: each (x share, radius, height); `tower`: the bridge's (x share, long, wide, high).
    """
    def make(rng):
        root = empty(name)
        rise = hull(root, length, beam, height, draft)
        p = Part("Works")
        tx, tl, tw, th = tower
        p.box("ShipGrey", T(tx * length, 0, height + 0.5 * th) @ S(tl, tw, th), outline=0.02, bevel=0.03, segments=1)
        p.box("ShipGrey", T(tx * length - 0.9 * tl, 0, height + 0.25 * th) @ S(1.1 * tl, 0.8 * tw, 0.5 * th), outline=0.02, bevel=0.025, segments=1)
        for fx, fr, fh in funnels:
            funnel(p, fx * length, height + 0.3 * th, fr, fh)
        mast(p, (tx - 0.02) * length - 0.2, height + 0.5 * th, 2.6 * ball)
        p.build(root, sharp=42)
        for k, (gx, size, barrels, aft, raised) in enumerate(guns):
            turret(root, k + 1, gx * length, rise(gx + 0.5) + (0.5 * size if raised else 0.0), size, barrels, aft, long=1.15)
        crew(root, ball, (tx * length, 0, height + th))
        return {"kind": "ship", "length": length, "radius": ball, "centre": height + th + ball, "top": height + th + 2 * ball, "flag": [0, 1], "turrets": len(guns)}
    return make


def carrier(rng):
    """An aircraft carrier: a flat deck from end to end, its island to starboard (-Y) with the ball on it."""
    length, beam, height = 3.5, 0.62, 0.3
    root = empty("Carrier")
    hull(root, length, beam, height, 0.12, bow=0.26, stern=0.1, sheer=0.0)
    p = Part("Works")
    p.box("FlightDeck", T(0, 0, height + 0.05) @ S(length * 1.0, beam * 1.28, 0.05), outline=0.02, bevel=0.02, segments=1)
    p.box("DeckLine", T(0, 0.04, height + 0.078) @ S(length * 0.84, 0.03, 0.006))
    for k in range(7):
        p.box("DeckLine", T((k - 3) * 0.42, -0.12, height + 0.078) @ S(0.16, 0.022, 0.006))
    p.box("ShipGrey", T(0.35, -0.34, height + 0.24) @ S(0.62, 0.2, 0.34), outline=0.02, bevel=0.03, segments=1)
    funnel(p, 0.12, height + 0.3, 0.09, 0.3, rake=4)
    mast(p, 0.5, height + 0.4, 0.5)
    # Two aircraft ranged on the deck.
    for x, y in ((-1.1, 0.16), (-0.78, -0.02)):
        p.box("Hull", T(x, y, height + 0.11) @ S(0.3, 0.05, 0.04), bevel=0.01, segments=1)
        p.box("Hull", T(x + 0.04, y, height + 0.11) @ S(0.08, 0.34, 0.016))
    p.build(root, sharp=42)
    crew(root, 0.26, (0.46, -0.34, height + 0.41))
    return {"kind": "ship", "length": length, "radius": 0.26, "centre": height + 0.67, "top": height + 0.93, "flag": [0, 1], "turrets": 0}


def submarine(rng):
    """A submarine on the surface: a long low back awash, its conning tower and the ball in it."""
    length = 1.5
    root = empty("Submarine")
    p = Part("Hull")
    p.ico("ShipDark", T(0, 0, -0.03) @ S(0.5 * length, 0.13, 0.1), outline=0.018, subdivisions=2)
    p.box("ShipDark", T(0.05, 0, 0.1) @ S(0.34, 0.12, 0.12), outline=0.016, bevel=0.03, segments=1)
    p.cyl("Funnel", T(0.12, 0, 0.26) @ S(0.012, 0.012, 0.2), segs=6)
    p.box("Funnel", T(0.42, 0, 0.085) @ S(0.16, 0.03, 0.03))
    p.build(root, sharp=46)
    crew(root, 0.13, (0.0, 0, 0.14))
    return {"kind": "ship", "length": length, "radius": 0.13, "centre": 0.27, "top": 0.4, "flag": [0, 1], "turrets": 0}


def transport(rng):
    """A merchant ship: a bluff hull, two holds with their derricks, the bridge and its funnel aft of the middle."""
    length, beam, height = 2.1, 0.5, 0.26
    root = empty("Transport")
    hull(root, length, beam, height, 0.12, bow=0.24, stern=0.12, side="ShipDark", sheer=0.18)
    p = Part("Works")
    p.box("Wall", T(-0.42, 0, height + 0.15) @ S(0.44, 0.4, 0.3), outline=0.02, bevel=0.03, segments=1)
    funnel(p, -0.5, height + 0.3, 0.075, 0.26, rake=6)
    for x in (0.15, 0.6):
        p.box("Cargo", T(x, 0, height + 0.05) @ S(0.34, 0.34, 0.1), bevel=0.015, segments=1)
    for x in (0.38, -0.08):
        p.cyl("Wood", T(x, 0, height + 0.22) @ S(0.016, 0.016, 0.44), segs=6)
        p.cyl("Wood", T(x + 0.1, 0, height + 0.3) @ R(60, "Y") @ S(0.012, 0.012, 0.3), segs=6)
    p.build(root, sharp=42)
    crew(root, 0.2, (-0.42, 0, height + 0.3))
    return {"kind": "ship", "length": length, "radius": 0.2, "centre": height + 0.5, "top": height + 0.7, "flag": [0, 1], "turrets": 0}


ASSETS.update({
    "destroyer": warship("Destroyer", 1.7, 0.3, 0.15, 0.07, 0.17, [(0.3, 0.15, 1, False, False), (-0.36, 0.15, 1, True, False)], [(-0.08, 0.05, 0.2)], (0.1, 0.2, 0.2, 0.12)),
    "cruiser-light": warship("CruiserLight", 2.3, 0.4, 0.18, 0.08, 0.21, [(0.31, 0.2, 2, False, False), (0.2, 0.2, 2, False, True), (-0.36, 0.2, 2, True, False)], [(-0.04, 0.06, 0.24), (-0.16, 0.06, 0.24)], (0.08, 0.26, 0.26, 0.16)),
    "cruiser-heavy": warship("CruiserHeavy", 2.7, 0.48, 0.2, 0.09, 0.24, [(0.32, 0.25, 2, False, False), (0.21, 0.25, 2, False, True), (-0.28, 0.25, 2, True, True), (-0.38, 0.25, 2, True, False)], [(-0.03, 0.075, 0.28), (-0.14, 0.075, 0.28)], (0.08, 0.3, 0.3, 0.2)),
    "battleship": warship("Battleship", 3.3, 0.66, 0.24, 0.11, 0.32, [(0.33, 0.36, 3, False, False), (0.2, 0.36, 3, False, True), (-0.35, 0.36, 3, True, False)], [(-0.04, 0.1, 0.34), (-0.15, 0.1, 0.34)], (0.07, 0.4, 0.42, 0.28)),
    "carrier": carrier,
    "submarine": submarine,
    "transport": transport,
})


# ---------------------------------------------------------------------------------------------------
# The arms of 1805 and 1848 (ROADMAP R560): what the map's balls wear and ride (`src/render/units/dress.ts`)
# ---------------------------------------------------------------------------------------------------

PALETTE.update({
    # `dress.ts`: FELT, BLACK, CLOTH, RED, HAT, FUR, WOOL, MADDER, FELTED, BAY, MANE, BRONZE, OAK, OCHRE.
    "Shako": "#3d4562", "Bicorne": "#33333d", "Lace": "#ede6cf", "Plume": "#c2332a", "Felt": "#785c40", "Fur": "#857666",
    "Wool": "#5c4533", "Madder": "#bd2626", "Felted": "#f2f0e6",
    "Bay": "#804f2e", "Mane": "#3d291c", "Hoof": "#2c211a", "Bronze": "#bd8f42", "Spoke": "#b8a88f",
    "Tar": "#26262a", "Port": "#1e1b1a",
})


def hat_of(kind, r):
    """The hat a foot soldier has on, on a ball of radius `r`: a part for its `Head`, and how far it is tipped back."""
    line = OUTLINE * r * 0.85
    p = Part("Helmet")

    def visor():
        # Out and down from the foot of the hat, where that comes out of the ball.
        p.cyl("Tar", T(0, -0.33 * r, 0.785 * r) @ R(15, "X") @ S(0.66 * r, 0.66 * r, 0.06 * r), outline=0.04 * r, segs=24)

    if kind == "shako":
        # A stiff cap wider at its top, its white lace, a brass plate, a pompon and the visor.
        p.cyl("Shako", T(0, 0, 1.0 * r) @ S(0.62 * r, 0.62 * r, 0.78 * r), outline=line, segs=24, top=1.1, bevel=0.03 * r, segments=1)
        p.cyl("Lace", T(0, 0, 1.33 * r) @ S(0.69 * r, 0.69 * r, 0.1 * r), segs=24)
        p.cyl("Brass", T(0, -0.665 * r, 1.06 * r) @ R(85, "X") @ S(0.17 * r, 0.17 * r, 0.06 * r), outline=0.03 * r, segs=14)
        p.sphere("Plume", T(0, -0.42 * r, 1.52 * r) @ S(0.15 * r), outline=0.045 * r, segs=12, rings=8)
        visor()
        return p, -8
    if kind == "bicorne":
        # A felt hat turned up before and behind, its points to either side, a white edge, a cockade and a plume.
        def flap(mat, m, bend, outline=0.0):
            # Its two ends bent toward the other flap's, so that the hat comes to a point on either side.
            p.sphere(mat, m, outline, segs=28, rings=12, warp=lambda v: Vector((v.x, v.y + bend * v.x * v.x / r, v.z)))

        p.sphere("Bicorne", T(0, -0.05 * r, 0.8 * r) @ S(1.02 * r, 0.44 * r, 0.44 * r), outline=line, segs=24, rings=12)
        flap("Bicorne", T(0, 0.34 * r, 0.84 * r) @ R(13, "X") @ S(1.3 * r, 0.13 * r, 0.56 * r), -0.235, outline=line)
        front = T(0, -0.48 * r, 0.8 * r) @ R(-15, "X")
        flap("Bicorne", front @ S(1.25 * r, 0.13 * r, 0.47 * r), 0.25, outline=line)
        flap("Lace", front @ T(0, 0, 0.02 * r) @ S(1.28 * r, 0.06 * r, 0.495 * r), 0.25)
        p.cyl("Lace", front @ T(-0.36 * r, -0.125 * r, 0.12 * r) @ R(90, "X") @ S(0.15 * r, 0.15 * r, 0.05 * r), outline=0.025 * r, segs=14)
        p.cyl("Plume", front @ T(-0.36 * r, -0.155 * r, 0.12 * r) @ R(90, "X") @ S(0.075 * r, 0.075 * r, 0.05 * r), segs=12)
        p.sphere("Plume", front @ T(-0.36 * r, -0.02 * r, 0.62 * r) @ S(0.12 * r, 0.12 * r, 0.24 * r), outline=0.045 * r, segs=12, rings=8)
        return p, -8
    if kind == "felt":
        # The broad hat of the risen and of militia, its band and its feather.
        p.sphere("Felt", T(0, 0, 0.86 * r) @ S(0.66 * r, 0.66 * r, 0.44 * r), outline=line, segs=24, rings=10)
        p.cyl("Felt", T(0, 0, 0.77 * r) @ S(1.2 * r, 1.2 * r, 0.09 * r), outline=line, segs=28, bevel=0.03 * r, segments=1)
        p.cyl("Plume", T(0, 0, 0.87 * r) @ S(0.675 * r, 0.675 * r, 0.1 * r), segs=24)
        p.sphere("Lace", T(0.64 * r, 0.24 * r, 1.24 * r) @ R(26, "Y") @ R(-24, "X") @ S(0.07 * r, 0.16 * r, 0.46 * r), outline=0.04 * r, segs=12, rings=8)
        return p, -12
    if kind == "spiked":
        # The leather helmet of Prussia, Russia and Sweden: high in the crown, a visor before, and of brass its plate, the foot of its spike and the spike.
        p.cyl("Bicorne", T(0, 0.02 * r, 0.78 * r) @ S(0.74 * r, 0.77 * r, 0.44 * r), outline=line, segs=24, top=0.92, bevel=0.03 * r, segments=1)
        p.sphere("Bicorne", T(0, 0.02 * r, 0.98 * r) @ S(0.68 * r, 0.71 * r, 0.3 * r), outline=line, segs=24, rings=12)
        p.cyl("Brass", T(0, 0.02 * r, 0.71 * r) @ S(0.755 * r, 0.785 * r, 0.07 * r), segs=24)
        p.sphere("Brass", T(0, -0.7 * r, 0.9 * r) @ R(-10, "X") @ S(0.29 * r, 0.09 * r, 0.25 * r), outline=0.035 * r, segs=18, rings=10)
        p.cyl("Brass", T(0, 0.02 * r, 1.29 * r) @ S(0.23 * r, 0.23 * r, 0.09 * r), outline=0.035 * r, segs=18, top=0.8)
        p.cyl("Brass", T(0, 0.02 * r, 1.6 * r) @ S(0.1 * r, 0.1 * r, 0.6 * r), outline=0.035 * r, segs=12, top=0.18)
        visor()
        return p, -8
    if kind == "crested":
        # The leather helmet of Bavaria, and of Austria in 1805: low, a brass plate at the brow, and over it from the brow to the neck a crest of wool.
        p.sphere("Bicorne", T(0, 0.02 * r, 0.64 * r) @ S(0.76 * r, 0.8 * r, 0.52 * r), outline=line, segs=24, rings=12)
        p.box("Brass", T(0, -0.765 * r, 0.81 * r) @ R(-24, "X") @ S(0.44 * r, 0.07 * r, 0.2 * r), outline=0.03 * r, bevel=0.03 * r, segments=1)
        for k in range(8):
            a = math.radians(-52 + 23 * k)
            big = 0.2 * r * (1 + 0.16 * math.sin(math.pi * k / 7))
            p.sphere("Wool", T(0, (0.02 + 0.92 * math.sin(a)) * r, (0.52 + 0.72 * math.cos(a)) * r) @ S(0.82 * big, big, big), outline=0.045 * r, segs=14, rings=8)
        visor()
        return p, -8
    if kind == "fez":
        # The Ottomans' red cap without a brim, its tassel from the middle of its top down behind.
        p.cyl("Madder", T(0, 0.02 * r, 0.98 * r) @ S(0.68 * r, 0.68 * r, 0.78 * r), outline=line, segs=26, top=0.76, bevel=0.03 * r, segments=1)
        p.cyl("Tar", T(0.18 * r, 0.26 * r, 1.385 * r) @ R(-37, "Z") @ R(90, "X") @ S(0.035 * r, 0.035 * r, 0.6 * r), segs=8)
        p.cyl("Tar", T(0.38 * r, 0.53 * r, 1.13 * r) @ S(0.085 * r, 0.085 * r, 0.52 * r), outline=0.03 * r, segs=10, top=0.5)
        return p, -12
    if kind == "cap":
        # The Janissaries' tall cap of white felt: up from a band of gilt, over, and down upon the neck; at the brow the case of the spoon.
        p.cyl("Felted", T(0, -0.02 * r, 1.05 * r) @ S(0.7 * r, 0.62 * r, 0.8 * r), outline=line, segs=24, top=0.86, bevel=0.06 * r, segments=2)
        p.box("Felted", T(0, 0.72 * r, 1.08 * r) @ R(37, "X") @ S(1.0 * r, 0.17 * r, 0.94 * r), outline=line, bevel=0.07 * r, segments=2)
        p.box("Felted", T(0, 1.055 * r, 0.43 * r) @ R(13, "X") @ S(0.92 * r, 0.15 * r, 0.74 * r), outline=line, bevel=0.07 * r, segments=2)
        p.cyl("Brass", T(0, -0.02 * r, 0.8 * r) @ S(0.73 * r, 0.65 * r, 0.14 * r), outline=0.03 * r, segs=24)
        p.cyl("Brass", T(0, -0.66 * r, 1.1 * r) @ S(0.075 * r, 0.075 * r, 0.62 * r), outline=0.03 * r, segs=10, top=0.9)
        return p, -8
    # The mountaineers': a tall hat of fur and no brim.
    p.cyl("Fur", T(0, 0, 0.98 * r) @ S(0.66 * r, 0.66 * r, 0.72 * r), outline=line, segs=20, top=0.94, bevel=0.14 * r, segments=2)
    for k in range(10):
        a = math.tau * k / 10
        for z, s in ((0.78, 0.2), (1.12, 0.18)):
            b = a + (0.31 if z > 1 else 0.0)
            p.ico("Fur", T(0.62 * r * math.cos(b), 0.62 * r * math.sin(b), z * r) @ S(s * r), outline=0.04 * r, subdivisions=1)
    return p, -8


def musket(r, bayonet=True):
    """A musket as long as its ball is broad: a stock to the muzzle, brass bands, the bayonet on it."""
    p = Part("Rifle")
    p.box("Wood", T(0, 0.42 * r, -0.09 * r) @ R(-11, "X") @ S(0.14 * r, 0.62 * r, 0.24 * r), outline=0.045 * r, bevel=0.035 * r, segments=1)
    p.box("Wood", T(0, -0.42 * r, 0.0) @ S(0.12 * r, 1.2 * r, 0.12 * r), outline=0.04 * r, bevel=0.03 * r, segments=1)
    p.cyl("Steel", T(0, -0.62 * r, 0.07 * r) @ R(90, "X") @ S(0.05 * r, 0.05 * r, 1.7 * r), outline=0.035 * r, segs=8)
    for y in (-0.3, -0.8):
        p.box("Brass", T(0, y * r, 0.02 * r) @ S(0.15 * r, 0.07 * r, 0.17 * r), outline=0.02 * r)
    p.box("SteelDark", T(0.07 * r, 0.12 * r, 0.05 * r) @ S(0.06 * r, 0.16 * r, 0.13 * r), outline=0.02 * r)
    if bayonet:
        p.cyl("Steel", T(0.05 * r, -1.72 * r, 0.09 * r) @ R(90, "X") @ S(0.032 * r, 0.032 * r, 0.62 * r), outline=0.028 * r, segs=6, top=0.3)
    return p


def musketeer(hat, name):
    """A foot soldier of a time of lines: the ball in its hat, its musket at its right with the bayonet on."""
    def make(rng):
        r = 0.3
        root, rig, base, head = ball(name, r)
        part, tip = hat_of(hat, r)
        hat_ob = part.build(head, rot=(tip, 0, 0))
        rifle_ob = musket(r, bayonet=hat not in ("felt", "fur")).build(rig, at=(-1.2 * r, -0.05 * r, 0.7 * r))
        empty("Muzzle", rifle_ob, at=(0, -1.5 * r, 0.07 * r))
        foot_clips(r, rig, base, hat_ob, rifle_ob)
        return {"kind": "ball", "radius": r, "centre": r, "top": (3.05 if hat == "spiked" else 2.75) * r, "flag": [0.0, 0.66], "faceMax": 14}
    return make


def cavalry(rng):
    """Horse: the ball in the saddle, a brass helmet and its crest on it, a sabre in the air at its right."""
    r = 0.26
    lift = 0.46
    root, rig, base, head = ball("Cavalry", r, lift)
    line = 0.02

    horse = Part("Horse")
    horse.sphere("Bay", T(0, 0.02, 0.4) @ S(0.15, 0.36, 0.145), outline=line, segs=20, rings=10)
    # The chest and the quarters, the neck up to its head, the long head, the muzzle and the ears.
    horse.sphere("Bay", T(0, -0.24, 0.42) @ S(0.135, 0.15, 0.15), outline=line, segs=16, rings=8)
    horse.sphere("Bay", T(0, 0.27, 0.42) @ S(0.15, 0.16, 0.155), outline=line, segs=16, rings=8)
    horse.cyl("Bay", T(0, -0.39, 0.58) @ R(32, "X") @ S(0.09, 0.115, 0.34), outline=line, segs=12, top=0.72)
    horse.sphere("Bay", T(0, -0.53, 0.72) @ R(-34, "X") @ S(0.072, 0.165, 0.082), outline=line, segs=14, rings=8)
    horse.sphere("Mane", T(0, -0.64, 0.645) @ S(0.055, 0.06, 0.05), outline=0.014, segs=12, rings=6)
    for side in (1, -1):
        horse.cyl("Bay", T(side * 0.042, -0.44, 0.82) @ S(0.022, 0.018, 0.075), outline=0.012, segs=6, top=0.1)
        horse.sphere("Outline", T(side * 0.062, -0.52, 0.745) @ S(0.016, 0.02, 0.024), segs=8, rings=6)
        horse.box("Mane", T(side * 0.0005, -0.33, 0.655) @ R(32, "X") @ S(0.04, 0.08, 0.34), outline=0.012, bevel=0.012, segments=1)
    # The saddle cloth with its edge, and the bridle.
    horse.box("Lace", T(0, 0.05, 0.478) @ S(0.315, 0.3, 0.11), bevel=0.03, segments=1)
    horse.box("Plume", T(0, 0.05, 0.482) @ S(0.322, 0.25, 0.115), bevel=0.03, segments=1)
    horse.box("Tar", T(0, -0.585, 0.69) @ R(-34, "X") @ S(0.15, 0.022, 0.15))
    horse_ob = horse.build(rig, sharp=46)
    legs = []
    for y, x, tag in ((-0.25, 0.08, "FL"), (-0.25, -0.08, "FR"), (0.27, 0.085, "BL"), (0.27, -0.085, "BR")):
        leg = Part("Leg" + tag)
        leg.cyl("Bay", T(0, 0, -0.11) @ S(0.048, 0.055, 0.24), outline=0.016, segs=8, top=1.35)
        leg.cyl("Bay", T(0, 0, -0.25) @ S(0.032, 0.036, 0.16), outline=0.014, segs=8)
        leg.cyl("Hoof", T(0, -0.006, -0.335) @ S(0.045, 0.052, 0.06), outline=0.014, segs=8, top=0.8)
        legs.append(leg.build(horse_ob, at=(x, y, 0.365)))
    tail = Part("Tail")
    tail.sphere("Mane", T(0, 0.07, -0.13) @ R(-24, "X") @ S(0.045, 0.055, 0.19), outline=0.014, segs=10, rings=8)
    tail_ob = tail.build(horse_ob, at=(0, 0.4, 0.47))

    helmet = Part("Helmet")
    helmet.sphere("Brass", T(0, 0, 0.56 * r) @ S(0.82 * r, 0.82 * r, 0.62 * r), outline=OUTLINE * r * 0.85, segs=24, rings=12)
    helmet.cyl("Tar", T(0, 0, 0.56 * r) @ S(0.86 * r, 0.86 * r, 0.14 * r), segs=24)
    helmet.cyl("Tar", T(0, -0.3 * r, 0.62 * r) @ R(12, "X") @ S(0.72 * r, 0.72 * r, 0.06 * r), outline=0.04 * r, segs=20)
    helmet.sphere("Mane", T(0, 0.2 * r, 1.2 * r) @ R(-18, "X") @ S(0.13 * r, 0.72 * r, 0.24 * r), outline=0.05 * r, segs=14, rings=8)
    helmet_ob = helmet.build(head, rot=(-8, 0, 0))

    sabre = Part("Rifle")
    sabre.cyl("Tar", T(0, 0, 0.0) @ S(0.055 * r, 0.055 * r, 0.3 * r), outline=0.03 * r, segs=8)
    sabre.sphere("Brass", T(0, -0.1 * r, 0.12 * r) @ S(0.09 * r, 0.17 * r, 0.06 * r), outline=0.03 * r, segs=10, rings=6)
    sabre.box("Steel", T(0, 0.02 * r, 0.62 * r) @ S(0.035 * r, 0.13 * r, 0.85 * r), outline=0.03 * r, warp=lambda co: Vector((co.x, co.y + 0.35 * (co.z - 0.3 * r) ** 2 / r, co.z)))
    sabre.box("Steel", T(0, 0.02 * r, 1.22 * r) @ S(0.035 * r, 0.1 * r, 0.38 * r), outline=0.03 * r, warp=lambda co: Vector((co.x, co.y + 0.35 * (co.z - 0.3 * r) ** 2 / r, co.z)))
    sabre_ob = sabre.build(rig, at=(-1.24 * r, -0.2 * r, lift + 0.75 * r), rot=(28, 0, 0))
    empty("Muzzle", sabre_ob, at=(0, 0, 1.4 * r))

    def leg_track(front, side):
        # A gallop: the two pairs a half turn apart, each leg of a pair a little after the other.
        phase = (0.0 if front else 0.45) + (0.08 if side < 0 else 0.0)
        return lambda t: {"rot": (40 * wave(t, 1, phase), 0, 0)}

    gait = {legs[0]: leg_track(True, 1), legs[1]: leg_track(True, -1), legs[2]: leg_track(False, 1), legs[3]: leg_track(False, -1)}
    bake("Idle", 2.4, {
        base: lambda t: {"scale": squash(0.03 * wave(t))},
        horse_ob: lambda t: {"rot": (1.2 * wave(t, 1, 0.2), 0, 0)},
        tail_ob: lambda t: {"rot": (0, 10 * wave(t, 2), 0)},
        sabre_ob: lambda t: {"rot": (3 * wave(t, 1, -0.1), 0, 0)},
    })
    bake("March", 0.6, {
        rig: lambda t: {"loc": (0, 0, 0.09 * hop(t, 1)), "rot": (6 * wave(t, 1, 0.1), 0, 0)},
        base: lambda t: {"scale": squash(0.1 * landing(t, 1) - 0.06 * hop(t, 1)), "loc": (0, 0, 0.05 * hop(t, 1, -0.12))},
        helmet_ob: lambda t: {"rot": (-5 * hop(t, 1, -0.15), 0, 0)},
        tail_ob: lambda t: {"rot": (-34 + 8 * wave(t, 2), 0, 0)},
        sabre_ob: lambda t: {"rot": (6 * wave(t, 1, -0.1), 0, 0)},
        **gait,
    })
    # Fire: horse has no shot worth the name: it is the blow, the horse up and the sabre down.
    bake("Fire", 0.6, {
        rig: lambda t: {"loc": (0, -0.12 * pulse(t, 0.05, 0.4, 0.95), 0.05 * pulse(t, 0, 0.2, 0.5)), "rot": (-14 * pulse(t, 0, 0.2, 0.5) + 7 * pulse(t, 0.4, 0.6, 1.0), 0, 0)},
        base: lambda t: {"scale": squash(0.1 * pulse(t, 0.35, 0.5, 0.8) - 0.06 * pulse(t, 0, 0.2, 0.42))},
        sabre_ob: lambda t: {"rot": (-34 * pulse(t, 0, 0.2, 0.42) + 92 * pulse(t, 0.3, 0.5, 0.95), 0, 0), "loc": (0, -0.1 * pulse(t, 0.3, 0.5, 0.95), 0)},
        tail_ob: lambda t: {"rot": (-24 * pulse(t, 0, 0.3, 1.0), 0, 0)},
    })
    bake("Hit", 0.45, {
        rig: lambda t: {"rot": (0, 7 * shake(t), 0), "loc": (0.03 * shake(t), 0, 0)},
        base: lambda t: {"scale": squash(0.2 * pulse(t, 0, 0.12, 0.6))},
        helmet_ob: lambda t: {"rot": (0, 14 * shake(t, phase=-0.1), 0)},
        horse_ob: lambda t: {"rot": (-6 * pulse(t, 0, 0.2, 0.8), 0, 0)},
        sabre_ob: lambda t: {"rot": (0, 12 * shake(t, phase=-0.2), 0)},
    })
    # Die: the horse goes down on its side, and the ball off it.
    bake("Die", 1.2, {
        horse_ob: lambda t: {"rot": (0, 84 * ramp(t, 0.12, 0.6) - 5 * pulse(t, 0.6, 0.7, 0.85), 0), "loc": (0.12 * ramp(t, 0.12, 0.6), 0, 0.15 * ramp(t, 0.12, 0.6))},
        base: lambda t: {"loc": (-0.42 * ramp(t, 0.1, 0.65), 0.05 * ramp(t, 0.1, 0.6), 0.16 * pulse(t, 0, 0.2, 0.45) - lift * ramp(t, 0.22, 0.68)), "rot": (-62 * ramp(t, 0.15, 0.7), 0, 0), "scale": squash(0.2 * pulse(t, 0.6, 0.7, 0.9) + 0.1 * ramp(t, 0.75, 1.0))},
        helmet_ob: lambda t: {"loc": (0.1 * r * ramp(t, 0.4, 0.8), 0, 0.25 * r * pulse(t, 0.3, 0.5, 0.8)), "rot": (-14 * ramp(t, 0.3, 0.8), 18 * ramp(t, 0.3, 0.8), 0)},
        sabre_ob: lambda t: {"loc": (-0.2 * ramp(t, 0.1, 0.6), -0.1 * ramp(t, 0.1, 0.6), -(lift + 0.55 * r) * ramp(t, 0.15, 0.65)), "rot": (64 * ramp(t, 0.1, 0.65), 0, 0)},
        **{leg: (lambda k: lambda t: {"rot": ((26 if k % 2 else -22) * ramp(t, 0.2, 0.7), 0, 0)})(k) for k, leg in enumerate(legs)},
    })
    bake("Cheer", 1.0, {
        rig: lambda t: {"rot": (-24 * pulse(t, 0.05, 0.4, 0.95), 0, 0), "loc": (0, 0.1 * pulse(t, 0.05, 0.4, 0.95), 0.02 * pulse(t, 0.05, 0.4, 0.95))},
        base: lambda t: {"scale": squash(0.1 * landing(t, 1) - 0.08 * hop(t, 1))},
        sabre_ob: lambda t: {"rot": (-26 - 8 * wave(t, 2), 0, 0), "loc": (0, 0, 0.06)},
        legs[0]: lambda t: {"rot": (-46 * pulse(t, 0.05, 0.4, 0.95) + 12 * wave(t, 3), 0, 0)},
        legs[1]: lambda t: {"rot": (-34 * pulse(t, 0.05, 0.4, 0.95) - 12 * wave(t, 3), 0, 0)},
    })
    return {"kind": "ball", "radius": r, "centre": lift + r, "top": lift + 2.6 * r, "flag": [0.0, 0.7], "faceMax": 16}


def field_gun(rng):
    """A field gun of bronze on two high wheels of wood, its trail on the ground behind; the ball between them."""
    r = 0.27
    wheel_r = 1.12 * r
    lift = 0.3 * r
    root, rig, base, head = ball("FieldGun", r, lift)

    wheels = []
    for side, tag in ((1, "L"), (-1, "R")):
        w = Part("Wheel" + tag)
        w.ring("Wood", R(90, "Y") @ S(wheel_r, wheel_r, 0.13 * r), 0.8, outline=0.045 * r, segs=24)
        w.ring("SteelDark", R(90, "Y") @ S(1.03 * wheel_r, 1.03 * wheel_r, 0.11 * r), 0.95, segs=24)
        for k in range(5):
            w.box("Spoke", R(k * 36, "X") @ S(0.075 * r, 0.075 * r, 1.66 * wheel_r), outline=0.022 * r)
        w.cyl("Wood", R(90, "Y") @ S(0.2 * wheel_r, 0.2 * wheel_r, 0.3 * r), outline=0.035 * r, segs=12)
        w.cyl("Bronze", R(90, "Y") @ S(0.09 * wheel_r, 0.09 * wheel_r, 0.36 * r), outline=0.02 * r, segs=8)
        wheels.append(w.build(rig, at=(side * 1.14 * r, 0, wheel_r)))

    carriage = Part("Carriage")
    carriage.cyl("Wood", T(0, 0, wheel_r) @ R(90, "Y") @ S(0.09 * r, 0.09 * r, 2.1 * r), segs=8)
    # The trail: one beam from under the ball to the ground, its iron shoe and ring; a bucket under the axle.
    carriage.box("Wood", T(0, 1.32 * r, 0.42 * r) @ R(-21, "X") @ S(0.3 * r, 1.9 * r, 0.19 * r), outline=0.045 * r, bevel=0.03 * r)
    carriage.box("SteelDark", T(0, 2.14 * r, 0.11 * r) @ R(-21, "X") @ S(0.33 * r, 0.24 * r, 0.2 * r), outline=0.035 * r, bevel=0.02 * r)
    carriage.cyl("Wood", T(0.62 * r, 0.1 * r, 0.62 * r) @ S(0.13 * r, 0.13 * r, 0.26 * r), outline=0.03 * r, segs=10, top=1.2)
    carriage.build(rig)

    rise = 11
    seat = on_ball(r, 0, 40)
    barrel = Part("Barrel")
    barrel.sphere("Bronze", S(0.3 * r, 0.26 * r, 0.27 * r), outline=0.05 * r, segs=14, rings=8)
    barrel.cyl("Bronze", T(0, -0.86 * r, 0) @ R(90, "X") @ S(0.19 * r, 0.19 * r, 1.75 * r), outline=0.05 * r, segs=14, top=0.76)
    for y, k in ((-0.42, 0.21), (-1.02, 0.185)):
        barrel.cyl("Bronze", T(0, y * r, 0) @ R(90, "X") @ S(k * r, k * r, 0.09 * r), outline=0.03 * r, segs=14)
    barrel.cyl("Bronze", T(0, -1.7 * r, 0) @ R(90, "X") @ S(0.19 * r, 0.19 * r, 0.14 * r), outline=0.045 * r, segs=14, bevel=0.03 * r, segments=1)
    barrel.cyl("Port", T(0, -1.775 * r, 0) @ R(90, "X") @ S(0.095 * r, 0.095 * r, 0.02 * r), segs=12)
    barrel_ob = barrel.build(base)
    barrel_ob.matrix_local = T(0, 0, r) @ T(*seat.translation) @ R(-rise, "X")
    empty("Muzzle", barrel_ob, at=(0, -1.85 * r, 0))
    gun_clips(r, rig, base, barrel_ob, wheels, rise)
    return {"kind": "ball", "radius": r, "centre": lift + r, "top": lift + 2.3 * r, "flag": [0.0, 1.0], "faceMax": 30}


ASSETS.update({
    "line-foot": musketeer("shako", "LineFoot"),
    "line-foot-bicorne": musketeer("bicorne", "LineFootBicorne"),
    "line-foot-spiked": musketeer("spiked", "LineFootSpiked"),
    "line-foot-crested": musketeer("crested", "LineFootCrested"),
    "line-foot-fez": musketeer("fez", "LineFootFez"),
    "line-foot-cap": musketeer("cap", "LineFootCap"),
    "militia": musketeer("felt", "Militia"),
    "mountaineer": musketeer("fur", "Mountaineer"),
    "cavalry": cavalry,
    "field-gun": field_gun,
})


# ---------------------------------------------------------------------------------------------------
# The ships of 1805 and 1848 (ROADMAP R560): what the map draws under sail and steam (`src/render/units/dress.ts`)
# ---------------------------------------------------------------------------------------------------

PALETTE.update({
    "Oak": "#403026", "Ochre": "#debd75", "Sail": "#ede6cf", "Furled": "#d8cdb0", "Iron": "#2f343e", "Buff": "#d6bd88",
})


def wooden_sides(root, length, beam, height, bow, stern, sheer, bands, stations=16, paint="Ochre"):
    """The painted bands along a wooden hull that `hull` made with the same figures, and their gun ports: `bands`, each (z of its middle as a share of the height, width, ports a side)."""
    def half(t):
        if t > 1 - bow:
            return max(0.03, 1 - ((t - (1 - bow)) / bow) ** 1.7)
        return 0.7 + 0.3 * math.sin(0.5 * math.pi * t / stern) if t < stern else 1.0

    def side(t, z):
        """How far out the side is at height `z`, and how much the sheer lifts it there."""
        up = 1 + sheer * max(0.0, (t - 0.6) / 0.4) ** 2
        return 0.5 * beam * half(t) * (0.93 + 0.07 * z), z * height * up

    p = Part("Bands")
    for z, wide, ports in bands:
        for s in (1, -1):
            tmp = bmesh.new()
            rows = []
            for i in range(stations):
                t = 0.02 + 0.955 * i / (stations - 1)
                (ya, za), (yb, zb) = side(t, z + 0.5 * wide), side(t, z - 0.5 * wide)
                x = (t - 0.5) * length
                rows.append([tmp.verts.new((x, s * (ya + 0.004), za)), tmp.verts.new((x, s * (yb + 0.004), zb))])
            for a, b in zip(rows, rows[1:]):
                tmp.faces.new([a[0], a[1], b[1], b[0]] if s > 0 else [a[0], b[0], b[1], a[1]])
            tmp.normal_update()
            if sum(f.normal.y * s for f in tmp.faces) < 0:
                bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
            p._take(tmp, paint)
            for k in range(ports):
                t = 0.1 + 0.74 * k / max(1, ports - 1)
                y, h = side(t, z)
                p.box("Port", T((t - 0.5) * length, s * (y + 0.004), h) @ S(0.05, 0.02, 0.62 * wide * height))
    return p.build(root, sharp=60)


def rigged(p, x, z, h, sails, wide, belly=0.07):
    """A mast of height `h` at (x, 0, z): its yards, and `sails` square sails one over the other, the lowest the widest; none, furled on two yards."""
    p.cyl("Wood", T(x, 0, z + 0.5 * h) @ S(0.02, 0.02, h), outline=0.008, segs=8, top=0.6)
    if sails == 0:
        for up, w in ((0.42, 1.0), (0.74, 0.7)):
            p.cyl("Wood", T(x + 0.02, 0, z + up * h) @ R(90, "X") @ S(0.011, 0.011, w * wide), segs=6)
            p.cyl("Furled", T(x + 0.03, 0, z + up * h - 0.018) @ R(90, "X") @ S(0.028, 0.028, 0.92 * w * wide), outline=0.01, segs=8)
        return
    at, left = 0.16, 0.8
    heights = [0.42, 0.34, 0.24][:sails]
    k = left / sum(heights)
    for i, part in enumerate(heights):
        tall = part * k * h
        w = wide * (1 - 0.2 * i)
        p.sail("Sail", T(x + 0.03, 0, z + at * h + 0.5 * tall) @ S(1, w, 0.92 * tall), belly, foot=1.12)
        at += part * k
        p.cyl("Wood", T(x + 0.015, 0, z + at * h) @ R(90, "X") @ S(0.012, 0.012, 0.96 * w), segs=6)


def round_hat(node, r):
    """A sailor's hat of tarred straw: a low crown and a brim."""
    p = Part("Cap")
    p.cyl("Tar", T(0, 0, 1.0 * r) @ S(0.54 * r, 0.54 * r, 0.36 * r), outline=0.05 * r, segs=20, top=0.94, bevel=0.03 * r, segments=1)
    p.cyl("Tar", T(0, 0, 0.84 * r) @ S(0.88 * r, 0.88 * r, 0.06 * r), outline=0.04 * r, segs=22)
    p.cyl("Lace", T(0, 0, 0.91 * r) @ S(0.555 * r, 0.555 * r, 0.07 * r), segs=20)
    p.build(node, at=(0, 0, r))


def sail_ship(name, length, beam, height, draft, r, bands, masts, transport=False):
    """A ship under sail, its bow to +X. `bands`: `wooden_sides`; `masts`: each (x as a share of the length from its middle, height, sails, width of the lowest)."""
    def make(rng):
        root = empty(name)
        bow, stern, sheer = 0.3, 0.12, 0.3
        rise = hull(root, length, beam, height, draft, bow=bow, stern=stern, side="Oak", sheer=sheer, stations=16)
        wooden_sides(root, length, beam, height, bow, stern, sheer, bands)
        p = Part("Works")
        # The quarterdeck, its rail and the stern's windows; the bowsprit.
        p.box("Oak", T(-0.37 * length, 0, height + 0.05) @ S(0.24 * length, 0.78 * beam, 0.1), outline=0.016, bevel=0.015, segments=1)
        p.box("Deck", T(-0.37 * length, 0, height + 0.103) @ S(0.22 * length, 0.7 * beam, 0.012))
        for y in (-0.24, 0.0, 0.24):
            p.box("Pane", T(-0.5 * length - 0.004, y * beam, 0.72 * height) @ S(0.012, 0.16 * beam, 0.2 * height))
        p.cyl("Wood", T(0.5 * length + 0.12, 0, rise(1.0) + 0.05) @ R(66, "Y") @ S(0.018, 0.018, 0.42), outline=0.008, segs=8, top=0.5)
        for x, h, sails, wide in masts:
            rigged(p, x * length, height * 0.9, h, sails, wide)
        # A jib from the foremast to the bowsprit.
        fore = max(masts)[0] * length
        p.jib("Sail", (fore + 0.06, 0.0, height + 0.68 * masts[0][1]), (fore + 0.08, 0.0, height + 0.16), (0.5 * length + 0.26, 0.0, rise(1.0) + 0.1))
        p.build(root, sharp=48)
        node = crew(root, r, (-0.37 * length, 0, height + 0.105), cap=False)
        round_hat(node, r)
        return {"kind": "ship", "length": length, "radius": r, "centre": height + 0.105 + r, "top": height + max(m[1] for m in masts), "flag": [0, 1], "turrets": 0, "broadside": 0 if transport else sum(b[2] for b in bands)}
    return make


def steam_frigate(rng):
    """A paddle steamer: a black hull, a paddle box to either side, a tall funnel, her sails furled on two masts."""
    length, beam, height, r = 2.5, 0.44, 0.26, 0.21
    root = empty("SteamFrigate")
    bow, stern, sheer = 0.32, 0.12, 0.3
    rise = hull(root, length, beam, height, 0.1, bow=bow, stern=stern, side="Oak", sheer=sheer, stations=16)
    wooden_sides(root, length, beam, height, bow, stern, sheer, [(0.62, 0.3, 7)])
    p = Part("Works")
    for s in (1, -1):
        p.cyl("Lace", T(0.02 * length, s * (0.5 * beam + 0.07), 0.2) @ R(90, "X") @ S(0.29, 0.29, 0.14), outline=0.018, segs=24)
        p.cyl("Oak", T(0.02 * length, s * (0.5 * beam + 0.145), 0.2) @ R(90, "X") @ S(0.2, 0.2, 0.01), segs=24)
        for k in range(4):
            p.box("Lace", T(0.02 * length, s * (0.5 * beam + 0.152), 0.2) @ R(k * 45, "Y") @ S(0.03, 0.012, 0.36))
    p.box("Deck", T(0.02 * length, 0, height + 0.03) @ S(0.5, beam * 1.3, 0.05), outline=0.014, bevel=0.012, segments=1)
    p.cyl("Tar", T(-0.06 * length, 0, height + 0.36) @ R(-4, "Y") @ S(0.075, 0.075, 0.66), outline=0.016, segs=14)
    p.cyl("Ochre", T(-0.06 * length - 0.018, 0, height + 0.6) @ R(-4, "Y") @ S(0.078, 0.078, 0.07), segs=14)
    p.box("Oak", T(-0.37 * length, 0, height + 0.04) @ S(0.24 * length, 0.78 * beam, 0.08), outline=0.016, bevel=0.015, segments=1)
    p.box("Deck", T(-0.37 * length, 0, height + 0.083) @ S(0.22 * length, 0.7 * beam, 0.012))
    p.cyl("Wood", T(0.5 * length + 0.1, 0, rise(1.0) + 0.04) @ R(68, "Y") @ S(0.016, 0.016, 0.36), outline=0.008, segs=8, top=0.5)
    for x, h in ((0.27, 1.0), (-0.2, 1.06)):
        rigged(p, x * length, height * 0.9, h, 0, 0.7)
    p.build(root, sharp=48)
    node = crew(root, r, (-0.37 * length, 0, height + 0.085), cap=False)
    round_hat(node, r)
    return {"kind": "ship", "length": length, "radius": r, "centre": height + 0.085 + r, "top": height + 1.06, "flag": [0, 1], "turrets": 0, "broadside": 7}


def ironclad(rng):
    """An ironclad of the 1860s: a long straight hull of iron with a white line at her deck, two funnels, her sails furled on three masts; no bowsprit, a ram under the water."""
    length, beam, height, r = 3.3, 0.5, 0.32, 0.22
    root = empty("Ironclad")
    bow, stern, sheer = 0.24, 0.1, 0.06
    hull(root, length, beam, height, 0.13, bow=bow, stern=stern, side="Iron", sheer=sheer, stations=18)
    wooden_sides(root, length, beam, height, bow, stern, sheer, [(0.5, 0.34, 11)], stations=18, paint="Iron")
    wooden_sides(root, length, beam, height, bow, stern, sheer, [(0.93, 0.07, 0)], stations=18, paint="Lace")
    p = Part("Works")
    for x in (-0.09, 0.08):
        p.cyl("Buff", T(x * length, 0, height + 0.3) @ S(0.085, 0.085, 0.56), outline=0.016, segs=16)
        p.cyl("Tar", T(x * length, 0, height + 0.54) @ S(0.089, 0.089, 0.1), segs=16)
    p.box("Oak", T(-0.4 * length, 0, height + 0.035) @ S(0.15 * length, 0.74 * beam, 0.07), outline=0.016, bevel=0.015, segments=1)
    p.box("Deck", T(-0.4 * length, 0, height + 0.073) @ S(0.135 * length, 0.66 * beam, 0.012))
    p.box("Oak", T(-0.005 * length, 0, height + 0.05) @ S(0.05 * length, 1.12 * beam, 0.035), outline=0.012)
    for x, h in ((0.27, 1.12), (0.0, 1.24), (-0.24, 0.98)):
        rigged(p, x * length, height * 0.9, h, 0, 0.72)
    p.build(root, sharp=48)
    node = crew(root, r, (-0.4 * length, 0, height + 0.075), cap=False)
    round_hat(node, r)
    return {"kind": "ship", "length": length, "radius": r, "centre": height + 0.075 + r, "top": height + 1.24, "flag": [0, 1], "turrets": 0, "broadside": 11}


ASSETS.update({
    "ship-of-the-line": sail_ship("ShipOfTheLine", 2.9, 0.6, 0.44, 0.14, 0.24, [(0.36, 0.17, 9), (0.74, 0.17, 9)], [(0.26, 1.42, 3, 1.02), (0.0, 1.62, 3, 1.14), (-0.24, 1.3, 3, 0.86)]),
    "frigate": sail_ship("Frigate", 2.5, 0.46, 0.3, 0.11, 0.21, [(0.6, 0.27, 9)], [(0.27, 1.26, 3, 0.86), (0.0, 1.44, 3, 0.96), (-0.24, 1.14, 3, 0.72)]),
    "corvette": sail_ship("Corvette", 1.9, 0.36, 0.22, 0.09, 0.17, [(0.6, 0.3, 6)], [(0.2, 1.06, 2, 0.74), (-0.12, 1.14, 2, 0.78)]),
    "troopship": sail_ship("Troopship", 2.1, 0.48, 0.3, 0.12, 0.19, [(0.68, 0.16, 0)], [(0.22, 1.1, 2, 0.84), (-0.12, 1.18, 2, 0.88)], transport=True),
    "steam-frigate": steam_frigate,
    "ironclad": ironclad,
})


# ---------------------------------------------------------------------------------------------------
# The heroes (ADR-1336): each the vehicle it is named for, as the map draws it
# (`src/render/units/heroArt.ts`): our own shapes from the vehicles' well-known outlines, nothing read.
# ---------------------------------------------------------------------------------------------------

HERO_R = 0.3
# The roof covers the crew's ball to this far under its middle, in radii: the map's SIDE_CUT.
HERO_CUT = 0.32
HERO_LINE = 0.016

PALETTE.update({
    "Maus": "#b3a06c", "MausShade": "#8f7f55",
    "OI": "#877b52", "OIShade": "#6b5f3e",
    "T28": "#5c673f", "T28Shade": "#454e2f",
    "T42": "#4d6a3a", "T42Shade": "#3a5229", "Star": "#b3382e",
    "Tog": "#525d3d", "TogShade": "#3e472e",
    "Char": "#5a6944", "CharSand": "#a08a56", "CharBrown": "#6e4f3a",
    "P100": "#a1966a", "P100Shade": "#7d744f", "P100Green": "#5e6b4a",
})


def hero_frame(name, roof, at=0.0):
    """A hero tank's frame: the ball its crew, up through the roof at height `roof`, `at` along the hull (+Y astern)."""
    r = HERO_R
    lift = roof - (1 - HERO_CUT) * r
    root, rig, base, _head = ball(name, r, lift)
    base.location = Vector((0, at, lift))
    return root, rig, base, lift


def hero_track(p, x, y0, y1, h, w, wheels=0, wheel=0.0, lift=0.0):
    """A run of track at `x` from y0 (the bow, -Y) to y1: a block with a drum at each end, road wheels on its outside."""
    side = 1 if x > 0 else -1
    p.box("Tread", T(x, 0.5 * (y0 + y1), lift + 0.5 * h) @ S(w, (y1 - y0) - h, h), outline=HERO_LINE, bevel=0.012)
    for y in (y0 + 0.5 * h, y1 - 0.5 * h):
        p.cyl("Tread", T(x, y, lift + 0.5 * h) @ R(90, "Y") @ S(0.5 * h, 0.5 * h, w), outline=HERO_LINE, segs=12, bevel=0.012, segments=1)
    for k in range(wheels):
        y = y0 + 0.5 * h + (y1 - y0 - h) * (k + 0.5) / wheels
        p.cyl("Steel", T(x + side * (0.5 * w + 0.012), y, lift + wheel + 0.015) @ R(90, "Y") @ S(wheel, wheel, 0.03), outline=0.008, segs=10)


def hero_gun(parent, at, length, calibre, brake=False, mat="SteelDark", name="Barrel", muzzle=True, sleeve=0.0):
    """A gun out along -Y from `at` in its parent: the barrel, a sleeve at its root, a brake at its mouth; `Muzzle` at its mouth."""
    p = Part(name)
    p.cyl(mat, T(0, -0.5 * length, 0) @ R(90, "X") @ S(calibre, calibre, length), outline=0.014, segs=10)
    if sleeve > 0:
        p.cyl(mat, T(0, -0.5 * sleeve, 0) @ R(90, "X") @ S(1.7 * calibre, 1.7 * calibre, sleeve), outline=0.014, segs=10, bevel=0.01, segments=1)
    if brake:
        p.cyl("Steel", T(0, -length + 0.03, 0) @ R(90, "X") @ S(1.6 * calibre, 1.6 * calibre, 0.09), outline=0.014, segs=10, bevel=0.008, segments=1)
    ob = p.build(parent, at=at)
    if muzzle:
        empty("Muzzle", ob, at=(0, -length - 0.03, 0))
    return ob


def hero_small_turret(parent, name, at, radius, height, gun, calibre, paint, face=0):
    """A small turret of its own (`face`: degrees its gun stands off the bow): a drum and a gun, to sweep in the clips."""
    p = Part(name)
    p.cyl(paint, T(0, 0, 0.5 * height) @ S(radius, radius, height), outline=HERO_LINE, segs=14, bevel=0.015, segments=1)
    p.cyl("SteelDark", T(0, -radius - 0.5 * gun, 0.55 * height) @ R(90, "X") @ S(calibre, calibre, gun), outline=0.01, segs=8)
    return p.build(parent, at=at, rot=(0, 0, face))


def hero_clips(rig, base, house, barrel, sweeps=(), recoil=0.34, jolt=0.14, slow=1.0):
    """
    A hero tank's clips, a heavy thing's: it trembles at rest, pitches slowly on the march, its gun runs far back
    and the whole hull is thrown back when it fires, and when it dies its turret jumps on its ring and comes down
    askew. `house`: the turret's piece (None: it has none); `sweeps`: (a small turret, degrees, phase), each
    searching to and fro; a hero with no turret gives its casemate nothing to do but shake.
    """
    r = HERO_R
    look = lambda t, deg, ph, k=1.0: {"rot": (0, 0, k * deg * wave(t, 1, ph))}

    def clip(name, seconds, tracks, swept=1.0):
        for ob, deg, ph in sweeps:
            tracks[ob] = (lambda t, deg=deg, ph=ph: look(t, deg, ph, swept))
        if house is None:
            tracks = {k: v for k, v in tracks.items() if k is not None}
        bake(name, seconds, tracks)

    clip("Idle", 1.6 * slow, {
        rig: lambda t: {"loc": (0, 0, 0.01 * r * wave(t, 8))},
        base: lambda t: {"scale": squash(0.03 * wave(t)), "loc": (0, 0, 0.012 * r * wave(t, 8, 0.3))},
        barrel: lambda t: {"rot": (1.2 * wave(t), 0, 0)},
    })
    clip("March", 0.9 * slow, {
        rig: lambda t: {"loc": (0, 0, 0.025 * r * (0.5 + 0.5 * wave(t, 2))), "rot": (1.6 * wave(t), 0.8 * wave(t, 2, 0.1), 0)},
        base: lambda t: {"scale": squash(0.05 * wave(t, 2, 0.25)), "loc": (0, 0, 0.07 * r * (0.5 + 0.5 * wave(t, 2, 0.2)))},
        barrel: lambda t: {"rot": (2.4 * wave(t, 1, 0.2), 0, 0)},
    })
    clip("Fire", 0.95, {
        rig: lambda t: {"loc": (0, jolt * r * pulse(t, 0, 0.07, 0.7), 0), "rot": (-4 * pulse(t, 0, 0.1, 0.7) + 1.5 * pulse(t, 0.6, 0.78, 1.0), 0, 0)},
        base: lambda t: {"scale": squash(0.16 * pulse(t, 0, 0.09, 0.4) - 0.05 * pulse(t, 0.35, 0.5, 0.85)), "loc": (0, 0.08 * r * pulse(t, 0, 0.1, 0.6), 0)},
        house: lambda t: {"loc": (0, 0.07 * r * pulse(t, 0, 0.07, 0.55), 0), "rot": (-2.5 * pulse(t, 0, 0.09, 0.6), 0, 0)},
        barrel: lambda t: {"loc": (0, recoil * r * pulse(t, 0, 0.05, 0.75), 0)},
    }, swept=0.0)
    clip("Hit", 0.45, {
        rig: lambda t: {"rot": (0, 3 * shake(t), 0), "loc": (0.02 * r * shake(t), 0, 0)},
        base: lambda t: {"scale": squash(0.2 * pulse(t, 0, 0.12, 0.6)), "loc": (0.05 * r * shake(t, phase=-0.1), 0, 0)},
        house: lambda t: {"rot": (0, 2.5 * shake(t, phase=-0.2), 0)},
        barrel: lambda t: {"rot": (4 * shake(t, phase=-0.15), 0, 0)},
    }, swept=0.0)
    clip("Die", 1.5, {
        rig: lambda t: {"loc": (0, 0, -0.07 * r * ramp(t, 0.3, 0.8)), "rot": (2 * ramp(t, 0.25, 0.8), 5 * ramp(t, 0.25, 0.8), 0)},
        base: lambda t: {"loc": (0, 0.1 * r * ramp(t, 0.2, 0.7), 0.6 * r * pulse(t, 0, 0.2, 0.5) - 0.2 * r * ramp(t, 0.5, 0.85)), "rot": (-22 * ramp(t, 0.15, 0.7), 0, 0), "scale": squash(0.24 * ramp(t, 0.5, 0.9) - 0.12 * pulse(t, 0, 0.18, 0.45))},
        house: lambda t: {"loc": (0, 0, 0.5 * r * pulse(t, 0.02, 0.2, 0.5) + 0.04 * r * ramp(t, 0.45, 0.55)), "rot": (-7 * ramp(t, 0.1, 0.5), 6 * ramp(t, 0.1, 0.5), 16 * ramp(t, 0.05, 0.5))},
        barrel: lambda t: {"rot": (26 * ramp(t, 0.2, 0.65) - 4 * pulse(t, 0.65, 0.76, 0.92), 0, 0)},
    }, swept=0.0)
    clip("Cheer", 0.9, {
        rig: lambda t: {"rot": (2 * wave(t, 2), 0, 0)},
        base: lambda t: {"loc": (0, 0, 0.5 * r * hop(t, 1)), "scale": squash(0.16 * landing(t, 1) - 0.12 * hop(t, 1))},
        barrel: lambda t: {"rot": (-9 - 8 * wave(t, 2), 0, 0)},
    }, swept=2.0)


def hero_info(lift, hull):
    """What the page is told of a hero tank: a ball's figures, its flag over what of the ball stands out of the roof, and its hull's (across, along)."""
    r = HERO_R
    return {"kind": "ball", "radius": r, "centre": lift + r, "top": lift + 2.0 * r, "flag": [0.3, 1.0], "faceMax": 40, "hull": [round(hull[0], 3), round(hull[1], 3)]}


def hero_maus(rng):
    """Maus: a slab of a hull behind skirts, a huge turret set back, a long gun with a short one beside it."""
    r = HERO_R
    o = HERO_LINE
    paint, shade = "Maus", "MausShade"
    long, wide = 4.9 * r, 2.9 * r
    deck, roof, ty = 1.3 * r, 2.32 * r, 0.75 * r
    root, rig, base, lift = hero_frame("HeroMaus", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        hero_track(h, side * 1.1 * r, -0.5 * long + 0.04, 0.5 * long - 0.04, 0.6 * r, 0.5 * r)
        # The skirt: a slab over the track, down to its wheels.
        h.box(paint, T(side * 1.2 * r, 0, 0.8 * r) @ S(0.5 * r, long, 1.0 * r), outline=o, bevel=0.03 * r)
        for y in (-1.2 * r, 0.0, 1.2 * r):
            h.box(shade, T(side * 1.455 * r, y, 0.62 * r) @ S(0.012, 0.03 * r, 0.6 * r))
    h.box(paint, T(0, 0, 0.9 * r) @ S(2.0 * r, 0.98 * long, 0.8 * r), outline=o, bevel=0.04 * r)
    h.box(paint, T(0, -0.5 * long + 0.36 * r, 1.0 * r) @ R(32, "X") @ S(1.9 * r, 0.95 * r, 0.36 * r), outline=o, bevel=0.03 * r)
    h.box(shade, T(0, 0.5 * long - 0.45 * r, deck + 0.012) @ S(1.3 * r, 0.6 * r, 0.03))
    h.build(rig)
    turret = empty("Turret", rig, at=(0, ty, deck))
    th, tw = roof - deck, 2.3 * r
    t = Part("House")
    t.cyl(paint, T(0, -0.55 * r, 0.5 * th) @ S(0.5 * tw, 0.42 * tw, th), outline=o, segs=20, bevel=0.03 * r, segments=1)
    t.box(paint, T(0, 0.45 * r, 0.5 * th) @ S(tw, 2.0 * r, th), outline=o, bevel=0.06 * r)
    t.box(shade, T(0, -1.42 * r, 0.5 * th) @ S(1.5 * r, 0.24 * r, 0.72 * th), outline=o, bevel=0.03 * r)
    t.cyl(shade, T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    # The short gun beside the long one.
    t.cyl("SteelDark", T(0.42 * r, -1.5 * r - 0.55 * r, 0.42 * th) @ R(90, "X") @ S(0.085 * r, 0.085 * r, 1.1 * r), outline=0.012, segs=8)
    house = t.build(turret)
    barrel = hero_gun(house, (-0.16 * r, -1.5 * r, 0.52 * th), 3.3 * r, 0.125 * r, sleeve=0.5 * r)
    hero_clips(rig, base, house, barrel)
    return hero_info(lift, (wide, long))


ASSETS.update({
    "hero-maus": hero_maus,
})


def hero_round_track(p, x, y0, y1, height, w, paint, inset=0.1):
    """Tracks all the way round a slab side, as a tank of 1918: the band of track, and the side's plate within it."""
    r = HERO_R
    half = 0.5 * height
    p.box("Tread", T(x, 0.5 * (y0 + y1), half) @ S(w, (y1 - y0) - height, height), outline=HERO_LINE, bevel=0.012)
    for y in (y0 + half, y1 - half):
        p.cyl("Tread", T(x, y, half) @ R(90, "Y") @ S(half, half, w), outline=HERO_LINE, segs=14, bevel=0.012, segments=1)
    side = 1 if x > 0 else -1
    p.box(paint, T(x + side * 0.02, 0.5 * (y0 + y1), half) @ S(w, (y1 - y0) - height * 0.9, height - 2 * inset * r), bevel=0.03 * r)


def hero_patches(p, mat, x, spots, thick=0.012):
    """Patches of another paint on a side at `x`: each (y, z, along, high)."""
    for y, z, along, high in spots:
        p.cyl(mat, T(x, y, z) @ R(90, "Y") @ S(0.5 * high, 0.5 * along, thick), segs=10)


def hero_o_i(rng):
    """O-I: a tall hull, a short thick gun in the middle turret, two small turrets on the bow and one astern."""
    r, o = HERO_R, HERO_LINE
    paint, shade = "OI", "OIShade"
    long, wide = 5.3 * r, 2.8 * r
    deck, roof, ty = 1.55 * r, 2.32 * r, 0.1 * r
    root, rig, base, lift = hero_frame("HeroOI", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        hero_track(h, side * 1.1 * r, -0.5 * long, 0.5 * long, 0.72 * r, 0.56 * r, wheels=8, wheel=0.2 * r)
    h.box(paint, T(0, 0, 1.0 * r) @ S(2.3 * r, 0.94 * long, 1.1 * r), outline=o, bevel=0.05 * r)
    h.box(paint, T(0, -0.5 * long + 0.3 * r, 0.95 * r) @ R(40, "X") @ S(2.2 * r, 0.8 * r, 0.4 * r), outline=o, bevel=0.03 * r)
    for y in (-1.6 * r, -0.5 * r, 0.6 * r, 1.7 * r):
        h.box(shade, T(0, y, 1.0 * r) @ S(2.32 * r, 0.03 * r, 1.0 * r))
    h.build(rig)
    turret = empty("Turret", rig, at=(0, ty, deck))
    th = roof - deck
    t = Part("House")
    t.cyl(paint, T(0, 0, 0.5 * th) @ S(1.0 * r, 1.0 * r, th), outline=o, segs=20, bevel=0.04 * r, segments=1)
    t.box(shade, T(0, -0.95 * r, 0.5 * th) @ S(0.9 * r, 0.3 * r, 0.7 * th), outline=o, bevel=0.03 * r)
    t.cyl(shade, T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    house = t.build(turret)
    barrel = hero_gun(house, (0, -1.05 * r, 0.5 * th), 1.9 * r, 0.17 * r, sleeve=0.4 * r)
    sweeps = [
        (hero_small_turret(rig, "BowL", (0.62 * r, -1.85 * r, deck), 0.4 * r, 0.42 * r, 0.75 * r, 0.06 * r, paint), 28, 0.0),
        (hero_small_turret(rig, "BowR", (-0.62 * r, -1.85 * r, deck), 0.4 * r, 0.42 * r, 0.75 * r, 0.06 * r, paint), 28, 0.5),
        (hero_small_turret(rig, "Stern", (0, 2.0 * r, deck), 0.42 * r, 0.42 * r, 0.6 * r, 0.05 * r, paint, face=180), 40, 0.25),
    ]
    hero_clips(rig, base, house, barrel, sweeps, recoil=0.26)
    return hero_info(lift, (wide, long))


def hero_t28(rng):
    """T28: no turret at all, low and long, a rounded cast bow with a very long gun out of it, double tracks under skirts."""
    r, o = HERO_R, HERO_LINE
    paint, shade = "T28", "T28Shade"
    long, wide = 5.4 * r, 3.5 * r
    roof, at = 1.22 * r, 0.5 * r
    root, rig, base, lift = hero_frame("HeroT28", roof, at)
    h = Part("Hull")
    for side in (1, -1):
        for x in (0.82 * r, 1.42 * r):
            hero_track(h, side * x, -0.5 * long + 0.2 * r, 0.5 * long - 0.1 * r, 0.56 * r, 0.5 * r)
        h.box(paint, T(side * 1.14 * r, 0.1 * r, 0.62 * r) @ S(1.22 * r, long - 0.9 * r, 0.14 * r), outline=o, bevel=0.03 * r)
        h.box(paint, T(side * 1.72 * r, 0.1 * r, 0.47 * r) @ S(0.06 * r, long - 1.1 * r, 0.42 * r), outline=o * 0.7)
    h.box(paint, T(0, 0.25 * r, 0.8 * r) @ S(1.9 * r, long - 1.0 * r, 0.84 * r), outline=o, bevel=0.1 * r)
    # The cast bow: a round nose across the hull.
    h.cyl(paint, T(0, -0.5 * long + 0.72 * r, 0.8 * r) @ R(90, "Y") @ S(0.42 * r, 0.6 * r, 1.9 * r), outline=o, segs=16, bevel=0.06 * r, segments=1)
    h.sphere(shade, T(0, -0.5 * long + 0.42 * r, 0.86 * r) @ S(0.42 * r, 0.42 * r, 0.36 * r), outline=o, segs=14, rings=8)
    h.cyl(shade, T(0, at, roof) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    h.cyl(shade, T(-0.6 * r, 1.7 * r, roof - 0.02) @ S(0.3 * r, 0.3 * r, 0.3 * r), outline=o, segs=12, bevel=0.02 * r, segments=1)
    h.box(shade, T(0, 0.5 * long - 0.5 * r, roof - 0.03 * r) @ S(1.3 * r, 0.5 * r, 0.04))
    h.build(rig)
    barrel = hero_gun(rig, (0, -0.5 * long + 0.3 * r, 0.86 * r), 3.7 * r, 0.115 * r, brake=True, sleeve=0.9 * r)
    hero_clips(rig, base, None, barrel, recoil=0.42, jolt=0.2)
    return hero_info(lift, (wide, long))


def hero_t42(rng):
    """T-42: three turrets in a row, the tall one in the middle, the bow's and the stern's small; many small wheels."""
    r, o = HERO_R, HERO_LINE
    paint, shade = "T42", "T42Shade"
    long, wide = 5.8 * r, 2.7 * r
    deck, roof, ty = 1.15 * r, 2.3 * r, 0.0
    root, rig, base, lift = hero_frame("HeroT42", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        hero_track(h, side * 1.05 * r, -0.5 * long, 0.5 * long, 0.62 * r, 0.52 * r, wheels=10, wheel=0.13 * r)
        h.box(paint, T(side * 1.05 * r, 0, 0.7 * r) @ S(0.6 * r, long - 0.5 * r, 0.1 * r), outline=o * 0.7, bevel=0.02 * r)
    h.box(paint, T(0, 0, 0.8 * r) @ S(1.7 * r, 0.95 * long, 0.7 * r), outline=o, bevel=0.05 * r)
    h.box(paint, T(0, -0.5 * long + 0.35 * r, 0.8 * r) @ R(38, "X") @ S(1.6 * r, 0.7 * r, 0.3 * r), outline=o, bevel=0.03 * r)
    # The middle turret's stand: the fighting room rises a step.
    h.box(paint, T(0, 0, deck + 0.17 * r) @ S(1.9 * r, 2.3 * r, 0.34 * r), outline=o, bevel=0.05 * r)
    h.build(rig)
    stand = deck + 0.34 * r
    turret = empty("Turret", rig, at=(0, ty, stand))
    th = roof - stand
    t = Part("House")
    t.cyl(paint, T(0, 0, 0.5 * th) @ S(0.95 * r, 0.95 * r, th), outline=o, segs=20, bevel=0.04 * r, segments=1)
    t.box(paint, T(0, 0.75 * r, 0.5 * th) @ S(1.3 * r, 0.8 * r, 0.8 * th), outline=o, bevel=0.05 * r)
    t.box(shade, T(0, -0.9 * r, 0.5 * th) @ S(0.8 * r, 0.26 * r, 0.6 * th), outline=o, bevel=0.03 * r)
    for side in (1, -1):
        t.cyl("Star", T(side * 0.955 * r, 0.1 * r, 0.52 * th) @ R(90, "Y") @ S(0.2 * r, 0.2 * r, 0.012), segs=5)
    t.cyl(shade, T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    house = t.build(turret)
    barrel = hero_gun(house, (0, -1.0 * r, 0.5 * th), 2.3 * r, 0.11 * r, sleeve=0.4 * r)
    sweeps = [
        (hero_small_turret(rig, "Bow", (0, -1.85 * r, deck), 0.55 * r, 0.5 * r, 0.9 * r, 0.065 * r, paint), 32, 0.0),
        (hero_small_turret(rig, "Stern", (0, 1.9 * r, deck), 0.55 * r, 0.5 * r, 0.8 * r, 0.065 * r, paint, face=180), 32, 0.4),
    ]
    hero_clips(rig, base, house, barrel, sweeps, recoil=0.3)
    return hero_info(lift, (wide, long))


def hero_tog2(rng):
    """TOG II: very long and narrow, its tracks all the way round a slab side as a tank of 1918, a boxy turret forward."""
    r, o = HERO_R, HERO_LINE
    paint, shade = "Tog", "TogShade"
    long, wide = 6.3 * r, 2.4 * r
    deck, roof, ty = 1.3 * r, 2.2 * r, -1.0 * r
    root, rig, base, lift = hero_frame("HeroTog2", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        hero_round_track(h, side * 0.94 * r, -0.5 * long, 0.5 * long, 1.2 * r, 0.52 * r, paint)
    h.box(paint, T(0, 0, 0.85 * r) @ S(1.5 * r, long - 1.0 * r, 0.9 * r), outline=o, bevel=0.04 * r)
    h.box(shade, T(0, 1.9 * r, deck + 0.012) @ S(1.1 * r, 1.4 * r, 0.03))
    h.cyl(shade, T(0.45 * r, 2.4 * r, deck) @ S(0.11 * r, 0.11 * r, 0.5 * r), outline=o * 0.7, segs=8)
    h.build(rig)
    turret = empty("Turret", rig, at=(0, ty, deck))
    th = roof - deck
    t = Part("House")
    t.box(paint, T(0, 0.15 * r, 0.5 * th) @ S(1.75 * r, 2.1 * r, th), outline=o, bevel=0.05 * r)
    t.box(paint, T(0, -1.0 * r, 0.45 * th) @ R(-12, "X") @ S(1.4 * r, 0.4 * r, 0.8 * th), outline=o, bevel=0.04 * r)
    t.box(shade, T(0, 1.3 * r, 0.55 * th) @ S(1.2 * r, 0.3 * r, 0.5 * th), outline=o, bevel=0.03 * r)
    t.cyl(shade, T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    house = t.build(turret)
    barrel = hero_gun(house, (0, -1.15 * r, 0.48 * th), 2.5 * r, 0.1 * r, brake=True, sleeve=0.45 * r)
    hero_clips(rig, base, house, barrel, recoil=0.32)
    return hero_info(lift, (wide, long))


def hero_char2c(rng):
    """Char 2C: a land ship of 1921, tracks round its whole side, a turret on the bow and a small one astern, in three colours."""
    r, o = HERO_R, HERO_LINE
    paint = "Char"
    long, wide = 6.4 * r, 2.5 * r
    deck, roof, ty = 1.6 * r, 2.3 * r, -1.35 * r
    root, rig, base, lift = hero_frame("HeroChar2c", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        x = side * 0.98 * r
        hero_round_track(h, x, -0.5 * long, 0.5 * long, 1.45 * r, 0.5 * r, paint, inset=0.13)
        hero_patches(h, "CharSand", x + side * 0.275 * r, [(-1.6 * r, 0.85 * r, 1.0 * r, 0.5 * r), (0.9 * r, 0.6 * r, 1.2 * r, 0.45 * r), (2.2 * r, 0.9 * r, 0.7 * r, 0.4 * r)])
        hero_patches(h, "CharBrown", x + side * 0.275 * r, [(-0.3 * r, 0.8 * r, 0.9 * r, 0.45 * r), (-2.4 * r, 0.6 * r, 0.6 * r, 0.35 * r)])
    h.box(paint, T(0, 0, 1.0 * r) @ S(1.5 * r, long - 1.0 * r, 1.2 * r), outline=o, bevel=0.05 * r)
    h.box("CharSand", T(0, 0.6 * r, deck + 0.012) @ S(1.1 * r, 1.0 * r, 0.03))
    h.box("CharBrown", T(0, 1.9 * r, deck + 0.1 * r) @ S(1.2 * r, 0.9 * r, 0.2 * r), outline=o * 0.7, bevel=0.03 * r)
    h.build(rig)
    turret = empty("Turret", rig, at=(0, ty, deck))
    th = roof - deck
    t = Part("House")
    t.cyl(paint, T(0, 0, 0.5 * th) @ S(0.92 * r, 0.92 * r, th), outline=o, segs=20, bevel=0.04 * r, segments=1)
    t.box("CharBrown", T(0, -0.88 * r, 0.5 * th) @ S(0.7 * r, 0.22 * r, 0.6 * th), outline=o, bevel=0.03 * r)
    t.cyl("CharSand", T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    house = t.build(turret)
    barrel = hero_gun(house, (0, -0.95 * r, 0.5 * th), 1.5 * r, 0.1 * r, sleeve=0.35 * r)
    sweeps = [(hero_small_turret(rig, "Stern", (0, 2.45 * r, deck), 0.5 * r, 0.45 * r, 0.55 * r, 0.05 * r, paint, face=180), 45, 0.3)]
    hero_clips(rig, base, house, barrel, sweeps, recoil=0.22, slow=1.15)
    return hero_info(lift, (wide, long))


def hero_p100(rng):
    """P.100 Ercole: a riveted hull on four leaf-sprung bogies, a casemate with a turret on it, sand with green."""
    r, o = HERO_R, HERO_LINE
    paint, shade = "P100", "P100Shade"
    long, wide = 5.2 * r, 2.8 * r
    deck, roof, ty = 1.1 * r, 2.3 * r, 0.25 * r
    root, rig, base, lift = hero_frame("HeroP100", roof, ty)
    h = Part("Hull")
    for side in (1, -1):
        x = side * 1.08 * r
        hero_track(h, x, -0.5 * long, 0.5 * long, 0.66 * r, 0.52 * r, wheels=8, wheel=0.16 * r)
        # A leaf spring over each pair of wheels.
        for k in range(4):
            y = -0.5 * long + 0.33 * r + (long - 0.66 * r) * (k + 0.5) / 4
            h.box(shade, T(x + side * 0.29 * r, y, 0.44 * r) @ S(0.05 * r, 0.9 * r, 0.07 * r), outline=0.008)
        hero_patches(h, "P100Green", side * 0.905 * r, [(-1.2 * r, 0.85 * r, 0.9 * r, 0.3 * r), (1.3 * r, 0.9 * r, 1.1 * r, 0.28 * r)])
    h.box(paint, T(0, 0, 0.78 * r) @ S(1.8 * r, 0.96 * long, 0.66 * r), outline=o, bevel=0.04 * r)
    h.box(paint, T(0, -0.5 * long + 0.4 * r, 0.82 * r) @ R(30, "X") @ S(1.7 * r, 0.8 * r, 0.3 * r), outline=o, bevel=0.03 * r)
    # The casemate, riveted: a row of dots along its top edge.
    cl, cw, ch = 2.7 * r, 2.2 * r, 0.62 * r
    h.box(paint, T(0, ty, deck + 0.5 * ch) @ S(cw, cl, ch), outline=o, bevel=0.05 * r)
    for side in (1, -1):
        for k in range(7):
            h.sphere(shade, T(side * (0.5 * cw + 0.004), ty - 0.5 * cl + 0.2 * r + k * (cl - 0.4 * r) / 6, deck + 0.82 * ch) @ S(0.03 * r), segs=6, rings=4)
        hero_patches(h, "P100Green", side * (0.5 * cw + 0.004), [(ty - 0.4 * r, deck + 0.4 * ch, 0.9 * r, 0.3 * r)])
    h.build(rig)
    top = deck + ch
    turret = empty("Turret", rig, at=(0, ty, top))
    th = roof - top
    t = Part("House")
    t.cyl(paint, T(0, 0, 0.5 * th) @ S(0.9 * r, 0.9 * r, th), outline=o, segs=20, bevel=0.04 * r, segments=1)
    t.box(shade, T(0, -0.86 * r, 0.5 * th) @ S(0.66 * r, 0.22 * r, 0.66 * th), outline=o, bevel=0.03 * r)
    t.cyl("P100Green", T(0, 0, th) @ S(0.78 * r, 0.78 * r, 0.05 * r), segs=20)
    house = t.build(turret)
    barrel = hero_gun(house, (0, -0.92 * r, 0.5 * th), 2.7 * r, 0.085 * r, sleeve=0.4 * r)
    hero_clips(rig, base, house, barrel, recoil=0.3)
    return hero_info(lift, (wide, long))


ASSETS.update({
    "hero-o-i": hero_o_i,
    "hero-t28": hero_t28,
    "hero-t42": hero_t42,
    "hero-tog2": hero_tog2,
    "hero-char2c": hero_char2c,
    "hero-p100": hero_p100,
})


# ---- the heroes that sail ----

PALETTE.update({
    "Yamato": "#6c7275", "YamatoUp": "#7d8386",
    "Iowa": "#415470", "IowaUp": "#8d969b",
    "Soyuz": "#5d6467", "SoyuzUp": "#70777a",
    "Bismarck": "#858c8f", "BismarckUp": "#989ea1",
    "Hood": "#787f84", "HoodUp": "#8b9296",
    "Richelieu": "#959b9d", "RichelieuUp": "#a8adaf",
    "Roma": "#a0a5a5", "RomaUp": "#b2b6b5", "RomaStripe": "#c9c4b4",
    "Pennant": "#b3382e",
})

HERO_SHIP_R = 0.34


def hero_turret(rig, k, x, z, size, barrels, aft, paint, long=1.2):
    """`Turret<k>`, which the page lays on its target, and in it `Guns<k>`: its barrels, a piece of their own, to run back at a salvo."""
    p = Part("Turret%d" % k)
    p.cyl(paint, T(0, 0, -0.1 * size) @ S(0.44 * size, 0.44 * size, 0.2 * size), segs=14)
    p.box(paint, T(-0.05 * size, 0, 0.28 * size) @ S(1.05 * size, 0.9 * size, 0.56 * size), outline=0.018, bevel=0.14 * size, segments=1)
    p.box("ShipDark", T(-0.3 * size, 0, 0.58 * size) @ S(0.3 * size, 1.0 * size, 0.08 * size))
    house = p.build(rig, at=(x, 0, z), rot=(0, 0, 180 if aft else 0))
    g = Part("Guns%d" % k)
    for i in range(barrels):
        y = (i - (barrels - 1) / 2) * (0.74 / max(2, barrels)) * size
        g.cyl("Funnel", T(0.5 * long * size, y, 0) @ R(90, "Y") @ S(0.058 * size, 0.058 * size, long * size), segs=8)
        g.cyl("ShipDark", T(0.08 * size, y, 0) @ R(90, "Y") @ S(0.09 * size, 0.09 * size, 0.16 * size), segs=8)
    guns = g.build(house, at=(0.42 * size, 0, 0.34 * size))
    return house, guns


def hero_stack(p, mat, x, base, tiers):
    """A tower of tiers, each ('box' | 'drum' | 'cone' | 'deck', along, across, high), one on the last; returns its top."""
    z = base
    for kind, along, across, high in tiers:
        m = T(x, 0, z + 0.5 * high)
        if kind == "box":
            p.box(mat, m @ S(along, across, high), outline=0.02, bevel=0.03, segments=1)
        elif kind == "deck":
            p.box("ShipDark", m @ S(along, across, high), bevel=0.01, segments=1)
        elif kind == "cone":
            p.cyl(mat, m @ S(0.5 * along, 0.5 * across, high), outline=0.02, segs=16, top=1.55)
        else:
            p.cyl(mat, m @ S(0.5 * along, 0.5 * across, high), outline=0.02, segs=16, bevel=0.02, segments=1)
        z += high
    return z


def hero_funnel(p, x, z, r, h, rake=8, cap=False, mat="Funnel"):
    """A funnel raked astern, with a dark cap on a capped one."""
    lean = math.tan(math.radians(rake))
    p.cyl(mat, T(x - 0.5 * lean * h, 0, z + 0.5 * h) @ R(-rake, "Y") @ S(r, 0.78 * r, h), outline=0.016, segs=14, top=0.92)
    if cap:
        p.cyl("Funnel", T(x - lean * 0.96 * h, 0, z + 0.96 * h) @ R(-rake, "Y") @ S(1.12 * r, 0.88 * r, 0.1 * h), outline=0.014, segs=14)


def hero_ship(name, spec):
    """
    A hero ship: its own hull, tower, funnels and guns (ADR-1337), and clips of its own, as no other ship has
    (the page sways and sinks those): at rest its rangefinder turns and its pennant flies; at a salvo its barrels
    run back, one turret after another; hit, it shudders; and it goes down its own way.
    """
    def make(rng):
        length, beam, height, draft = spec["length"], spec["beam"], spec["height"], spec["draft"]
        paint, up = spec["paint"], spec["up"]
        ball = HERO_SHIP_R
        root = empty(name)
        rig = empty("Rig", root)
        rise = hull(rig, length, beam, height, draft, bow=spec.get("bow", 0.34), stern=spec.get("stern", 0.14), side=paint, sheer=spec.get("sheer", 0.25),
                    stations=18, step=spec.get("step"), deck=spec.get("deck", "Deck"))
        p = Part("Works")
        tx = spec["tower_x"] * length
        base = rise(spec["tower_x"] + 0.5)
        # The long house the towers and funnels stand on.
        hx0, hx1 = spec["house"]
        p.box(up, T(0.5 * (hx0 + hx1) * length, 0, base + 0.06) @ S((hx1 - hx0) * length, 0.62 * beam, 0.12), outline=0.02, bevel=0.025, segments=1)
        top = hero_stack(p, up, tx, base + 0.12, spec["tower"])
        for fx, fr, fh, rake, cap in spec["funnels"]:
            hero_funnel(p, fx * length, base + 0.12, fr, fh, rake, cap)
        if "after" in spec:
            ax, tiers = spec["after"]
            hero_stack(p, up, ax * length, base + 0.12, tiers)
        # Secondary guns: small houses along each side.
        for sx in spec.get("secondaries", ()):
            for side in (1, -1):
                p.box(up, T(sx * length, side * 0.33 * beam, base + 0.08) @ S(0.16, 0.13, 0.11), outline=0.012, bevel=0.03, segments=1)
                p.cyl("Funnel", T(sx * length + 0.1, side * 0.33 * beam, base + 0.1) @ R(90, "Y") @ S(0.014, 0.014, 0.16), segs=6)
        mx, mh, mrake = spec["mast"]
        lean = math.tan(math.radians(mrake))
        p.cyl("ShipDark", T(mx * length - 0.5 * lean * mh, 0, base + 0.12 + 0.5 * mh) @ R(-mrake, "Y") @ S(0.02, 0.02, mh), segs=6)
        p.box("ShipDark", T(mx * length - lean * 0.75 * mh, 0, base + 0.12 + 0.75 * mh) @ S(0.02, 0.3 * mh, 0.02))
        if spec.get("tripod"):
            for dx, dy in ((0.12, 0.09), (0.12, -0.09)):
                p.cyl("ShipDark", T(mx * length - 0.5 * dx, 0.5 * dy, base + 0.12 + 0.36 * mh) @ R(math.degrees(math.atan2(dx, 0.72 * mh)), "Y") @ R(-math.degrees(math.atan2(dy, 0.72 * mh)), "X") @ S(0.016, 0.016, 0.76 * mh), segs=6)
            p.cyl(up, T(mx * length - lean * 0.72 * mh, 0, base + 0.12 + 0.72 * mh) @ S(0.1, 0.1, 0.09), outline=0.014, segs=12)
        for extra in spec.get("extras", ()):
            extra(p, length, beam, base, rise)
        p.build(rig, sharp=42)
        # The pennant at the masthead, and the rangefinder that turns.
        pen = Part("Pennant")
        pen.box("Pennant", T(-0.16, 0, 0) @ S(0.32, 0.008, 0.07))
        pen.box("Pennant", T(-0.36, 0, 0.012) @ R(8, "Y") @ S(0.12, 0.008, 0.04))
        pennant = pen.build(rig, at=(mx * length - lean * mh, 0, base + 0.12 + 0.98 * mh))
        rx, rz = spec["finder"]
        ran = Part("Finder")
        ran.cyl(up, T(0, 0, 0.04) @ S(0.045, 0.045, 0.08), segs=10)
        ran.box("ShipDark", T(0, 0, 0.1) @ S(0.07, 0.4, 0.06), outline=0.012, bevel=0.015, segments=1)
        finder = ran.build(rig, at=(rx * length, 0, base + 0.12 + rz))
        guns = []
        for k, (gx, size, barrels, aft, raised) in enumerate(spec["guns"]):
            _house, g = hero_turret(rig, k + 1, gx * length, rise(gx + 0.5) + (0.5 * size if raised else 0.0) + 0.02, size, barrels, aft, up)
            guns.append((g, size))
        node = crew(rig, ball, (tx, 0, top))
        body = node.children[0]

        bake("Idle", 4.0, {
            finder: lambda t: {"rot": (0, 0, 360 * t)},
            pennant: lambda t: {"rot": (0, 3 * wave(t, 4, 0.2), 14 * wave(t, 4))},
            body: lambda t: {"scale": squash(0.03 * wave(t, 2))},
        })
        n = len(guns)
        fire = {rig: lambda t: {"rot": (2.2 * pulse(t, 0, 0.12, 0.8), 0, 0)}, body: lambda t: {"scale": squash(0.14 * pulse(t, 0, 0.1, 0.45))}}
        for i, (g, size) in enumerate(guns):
            a = 0.3 * i / max(1, n)
            fire[g] = (lambda t, a=a, size=size: {"loc": (-0.3 * size * pulse(t, a, a + 0.05, min(1.0, a + 0.55)), 0, 0), "rot": (0, -5 * pulse(t, a, a + 0.06, min(1.0, a + 0.6)), 0)})
        bake("Fire", 1.2, fire)
        bake("Hit", 0.5, {
            rig: lambda t: {"rot": (4 * shake(t), 1.2 * shake(t, phase=0.2), 0), "loc": (0, 0, -0.02 * pulse(t, 0, 0.15, 0.7))},
            body: lambda t: {"scale": squash(0.2 * pulse(t, 0, 0.12, 0.6))},
        })
        roll, pitch = spec["sinks"]
        sink = {
            rig: lambda t: {"rot": (roll * ramp(t, 0.05, 0.8) + 3 * shake(t, 5), pitch * ramp(t, 0.15, 1.0), 0), "loc": (0, 0, 0.1 * pulse(t, 0, 0.2, 0.5))},
            body: lambda t: {"scale": squash(0.22 * ramp(t, 0.3, 0.8) - 0.1 * pulse(t, 0, 0.12, 0.3))},
            pennant: lambda t: {"rot": (0, 50 * ramp(t, 0.1, 0.6), 0)},
        }
        for i, (g, size) in enumerate(guns):
            sink[g] = (lambda t, i=i: {"rot": (0, 14 * ramp(t, 0.1 + 0.08 * i, 0.5 + 0.08 * i), 0)})
        bake("Sink", 5.0, sink)
        return {"kind": "ship", "length": length, "radius": ball, "centre": top + ball, "top": top + 2 * ball, "flag": [0, 1], "turrets": len(guns)}
    return make


def roma_stripes(p, length, beam, base, rise):
    """Roma's bow: red and white stripes across the deck."""
    for k in range(6):
        x = (0.3 + 0.022 * k) * length
        p.box("Pennant" if k % 2 == 0 else "RomaStripe", T(x, 0, rise(x / length + 0.5) + 0.006) @ S(0.02 * length, 0.3 * beam * (1 - 0.1 * k), 0.006))


def soyuz_star(p, length, beam, base, rise):
    """Sovetsky Soyuz: a red star on each side of its tower."""
    for side in (1, -1):
        p.cyl("Pennant", T(0.1 * length, side * 0.19, base + 0.4) @ R(90, "X") @ S(0.07, 0.07, 0.012), segs=5)


def richelieu_mack(p, length, beam, base, rise):
    """Richelieu: the funnel bent astern out of the after tower."""
    p.cyl("Funnel", T(-0.2 * length, 0, base + 0.62) @ R(-52, "Y") @ S(0.11, 0.09, 0.42), outline=0.016, segs=14, top=0.9)


HERO_SHIPS = {
    # Yamato: a deck that dips before its turrets and rises to a flared bow, a tall tower, one raked funnel, a raked mast.
    "hero-yamato": ("HeroYamato", dict(
        length=4.3, beam=0.82, height=0.25, draft=0.12, bow=0.36, sheer=0.55, paint="Yamato", up="YamatoUp",
        tower_x=0.04, house=(-0.26, 0.12),
        tower=[("box", 0.62, 0.44, 0.24), ("deck", 0.7, 0.5, 0.03), ("box", 0.4, 0.36, 0.3), ("deck", 0.5, 0.42, 0.03), ("drum", 0.36, 0.36, 0.26), ("deck", 0.48, 0.48, 0.03)],
        funnels=[(-0.08, 0.13, 0.5, 24, False)], mast=(-0.15, 0.8, 22), finder=(0.115, 0.36),
        after=(-0.22, [("box", 0.3, 0.3, 0.26), ("drum", 0.2, 0.2, 0.12)]),
        secondaries=(-0.02, -0.12, -0.2),
        guns=[(0.3, 0.44, 3, False, False), (0.18, 0.44, 3, False, True), (-0.34, 0.44, 3, True, False)], sinks=(105, -8))),
    # Iowa: a long narrow bow with a high sheer, two funnels, the first against the tower; dark blue below, grey above.
    "hero-iowa": ("HeroIowa", dict(
        length=4.5, beam=0.7, height=0.24, draft=0.11, bow=0.44, sheer=0.5, paint="Iowa", up="IowaUp",
        tower_x=0.05, house=(-0.24, 0.12),
        tower=[("box", 0.56, 0.4, 0.26), ("box", 0.32, 0.3, 0.34), ("deck", 0.42, 0.4, 0.03), ("drum", 0.36, 0.36, 0.12)],
        funnels=[(0.0, 0.11, 0.52, 4, True), (-0.13, 0.11, 0.46, 4, True)], mast=(-0.19, 0.7, 6), finder=(0.105, 0.3),
        secondaries=(0.0, -0.08, -0.16),
        guns=[(0.26, 0.4, 3, False, False), (0.15, 0.4, 3, False, True), (-0.31, 0.4, 3, True, False)], sinks=(-95, 10))),
    # Sovetsky Soyuz: a flush deck, a tower as a cone with a wide top, two capped funnels close together.
    "hero-sovetsky-soyuz": ("HeroSovetskySoyuz", dict(
        length=4.3, beam=0.78, height=0.27, draft=0.12, sheer=0.0, paint="Soyuz", up="SoyuzUp",
        tower_x=0.06, house=(-0.24, 0.13),
        tower=[("box", 0.5, 0.42, 0.2), ("cone", 0.24, 0.24, 0.5), ("deck", 0.44, 0.44, 0.03)],
        funnels=[(-0.05, 0.1, 0.42, 6, True), (-0.12, 0.1, 0.42, 6, True)], mast=(-0.2, 0.7, 4), finder=(-0.26, 0.2),
        secondaries=(0.0, -0.18),
        guns=[(0.29, 0.42, 3, False, False), (0.17, 0.42, 3, False, True), (-0.33, 0.42, 3, True, False)], extras=(soyuz_star,), sinks=(100, 6))),
    # Bismarck: four twin turrets, two and two, one broad capped funnel, a curved bow.
    "hero-bismarck": ("HeroBismarck", dict(
        length=4.1, beam=0.8, height=0.25, draft=0.12, bow=0.4, sheer=0.3, paint="Bismarck", up="BismarckUp",
        tower_x=0.07, house=(-0.2, 0.13),
        tower=[("box", 0.52, 0.42, 0.26), ("box", 0.3, 0.3, 0.3), ("deck", 0.4, 0.4, 0.03), ("drum", 0.36, 0.36, 0.1)],
        funnels=[(-0.05, 0.17, 0.44, 3, True)], mast=(-0.14, 0.72, 3), finder=(-0.2, 0.22),
        secondaries=(0.02, -0.07, -0.16),
        guns=[(0.31, 0.36, 2, False, False), (0.2, 0.36, 2, False, True), (-0.28, 0.36, 2, True, True), (-0.39, 0.36, 2, True, False)], sinks=(-110, -5))),
    # Hood: long and low, the quarterdeck a step down, two upright funnels, a tripod mast with a spotting top.
    "hero-hood": ("HeroHood", dict(
        length=4.6, beam=0.7, height=0.22, draft=0.11, bow=0.4, sheer=0.3, step=(0.3, 0.07), paint="Hood", up="HoodUp",
        tower_x=0.09, house=(-0.2, 0.14),
        tower=[("box", 0.46, 0.38, 0.22), ("drum", 0.36, 0.36, 0.2), ("deck", 0.42, 0.42, 0.03)],
        funnels=[(-0.01, 0.12, 0.46, 0, False), (-0.11, 0.12, 0.46, 0, False)], mast=(0.045, 0.95, 0), tripod=True, finder=(-0.2, 0.22),
        secondaries=(0.0, -0.1),
        guns=[(0.29, 0.36, 2, False, False), (0.19, 0.36, 2, False, True), (-0.27, 0.36, 2, True, True), (-0.37, 0.36, 2, True, False)], sinks=(20, 55))),
    # Richelieu: both turrets forward, each of four guns, the funnel bent astern out of the after tower.
    "hero-richelieu": ("HeroRichelieu", dict(
        length=4.2, beam=0.8, height=0.25, draft=0.12, bow=0.36, sheer=0.3, paint="Richelieu", up="RichelieuUp",
        tower_x=0.0, house=(-0.3, 0.07),
        tower=[("box", 0.5, 0.42, 0.26), ("box", 0.3, 0.3, 0.36), ("deck", 0.4, 0.4, 0.03), ("drum", 0.36, 0.36, 0.1)],
        funnels=[], mast=(-0.17, 0.7, 10), finder=(-0.3, 0.2),
        after=(-0.15, [("box", 0.34, 0.34, 0.3), ("drum", 0.24, 0.24, 0.16)]),
        secondaries=(-0.26, -0.34),
        guns=[(0.26, 0.46, 4, False, False), (0.13, 0.46, 4, False, True)], extras=(richelieu_mack,), sinks=(90, -20))),
    # Roma: a low stern, the after turret high on its barbette, a round tower of stacked drums, two capped funnels.
    "hero-roma": ("HeroRoma", dict(
        length=4.2, beam=0.76, height=0.25, draft=0.12, bow=0.4, sheer=0.25, step=(0.2, 0.08), paint="Roma", up="RomaUp",
        tower_x=0.07, house=(-0.2, 0.13),
        tower=[("drum", 0.46, 0.46, 0.2), ("drum", 0.38, 0.38, 0.2), ("drum", 0.3, 0.3, 0.2), ("deck", 0.42, 0.42, 0.03)],
        funnels=[(-0.03, 0.1, 0.42, 5, True), (-0.12, 0.1, 0.42, 5, True)], mast=(-0.18, 0.66, 4), finder=(-0.22, 0.2),
        secondaries=(0.02, -0.16),
        guns=[(0.3, 0.4, 3, False, False), (0.18, 0.4, 3, False, True), (-0.3, 0.4, 3, True, True)], extras=(roma_stripes,), sinks=(-100, 12))),
}
ASSETS.update({key: hero_ship(name, spec) for key, (name, spec) in HERO_SHIPS.items()})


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
    manifest = {"fps": FPS, "models": {}}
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
