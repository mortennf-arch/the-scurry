"""Builds every model from its recipe and writes src/assets/models/*.glb.

Run from the project folder:  python3 tools/blender/build.py   (needs `pip install bpy`)
or inside Blender:            blender -b -P tools/blender/build.py
The recipes are the source; the .glb files are checked in so the game builds without Blender.
"""
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lib  # noqa: E402

OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'models')
only = sys.argv[1:] if '--' not in sys.argv else sys.argv[sys.argv.index('--') + 1:]
for name in ('squirrel', 'parachute', 'snaptrap'):
    if only and name not in only:
        continue
    if not os.path.exists(os.path.join(HERE, name + '.py')):
        continue
    lib.reset()
    __import__(name).build()
    print(name)
    lib.stats()
    lib.export_glb(os.path.join(OUT, name + '.glb'))
