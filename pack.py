from pathlib import Path
import base64,json
p=Path(__file__).resolve().parent/'assets'
def encode(f):return base64.b64encode(f.read_bytes()).decode()
with (p/'loadout.tmp').open('w') as out:
 for f in sorted((p/'models').glob('*.glb')):
  if f.stem!='Mannequin':out.write('loadRig("'+f.stem+'","'+encode(f)+'");\n')
 out.write('const samples='+json.dumps({f.stem:encode(f) for f in sorted((p/'sounds').glob('*.mp3'))})+';\n')
(p/'loadout.tmp').replace(p/'loadout.js')
