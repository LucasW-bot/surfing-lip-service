import base64
open('../model.js','w').write('// surfer and board exported from Blender (surf.glb), base64\nexport default "'+base64.b64encode(open('surf.glb','rb').read()).decode()+'";\n')
