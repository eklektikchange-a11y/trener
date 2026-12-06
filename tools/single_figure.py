"""Single-model adapter: one character file (FBX/OBJ/GLB/glTF/3DS/DAE) -> main-screen figure GLB for figures.js.

Run:  tools/single_figure.sh IN_FILE --name VARIANT [--sex female] [--arms 74] [--top H] [--map 'regex=class' ...]
      [--rest] [--drop REGEX] [--paint-suit all|top] [--tex face=IMG --tex eye=IMG --tex iris=IMG --tex lashes=RGBA_IMG]
  --rest        reset a posed character to its rig's bind pose first (Character Creator export in a pose)
  --drop        remove extra meshes, e.g. 'waistcoat'
  --paint-suit  paint the bikini (all) or just its top even if an underwear mesh exists
  --nude        no underwear: skip suit painting, keep GP_* / genital meshes as skin (no holes)
  --tex         keep UVs and embed a prepared map for that class (face map recoloured to the app skin tone beforehand,
                never body/torso maps: they can carry tattoos)
Raw:  blender -b --python tools/single_figure.py -- IN OUT.glb [same options]

- drops mouth/eye helpers (teeth, tongue, tearline, occlusion, cornea, flat face-texture cards), cameras, lights;
- if a rig with upper-arm and hand bones is found (EM3D, Mixamo, Biped, CC, generic names) lowers the arms
  from T/A-pose to --arms degrees below horizontal (default 74, like the app's woman) and bakes the pose;
- drops rig, shape keys, vertex colours, all textures (no tattoos/skin maps ever ship); UVs are kept only on hair
  meshes (figures.js uses them for a procedural strand alpha);
- renames materials to the classes figures.js colours: Fig_Skin, Fig_Hair, Fig_Lashes, Fig_Brows, Fig_Nails,
  Fig_Suit, Fig_EyeWhite, Fig_Iris, Fig_Pupil (eyeballs without texture get iris/pupil caps painted on the front);
- scales so the body (largest skin mesh, without hair) is --top tall (skin-<sex>.glb head top), feet on y=0,
  centred on x/z, facing +Z.
- nude models (no underwear mesh): paints a modest bikini on the torso/legs faces (persona.js female suit shape, shifted to
  this body's crotch and bust), refining the faces along its edge so it is smooth; genital geometry (GP_*, etc.) is always covered;
- Auto-Rig Pro (arm_stretch/arm_twist), EM3D, Mixamo, CC/Biped arm bones are recognised.
Prints mesh -> class; unknown materials become skin; fix with --map 'Shirt=suit'.
Constraints: one figure per file, standing roughly in T/A-pose (any pose works if --arms 0 / no rig),
front facing -Y in Blender (= +Z glTF, the FBX/glTF default), underwear as separate meshes or materials.
"""
import bpy, bmesh, math, re, sys
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = argv[0], argv[1]
TOPS = {"female": 1.71664, "male": 1.71436}
opt = {"sex": "female", "arms": 74.0, "top": None, "suitscale": None}; MAPS = []; EXTRA_DROP = None; REST = False; PAINT = False; TEX = {}; NUDE = False
i = 2
while i < len(argv):
    a = argv[i]
    if a in ("--sex", "--arms", "--top"): opt[a[2:]] = argv[i + 1]; i += 2
    elif a == "--suitscale": opt["suitscale"] = float(argv[i + 1]); i += 2
    elif a == "--drop": EXTRA_DROP = re.compile(argv[i + 1], re.I); i += 2      # extra meshes to remove (e.g. a jacket)
    elif a == "--tex": c, pth = argv[i + 1].split("=", 1); TEX[c] = pth; i += 2   # class=image: keep UVs and bake this map in (face/iris/lashes)
    elif a == "--rest": REST = True; i += 1                                       # reset a posed character to its rig's rest (bind) pose
    elif a == "--paint-suit": PAINT = argv[i + 1]; i += 2                         # all|top: paint the bikini (or only its top) even if an underwear mesh exists
    elif a == "--nude": NUDE = True; i += 1                                        # no painted/modelled underwear; genital materials stay as skin
    elif a == "--map": r, c = argv[i + 1].rsplit("=", 1); MAPS.append((re.compile(r, re.I), c)); i += 2
    else: raise SystemExit("unknown arg " + a)
ARMS = float(opt["arms"]); TOP = float(opt["top"]) if opt["top"] else TOPS[opt["sex"]]

DROP = re.compile(r"teeth|tooth|tongue|tear|occlusion|oem3dlusion|cornea|female_flat|male_flat|eyemoisture|gum|_lod[1-9]", re.I)
MAT_DROP = re.compile(r"eyemoisture|cornea|tear|teeth|tooth|tongue|occlusion", re.I)   # faces with these materials are deleted
GENITAL = re.compile(r"^GP_|genital|vagina|labia|rectum|penis|anus", re.I)          # always covered by the painted suit
CLASSES = [("suitforce", GENITAL.pattern.replace("^", "[|]")), ("lips", r"[|]lips?$"), ("face", r"[|](face|std_skin_head|em3d_skin_head)$"), ("mouth", r"[|]mouth$"), ("lashes", r"lash"), ("brows", r"brow"), ("nails", r"nail"), ("iris", r"iris"), ("pupil", r"pupil"),
           ("eye", r"[|]sclera|(^|[_|\s])eye(ball)?($|[_|\s.])|_eye_|base_eye"),
           ("hair", r"hair|scalp|bang|bun|ponytail|braid|fringe|wig|double_high"),
           ("suit", r"(^|[_|\s])bra($|[_|\s.])|bikini|underwear|panties|brief|thong|lingerie|swim|bodysuit|shorts")]
def classify(obj, mat):
    key = f"{obj}|{mat}"
    for r, c in MAPS:
        if r.search(key): return c
    if NUDE and GENITAL.search(mat): return "skin"   # keep anatomy, same skin as the body
    for c, r in CLASSES:
        if NUDE and c in ("suit", "suitforce"): continue
        if re.search(r, key, re.I): return c
    return "skin"

bpy.ops.wm.read_factory_settings(use_empty=True)
ext = SRC.lower().rsplit(".", 1)[-1]
if ext == "fbx": bpy.ops.import_scene.fbx(filepath=SRC, automatic_bone_orientation=False)
elif ext == "obj": bpy.ops.wm.obj_import(filepath=SRC)
elif ext in ("glb", "gltf"): bpy.ops.import_scene.gltf(filepath=SRC)
elif ext == "3ds":
    try: bpy.ops.import_scene.max3ds(filepath=SRC)
    except AttributeError: bpy.ops.import_scene.autodesk_3ds(filepath=SRC)
elif ext == "dae": bpy.ops.wm.collada_import(filepath=SRC)
else: raise SystemExit("unsupported format: " + ext)
for o in list(bpy.data.objects):
    if o.type in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o); continue
    if o.type == "MESH" and (DROP.search(o.name) or (EXTRA_DROP and EXTRA_DROP.search(o.name))): print("drop", o.name); bpy.data.objects.remove(o)
bpy.context.view_layer.update()

SIDE = {"L": r"(l|left)", "R": r"(r|right)"}
def bones(arm, side, part):
    s = SIDE[side]; L = "Left" if side == "L" else "Right"
    pats = [rf"(^|[_:\s.]){s}[_\s.]?{part}$", rf"(^|[_:\s.]){part}[_.\s]?{s}$", rf"{L}{part}$"]
    return [b for b in arm.pose.bones if any(re.search(p, b.name, re.I) for p in pats)]
UPPER = r"(up+er_?arm|arm(_stretch|_twist)?)"   # EM3D/CC/Biped UpperArm, Mixamo LeftArm, Auto-Rig Pro arm_stretch/arm_twist
for arm in [o for o in bpy.data.objects if o.type == "ARMATURE"]:
    if REST:
        if arm.animation_data: arm.animation_data_clear()
        for b in arm.pose.bones: b.matrix_basis.identity()
        bpy.context.view_layer.update(); print("pose reset to rest")
    if ARMS <= 0: break
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="POSE")
    for side in ("L", "R"):
        ups = bones(arm, side, UPPER); hd = (bones(arm, side, "hand") or [None])[0]
        ups = [b for b in ups if not any(p in ups for p in b.parent_recursive)]   # only top-most (children follow)
        if not ups or not hd: print("arms: bones not found for", side); continue
        bpy.context.view_layer.update(); mw = arm.matrix_world
        p = mw @ ups[0].head; v = (mw @ hd.head) - p
        cur = math.degrees(math.atan2(v.z, abs(v.x)))
        if cur < -(ARMS - 6): print("arms already down", side, round(cur, 1)); continue
        sgn = 1 if v.x > 0 else -1
        R = Matrix.Rotation(-sgn * math.radians(-ARMS - cur), 4, "Y"); W = Matrix.Translation(p) @ R @ Matrix.Translation(-p)
        new = {b: mw.inverted() @ (W @ (mw @ b.matrix)) for b in ups}
        for b, m in new.items(): b.matrix = m; bpy.context.view_layer.update()
        print("arms", side, [b.name for b in ups], round(cur, 1), "->", -ARMS)
    bpy.ops.object.mode_set(mode="OBJECT")

for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    for ob in bpy.data.objects: ob.select_set(False)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    if o.data.shape_keys: bpy.ops.object.shape_key_remove(all=True, apply_mix=False)
    for m in list(o.modifiers):
        try: bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception as e: print("modifier", o.name, m.name, e); o.modifiers.remove(m)
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.vertex_groups.clear()
    while o.data.color_attributes: o.data.color_attributes.remove(o.data.color_attributes[0])
for o in list(bpy.data.objects):
    if o.type != "MESH": bpy.data.objects.remove(o)

NAMES = {"face": "Face", "lips": "Lips", "mouth": "Mouth", "suitforce": "Suit", "skin": "Skin", "hair": "Hair", "lashes": "Lashes", "brows": "Brows", "nails": "Nails", "suit": "Suit", "eye": "EyeWhite", "iris": "Iris", "pupil": "Pupil"}
CANON = {}
def canon(c):
    n = "Fig_" + NAMES[c]
    if n not in CANON:
        m = bpy.data.materials.new(n); CANON[n] = m
        if c in TEX:   # textured class: Principled + image (alpha wired for lashes)
            m.use_nodes = True; nt = m.node_tree; bs = nt.nodes["Principled BSDF"]
            tx = nt.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(TEX[c])
            nt.links.new(tx.outputs["Color"], bs.inputs["Base Color"])
            if c == "lashes": nt.links.new(tx.outputs["Alpha"], bs.inputs["Alpha"]); m.blend_method = "CLIP"
    return CANON[n]
table = []; ORIG = {}
for o in list(bpy.data.objects):
    me = o.data
    bad = [k for k, m in enumerate(me.materials) if m and MAT_DROP.search(m.name)]
    if bad:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in bad], context="FACES")
        bm.to_mesh(me); bm.free()
        if not me.polygons: bpy.data.objects.remove(o); continue
for o in list(bpy.data.objects):
    me = o.data
    if not me.materials: me.materials.append(None)
    classes = [classify(o.name, m.name if m else "") for m in me.materials]
    if not (set(classes) <= {"hair"} or set(classes) & set(TEX)):
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[-1])
    if set(classes) <= {"eye", "iris", "pupil"} and "eye" not in TEX:   # textured eyeballs keep their map
        bm = bmesh.new(); bm.from_mesh(me); me.materials.clear()
        for c in ("eye", "iris", "pupil"): me.materials.append(canon(c))
        for fs in ([f for f in bm.faces if f.calc_center_median().x > 0], [f for f in bm.faces if f.calc_center_median().x <= 0]):
            if not fs: continue
            vs = set(v for f in fs for v in f.verts)
            lo = Vector([min(v.co[k] for v in vs) for k in range(3)]); hi = Vector([max(v.co[k] for v in vs) for k in range(3)])
            cc = (lo + hi) / 2; R = max((hi - lo).y / 2, 1e-6)       # bbox centre / radius along the view axis
            for f in fs:
                dot = (cc.y - f.calc_center_median().y) / R              # 1 = front pole (front = -Y)
                f.material_index = 2 if dot > 0.95 else 1 if dot > 0.80 else 0
        bm.to_mesh(me); bm.free(); table.append((o.name, "eye (painted iris)")); continue
    ORIG[o.name] = [m.name if m else "" for m in me.materials]
    for k, c in enumerate(classes): me.materials[k] = canon(c)
    table.append((o.name, ",".join(sorted(set(classes)))))

bpy.context.view_layer.update()
skinobs = [o for o in bpy.data.objects if any(m and m.name == "Fig_Skin" for m in o.data.materials)] or list(bpy.data.objects)
body = max(skinobs, key=lambda o: len(o.data.vertices))
bc = [Vector(c) for c in body.bound_box]
z0 = min(c.z for c in bc); z1 = max(c.z for c in bc)
cx = (min(c.x for c in bc) + max(c.x for c in bc)) / 2; cy = (min(c.y for c in bc) + max(c.y for c in bc)) / 2
s = TOP / (z1 - z0)
M = Matrix.Scale(s, 4) @ Matrix.Translation((-cx, -cy, -z0))
for o in bpy.data.objects: o.data.transform(M)
print("body", body.name, "height", round(z1 - z0, 4), "scale", round(s, 4))
# nude model: paint a modest bikini on the body (same shape as persona.js female suit, in skin-female units)
SUIT = dict(waist=0.902, crotch=0.735, side=0.862, back=0.745, braBottom=1.205, topFront=1.36, topBack=1.27, strapTop=1.52, strapX=(0.058, 0.092))
TORSO_OK = re.compile(r"torso|body|hip|pelvis|chest|legs?$|thigh|^GP_", re.I); LEG = re.compile(r"legs?$|thigh", re.I)
has_suit_mesh = any(set(m.name for m in o.data.materials if m) == {"Fig_Suit"} for o in bpy.data.objects)
if (not NUDE) and (not has_suit_mesh or PAINT):
    def ss(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
    k = opt.get("suitscale") or (TOP / 1.71664)
    S = {kk: (tuple(v * k for v in vv) if isinstance(vv, tuple) else vv * k) for kk, vv in SUIT.items()}
    body_ob = max([o for o in bpy.data.objects if o.name in ORIG], key=lambda o: len(o.data.vertices))
    # landmarks of this body vs the atlas woman: crotch (lowest midline point above the knees) and bust (most forward chest point)
    vs = [v.co for v in body_ob.data.vertices]
    mid = [c.z for c in vs if abs(c.x) < 0.012 * k and 0.55 * TOP > c.z > 0.30 * TOP]
    crotch = min(mid) if mid else S["crotch"]
    chest = [c for c in vs if 0.03 * k < abs(c.x) < 0.14 * k and 0.62 * TOP < c.z < 0.82 * TOP]
    bust = min(chest, key=lambda c: c.y).z if chest else 1.28 * k
    d_lo = crotch - S["crotch"] + 0.01 * k; d_hi = bust - 1.28 * k
    for kk in ("waist", "crotch", "side", "back"): S[kk] += d_lo
    for kk in ("braBottom", "topFront", "topBack"): S[kk] += d_hi
    S["strapTop"] += d_hi + 0.04 * k   # run the straps over the shoulder
    print(f"suit landmarks: crotch {crotch:.3f} (shift {d_lo:+.3f}), bust {bust:.3f} (shift {d_hi:+.3f})")
    def inside(c, leg):
        ax = abs(c.x); fz = -c.y; y = c.z; back = ss(0.02, -0.05, fz)
        fb = S["crotch"] + (S["side"] - S["crotch"]) * ss(0, 0.17, ax); bb = S["back"] + (S["side"] - S["back"]) * ss(0, 0.17, ax)
        bottom = fb + (bb - fb) * back; top = S["waist"] - 0.012 * (1 - ss(0, 0.08, ax)) * (1 - back)
        r = bottom < y < top and PAINT != "top"
        if not leg:
            btop = (S["topFront"] - 0.025 * (1 - ss(0, 0.06, ax))) * (1 - back) + S["topBack"] * back
            r = r or (S["braBottom"] < y < btop) or (S["strapX"][0] < ax < S["strapX"][1] and btop - 0.01 < y < S["strapTop"])
        return r and ax < 0.21 * k
    painted = 0
    for o in bpy.data.objects:
        names = ORIG.get(o.name)
        if not names or not any(TORSO_OK.search(n) and not GENITAL.search(n) for n in names) or o.name == "Eyeball": continue   # body meshes only
        me = o.data
        if "Fig_Suit" not in [m.name for m in me.materials if m]: me.materials.append(canon("suit"))
        si = [m.name for m in me.materials].index("Fig_Suit")
        ok = lambda f: f.material_index < len(names) and TORSO_OK.search(names[f.material_index]) and not GENITAL.search(names[f.material_index])
        legf = lambda f: bool(LEG.search(names[f.material_index]))
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * k)   # weld vertices split at hard edges/UV seams
        # some exporters (Character Creator) delete body faces hidden under clothes: close holes below the chest
        loops, seen = [], set()
        for e in bm.edges:
            if not e.is_boundary or e in seen: continue
            comp, st = [], [e]; seen.add(e)
            while st:
                a = st.pop(); comp.append(a)
                for v in a.verts:
                    for e2 in v.link_edges:
                        if e2.is_boundary and e2 not in seen: seen.add(e2); st.append(e2)
            cc = sum((v.co for ed in comp for v in ed.verts), Vector()) / (2 * len(comp))
            if len(comp) >= 8 and inside(cc, False): loops.append(comp)   # only real holes inside the suit area
        for comp in loops:
            res = bmesh.ops.holes_fill(bm, edges=comp, sides=0)
            for f in res["faces"]: f.material_index = si
            bmesh.ops.triangulate(bm, faces=res["faces"])
        if loops: print("filled body holes:", len(loops), [len(c) for c in loops])
        for _ in range(2):   # refine faces that straddle the suit edge so the edge is smooth, not jagged
            edge_faces = [f for f in bm.faces if ok(f) and len({inside(v.co, legf(f)) for v in f.verts}) > 1]
            if not edge_faces: break
            es = list({e for f in edge_faces for e in f.edges})
            bmesh.ops.subdivide_edges(bm, edges=es, cuts=2, use_grid_fill=True)
        for f in bm.faces:
            if f.material_index >= len(names) or not TORSO_OK.search(names[f.material_index]): continue
            if GENITAL.search(names[f.material_index]) or inside(f.calc_center_median(), legf(f)): f.material_index = si; painted += 1
        # fabric, not skin: smooth anatomical detail (nipples, genital relief) under the painted suit
        sv = [v for v in bm.verts if v.link_faces and all(f.material_index == si for f in v.link_faces)]
        for _ in range(6): bmesh.ops.smooth_vert(bm, verts=sv, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(me); bm.free()
    print("painted suit faces:", painted)
for n, c in table: print(f"  {n:32s} {c}")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_texcoords=True, export_normals=True, export_materials="EXPORT",
                          export_image_format="AUTO" if TEX else "NONE", export_yup=True, export_skins=False, export_morph=False, export_animations=False)
print("wrote", OUT)
