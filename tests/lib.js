const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
exports.open=async(file,vp={width:960,height:600},extra={})=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:vp,...extra});const errs=[];
 p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text())&&errs.push(m.text().slice(0,900)));
 await p.route('**/*',r=>{const u=new URL(r.request().url());let f=u.host=='cdn.jsdelivr.net'?path.join(__dirname,'../node_modules/three',u.pathname.split('three@0.188.0/')[1]):path.join(__dirname,'..',u.pathname);
  if(!fs.existsSync(f))return r.fulfill({status:404,body:''});
  r.fulfill({body:fs.readFileSync(f),contentType:f.endsWith('html')?'text/html':'text/javascript',headers:{'access-control-allow-origin':'*'}})});
 await p.goto('http://game.test/'+file);return{b,p,errs}};
