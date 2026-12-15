# Attrezzi comuni agli script dei modelli di DinoCorn (Blender, modulo bpy).
# Ogni script di 3dmodels/ fa: from comune import *  (dopo aver messo 3dmodels/ nel percorso).
#
# Regole per i modelli del gioco:
# - piedi a terra (z = 0 in Blender), muso verso -Y in Blender, che nel gioco (glTF, Y in alto) diventa +Z;
# - colori nei vertici (attributo "Col") e pochi materiali: così più copie costano poco;
# - tavolozza da docs/design/ART_BIBLE.md, sezione 5.

import math
import random

import bpy  # prima di bmesh: con il modulo bpy, bmesh esiste solo dopo
import bmesh
from mathutils import Matrix, Vector, noise


def hexc(h):
    """Da colore esadecimale sRGB a colore lineare di Blender (RGBA)."""
    return tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)) + (1.0,)


C = {k: hexc(v) for k, v in {
    'notte': '2a1840', 'cielo': '5a3a6a', 'cristallo': '795fb0', 'lavanda': 'a69eda', 'magenta': 'c848b9',
    'rosa': 'e693d7', 'perla': 'f2dae2', 'alba': 'f1bc9b', 'oro': 'e8b04a', 'acqua': '8fe3e6', 'terra': '462622',
    'guardia': '6b6f7a', 'guardia_scura': '3c4048',
    # tinte di servizio
    'bianco': 'f7f4f6', 'nero': '1a1020', 'iride': 'c8642a', 'menta': 'a8e6c8', 'pelle': 'e8b48f',
    'pelle_scura': '8a5a3c', 'jeans': '5a78a8', 'pelle_nera': '231a22',
}.items()}


def nuova_scena():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MAT.clear()
    APPOGGI.clear()
    MAT.update({
        'pastello': materiale('pastello', usa_vertici=True, ruvido=0.55),
        'lucido': materiale('lucido', usa_vertici=True, ruvido=0.12),
        'oro': materiale('oro', C['oro'], metallo=0.35, ruvido=0.35),
        'occhio': materiale('occhio', C['nero'], ruvido=0.05),
    })


MAT = {}


def materiale(nome, colore=None, metallo=0.0, ruvido=0.6, usa_vertici=False):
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
    return m


def colora(ob, regola):
    """regola(posizione, normale) -> colore RGBA, per ogni vertice."""
    me = ob.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    attr = me.color_attributes['Col']
    for v in me.vertices:
        attr.data[v.index].color = regola(v.co, v.normal)


def oggetto(bm, nome, mat='pastello', colore=None):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(MAT[mat])
    colora(ob, lambda co, n: colore or C['bianco'])
    return ob


def ellissoide(centro, raggi, seg=14, anelli=9):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=anelli, radius=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * raggi[0], v.co.y * raggi[1], v.co.z * raggi[2])) + Vector(centro)
    return bm


def cono(base, raggio1, raggio2, alto, seg=8, ruota_x=0.0, ruota_y=0.0, schiaccia_x=1.0):
    """Cono (o tronco) con la base in 'base' che punta in alto, poi ruotato."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=seg, radius1=raggio1, radius2=raggio2, depth=alto, cap_ends=True)
    for v in bm.verts:
        v.co.x *= schiaccia_x
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, alto / 2))
    if ruota_x:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ruota_x, 3, 'X'))
    if ruota_y:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(ruota_y, 3, 'Y'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(base))
    return bm


def corno_spirale(base, alto, raggio, inclina=0.4, giri=9.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=6, radius1=raggio, radius2=0.004, depth=alto, cap_ends=True)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.01], cuts=8)
    for v in bm.verts:
        a = (v.co.z + alto / 2) / alto * giri
        v.co.x, v.co.y = v.co.x * math.cos(a) - v.co.y * math.sin(a), v.co.x * math.sin(a) + v.co.y * math.cos(a)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, alto / 2))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(inclina, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(base))
    return bm


class Pelle:
    """Corpo morbido fatto di metaball: sfere fitte lungo delle catene, che si fondono in una pelle unica."""

    def __init__(self, risoluzione=0.05):
        self.mb = bpy.data.metaballs.new('pelle')
        self.mb.resolution = self.mb.render_resolution = risoluzione
        self.mb.threshold = 0.6

    def catena(self, punti, passo=None, schiaccia=(1.0, 1.0, 1.0)):
        """punti: [((x, y, z), raggio), ...]; il raggio è quello della superficie che si vede."""
        fonde = 1 / 0.57 * 0.78  # una sfera di raggio 1 dà una superficie di 0.57; le vicine si sommano
        for k, ((a, ra), (b, rb)) in enumerate(zip(punti, punti[1:])):
            a, b = Vector(a), Vector(b)
            p = passo or max(0.02, min(ra, rb) * 0.35)
            n = max(1, int((b - a).length / p))
            for i in range(n + (1 if k == len(punti) - 2 else 0)):
                t = i / n
                e = self.mb.elements.new(type='ELLIPSOID')
                e.co = a.lerp(b, t)
                e.radius = (ra + (rb - ra) * t) * fonde
                e.size_x, e.size_y, e.size_z = schiaccia
        return self

    def mesh(self, nome, triangoli=None):
        ob = bpy.data.objects.new(nome, self.mb)
        bpy.context.scene.collection.objects.link(ob)
        bpy.ops.object.select_all(action='DESELECT')
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.convert(target='MESH')
        ob = bpy.context.active_object
        ob.name = nome
        if triangoli:
            tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
            if tri > triangoli:
                d = ob.modifiers.new('leggero', 'DECIMATE')
                d.ratio = triangoli / tri
                bpy.ops.object.modifier_apply(modifier='leggero')
        ob.data.materials.append(MAT['pastello'])
        return ob


def macchie(base, co, tinte, scala=2.5, soglia=0.3):
    """Macchie tonde e morbide: un rumore liscio nello spazio decide dove cade ogni tinta."""
    col = Vector(base[:3])
    for k, (tinta, forza) in enumerate(tinte):
        m = noise.noise(co * scala + Vector((k * 17.3, k * 5.1, k * 9.7)))
        if m > soglia:
            col = col.lerp(Vector(C[tinta][:3]), forza * min(1.0, (m - soglia) * 6))
    return (*col, 1.0)


def unisci(pezzi, nome):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in pezzi:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = pezzi[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = ob.data.name = nome
    bpy.ops.object.shade_smooth()
    return ob


def triangoli(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def esporta(oggetti, percorso):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in oggetti:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(percorso), export_format='GLB', use_selection=True,
                              export_vertex_color='ACTIVE', export_apply=True, export_yup=True,
                              export_animations=False)


# ---------------------------------------------------------------- attrezzi per il dettaglio "da RPG" (2026-12-15)
def tubo(punti, seg=7, nome='tubo', mat='pastello', colore=None, punta=True):
    """Un tubo morbido lungo una linea: punti = [((x, y, z), raggio), ...]. Serve per ciocche, code, dita, cinghie.
    Con punta=True l'ultimo anello si chiude in un punto (ciocche che finiscono sottili)."""
    bm = bmesh.new()
    pts = [Vector(p) for p, _ in punti]
    anelli = []
    for i, (p, r) in enumerate(zip(pts, [r for _, r in punti])):
        avanti = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        su = Vector((0, 0, 1)) if abs(avanti.z) < 0.9 else Vector((0, 1, 0))
        x = avanti.cross(su).normalized()
        y = x.cross(avanti).normalized()
        anelli.append([bm.verts.new(p + (x * math.cos(a) + y * math.sin(a)) * r)
                       for a in (k / seg * math.tau for k in range(seg))])
    for a, b in zip(anelli, anelli[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(anelli[0])))
    if punta:
        fine = bm.verts.new(pts[-1] + (pts[-1] - pts[-2]).normalized() * punti[-1][1] * 1.5)
        for k in range(seg):
            bm.faces.new((anelli[-1][k], anelli[-1][(k + 1) % seg], fine))
    else:
        bm.faces.new(anelli[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return oggetto(bm, nome, mat, colore)


def ciocca_curva(base, direzione, lung, raggio, piega, colore, passi=6, mat='pastello'):
    """Ciocca di capelli o di criniera: parte da base verso 'direzione' e si piega verso il basso (gravità)."""
    d = Vector(direzione).normalized()
    p = Vector(base)
    punti = []
    for i in range(passi + 1):
        t = i / passi
        punti.append((p.copy(), raggio * (1 - t * 0.85)))
        d = (d + Vector((0, 0, -piega / passi))).normalized()
        p = p + d * (lung / passi)
    return tubo(punti, 5, 'ciocca', mat, colore)


def cristallo_prisma(base, alto, largo, colore, inclina=(0.0, 0.0), facce=6, mat='lucido'):
    """Cristallo a prisma con punta, come quelli del DinoCorn alato: dalla base colorata verso la punta perla."""
    bm = bmesh.new()
    giro = [bm.verts.new((math.cos(k / facce * math.tau) * largo, math.sin(k / facce * math.tau) * largo, 0)) for k in range(facce)]
    sopra = [bm.verts.new((v.co.x, v.co.y, alto)) for v in giro]
    cima = bm.verts.new((0, 0, alto + largo * 1.4))
    for k in range(facce):
        bm.faces.new((giro[k], giro[(k + 1) % facce], sopra[(k + 1) % facce], sopra[k]))
        bm.faces.new((sopra[k], sopra[(k + 1) % facce], cima))
    bm.faces.new(list(reversed(giro)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(inclina[0], 3, 'X') @ Matrix.Rotation(inclina[1], 3, 'Y'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(base))
    ob = oggetto(bm, 'cristallo', mat)
    b = Vector(base)
    colora(ob, lambda co, n: (*Vector(colore[:3]).lerp(Vector(C['perla'][:3]), 0.75 * min(1, max(0, (co - b).length) / (alto + largo))), 1.0))
    return ob


def occhio_vivo(centro, raggio, iride, verso=Vector((0, -1, 0)), ciglia=False):
    """Occhio grande e gentile: bianco, iride colorata, pupilla, due punti di luce e (a richiesta) ciglia."""
    c = Vector(centro)
    v = Vector(verso).normalized()
    pezzi = [oggetto(ellissoide(c, (raggio,) * 3, 14, 10), 'bianco', 'lucido', C['bianco'])]
    pezzi.append(oggetto(ellissoide(c + v * raggio * 0.62, (raggio * 0.72,) * 3, 14, 10), 'iride', 'lucido', iride))
    pezzi.append(oggetto(ellissoide(c + v * raggio * 0.9, (raggio * 0.42,) * 3, 12, 8), 'pupilla', 'occhio'))
    su = Vector((0, 0, 1))
    lato = v.cross(su).normalized()
    pezzi.append(oggetto(ellissoide(c + v * raggio * 1.15 + su * raggio * 0.32 + lato * raggio * 0.25, (raggio * 0.2,) * 3, 8, 5), 'luce', 'lucido', C['bianco']))
    pezzi.append(oggetto(ellissoide(c + v * raggio * 1.12 - su * raggio * 0.25 - lato * raggio * 0.2, (raggio * 0.1,) * 3, 6, 4), 'luce', 'lucido', C['bianco']))
    if ciglia:
        for k in range(4):
            a = -0.6 + k * 0.4
            dir_c = (su * 1.0 + v * 0.6 + lato * a * 0.7).normalized()
            p0 = c + (su * math.cos(a * 0.6) + lato * math.sin(a * 0.6)) * raggio * 0.95 + v * raggio * 0.3
            pezzi.append(tubo([(p0, raggio * 0.07), (p0 + dir_c * raggio * 0.55, raggio * 0.03)], 4, 'ciglia', 'pastello', C['nero']))
    return pezzi


def appoggia(corpo, punto, fuori=0.0):
    """Il punto della pelle più vicino a 'punto', spostato di 'fuori' lungo la normale: per narici, bocca, gemme
    che devono stare sulla superficie e non galleggiare davanti al muso."""
    from mathutils.bvhtree import BVHTree
    if corpo.name not in APPOGGI:
        APPOGGI[corpo.name] = BVHTree.FromObject(corpo, bpy.context.evaluated_depsgraph_get())
    co, n, _, _ = APPOGGI[corpo.name].find_nearest(Vector(punto))
    return co + n * fuori


APPOGGI = {}


def fascia(corpo, z, spessore, colore, mat='lucido', fuori=0.01, inclina=0.0, seg=28, centro=(0.0, 0.0)):
    """Cintura o cinghia che gira attorno al corpo aderendo alla pelle: raggi dal centro verso fuori, all'altezza z
    (inclina alza il davanti), e il tubo passa dove ogni raggio esce dalla pelle."""
    from mathutils.bvhtree import BVHTree
    if corpo.name not in APPOGGI:
        APPOGGI[corpo.name] = BVHTree.FromObject(corpo, bpy.context.evaluated_depsgraph_get())
    albero = APPOGGI[corpo.name]
    punti = []
    for k in range(seg + 2):
        a = k / seg * math.tau
        d = Vector((math.cos(a), math.sin(a), 0))
        o = Vector((centro[0], centro[1], z - math.sin(a) * inclina))
        co, n, _, _ = albero.ray_cast(o, d)
        if co is not None:
            punti.append((co + d * fuori, spessore))
    return tubo(punti, 6, 'fascia', mat, colore, punta=False)
