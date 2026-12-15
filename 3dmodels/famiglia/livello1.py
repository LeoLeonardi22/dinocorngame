# Le creature del livello 1, fatte solo con script (nessuna scultura a mano).
#   python 3dmodels/famiglia/livello1.py <cartella di uscita>      (con il modulo bpy: pip install bpy)
# Produce un GLB per tipologia:
#   dino-piccolo, pony-unicorno            la famiglia (saltellano e sparano stelline dagli occhi)
#   guardia                                l'esercito che vuole smontare la festa
#   convertita-drag, -harness, -hippie     la stessa guardia, trasformata del tutto (ART_BIBLE: niente divisa)
# Guardia e convertite hanno lo stesso corpo: così la trasformazione si legge come "la stessa persona, liberata".

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from comune import *  # noqa: E402,F401,F403

random.seed(11)
USCITA = Path(sys.argv[-1] if len(sys.argv) > 1 and not sys.argv[-1].endswith('.py') else '.').resolve()
USCITA.mkdir(parents=True, exist_ok=True)
rapporto = []


def occhi(centro, dx, r, avanti=-1):
    """Occhi grandi e gentili con un punto di luce: lo sguardo della famiglia, mai da rettile."""
    pezzi = []
    for s in (-1, 1):
        c = Vector(centro) + Vector((s * dx, 0, 0))
        pezzi.append(oggetto(ellissoide(c, (r * 0.8, r * 0.75, r), 12, 8), 'occhio', 'occhio'))
        pezzi.append(oggetto(ellissoide(c + Vector((s * r * 0.2, avanti * r * 0.55, r * 0.35)), (r * 0.28,) * 3, 8, 5),
                             'luce', 'lucido', C['bianco']))
    return pezzi


def cristallino(base, alto, largo, colore, inclina=0.0):
    bm = cono(base, largo, 0.0, alto, seg=5, ruota_y=inclina)
    ob = oggetto(bm, 'cristallo', 'lucido')
    colora(ob, lambda co, n: (*Vector(colore[:3]).lerp(Vector(C['perla'][:3]), max(0, co.z - base[2]) / (alto + 0.1)), 1.0))
    return ob


def salva(nome, pezzi):
    ob = unisci(pezzi, nome)
    rapporto.append(f'{nome}: {triangoli(ob)} triangoli')
    esporta([ob], USCITA / f'{nome}.glb')
    return ob


ARCOBALENO = ['rosa', 'oro', 'acqua', 'lavanda', 'perla']


# ---------------------------------------------------------------- piccolo dino (bipede, tondo, coda lunga)
def dino_piccolo():
    nuova_scena()
    p = Pelle(0.045)
    p.catena([((0, 1.35, 0.42), 0.05), ((0, 0.85, 0.52), 0.15), ((0, 0.3, 0.68), 0.36), ((0, -0.08, 0.8), 0.42),
              ((0, -0.28, 1.0), 0.27), ((0, -0.42, 1.2), 0.32), ((0, -0.72, 1.14), 0.2)])
    for s in (-1, 1):
        p.catena([((s * 0.22, 0.08, 0.62), 0.2), ((s * 0.26, 0.02, 0.3), 0.13), ((s * 0.27, -0.08, 0.08), 0.13)])
        p.catena([((s * 0.28, -0.28, 0.86), 0.07), ((s * 0.34, -0.44, 0.74), 0.05)])  # braccini
    corpo = p.mesh('corpo', 3200)
    colora(corpo, lambda co, n: macchie(C['bianco'] if n.z < -0.4 else C['menta'], co,
                                         (('rosa', 0.6), ('oro', 0.5), ('acqua', 0.5)), 3.0))
    pezzi = [corpo] + occhi((0, -0.6, 1.3), 0.2, 0.1)
    # guance rosa
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.24, -0.66, 1.16), (0.05, 0.05, 0.035), 8, 5), 'guancia', 'pastello', C['rosa']))
    # piccoli cristalli sulla schiena, dalla testa alla coda
    for i, (y, z, a) in enumerate(((-0.4, 1.48, 0.12), (-0.15, 1.18, 0.16), (0.15, 1.03, 0.2), (0.45, 0.93, 0.17),
                                   (0.75, 0.7, 0.13), (1.0, 0.6, 0.1))):
        pezzi.append(cristallino((0, y, z), a + 0.05, a * 0.45, C[['lavanda', 'rosa', 'acqua'][i % 3]]))
    salva('dino-piccolo', pezzi)


# ---------------------------------------------------------------- pony unicorno
def pony_unicorno():
    nuova_scena()
    p = Pelle(0.045)
    p.catena([((0, 0.5, 0.82), 0.34), ((0, 0.05, 0.86), 0.38), ((0, -0.35, 0.88), 0.36)])
    p.catena([((0, -0.38, 0.95), 0.24), ((0, -0.55, 1.25), 0.19), ((0, -0.62, 1.45), 0.2)])
    p.catena([((0, -0.58, 1.55), 0.24), ((0, -0.82, 1.5), 0.2), ((0, -0.98, 1.43), 0.16)])  # testa e muso
    for x in (-0.18, 0.18):
        for y in (-0.3, 0.42):
            p.catena([((x, y, 0.7), 0.13), ((x * 1.05, y, 0.35), 0.09), ((x * 1.05, y, 0.1), 0.1)])
    corpo = p.mesh('corpo', 3200)
    colora(corpo, lambda co, n: macchie(C['perla'], co, (('lavanda', 0.55), ('rosa', 0.45), ('acqua', 0.4)), 2.6, 0.38))
    pezzi = [corpo] + occhi((0, -0.78, 1.62), 0.17, 0.085)
    for x in (-0.18, 0.18):  # zoccoli dorati
        for y in (-0.3, 0.42):
            pezzi.append(oggetto(cono((x * 1.05, y, 0.0), 0.12, 0.1, 0.1, 10), 'zoccolo', 'oro'))
    for s in (-1, 1):  # orecchie
        pezzi.append(oggetto(cono((s * 0.12, -0.52, 1.74), 0.07, 0.0, 0.18, 6, ruota_y=s * 0.3, schiaccia_x=0.6),
                             'orecchio', 'pastello', C['perla']))
    pezzi.append(oggetto(corno_spirale((0, -0.72, 1.77), 0.42, 0.06, inclina=0.5), 'corno', 'oro'))
    # criniera arcobaleno lungo il collo, ricade all'indietro
    for i in range(12):
        t = i / 11
        base = Vector((0, -0.62, 1.72)).lerp(Vector((0, -0.28, 1.08)), t)
        for dx in (-0.06, 0.06):
            pezzi.append(oggetto(cono(base + Vector((dx, 0.08, 0)), 0.08, 0.0, 0.42 + random.random() * 0.2, 5,
                                      ruota_x=-(1.6 + random.random() * 0.4), schiaccia_x=0.5),
                                 'criniera', 'pastello', C[ARCOBALENO[(i + (dx > 0)) % 5]]))
    # coda arcobaleno
    for i in range(7):
        pezzi.append(oggetto(cono((((i - 3) * 0.03), 0.78, 0.98), 0.08, 0.0, 0.75, 5, ruota_x=-(2.3 + (i % 3) * 0.12),
                                  schiaccia_x=0.6), 'coda', 'pastello', C[ARCOBALENO[i % 5]]))
    salva('pony-unicorno', pezzi)


# ---------------------------------------------------------------- la stessa persona: guardia e convertite
def persona(colore_parte, pelle=C['pelle']):
    """Corpo umano cartoon, alto circa 1,8 m. colore_parte(zona, co, n) sceglie il colore di ogni zona."""
    p = Pelle(0.04)
    for s in (-1, 1):
        p.catena([((s * 0.12, 0, 0.95), 0.11), ((s * 0.12, 0, 0.5), 0.09), ((s * 0.12, 0, 0.1), 0.08),
                  ((s * 0.12, -0.08, 0.05), 0.07)])
        p.catena([((s * 0.27, 0, 1.42), 0.075), ((s * 0.32, 0, 1.15), 0.06), ((s * 0.34, -0.05, 0.92), 0.055)])
    p.catena([((0, 0, 0.98), 0.19), ((0, 0, 1.22), 0.2), ((0, 0, 1.42), 0.21)], schiaccia=(1.25, 0.8, 1.0))
    p.catena([((0, 0, 1.5), 0.08), ((0, 0, 1.58), 0.07)])
    corpo = p.mesh('corpo', 2600)

    def zona(co):
        if co.z > 1.5:
            return 'collo'
        if abs(co.x) > 0.24 and co.z > 0.85:
            return 'mani' if co.z < 1.0 else 'braccia'
        if co.z < 0.14:
            return 'piedi'
        if co.z < 0.92:
            return 'gambe'
        return 'busto'

    colora(corpo, lambda co, n: colore_parte(zona(co), co, n) or pelle)
    testa = oggetto(ellissoide((0, -0.01, 1.71), (0.135, 0.14, 0.16), 14, 9), 'testa', 'pastello', pelle)
    return [corpo, testa]


def guardia():
    nuova_scena()
    divisa = {'busto': C['guardia'], 'braccia': C['guardia'], 'gambe': C['guardia_scura'], 'piedi': C['nero']}
    pezzi = persona(lambda z, co, n: divisa.get(z))
    pezzi.append(oggetto(ellissoide((0, 0.0, 1.76), (0.165, 0.17, 0.15), 14, 8), 'casco', 'lucido', C['guardia_scura']))
    pezzi.append(oggetto(ellissoide((0, -0.12, 1.7), (0.12, 0.05, 0.07), 12, 6), 'visiera', 'lucido', C['nero']))
    pezzi.append(oggetto(ellissoide((0.09, -0.15, 1.36), (0.035, 0.015, 0.04), 6, 4), 'distintivo', 'oro'))
    # manganello nella mano destra, puntato in avanti
    pezzi.append(oggetto(cono((0.35, -0.08, 0.92), 0.025, 0.025, 0.55, 8, ruota_x=1.35), 'manganello', 'lucido', C['nero']))
    salva('guardia', pezzi)


def drag():
    nuova_scena()
    pelle = C['pelle_scura']
    abito = {'busto': C['magenta'], 'gambe': pelle, 'piedi': C['oro'], 'braccia': pelle}
    pezzi = persona(lambda z, co, n: abito.get(z), pelle)
    # gonna a campana con orlo glitter
    gonna = oggetto(cono((0, 0, 0.42), 0.42, 0.2, 0.58, 18), 'gonna', 'lucido')
    colora(gonna, lambda co, n: C['oro'] if co.z < 0.5 else macchie(C['magenta'], co, (('rosa', 0.7),), 6.0, 0.2))
    pezzi.append(gonna)
    # parrucca enorme
    parrucca = oggetto(ellissoide((0, 0.06, 1.9), (0.26, 0.24, 0.3), 16, 10), 'parrucca', 'pastello')
    colora(parrucca, lambda co, n: macchie(C['rosa'], co, (('lavanda', 0.5), ('perla', 0.4)), 7.0, 0.15))
    pezzi.append(parrucca)
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.14, -0.02, 1.62), (0.03,) * 3, 8, 5), 'orecchino', 'oro'))
        pezzi.append(oggetto(ellissoide((s * 0.05, -0.13, 1.75), (0.035, 0.01, 0.018), 8, 4), 'ciglia', 'pastello', C['magenta']))
    salva('convertita-drag', pezzi)


def harness():
    nuova_scena()
    pelle = C['pelle']

    def parte(z, co, n):
        if z == 'busto':
            # cinghie nere a X sul petto e una cintura
            if abs(abs(co.x) - abs(co.z - 1.22) * 0.9) < 0.035 or 0.98 < co.z < 1.04:
                return C['pelle_nera']
            return pelle
        return {'gambe': C['pelle_nera'] if co.z > 0.72 else pelle, 'piedi': C['pelle_nera']}.get(z)

    pezzi = persona(parte, pelle)
    pezzi.append(oggetto(ellissoide((0, -0.165, 1.22), (0.045, 0.02, 0.045), 10, 6), 'anello', 'oro'))  # anello centrale
    pezzi.append(oggetto(ellissoide((0, 0.0, 1.81), (0.15, 0.16, 0.08), 14, 6), 'berretto', 'lucido', C['pelle_nera']))
    pezzi.append(oggetto(ellissoide((0, -0.17, 1.78), (0.13, 0.09, 0.015), 12, 4), 'visiera', 'lucido', C['pelle_nera']))
    pezzi.append(oggetto(ellissoide((0, 0, 1.55), (0.09, 0.09, 0.025), 12, 4), 'collare', 'lucido', C['pelle_nera']))
    salva('convertita-harness', pezzi)


def hippie():
    nuova_scena()
    tinte = (('rosa', 0.8), ('acqua', 0.8), ('oro', 0.8), ('lavanda', 0.7))

    def parte(z, co, n):
        if z in ('busto', 'braccia') or (z == 'gambe' and co.z > 0.75):
            return macchie(C['perla'], co, tinte, 5.0, 0.1)  # tie-dye
        return {'gambe': C['jeans'], 'piedi': C['terra']}.get(z)

    pezzi = persona(parte)
    capelli = oggetto(ellissoide((0, 0.05, 1.66), (0.17, 0.15, 0.27), 14, 9), 'capelli', 'pastello', C['terra'])
    pezzi.append(capelli)
    for i in range(10):  # corona di fiori
        a = i / 10 * math.tau
        pezzi.append(oggetto(ellissoide((math.sin(a) * 0.15, -math.cos(a) * 0.155, 1.82), (0.035,) * 3, 8, 5),
                             'fiore', 'pastello', C[['rosa', 'oro', 'acqua', 'lavanda', 'bianco'][i % 5]]))
    salva('convertita-hippie', pezzi)


if __name__ == '__main__':
    for fn in (dino_piccolo, pony_unicorno, guardia, drag, harness, hippie):
        fn()
    print('[livello1] ' + ' · '.join(rapporto))
