from pathlib import Path
import base64
p=Path(__file__).resolve().parent/'assets'
with (p/'loadout.js').open('w') as out:
 for name in ['Hands','AKM','AKM_alt','Mannequin']:
  out.write('loadRig("'+name+'","'+base64.b64encode((p/'models'/(name+'.glb')).read_bytes()).decode()+'");\n')
