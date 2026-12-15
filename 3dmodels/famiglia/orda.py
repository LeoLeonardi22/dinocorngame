# Versioni leggere (per le orde) delle guardie e delle convertite del livello 1.
#   python 3dmodels/famiglia/orda.py app/public/modelli      (con il modulo bpy: pip install bpy)
# Parte dai GLB fatti da livello1.py nella stessa cartella e li semplifica a circa 700 triangoli:
# nella prova di volo ce ne sono centinaia insieme, e da lontano il dettaglio non si vede.
# Ogni file ha un solo pezzo con i colori nei vertici, così il gioco lo disegna con una sola istanza.

import sys
from pathlib import Path

import bpy  # noqa: F401  (prima di bmesh)

CARTELLA = Path(sys.argv[-1]).resolve()
TRIANGOLI = 700

for nome in ('guardia', 'convertita-drag', 'convertita-harness', 'convertita-hippie'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(CARTELLA / f'{nome}.glb'))
    mesh = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in mesh:
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh[0]
    if len(mesh) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object
    tri = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    d = ob.modifiers.new('leggero', 'DECIMATE')
    d.ratio = min(1.0, TRIANGOLI / tri)
    bpy.ops.object.modifier_apply(modifier='leggero')
    # un solo materiale: i colori stanno già nei vertici
    ob.data.materials.clear()
    ob.data.materials.append(bpy.data.materials.new('orda'))
    dopo = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    bpy.ops.export_scene.gltf(filepath=str(CARTELLA / f'{nome}-orda.glb'), export_format='GLB', use_selection=True,
                              export_vertex_color='ACTIVE', export_apply=True, export_yup=True, export_animations=False)
    print(f'[orda] {nome}: {tri} -> {dopo} triangoli')
