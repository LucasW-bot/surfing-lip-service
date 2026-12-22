import base64
for glb,js,what in(('surf.glb','model.js','the surfer and both boards'),('surfer_m.glb','model_m.js','the second surfer')):
    open('../'+js,'w').write('// '+what+', exported from Blender ('+glb+'), base64\nexport default "'+base64.b64encode(open(glb,'rb').read()).decode()+'";\n')
