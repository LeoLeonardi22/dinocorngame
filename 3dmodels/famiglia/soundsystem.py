# Il sound system del livello 1, fatto solo con script (Leo, 2026-12-15: "deve sembrare un sound system vero").
#   python 3dmodels/famiglia/soundsystem.py <cartella di uscita>      (con il modulo bpy: pip install bpy)
# Produce:
#   cassa      una pila di casse vere: due sub con il woofer grande e una testa con medi e tromba, profili al neon
#   consolle   il banco del DJ: piatti, mixer, pannello frontale al neon e un traliccio sopra per le luci
#   dj         chi suona: una persona della festa con cuffie, occhiali a specchio e maglia glitter
# Le casse stanno a cerchio e sparano verso fuori (il davanti guarda -Y in Blender, +Z nel gioco).
# Il materiale "neon" è emissivo: il gioco lo fa pulsare a tempo e lo accende con la festa.

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from comune import *  # noqa: E402,F401,F403
import livello1  # noqa: E402  (la stessa persona di guardie e convertite)

USCITA = livello1.USCITA
rapporto = []


def materiali_duri():
    nuova_scena()
    MAT['neon'] = materiale('neon', usa_vertici=True, ruvido=0.3)
    b = MAT['neon'].node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = C['magenta']
    b.inputs['Emission Strength'].default_value = 1.0
    MAT['metallo'] = materiale('metallo', C['perla'], metallo=0.8, ruvido=0.3)


def scatola(centro, dim, nome='scatola', mat='pastello', colore=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * dim[0], v.co.y * dim[1], v.co.z * dim[2])) + Vector(centro)
    return oggetto(bm, nome, mat, colore)


def imbuto(centro, r1, r2, prof, seg=20, nome='cono', mat='lucido', colore=None):
    """Cono aperto che entra nella cassa dal davanti (-Y): la membrana di un altoparlante."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, segments=seg, radius1=r1, radius2=r2, depth=prof, cap_ends=False)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, prof / 2))
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(centro))
    return oggetto(bm, nome, mat, colore)


def altoparlante(x, y, z, r):
    """Woofer: bordo in gomma, membrana a cono e cupola centrale."""
    return [
        imbuto((x, y - 0.014, z), r * 1.18, r * 1.0, 0.02, 24, 'anello', 'metallo'),
        imbuto((x, y - 0.012, z), r * 1.0, r * 0.88, 0.03, 24, 'bordo', 'pastello', C['nero']),
        imbuto((x, y - 0.01, z), r * 0.88, r * 0.25, r * 0.4, 24, 'membrana', 'pastello', C['guardia']),
        oggetto(ellissoide((x, y + r * 0.36, z), (r * 0.26, r * 0.12, r * 0.26), 12, 6), 'cupola', 'metallo'),
    ]


def salva(nome, pezzi, liscio=False):
    ob = unisci(pezzi, nome)
    if not liscio:
        bpy.ops.object.shade_flat()
    rapporto.append(f'{nome}: {triangoli(ob)} triangoli')
    esporta([ob], USCITA / f'{nome}.glb')
    return ob


def profili(cx, cz, w, h, y):
    """Strisce al neon sui bordi del frontale."""
    t = 0.035
    return [scatola((cx, y, cz + h / 2 - t / 2), (w, 0.02, t), 'neon', 'neon', C['bianco']),
            scatola((cx, y, cz - h / 2 + t / 2), (w, 0.02, t), 'neon', 'neon', C['bianco'])]


def cassa():
    materiali_duri()
    W, D = 1.25, 0.95
    nero, bordo = C['nero'], C['notte']
    pezzi = []
    z = 0.0
    # due sub: il mobile, una cornice, il woofer grande
    for k in range(2):
        H = 1.05
        pezzi.append(scatola((0, 0, z + H / 2), (W, D, H), 'mobile', 'pastello', nero))
        pezzi.append(scatola((0, -D / 2 - 0.005, z + H / 2), (W - 0.06, 0.01, H - 0.06), 'frontale', 'pastello', C['guardia_scura']))
        pezzi += altoparlante(0, -D / 2 - 0.01, z + H / 2, 0.42)
        pezzi += profili(0, z + H / 2, W - 0.02, H - 0.02, -D / 2 - 0.012)
        # maniglie ai lati
        for s in (-1, 1):
            pezzi.append(scatola((s * (W / 2 + 0.01), 0, z + H * 0.7), (0.03, 0.3, 0.06), 'maniglia', 'metallo'))
        z += H
    # la testa: due medi e una tromba per gli acuti
    H = 0.95
    pezzi.append(scatola((0, 0.05, z + H / 2), (W, D * 0.85, H), 'mobile', 'pastello', nero))
    pezzi.append(scatola((0, -D * 0.375, z + H / 2), (W - 0.06, 0.01, H - 0.06), 'frontale', 'pastello', bordo))
    for s in (-1, 1):
        pezzi += altoparlante(s * 0.3, -D * 0.38, z + 0.32, 0.2)
    tromba = bmesh.new()
    bmesh.ops.create_cone(tromba, segments=4, radius1=0.5, radius2=0.08, depth=0.32, cap_ends=False)
    bmesh.ops.rotate(tromba, verts=tromba.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 4, 3, 'Z'))
    for v in tromba.verts:
        v.co.y *= 0.45 if v.co.z < 0 else 1.0  # bocca larga e bassa
    bmesh.ops.translate(tromba, verts=tromba.verts, vec=(0, 0, 0.16))
    bmesh.ops.rotate(tromba, verts=tromba.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    bmesh.ops.translate(tromba, verts=tromba.verts, vec=(0, -D * 0.38, z + 0.7))
    pezzi.append(oggetto(tromba, 'tromba', 'lucido', C['guardia_scura']))
    pezzi += profili(0, z + H / 2, W - 0.02, H - 0.02, -D * 0.385)
    # logo: un piccolo corno dorato sulla testa, firma della famiglia
    pezzi.append(oggetto(corno_spirale((0, -D * 0.2, z + H), 0.35, 0.06, inclina=0.0, giri=6), 'corno', 'oro'))
    salva('cassa', pezzi)


def consolle():
    materiali_duri()
    pezzi = []
    W, D, H = 2.2, 0.85, 1.0
    pezzi.append(scatola((0, 0, H / 2), (W, D, H), 'banco', 'pastello', C['nero']))
    # pannello frontale (verso -Y): a strisce arcobaleno, al neon
    for i, t in enumerate(['rosa', 'oro', 'acqua', 'lavanda', 'magenta']):
        pezzi.append(scatola((0, -D / 2 - 0.01, 0.2 + i * 0.15), (W - 0.2, 0.02, 0.06), 'neon', 'neon', C[t]))
    # piano e piatti
    pezzi.append(scatola((0, 0, H + 0.02), (W, D, 0.04), 'piano', 'pastello', C['guardia_scura']))
    for s in (-1, 1):
        pezzi.append(scatola((s * 0.68, 0, H + 0.08), (0.62, 0.5, 0.08), 'giradischi', 'metallo'))
        disco = cono((s * 0.68, 0, H + 0.12), 0.21, 0.21, 0.015, 24)
        pezzi.append(oggetto(disco, 'disco', 'lucido', C['nero']))
        pezzi.append(oggetto(cono((s * 0.68, 0, H + 0.135), 0.07, 0.07, 0.006, 16), 'etichetta', 'pastello', C['rosa' if s < 0 else 'acqua']))
        pezzi.append(scatola((s * 0.68 + 0.22, 0.12, H + 0.15), (0.03, 0.22, 0.02), 'braccio', 'metallo'))
    # mixer con manopole e cursori
    pezzi.append(scatola((0, 0, H + 0.08), (0.42, 0.5, 0.1), 'mixer', 'pastello', C['notte']))
    for i in range(4):
        for j in range(3):
            pezzi.append(oggetto(cono((-0.15 + i * 0.1, 0.15 - j * 0.1, H + 0.13), 0.022, 0.018, 0.03, 8), 'manopola',
                                 'pastello', C[['oro', 'acqua', 'rosa', 'lavanda'][i]]))
    pezzi.append(scatola((0, -0.17, H + 0.135), (0.3, 0.02, 0.012), 'cursore', 'neon', C['bianco']))
    # traliccio: due colonne e una trave a 3,4 m, dove il gioco appende luci e laser
    for s in (-1, 1):
        for dx in (-0.12, 0.12):
            for dy in (-0.12, 0.12):
                pezzi.append(oggetto(cono((s * 1.6 + dx, 0.6 + dy, 0), 0.025, 0.025, 3.5, 6), 'tubo', 'metallo'))
        pezzi.append(scatola((s * 1.6, 0.6, 0.03), (0.5, 0.5, 0.06), 'piede', 'metallo'))
    for dz in (-0.12, 0.12):
        for dy in (-0.12, 0.12):
            pezzi.append(scatola((0, 0.6 + dy, 3.5 + dz), (3.45, 0.05, 0.05), 'trave', 'metallo'))
    for i in range(12):  # diagonali della trave
        x = -1.6 + i * 0.29
        pezzi.append(scatola((x, 0.48, 3.5), (0.03, 0.03, 0.3), 'diagonale', 'metallo'))
    salva('consolle', pezzi)


def dj():
    nuova_scena()
    tinte = (('acqua', 0.9), ('rosa', 0.9), ('oro', 0.8))

    def parte(z, co, n):
        if z in ('busto', 'braccia'):
            return macchie(C['lavanda'], co, tinte, 9.0, 0.25)  # maglia glitter
        return {'gambe': C['nero'], 'piedi': C['bianco']}.get(z)

    pezzi = livello1.persona(parte, C['pelle_scura'])
    # capelli a cresta arcobaleno
    for i in range(7):
        y = 0.12 - i * 0.04
        pezzi.append(oggetto(cono((0, y, 1.8), 0.05, 0.0, 0.16 - abs(i - 3) * 0.02, 5), 'cresta', 'pastello',
                             C[['rosa', 'oro', 'acqua', 'lavanda', 'rosa', 'oro', 'acqua'][i]]))
    # cuffie: archetto e due padiglioni
    pezzi.append(oggetto(ellissoide((0, 0, 1.84), (0.17, 0.03, 0.05), 12, 5), 'archetto', 'lucido', C['nero']))
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.15, 0, 1.71), (0.04, 0.075, 0.075), 12, 6), 'cuffia', 'lucido', C['magenta']))
    # occhiali a specchio
    pezzi.append(oggetto(ellissoide((0, -0.13, 1.73), (0.12, 0.02, 0.035), 12, 5), 'occhiali', 'lucido', C['acqua']))
    livello1.salva('dj', pezzi)


if __name__ == '__main__':
    for fn in (cassa, consolle):
        fn()
    dj()
    print('[soundsystem] ' + ' · '.join(rapporto + livello1.rapporto))
