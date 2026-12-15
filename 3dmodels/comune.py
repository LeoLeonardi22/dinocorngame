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
