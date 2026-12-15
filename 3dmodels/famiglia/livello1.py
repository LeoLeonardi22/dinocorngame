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


def anello(centro, raggio, spessore, colore, mat='oro', normale=(0, 0, 1), seg=24, schiaccia=(1.0, 1.0)):
    """Anello (collare, cintura, bracciale): un tubo chiuso su un cerchio perpendicolare a 'normale'."""
    n = Vector(normale).normalized()
    u = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized()
    v = n.cross(u).normalized()
    c = Vector(centro)
    punti = [(c + (u * math.cos(a) * schiaccia[0] + v * math.sin(a) * schiaccia[1]) * raggio, spessore)
             for a in (k / seg * math.tau for k in range(seg + 2))]
    return tubo(punti, 6, 'anello', mat, colore, punta=False)


def stella(centro, raggio, normale, colore, mat='oro', punte=5, spessore=0.02):
    """Stella piatta (il simbolo sul fianco del pony, le spille): un prisma a stella appoggiato sulla pelle."""
    bm = bmesh.new()
    n = Vector(normale).normalized()
    u = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized()
    v = n.cross(u).normalized()
    c = Vector(centro)
    giro = []
    for k in range(punte * 2):
        a = k / (punte * 2) * math.tau + math.pi / 2
        r = raggio if k % 2 == 0 else raggio * 0.45
        giro.append(c + (u * math.cos(a) + v * math.sin(a)) * r)
    sotto = [bm.verts.new(p) for p in giro]
    sopra = [bm.verts.new(p + n * spessore) for p in giro]
    m = len(giro)
    for k in range(m):
        bm.faces.new((sotto[k], sotto[(k + 1) % m], sopra[(k + 1) % m], sopra[k]))
    bm.faces.new(sopra)
    bm.faces.new(list(reversed(sotto)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return oggetto(bm, 'stella', mat, colore)


def glitter(col, co, scala=38.0, soglia=0.62, tinta='bianco', forza=0.7):
    """Puntini di glitter fitti: un rumore a grana fine accende qualche vertice di bianco o d'oro."""
    m = noise.noise(co * scala)
    if m > soglia:
        return (*Vector(col[:3]).lerp(Vector(C[tinta][:3]), forza), 1.0)
    return col


def mescola(a, b, t):
    t = max(0.0, min(1.0, t))
    return (*Vector(a[:3]).lerp(Vector(b[:3]), t), 1.0)


ARCOBALENO = ['rosa', 'oro', 'acqua', 'lavanda', 'perla']


# ---------------------------------------------------------------- piccolo dino (bipede, testone, cristalli sul dorso)
def dino_piccolo():
    nuova_scena()
    p = Pelle(0.032)
    spina = [((0, 1.45, 0.36), 0.035), ((0, 1.05, 0.46), 0.11), ((0, 0.6, 0.6), 0.22), ((0, 0.22, 0.72), 0.34),
             ((0, -0.05, 0.8), 0.39), ((0, -0.24, 0.98), 0.31), ((0, -0.32, 1.14), 0.24)]
    p.catena(spina)
    p.catena([((0, -0.34, 1.2), 0.25), ((0, -0.38, 1.38), 0.33), ((0, -0.44, 1.44), 0.32)])  # testone tondo
    p.catena([((0, -0.56, 1.33), 0.25), ((0, -0.72, 1.28), 0.2), ((0, -0.84, 1.26), 0.16)])  # muso corto
    for s in (-1, 1):
        p.catena([((s * 0.24, 0.06, 0.66), 0.22), ((s * 0.27, -0.04, 0.38), 0.13), ((s * 0.28, 0.06, 0.15), 0.095),
                  ((s * 0.28, -0.08, 0.07), 0.1), ((s * 0.28, -0.2, 0.06), 0.09)])  # coscia, ginocchio, piede
        p.catena([((s * 0.24, -0.3, 0.98), 0.085), ((s * 0.31, -0.45, 0.86), 0.06), ((s * 0.33, -0.53, 0.82), 0.055)])
    corpo = p.mesh('corpo', 7000)

    def pelle(co, n):
        # dorso menta che sfuma in acqua verso la coda, ventre crema a fasce, macchie rosa, oro e lavanda
        dorso = mescola(C['menta'], C['acqua'], (co.y + 0.2) / 1.4)
        col = macchie(dorso, co, (('rosa', 0.55), ('oro', 0.45), ('lavanda', 0.5)), 3.2, 0.34)
        ventre = n.z < 0.15 and n.y < 0.35 and abs(co.x) < 0.3 and 0.35 < co.z < 1.3 and co.y < 0.4
        if ventre:
            fascia = math.sin(co.z * 34) > 0.55
            col = mescola(C['perla'], C['alba'], 0.45 if fascia else 0.0)
        elif n.z > 0.2:  # scaglie: una grana più scura sul dorso
            sc = noise.noise(co * 22)
            if sc > 0.25:
                col = mescola(col, C['cristallo'], 0.22)
        if co.y < -0.8 and co.z < 1.3 and abs(co.x) < 0.1:
            col = mescola(col, C['rosa'], 0.4)  # punta del muso rosata
        return glitter(col, co, tinta='perla')

    colora(corpo, pelle)
    pezzi = [corpo]
    # occhi grandi e vivi, un po' di lato e in avanti: sguardo dolce, mai da rettile
    for s in (-1, 1):
        pezzi += occhio_vivo((s * 0.2, -0.62, 1.47), 0.105, C['iride'], Vector((s * 0.55, -0.83, 0.08)), ciglia=True)
        pezzi.append(oggetto(ellissoide((s * 0.27, -0.66, 1.29), (0.06, 0.05, 0.04), 10, 6), 'guancia', 'pastello', C['rosa']))
        pezzi.append(oggetto(ellissoide(appoggia(corpo, (s * 0.05, -1.05, 1.31)), (0.022, 0.018, 0.016), 8, 5), 'narice', 'occhio'))
    # sorriso: un filo sottile da un angolo all'altro del muso, appoggiato sulla pelle
    pezzi.append(tubo([(appoggia(corpo, (x, -1.0, 1.17 + abs(x) * 0.25), 0.004), 0.013) for x in (-0.17, -0.11, -0.05, 0.0, 0.05, 0.11, 0.17)],
                      5, 'bocca', 'occhio', punta=False))
    # cristalli a prisma lungo la schiena, in doppia fila come le piastre del DinoCorn alato
    tinte = ['cristallo', 'rosa', 'acqua', 'lavanda']
    dorso = [(Vector(q), r) for q, r in spina[1:]] + [(Vector((0, -0.4, 1.4)), 0.33)]
    k = 0
    for (a, ra), (b, rb) in zip(dorso, dorso[1:]):
        for t in (0.0, 0.5):
            q, r = a.lerp(b, t), ra + (rb - ra) * t
            alto = 0.06 + r * 0.42
            lati = (-1, 1) if r > 0.2 else (0,)
            for lato in lati:
                pezzi.append(cristallo_prisma(q + Vector((lato * r * 0.3, 0, r * 0.86)), alto, 0.025 + r * 0.1,
                                              C[tinte[k % 4]], (0.15 if q.y > 0 else -0.1, lato * 0.35)))
                k += 1
    # tre cristalli a ventaglio in punta di coda
    for i, a in enumerate((-0.5, 0.0, 0.5)):
        pezzi.append(cristallo_prisma((a * 0.03, 1.47, 0.37), 0.1, 0.035, C[tinte[i + 1]], (1.2, a)))
    # artigli d'oro: tre per piede e tre per mano
    for s in (-1, 1):
        for d in (-1, 0, 1):
            pezzi.append(oggetto(cono((s * 0.28 + d * 0.06, -0.27, 0.05), 0.03, 0.0, 0.09, 6, ruota_x=1.45), 'artiglio', 'oro'))
            pezzi.append(oggetto(cono((s * 0.34 + d * 0.025, -0.57, 0.81), 0.014, 0.0, 0.05, 5, ruota_x=2.2), 'unghia', 'oro'))
    # collare d'oro con una gemma: lo stesso finimento del DinoCorn alato
    pezzi.append(anello((0, -0.3, 1.1), 0.25, 0.022, None, 'oro', normale=(0, -0.45, 1), schiaccia=(1.0, 0.95)))
    pezzi.append(oggetto(ellissoide((0, -0.55, 1.02), (0.05, 0.03, 0.065), 10, 6), 'gemma', 'lucido', C['magenta']))
    salva('dino-piccolo', pezzi)


# ---------------------------------------------------------------- pony unicorno
def pony_unicorno():
    nuova_scena()
    p = Pelle(0.032)
    p.catena([((0, 0.52, 0.86), 0.33), ((0, 0.12, 0.84), 0.36), ((0, -0.28, 0.9), 0.35), ((0, -0.42, 0.98), 0.29)])
    p.catena([((0, -0.42, 1.02), 0.25), ((0, -0.5, 1.25), 0.18), ((0, -0.55, 1.45), 0.16)])  # collo arcuato
    p.catena([((0, -0.58, 1.6), 0.23), ((0, -0.72, 1.55), 0.19)])  # cranio e guance
    p.catena([((0, -0.8, 1.5), 0.15), ((0, -0.95, 1.44), 0.13), ((0, -1.03, 1.41), 0.125)])  # muso
    for x in (-0.18, 0.18):
        p.catena([((x, 0.45, 0.82), 0.2), ((x * 1.05, 0.5, 0.52), 0.11), ((x * 1.05, 0.45, 0.26), 0.075),
                  ((x * 1.05, 0.43, 0.1), 0.085)])  # zampe dietro, con la coscia
        p.catena([((x, -0.3, 0.76), 0.15), ((x * 1.05, -0.32, 0.45), 0.085), ((x * 1.05, -0.32, 0.25), 0.07),
                  ((x * 1.05, -0.32, 0.1), 0.085)])  # zampe davanti
    corpo = p.mesh('corpo', 6000)

    def pelle(co, n):
        col = macchie(C['perla'], co, (('lavanda', 0.5), ('rosa', 0.4), ('acqua', 0.35)), 2.6, 0.4)
        if co.z < 0.62:  # zampe che sfumano in lavanda verso gli zoccoli
            col = mescola(col, C['lavanda'], (0.62 - co.z) * 1.6)
        if co.y < -0.9:  # muso rosa
            col = mescola(col, C['rosa'], (-0.9 - co.y) * 5)
        if n.z < -0.5 and co.z > 0.5:  # pancia più chiara
            col = mescola(col, C['bianco'], 0.5)
        return glitter(col, co, tinta='oro', forza=0.55)

    colora(corpo, pelle)
    pezzi = [corpo]
    for s in (-1, 1):
        pezzi += occhio_vivo((s * 0.155, -0.74, 1.63), 0.085, C['magenta'], Vector((s * 0.7, -0.7, 0.1)), ciglia=True)
        pezzi.append(oggetto(ellissoide((s * 0.16, -0.86, 1.49), (0.045, 0.04, 0.03), 8, 5), 'guancia', 'pastello', C['rosa']))
        pezzi.append(oggetto(ellissoide(appoggia(corpo, (s * 0.06, -1.2, 1.44)), (0.024, 0.02, 0.03), 8, 5), 'narice', 'occhio'))
        # orecchie con l'interno rosa
        pezzi.append(oggetto(cono((s * 0.12, -0.52, 1.76), 0.075, 0.0, 0.2, 8, ruota_y=s * 0.3, schiaccia_x=0.6),
                             'orecchio', 'pastello', C['perla']))
        pezzi.append(oggetto(cono((s * 0.118, -0.545, 1.77), 0.045, 0.0, 0.15, 6, ruota_y=s * 0.3, schiaccia_x=0.5),
                             'orecchio', 'pastello', C['rosa']))
        # il simbolo sul fianco: una stella d'oro
        pezzi.append(stella((s * 0.345, 0.42, 0.95), 0.1, (s, 0.1, 0.25), C['oro']))
    pezzi.append(tubo([(appoggia(corpo, (x, -1.2, 1.34 + abs(x) * 0.3), 0.004), 0.01) for x in (-0.09, -0.045, 0.0, 0.045, 0.09)],
                      5, 'bocca', 'occhio', punta=False))
    pezzi.append(oggetto(corno_spirale((0, -0.74, 1.78), 0.48, 0.065, inclina=0.5), 'corno', 'oro'))
    # criniera arcobaleno fitta: ciocche morbide dalla nuca al garrese, a strisce come la scheda
    for i in range(16):
        t = i / 15
        base = Vector((0, -0.6, 1.8)).lerp(Vector((0, -0.28, 1.14)), t)
        for j, dx in enumerate((-0.045, 0.0, 0.045)):
            lato = -1 if dx < 0 else 1
            d = (lato * 0.7 if dx else 0.15 * (1 if i % 2 else -1), 0.75, 0.4)
            pezzi.append(ciocca_curva(base + Vector((dx, 0.06, 0)), d, 0.42 + random.random() * 0.22 - t * 0.1,
                                      0.065, 1.6 + random.random() * 0.4, C[ARCOBALENO[(i // 3 + j) % 5]]))
    # ciuffo sulla fronte, ai lati del corno
    for i, dx in enumerate((-0.07, -0.03, 0.03, 0.07)):
        pezzi.append(ciocca_curva((dx, -0.68, 1.8), (dx * 4, -0.7, 0.35), 0.24, 0.045, 1.2, C[ARCOBALENO[i % 5]]))
    # coda lunga e mossa
    for i in range(14):
        a = (i - 6.5) / 6.5
        pezzi.append(ciocca_curva((a * 0.06, 0.8, 0.98 + abs(a) * 0.02), (a * 0.5, 1.0, 0.45), 0.85 + random.random() * 0.25,
                                  0.075, 1.9 + random.random() * 0.4, C[ARCOBALENO[i % 5]], passi=8))
    for x in (-0.18, 0.18):
        for y in (-0.32, 0.43):
            pezzi.append(oggetto(cono((x * 1.05, y, 0.0), 0.11, 0.095, 0.09, 12), 'zoccolo', 'oro'))
            for k in range(7):  # ciuffi di pelo sopra lo zoccolo
                a = k / 7 * math.tau
                pezzi.append(oggetto(ellissoide((x * 1.05 + math.cos(a) * 0.08, y + math.sin(a) * 0.08, 0.13),
                                                (0.045, 0.045, 0.06), 6, 4), 'pelo', 'pastello', C['lavanda']))
    # pettorale d'oro con gemma, come il DinoCorn alato
    pezzi.append(anello((0, -0.42, 1.08), 0.27, 0.022, None, 'oro', normale=(0, -0.7, 1)))
    pezzi.append(oggetto(ellissoide((0, -0.7, 0.98), (0.07, 0.035, 0.085), 10, 6), 'gemma', 'lucido', C['magenta']))
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.12, -0.67, 1.05), (0.035, 0.025, 0.04), 8, 5), 'gemma', 'lucido', C['acqua']))
    salva('pony-unicorno', pezzi)


# ---------------------------------------------------------------- la stessa persona: guardia e convertite
def persona(colore_parte, pelle=C['pelle'], occhi=True, bocca=C['terra'], ciglia=False):
    """Corpo umano da RPG cartoon, alto circa 1,85 m, con faccia, mani e scarpe.
    colore_parte(zona, co, n) sceglie il colore di ogni zona (None = pelle). Restituisce (pezzi, corpo)."""
    p = Pelle(0.028)
    for s in (-1, 1):
        p.catena([((s * 0.11, 0, 0.96), 0.105), ((s * 0.11, -0.01, 0.54), 0.072), ((s * 0.11, 0.01, 0.12), 0.052)])
        p.catena([((s * 0.25, 0, 1.43), 0.072), ((s * 0.31, 0.02, 1.16), 0.055), ((s * 0.33, -0.02, 0.93), 0.044)])
    p.catena([((0, 0, 0.98), 0.17), ((0, 0, 1.12), 0.15)], schiaccia=(1.3, 0.85, 1.0))
    p.catena([((0, -0.01, 1.24), 0.17), ((0, 0, 1.4), 0.17)], schiaccia=(1.42, 0.85, 1.0))
    p.catena([((0, 0, 1.46), 0.06), ((0, 0, 1.57), 0.055)])
    p.catena([((0, 0.01, 1.72), 0.12), ((0, 0.0, 1.78), 0.125)], schiaccia=(0.92, 1.0, 1.05))  # cranio
    p.catena([((0, -0.02, 1.66), 0.095), ((0, -0.035, 1.68), 0.098)], schiaccia=(0.95, 1.0, 1.0))  # mascella
    corpo = p.mesh('corpo', 5000)

    def zona(co):
        if co.z > 1.57:
            return 'testa'
        if co.z > 1.46:
            return 'collo'
        if abs(co.x) > 0.21 and co.z > 0.88:
            return 'avambracci' if co.z < 1.18 else 'braccia'
        if co.z < 0.97 and abs(co.x) < 0.25:
            return 'gambe'
        return 'busto'

    colora(corpo, lambda co, n: colore_parte(zona(co), co, n) or pelle)
    pezzi = [corpo]
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.335, -0.025, 0.86), (0.038, 0.03, 0.065), 10, 6), 'mano', 'pastello', pelle))
        pezzi.append(oggetto(ellissoide((s * 0.315, -0.06, 0.895), (0.016, 0.016, 0.035), 6, 4), 'pollice', 'pastello', pelle))
        pezzi.append(oggetto(ellissoide((s * 0.122, -0.01, 1.74), (0.022, 0.03, 0.04), 8, 5), 'orecchio', 'pastello', pelle))
        if occhi:
            pezzi += occhio_vivo(appoggia(corpo, (s * 0.058, -0.2, 1.75), -0.01), 0.022, C['terra'], ciglia=ciglia)
            sopracciglio = [(appoggia(corpo, (s * (0.035 + k * 0.022), -0.2, 1.788 + k * (0.008 - k * 0.003)), 0.006), 0.007)
                            for k in range(3)]
            pezzi.append(tubo(sopracciglio, 4, 'sopracciglio', 'pastello', C['terra'], punta=False))
    pezzi.append(oggetto(ellissoide(appoggia(corpo, (0, -0.2, 1.705), 0.005), (0.018, 0.022, 0.026), 8, 5), 'naso', 'pastello', pelle))
    pezzi.append(tubo([(appoggia(corpo, (x, -0.2, 1.655 + abs(x) * 0.25), 0.003), 0.008) for x in (-0.035, -0.015, 0.0, 0.015, 0.035)],
                      4, 'bocca', 'pastello', bocca, punta=False))
    return pezzi, corpo


def scarpe(colore, tacco=False, mat='lucido'):
    pezzi = []
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.11, -0.05, 0.045), (0.058, 0.12, 0.05), 10, 6), 'scarpa', mat, colore))
        if tacco:
            pezzi.append(oggetto(cono((s * 0.11, 0.05, 0.0), 0.015, 0.025, 0.09, 6), 'tacco', 'oro'))
    return pezzi


def guardia():
    nuova_scena()
    divisa = {'busto': C['guardia'], 'braccia': C['guardia'], 'avambracci': C['guardia'], 'gambe': C['guardia_scura'],
              'collo': C['guardia_scura']}

    def parte(z, co, n):
        if z == 'busto' and n.y < -0.35 and 1.14 < co.z < 1.44 and abs(co.x) < 0.17:
            return C['guardia_scura']  # corazza sul petto
        return divisa.get(z)

    pezzi, corpo = persona(parte, occhi=False)
    pezzi += scarpe(C['nero'])
    # casco con visiera scura: la guardia non ha sguardo, la faccia si vede solo dopo la conversione
    pezzi.append(oggetto(ellissoide((0, 0.01, 1.78), (0.15, 0.16, 0.135), 16, 9), 'casco', 'lucido', C['guardia_scura']))
    pezzi.append(anello((0, 0.01, 1.73), 0.152, 0.014, C['nero'], 'lucido', schiaccia=(1.0, 1.06)))
    pezzi.append(oggetto(ellissoide((0, -0.105, 1.735), (0.125, 0.06, 0.055), 14, 7), 'visiera', 'lucido', C['nero']))
    # corazza: placca sul petto, spalline, cintura con tasche, ginocchiere
    pezzi.append(oggetto(ellissoide(appoggia(corpo, (0.09, -0.3, 1.36), 0.004), (0.028, 0.012, 0.034), 8, 5), 'distintivo', 'oro'))
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.26, 0.0, 1.46), (0.1, 0.1, 0.055), 12, 6), 'spallina', 'lucido', C['guardia_scura']))
        pezzi.append(oggetto(ellissoide((s * 0.11, -0.075, 0.54), (0.06, 0.035, 0.065), 10, 6), 'ginocchiera', 'lucido', C['nero']))
        pezzi.append(oggetto(ellissoide((s * 0.32, -0.02, 1.02), (0.05, 0.055, 0.08), 10, 6), 'guanto', 'lucido', C['nero']))
        for k in (-1, 1):
            pezzi.append(oggetto(ellissoide((s * (0.12 + k * 0.05), -0.15, 1.0), (0.035, 0.03, 0.04), 8, 5), 'tasca', 'pastello', C['nero']))
    pezzi.append(fascia(corpo, 1.02, 0.025, C['nero']))
    # manganello nella mano destra, puntato in avanti
    pezzi.append(oggetto(cono((0.34, -0.06, 0.86), 0.022, 0.022, 0.55, 8, ruota_x=1.35), 'manganello', 'lucido', C['nero']))
    pezzi.append(oggetto(cono((0.34, -0.02, 0.84), 0.03, 0.03, 0.06, 8, ruota_x=1.35), 'impugnatura', 'lucido', C['guardia_scura']))
    salva('guardia', pezzi)


def drag():
    nuova_scena()
    pelle = C['pelle_scura']

    def abito(z, co, n):
        if z in ('busto',) or (z == 'gambe' and co.z > 0.8):
            return glitter(macchie(C['magenta'], co, (('rosa', 0.6),), 9.0, 0.2), co, 55, 0.45, 'oro', 0.85)  # paillettes
        if z == 'avambracci':
            return C['magenta']  # guanti lunghi
        return None

    pezzi, corpo = persona(abito, pelle, bocca=C['magenta'], ciglia=True)
    pezzi += scarpe(C['oro'], tacco=True, mat='oro')
    # gonna a campana con orlo d'oro e paillettes
    gonna = oggetto(cono((0, 0, 0.5), 0.42, 0.19, 0.52, 22), 'gonna', 'lucido')
    colora(gonna, lambda co, n: C['oro'] if co.z < 0.56 else glitter(macchie(C['magenta'], co, (('rosa', 0.7),), 6.0, 0.2), co, 55, 0.45, 'oro', 0.85))
    pezzi.append(gonna)
    # parrucca enorme a riccioli, rosa e lavanda
    random.seed(5)
    for i in range(34):
        a = random.random() * math.tau
        h = random.random()
        c = Vector((math.sin(a) * (0.15 + h * 0.05), 0.08 + math.cos(a) * (0.15 + h * 0.05), 1.74 + h * 0.3))
        if c.y < 0.02 and c.z < 1.9:
            continue  # lascia scoperta la faccia
        r = 0.075 + random.random() * 0.05
        pezzi.append(oggetto(ellissoide(c, (r, r, r * 1.1), 10, 7), 'riccio', 'pastello',
                             C[['rosa', 'lavanda', 'rosa', 'perla'][i % 4]]))
    # boa di piume attorno alle spalle
    for i in range(26):
        a = i / 26 * math.tau
        pezzi.append(oggetto(ellissoide((math.sin(a) * 0.24, math.cos(a) * 0.15, 1.47 + 0.03 * math.sin(a * 3)),
                                        (0.06, 0.06, 0.05), 7, 5), 'piuma', 'pastello', C[['rosa', 'perla'][i % 2]]))
    for s in (-1, 1):
        pezzi.append(anello((s * 0.13, -0.01, 1.62), 0.035, 0.006, None, 'oro', normale=(1, 0, 0), seg=14))
    pezzi.append(oggetto(ellissoide(appoggia(corpo, (0, -0.2, 1.38), 0.03), (0.04, 0.02, 0.05), 10, 6), 'gemma', 'lucido', C['acqua']))
    salva('convertita-drag', pezzi)


def harness():
    nuova_scena()
    pelle = C['pelle']
    nera = C['pelle_nera']
    parte = {'gambe': nera}
    pezzi, corpo = persona(lambda z, co, n: parte.get(z), pelle)
    pezzi += scarpe(nera)
    for s in (-1, 1):  # stivali
        pezzi.append(oggetto(cono((s * 0.11, 0.0, 0.02), 0.065, 0.06, 0.3, 10), 'stivale', 'lucido', nera))
    # imbracatura vera: due cinghie dalle spalle all'anello sul petto, una fascia attorno al torace
    centro = appoggia(corpo, (0, -0.25, 1.26), 0.012)
    for s in (-1, 1):
        cinghia = [(appoggia(corpo, (s * (0.17 - t * 0.17), -0.25, 1.45 - t * 0.19), 0.012), 0.016) for t in (0.0, 0.33, 0.66, 1.0)]
        dietro = [(appoggia(corpo, (s * (0.17 - t * 0.17), 0.25, 1.45 - t * 0.19), 0.012), 0.016) for t in (0.0, 0.5, 1.0)]
        sopra = [(appoggia(corpo, (s * 0.17, y, 1.5), 0.012), 0.016) for y in (-0.2, 0.0, 0.2)]
        pezzi += [tubo(c, 6, 'cinghia', 'lucido', nera, punta=False) for c in (cinghia, dietro, sopra)]
        pezzi.append(fascia(corpo, 1.3, 0.012, nera, centro=(s * 0.29, 0.01), seg=16))  # fascia al braccio
    pezzi.append(fascia(corpo, 1.2, 0.016, nera))
    pezzi.append(anello(centro, 0.038, 0.01, None, 'oro', normale=(0, -1, 0), seg=14))
    pezzi.append(fascia(corpo, 1.0, 0.022, nera))  # cintura
    pezzi.append(oggetto(ellissoide((0, -0.17, 0.99), (0.035, 0.012, 0.025), 8, 5), 'fibbia', 'oro'))
    # berretto da motociclista con visiera, collare, baffi
    pezzi.append(oggetto(ellissoide((0, 0.0, 1.86), (0.14, 0.15, 0.07), 14, 7), 'berretto', 'lucido', nera))
    pezzi.append(anello((0, 0.0, 1.84), 0.13, 0.016, None, 'oro', schiaccia=(1.0, 1.05)))
    pezzi.append(oggetto(ellissoide((0, -0.15, 1.84), (0.11, 0.07, 0.012), 12, 4), 'visiera', 'lucido', nera))
    pezzi.append(fascia(corpo, 1.52, 0.018, nera, seg=16))  # collare
    pezzi.append(tubo([(appoggia(corpo, (x, -0.2, 1.682 + abs(x) * 0.25), 0.012), 0.014 - abs(x) * 0.1)
                       for x in (-0.06, -0.03, 0.0, 0.03, 0.06)], 5, 'baffi', 'pastello', C['terra'], punta=False))
    salva('convertita-harness', pezzi)


def hippie():
    nuova_scena()
    tinte = ['rosa', 'acqua', 'oro', 'lavanda']

    def tiedye(co):
        # spirale tie-dye centrata sul petto
        dx, dz = co.x, co.z - 1.25
        a = math.atan2(dz, dx) + math.hypot(dx, dz) * 14
        return C[tinte[int((a / math.tau % 1) * 4) % 4]]

    def parte(z, co, n):
        if z in ('busto', 'braccia') or (z == 'gambe' and co.z > 0.9):
            return tiedye(co)
        return {'gambe': C['jeans']}.get(z)

    pezzi, corpo = persona(parte)
    pezzi += scarpe(C['terra'], mat='pastello')
    for s in (-1, 1):  # pantaloni a zampa d'elefante
        pezzi.append(oggetto(cono((s * 0.11, 0.0, 0.07), 0.11, 0.065, 0.32, 12), 'zampa', 'pastello', C['jeans']))
    # capelli lunghi: calotta e ciocche che scendono sulle spalle
    pezzi.append(oggetto(ellissoide((0, 0.02, 1.79), (0.135, 0.14, 0.1), 14, 8), 'capelli', 'pastello', C['terra']))
    for i in range(22):
        a = (i / 21 - 0.5) * 3.8  # da un orecchio all'altro passando dietro
        base = Vector((math.sin(a) * 0.125, math.cos(a) * 0.12 + 0.01, 1.78))
        pezzi.append(ciocca_curva(base, (math.sin(a) * 0.35, math.cos(a) * 0.35, -0.5), 0.44, 0.042, 0.6,
                                  mescola(C['terra'], C['alba'], (i % 3) * 0.15)))
    # corona di fiori
    for i in range(12):
        a = i / 12 * math.tau
        c = Vector((math.sin(a) * 0.14, -math.cos(a) * 0.145, 1.84))
        pezzi.append(oggetto(ellissoide(c, (0.032,) * 3, 8, 5), 'fiore', 'pastello', C[['rosa', 'oro', 'acqua', 'lavanda', 'bianco'][i % 5]]))
        pezzi.append(oggetto(ellissoide(c + Vector((0, 0, 0.02)), (0.012,) * 3, 6, 4), 'cuore', 'pastello', C['oro']))
    # occhiali tondi d'oro
    for s in (-1, 1):
        pezzi.append(anello(appoggia(corpo, (s * 0.058, -0.2, 1.75), 0.02), 0.03, 0.005, None, 'oro', normale=(0, -1, 0), seg=16))
    # gilet con le frange e collana della pace
    for s in (-1, 1):
        pezzi.append(oggetto(ellissoide((s * 0.13, -0.02, 1.28), (0.09, 0.16, 0.19), 10, 7), 'gilet', 'pastello', C['terra']))
        for k in range(6):
            q = appoggia(corpo, (s * (0.08 + k * 0.025), -0.2 + k * 0.02, 1.1), 0.02)
            pezzi.append(tubo([(q, 0.008), (q + Vector((0, 0, -0.1)), 0.006)], 4, 'frangia', 'pastello', C['alba']))
    pezzi.append(anello(appoggia(corpo, (0, -0.2, 1.3), 0.02), 0.035, 0.006, None, 'oro', normale=(0, -1, 0), seg=16))
    pezzi.append(tubo([(appoggia(corpo, (x, -0.2, 1.5 - (0.06 - abs(x)) * 2.5), 0.008), 0.004) for x in (-0.06, -0.03, 0.0, 0.03, 0.06)],
                      4, 'collana', 'oro', None, punta=False))
    salva('convertita-hippie', pezzi)


if __name__ == '__main__':
    import os
    solo = os.environ.get('SOLO', '').split(',')  # SOLO=dino_piccolo,pony_unicorno per rifarne solo alcuni
    for fn in (dino_piccolo, pony_unicorno, guardia, drag, harness, hippie):
        if solo == [''] or fn.__name__ in solo:
            fn()
    print('[livello1] ' + ' · '.join(rapporto))
