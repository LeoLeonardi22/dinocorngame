# DinoCorn alato, versione fatta solo con script (nessuna scultura a mano).
# Riferimento: docs/design/riferimenti/eroe-dinocorn-alato-scheda.png, regole in docs/design/ART_BIBLE.md.
#
# Come si usa (Blender senza interfaccia):
#   blender -b -P 3dmodels/eroe/dinocorn_alato.py -- <cartella di uscita>
# oppure con il modulo Python "bpy":  python dinocorn_alato.py <cartella di uscita>
# Produce: dinocorn-alato.glb (eroe, vicino alla telecamera) e dinocorn-alato-lod1.glb (lontano),
# più dinocorn-alato.blend da aprire in Blender per guardarlo o ritoccarlo.
#
# Idea in breve: il corpo è uno "scheletro di punti con un raggio" (modificatore Skin) poi ammorbidito;
# corno, criniera, cristalli, finimenti e ali sono pezzi semplici disposti da regole. Tutto diventa una sola
# mesh con colori nei vertici e pochi materiali, legata a uno scheletro con due animazioni: "volo" e "riposo".
# Asse: Blender ha Z in alto; il muso guarda -Y, che nel gioco (glTF, Y in alto) diventa +Z.

import math
import random
import sys
from pathlib import Path

import bpy  # prima di bmesh: con il modulo bpy, bmesh esiste solo dopo
import bmesh
from mathutils import Color, Vector, noise

random.seed(7)
USCITA = Path(sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '.').resolve()
USCITA.mkdir(parents=True, exist_ok=True)

# Tavolozza (ART_BIBLE sezione 5) più le tinte pastello della scheda di Leo.
def hexc(h):
    c = Color()
    c.r, c.g, c.b = [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)]  # da sRGB a lineare
    return (c.r, c.g, c.b, 1.0)

C = {k: hexc(v) for k, v in {
    'pelle': 'dff0f2', 'ventre': 'f7f4f6', 'scaglia': 'b9d3e6', 'rosa': 'e693d7', 'oro': 'e8b04a',
    'lavanda': 'a69eda', 'acqua': '8fe3e6', 'perla': 'f2dae2', 'alba': 'f1bc9b', 'magenta': 'c848b9',
    'piuma': 'fbf6f2', 'nero': '1a1020', 'iride': 'c8642a', 'cristallo': 'c9b8f0', 'zoccolo': 'd9b98a',
}.items()}

# ---------------------------------------------------------------- scena pulita
bpy.ops.wm.read_factory_settings(use_empty=True)
scena = bpy.context.scene


def materiale(nome, colore=None, metallo=0.0, ruvido=0.6, emissione=0.0, usa_vertici=False):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Metallic'].default_value = metallo
    bsdf.inputs['Roughness'].default_value = ruvido
    if usa_vertici:
        attr = m.node_tree.nodes.new('ShaderNodeVertexColor')
        attr.layer_name = 'Col'
        m.node_tree.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    elif colore:
        bsdf.inputs['Base Color'].default_value = colore
    if emissione:
        bsdf.inputs['Emission Color'].default_value = colore
        bsdf.inputs['Emission Strength'].default_value = emissione
    return m


MAT = {
    'pastello': materiale('pastello', usa_vertici=True, ruvido=0.55),
    'oro': materiale('oro', C['oro'], metallo=0.35, ruvido=0.35),  # metallo pieno sembra nero senza riflessi intorno
    'cristallo': materiale('cristallo', usa_vertici=True, ruvido=0.08),
    'occhio': materiale('occhio', C['nero'], ruvido=0.05),
}


def oggetto(bm, nome, mat, colore=None):
    """Da bmesh a oggetto, con un materiale e (se serve) un colore uguale su tutti i vertici."""
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    scena.collection.objects.link(ob)
    me.materials.append(MAT[mat])
    colora(ob, lambda co, n: colore or C['pelle'])
    return ob


def colora(ob, regola):
    me = ob.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    attr = me.color_attributes['Col']
    for v in me.vertices:
        attr.data[v.index].color = regola(v.co, v.normal)


def ellissoide(centro, raggi, seg=16, anelli=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=anelli, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * raggi[0], v.co.y * raggi[1], v.co.z * raggi[2])) + Vector(centro)
    return bm


def ruota_bm(bm, asse, angolo, perno):
    from mathutils import Matrix
    bmesh.ops.rotate(bm, verts=bm.verts, cent=Vector(perno), matrix=Matrix.Rotation(angolo, 3, asse))


# ---------------------------------------------------------------- corpo (modificatore Skin)
# Punti della colonna dalla punta della coda alla nuca, con il loro raggio: corpo da sauropode, collo lungo.
COLONNA = [
    ((0, 5.6, 0.75), 0.07), ((0, 4.7, 0.95), 0.16), ((0, 3.8, 1.25), 0.28), ((0, 2.9, 1.65), 0.45),
    ((0, 2.0, 2.05), 0.72), ((0, 1.0, 2.3), 0.98), ((0, 0.0, 2.35), 1.05), ((0, -0.9, 2.3), 0.9),
    ((0, -1.45, 2.85), 0.5), ((0, -1.75, 3.6), 0.36), ((0, -1.9, 4.35), 0.3), ((0, -1.95, 5.0), 0.28),
]
ANCA, SPALLA = (1.0, 2.0), (-0.9, 1.95)  # (y, z) dell'attacco delle zampe
GAMBE = []
for y, z0 in (ANCA, SPALLA):
    for x in (-0.62, 0.62):
        GAMBE.append([((x * 0.8, y, z0), 0.42), ((x, y + 0.05, 1.05), 0.3), ((x, y - 0.05, 0.35), 0.27),
                      ((x, y - 0.12, 0.1), 0.33)])

# Il corpo è fatto di "metaball": sfere che si fondono fra loro come cera morbida. Le mettiamo fitte lungo
# colonna, zampe e testa; Blender le trasforma in una pelle unica e liscia, senza giunture.
testa_c = Vector((0, -2.2, 5.3))
mb = bpy.data.metaballs.new('corpo')
mb.resolution = mb.render_resolution = 0.07
mb.threshold = 0.6
FONDE = 1 / 0.57 * 0.78  # una sfera di raggio 1 dà una superficie di 0.57; le vicine si sommano, quindi un po' meno


def catena(punti, passo=0.1, schiaccia=(1.0, 1.0)):
    for k, ((a, ra), (b, rb)) in enumerate(zip(punti, punti[1:])):
        a, b = Vector(a), Vector(b)
        n = max(1, int((b - a).length / passo))
        for i in range(n + (1 if k == len(punti) - 2 else 0)):
            t = i / n
            e = mb.elements.new(type='ELLIPSOID')
            e.co = a.lerp(b, t)
            e.radius = (ra + (rb - ra) * t) * FONDE
            e.size_x, e.size_y, e.size_z = schiaccia[0], 1.0, schiaccia[1]


catena(COLONNA[:5])
catena(COLONNA[4:9], schiaccia=(1.08, 0.94))  # busto un po' più largo che alto, come la scheda
catena(COLONNA[8:])
for g in GAMBE:
    catena([((g[0][0][0] * 0.6, g[0][0][1], g[0][0][2] + 0.2), g[0][1])] + g, passo=0.08)
# testa da cavallo: cranio, guance e muso lungo, appena inclinato in giù
catena([(testa_c + Vector((0, 0.15, 0.05)), 0.36), (testa_c + Vector((0, -0.25, 0.0)), 0.38),
        (testa_c + Vector((0, -0.6, -0.12)), 0.3), (testa_c + Vector((0, -0.85, -0.22)), 0.26)], passo=0.06)
catena([(COLONNA[-1][0], COLONNA[-1][1]), (testa_c + Vector((0, 0.15, 0.05)), 0.32)], passo=0.06)
corpo = bpy.data.objects.new('corpo', mb)
scena.collection.objects.link(corpo)
bpy.context.view_layer.objects.active = corpo
corpo.select_set(True)
bpy.ops.object.convert(target='MESH')
corpo = bpy.context.active_object
dec0 = corpo.modifiers.new('leggero', 'DECIMATE')
dec0.ratio = 0.5
bpy.ops.object.modifier_apply(modifier='leggero')
corpo.data.materials.append(MAT['pastello'])


def pelle(co, n):
    """Pelle pastello: ventre chiaro, scaglie azzurrine sul dorso, macchie rosa, oro e lavanda come la scheda."""
    base = Vector(C['pelle'][:3])
    if n.z < -0.3 or (co.y < -1.3 and n.y < -0.4):  # ventre e gola
        base = Vector(C['ventre'][:3])
    elif n.z > 0.5 and co.y > -1.2:
        base = base.lerp(Vector(C['scaglia'][:3]), 0.55)
    # macchie tonde e morbide: un rumore liscio nello spazio, non punti a caso
    for k, (tinta, forza) in enumerate((('rosa', 0.65), ('oro', 0.6), ('lavanda', 0.55))):
        m = noise.noise(co * 2.2 + Vector((k * 17.3, k * 5.1, k * 9.7)))
        if m > 0.32:
            base = base.lerp(Vector(C[tinta][:3]), forza * min(1.0, (m - 0.32) * 6))
    return (*base, 1.0)


colora(corpo, pelle)

# ---------------------------------------------------------------- testa da unicorno
pezzi = [corpo]
for x in (-1, 1):
    # occhi grandi e gentili: niente sguardo da rettile (regola "mai draghi")
    pezzi.append(oggetto(ellissoide(testa_c + Vector((x * 0.33, -0.22, 0.1)), (0.1, 0.13, 0.15), 12, 8), 'occhio', 'occhio'))
    pezzi.append(oggetto(ellissoide(testa_c + Vector((x * 0.37, -0.25, 0.1)), (0.06, 0.09, 0.1), 10, 6), 'iride', 'pastello', C['iride']))
    # orecchie da cavallo
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=8, radius1=0.12, radius2=0.0, depth=0.42, cap_ends=True)
    for v in bm.verts:
        v.co.y *= 0.5
    ruota_bm(bm, 'Y', x * 0.35, (0, 0, 0))
    bmesh.ops.translate(bm, verts=bm.verts, vec=testa_c + Vector((x * 0.27, 0.15, 0.45)))
    pezzi.append(oggetto(bm, 'orecchio', 'pastello', C['perla']))

# corno a spirale d'oro: un cono attorcigliato, inclinato in avanti
bm = bmesh.new()
bmesh.ops.create_cone(bm, segments=6, radius1=0.13, radius2=0.005, depth=0.95, cap_ends=True)
bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.1], cuts=10)
for v in bm.verts:
    a = (v.co.z + 0.475) * 9.0
    v.co.x, v.co.y = v.co.x * math.cos(a) - v.co.y * math.sin(a), v.co.x * math.sin(a) + v.co.y * math.cos(a)
ruota_bm(bm, 'X', 0.45, (0, 0, 0))
bmesh.ops.translate(bm, verts=bm.verts, vec=testa_c + Vector((0, -0.3, 0.72)))
pezzi.append(oggetto(bm, 'corno', 'oro'))


# ---------------------------------------------------------------- criniera arcobaleno lungo la nuca
def ciocca(base, lung, colore, inclina):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=5, radius1=0.17, radius2=0.0, depth=lung, cap_ends=True)
    for v in bm.verts:
        v.co.x *= 0.45
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, lung / 2))
    ruota_bm(bm, 'X', -inclina, (0, 0, 0))  # verso -inclina: le ciocche ricadono all'indietro (+Y)
    bmesh.ops.translate(bm, verts=bm.verts, vec=base)
    return oggetto(bm, 'criniera', 'pastello', colore)


ARCOBALENO = [C['rosa'], C['oro'], C['acqua'], C['lavanda'], C['perla']]
collo = [Vector(p) for p, _ in COLONNA[8:]] + [testa_c + Vector((0, 0.1, 0.4))]
k = 0
for a, b in zip(collo, collo[1:]):
    for t in (0.0, 0.25, 0.5, 0.75):
        p = a.lerp(b, t)
        r = 0.28
        for dx in (-0.12, 0.0, 0.12):
            pezzi.append(ciocca(p + Vector((dx, r * 0.7, r * 0.5)), 0.75 + random.random() * 0.45,
                                ARCOBALENO[k % 5], 1.35 + random.random() * 0.45))
            k += 1
# ciuffo sulla fronte
for i in range(9):
    pezzi.append(ciocca(testa_c + Vector(((i - 4) * 0.06, 0.12, 0.3)), 0.8, ARCOBALENO[i % 5], 0.5 + i * 0.12))

# ---------------------------------------------------------------- cristalli sulla schiena
def cristallo(base, alto, largo, colore, inclina_y):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=6, radius1=largo, radius2=largo, depth=alto, cap_ends=True)
    top = [v for v in bm.verts if v.co.z > 0]
    punta = bm.verts.new((0, 0, alto / 2 + largo * 1.1))
    for v in top:
        v.co.z -= 0.0
    # chiude in punta: ogni lato del tappo superiore diventa un triangolo verso la punta
    tappo = [f for f in bm.faces if all(v.co.z > alto / 2 - 1e-4 for v in f.verts)]
    bmesh.ops.delete(bm, geom=tappo, context='FACES_ONLY')
    bordo = sorted(top, key=lambda v: math.atan2(v.co.y, v.co.x))
    for a, b in zip(bordo, bordo[1:] + bordo[:1]):
        bm.faces.new((a, b, punta))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, alto / 2))
    ruota_bm(bm, 'Y', inclina_y, (0, 0, 0))
    ruota_bm(bm, 'Z', random.random() * 1.0, (0, 0, 0))
    bmesh.ops.translate(bm, verts=bm.verts, vec=base)
    ob = oggetto(bm, 'cristallo', 'cristallo')
    colora(ob, lambda co, n: (*Vector(colore[:3]).lerp(Vector(C['perla'][:3]), max(0, co.z - base[2]) / (alto + 0.3)), 1.0))
    return ob


TINTE_CRISTALLO = [C['cristallo'], C['rosa'], C['acqua'], C['lavanda']]
dorso = [(Vector(p), r) for p, r in COLONNA[1:9]]
n = 0
for (a, ra), (b, rb) in zip(dorso, dorso[1:]):
    for t in (0.0, 0.5):
        p, r = a.lerp(b, t), ra + (rb - ra) * t
        alto = 0.25 + r * 0.75
        for lato in ((-1, 1) if r > 0.5 else (0,)):
            pezzi.append(cristallo(p + Vector((lato * r * 0.22, 0, r * 0.85)), alto * (0.85 if lato else 1.0),
                                   0.1 + r * 0.14, TINTE_CRISTALLO[n % 4], lato * 0.25))
            n += 1

# ---------------------------------------------------------------- finimenti d'oro con gemme sul petto
bm = bmesh.new()
bmesh.ops.create_circle(bm, segments=28, radius=1.0)
for v in bm.verts:
    v.co = Vector((v.co.x * 0.62, 0, v.co.y * 0.58))
ed = bmesh.ops.extrude_edge_only(bm, edges=bm.edges)
for v in [e for e in ed['geom'] if isinstance(e, bmesh.types.BMVert)]:
    v.co.y -= 0.16
bmesh.ops.solidify(bm, geom=bm.faces, thickness=0.05)
ruota_bm(bm, 'X', -0.75, (0, 0, 0))
bmesh.ops.translate(bm, verts=bm.verts, vec=(0, -1.45, 2.85))
pezzi.append(oggetto(bm, 'collare', 'oro'))
# placca a scudo sul petto, con una grande gemma magenta e due acqua
pezzi.append(oggetto(ellissoide((0, -1.72, 2.35), (0.42, 0.12, 0.5), 16, 8), 'placca', 'oro'))
for x, z, col, r in ((0, 2.35, C['magenta'], 0.17), (-0.25, 2.72, C['acqua'], 0.09), (0.25, 2.72, C['acqua'], 0.09)):
    pezzi.append(oggetto(ellissoide((x, -1.84, z), (r, r * 0.6, r * 1.25), 12, 8), 'gemma', 'cristallo', col))

# zoccoli dorati e piastrine sulle zampe
for g in GAMBE:
    x, y, _ = g[-1][0]
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=12, radius1=0.38, radius2=0.33, depth=0.16, cap_ends=True)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(x, y - 0.14, 0.08))
    pezzi.append(oggetto(bm, 'zoccolo', 'pastello', C['zoccolo']))
    for i in range(3):
        a = -0.6 + i * 0.6
        pezzi.append(oggetto(ellissoide((x + math.sin(a) * 0.3, y - 0.12 - math.cos(a) * 0.3, 0.42), (0.07, 0.04, 0.12), 8, 5),
                             'piastra', 'pastello', C['alba']))

# fiore di cristallo e piume in punta di coda
coda = Vector(COLONNA[0][0])
for i in range(7):
    a = i / 7 * math.tau
    pezzi.append(cristallo(coda + Vector((math.cos(a) * 0.08, 0, math.sin(a) * 0.08 + 0.05)), 0.35, 0.05,
                           TINTE_CRISTALLO[i % 4], math.cos(a) * 0.9))


# ---------------------------------------------------------------- ali di piume (separate: si aprono e si chiudono)
def piuma(lung, larg, colore_punta):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * lung / 2 + lung / 2, v.co.y * larg, v.co.z * 0.025))
    ob = oggetto(bm, 'piuma', 'pastello')
    colora(ob, lambda co, n: (*Vector(C['piuma'][:3]).lerp(Vector(colore_punta[:3]), (co.x / lung) ** 1.6), 1.0))
    return ob


ATTACCO_ALA = Vector((0.55, -0.55, 3.05))
ali = {}
for lato in (-1, 1):
    parti = []
    # tre file: remiganti lunghe in fondo, poi copritrici più corte e più chiare
    for fila, (n_p, lung, larg, punta, alza) in enumerate(((11, 1.9, 0.26, C['rosa'], 0.0),
                                                          (9, 1.2, 0.24, C['oro'], 0.05),
                                                          (7, 0.75, 0.22, C['perla'], 0.1))):
        for i in range(n_p):
            u = i / (n_p - 1)
            # lungo il braccio dell'ala, da 0.2 a 2.6 m dall'attacco; le piume puntano indietro e in fuori
            base = Vector((0.2 + u * 2.4 * (1 - fila * 0.22), 0.15 + fila * -0.12, alza + math.sin(u * math.pi) * 0.25))
            ang = -math.radians(70 - u * 60)  # vicino al corpo indietro, in punta verso fuori
            ob = piuma(lung * (0.75 + 0.45 * u), larg, punta)
            ob.rotation_euler = (0, 0, ang)
            ob.location = base
            bpy.context.view_layer.update()
            ob.data.transform(ob.matrix_basis)
            ob.matrix_basis.identity()
            parti.append(ob)
    # osso dell'ala, ricoperto
    bm = ellissoide((1.3, 0.1, 0.1), (1.35, 0.12, 0.1), 12, 6)
    parti.append(oggetto(bm, 'braccio', 'pastello', C['perla']))
    for ob in parti:
        if lato < 0:
            ob.data.transform(__import__('mathutils').Matrix.Scale(-1, 4, (1, 0, 0)))
            ob.data.flip_normals()
        ob.data.transform(__import__('mathutils').Matrix.Translation((lato * ATTACCO_ALA.x, ATTACCO_ALA.y, ATTACCO_ALA.z)))
        ob['ala'] = lato
    pezzi.extend(parti)

# ---------------------------------------------------------------- una sola mesh
for ob in scena.objects:
    ob.select_set(False)
for ob in pezzi:
    ob.select_set(True)
    for v in ob.data.vertices:
        pass
# memorizza quale vertice appartiene a un'ala prima di unire
for ob in pezzi:
    gruppo = ob.vertex_groups.new(name='_ala_sx' if ob.get('ala') == -1 else '_ala_dx' if ob.get('ala') == 1 else '_corpo')
    gruppo.add(range(len(ob.data.vertices)), 1.0, 'REPLACE')
bpy.context.view_layer.objects.active = corpo
bpy.ops.object.join()
eroe = corpo
eroe.name = eroe.data.name = 'DinoCornAlato'
bpy.ops.object.shade_smooth()

# ---------------------------------------------------------------- scheletro
arm = bpy.data.armatures.new('Scheletro')
rig = bpy.data.objects.new('Scheletro', arm)
scena.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
ossa = {}


def osso(nome, testa, coda, padre=None):
    b = arm.edit_bones.new(nome)
    b.head, b.tail = Vector(testa), Vector(coda)
    if padre:
        b.parent = ossa[padre]
        b.use_connect = (ossa[padre].tail - b.head).length < 1e-3
    ossa[nome] = b
    return b


P = [Vector(p) for p, _ in COLONNA]
osso('bacino', P[5], P[6])
osso('petto', P[6], P[7], 'bacino')
osso('collo1', P[7], P[9], 'petto')
osso('collo2', P[9], P[11], 'collo1')
osso('testa', P[11], testa_c + Vector((0, -0.7, 0.0)), 'collo2')
osso('coda1', P[5], P[3], 'bacino')
osso('coda2', P[3], P[1], 'coda1')
osso('coda3', P[1], P[0] + Vector((0, 0.3, 0)), 'coda2')
for i, g in enumerate(GAMBE):
    nome = ('zampa_post' if i < 2 else 'zampa_ant') + ('_sx' if g[0][0][0] < 0 else '_dx')
    osso(nome + '_1', g[0][0], g[1][0], 'bacino' if i < 2 else 'petto')
    osso(nome + '_2', g[1][0], g[3][0], nome + '_1')
for lato, s in ((-1, '_sx'), (1, '_dx')):
    a = Vector((lato * ATTACCO_ALA.x, ATTACCO_ALA.y, ATTACCO_ALA.z))
    osso('ala' + s, a, a + Vector((lato * 1.3, 0, 0)), 'petto')
    osso('ala_punta' + s, a + Vector((lato * 1.3, 0, 0)), a + Vector((lato * 2.8, 0, 0)), 'ala' + s)
segmenti = {n: (b.head.copy(), b.tail.copy()) for n, b in arm.edit_bones.items()}
bpy.ops.object.mode_set(mode='OBJECT')


# pesi: ogni vertice va alle due ossa più vicine (le ali solo alle ossa dell'ala)
def distanza_segmento(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (a + ab * t - p).length


gr_ala = {s: eroe.vertex_groups['_ala' + s].index for s in ('_sx', '_dx')}
gruppi = {n: eroe.vertex_groups.new(name=n) for n in segmenti}
corpo_ossa = [n for n in segmenti if not n.startswith('ala')]
for v in eroe.data.vertices:
    gs = {g.group for g in v.groups if g.weight > 0.5}
    p = v.co
    if gr_ala['_sx'] in gs or gr_ala['_dx'] in gs:
        s = '_sx' if gr_ala['_sx'] in gs else '_dx'
        d = abs(p.x) - ATTACCO_ALA.x
        w = max(0.0, min(1.0, (d - 0.9) / 0.8))
        gruppi['ala' + s].add([v.index], 1 - w, 'REPLACE')
        if w > 0:
            gruppi['ala_punta' + s].add([v.index], w, 'REPLACE')
        continue
    cand = sorted(corpo_ossa, key=lambda n: distanza_segmento(p, *segmenti[n]))[:2]
    d0, d1 = (distanza_segmento(p, *segmenti[n]) + 1e-4 for n in cand)
    w0 = (1 / d0 ** 3) / (1 / d0 ** 3 + 1 / d1 ** 3)
    gruppi[cand[0]].add([v.index], w0, 'REPLACE')
    gruppi[cand[1]].add([v.index], 1 - w0, 'REPLACE')
for s in ('_sx', '_dx', '_corpo'):
    eroe.vertex_groups.remove(eroe.vertex_groups['_ala' + s if s != '_corpo' else '_corpo'])
eroe.parent = rig
eroe.modifiers.new('scheletro', 'ARMATURE').object = rig

# ---------------------------------------------------------------- animazioni
rig.animation_data_create()
FPS = 30
scena.render.fps = FPS


def chiave(nome_osso, frame, rot):
    pb = rig.pose.bones[nome_osso]
    pb.rotation_mode = 'XYZ'
    pb.rotation_euler = rot
    pb.keyframe_insert('rotation_euler', frame=frame)


def azione(nome, durata, fn):
    act = bpy.data.actions.new(nome)
    act.use_fake_user = True
    rig.animation_data.action = act
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = (0, 0, 0)
    for f in range(0, durata + 1, 3):
        fn(f / durata * math.tau)
        for pb in rig.pose.bones:
            pb.keyframe_insert('rotation_euler', frame=f)
    return act


def volo(t):
    # le ossa delle ali puntano in fuori: girare attorno al loro asse Y locale le fa battere su e giù
    for s, segno in (('_sx', -1), ('_dx', 1)):
        rig.pose.bones['ala' + s].rotation_euler = (0, 0, 0)
        rig.pose.bones['ala' + s].rotation_euler.y = 0
        rig.pose.bones['ala' + s].rotation_euler.x = 0
        rig.pose.bones['ala' + s].rotation_euler.z = 0
        rig.pose.bones['ala' + s].rotation_euler[2] = segno * math.radians(35) * math.sin(t) * 0  # resta sul piano
        rig.pose.bones['ala' + s].rotation_euler[0] = math.radians(38) * math.sin(t)
        rig.pose.bones['ala_punta' + s].rotation_euler[0] = math.radians(22) * math.sin(t - 0.6)
    rig.pose.bones['collo1'].rotation_euler[0] = math.radians(4) * math.sin(t + 1)
    rig.pose.bones['testa'].rotation_euler[0] = math.radians(-4) * math.sin(t + 1)
    for i, n in enumerate(('coda1', 'coda2', 'coda3')):
        rig.pose.bones[n].rotation_euler[2] = math.radians(6) * math.sin(t - i * 0.7)
    for n in ('zampa_ant_sx_1', 'zampa_ant_dx_1'):
        rig.pose.bones[n].rotation_euler[0] = math.radians(-25)
    for n in ('zampa_post_sx_1', 'zampa_post_dx_1'):
        rig.pose.bones[n].rotation_euler[0] = math.radians(30)


def riposo(t):
    for s, segno in (('_sx', -1), ('_dx', 1)):
        # ali piegate all'indietro lungo il fianco, come nella vista di lato della scheda
        rig.pose.bones['ala' + s].rotation_euler[2] = segno * math.radians(68)
        rig.pose.bones['ala' + s].rotation_euler[0] = math.radians(-14 + 3 * math.sin(t))
        rig.pose.bones['ala_punta' + s].rotation_euler[2] = segno * math.radians(40)
    rig.pose.bones['collo1'].rotation_euler[2] = math.radians(5) * math.sin(t)
    rig.pose.bones['collo2'].rotation_euler[0] = math.radians(3) * math.sin(t * 2)
    rig.pose.bones['testa'].rotation_euler[2] = math.radians(-6) * math.sin(t)
    for i, n in enumerate(('coda1', 'coda2', 'coda3')):
        rig.pose.bones[n].rotation_euler[2] = math.radians(8) * math.sin(t - i * 0.8)


a_volo = azione('volo', 30, volo)  # un battito al secondo
a_riposo = azione('riposo', 90, riposo)  # respiro lento di tre secondi
for act in (a_volo, a_riposo):
    track = rig.animation_data.nla_tracks.new()
    track.name = act.name
    track.strips.new(act.name, 0, act)
rig.animation_data.action = None
for pb in rig.pose.bones:
    pb.rotation_euler = (0, 0, 0)

# ---------------------------------------------------------------- uscita
tri = sum(len(p.vertices) - 2 for p in eroe.data.polygons)
print(f'[dinocorn] triangoli eroe: {tri}, vertici: {len(eroe.data.vertices)}')
bpy.ops.wm.save_as_mainfile(filepath=str(USCITA / 'dinocorn-alato.blend'))


def esporta(nome):
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    eroe.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(USCITA / nome), export_format='GLB', use_selection=True,
                              export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_vertex_color='ACTIVE', export_apply=True, export_yup=True)


esporta('dinocorn-alato.glb')
# LOD1 per quando l'eroe è lontano (gli altri giocatori, le inquadrature larghe)
dec = eroe.modifiers.new('lod1', 'DECIMATE')
dec.ratio = 0.3
bpy.ops.object.select_all(action='DESELECT')
eroe.select_set(True)
bpy.context.view_layer.objects.active = eroe
eroe.modifiers.move(len(eroe.modifiers) - 1, 0)
esporta('dinocorn-alato-lod1.glb')
print('[dinocorn] fatto:', USCITA)
