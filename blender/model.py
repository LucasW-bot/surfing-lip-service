# Coordinates here are the game's: x = her left, y = up, z = the way she faces. Converted for Blender on creation.
import bpy, math, sys, numpy as np
MALE=sys.argv[-1]=='m'                                    # python model.py f  /  python model.py m
pick=lambda f,m:m if MALE else f
from skimage.measure import marching_cubes
bpy.ops.wm.read_factory_settings(use_empty=True)
B=lambda p:(p[0],-p[2],p[1])
J=dict(pelvis=(0,.95,0),spine=(0,1.08,0),chest=(0,1.26,-.01),neck=(0,1.475,-.02),head=(0,1.56,0),headEnd=(0,1.76,0))
for n,s in(('L',1),('R',-1)):
    o=pick(0,.032);J.update({'arm'+n:(s*(.165+o),1.425,-.015),'fore'+n:(s*(.345+o),1.205,-.03),'hand'+n:(s*(.505+o),1.0,0),'handEnd'+n:(s*(.575+o),.905,.015),
      'thigh'+n:(s*.09,.92,0),'shin'+n:(s*.105,.5,.015),'foot'+n:(s*.11,.085,-.02),'footEnd'+n:(s*.125,.02,.15)})
for n,s in(('L',1),('R',-1)): J['grip'+n]=J['handEnd'+n];J['gripEnd'+n]=(s*(.62+pick(0,.032)),.845,.02)
J.update(hair1=(0,1.68,-.105),hair2=(0,1.60,-.17),hair3=(0,1.47,-.185),hairEnd=(0,1.31,-.17))

def cone(P,a,b,r1,r2):
    a,b=np.array(a),np.array(b);d=b-a;t=np.clip(((P-a)@d)/(d@d),0,1)
    return np.linalg.norm(P-a-t[...,None]*d,axis=-1)-(r1+(r2-r1)*t)
def ell(P,c,r):
    q=(P-np.array(c))/np.array(r);k=np.linalg.norm(q,axis=-1);g=np.linalg.norm(q/np.array(r),axis=-1)+1e-9
    return k*(k-1)/g
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def surface(f,lo,hi,step):
    ax=[np.arange(l,h,step) for l,h in zip(lo,hi)]
    P=np.stack(np.meshgrid(*ax,indexing='ij'),-1)
    v,fa,_,_=marching_cubes(f(P).astype(np.float32),0,spacing=(step,)*3)
    return v+np.array(lo),fa

def body(P):
    if MALE: return man(P)
    d=ell(P,(0,.96,-.012),(.158,.115,.108))                      # hips
    for s in(1,-1): d=smin(d,ell(P,(s*.075,.915,-.055),(.085,.09,.075)),.05)
    d=smin(d,ell(P,(0,1.12,0),(.118,.13,.083)),.07)               # waist
    d=smin(d,ell(P,(0,1.30,-.008),(.147,.15,.098)),.07)           # ribcage
    d=smin(d,ell(P,(0,1.30,.052),(.125,.065,.062)),.05)
    for s in(1,-1): d=smin(d,cone(P,(s*.145,1.415,-.018),(0,1.455,-.02),.041,.052),.05)      # collarbones run right out to the shoulders
    d=smin(d,cone(P,(0,1.42,-.02),(0,1.60,.0),.054,.045),.04)
    return limbs(P,d,dict(delt=(.044,.052,.046),up=(.0425,.033),fo=(.0335,.0215),belly=(.0345,.07,.0335),th=(.088,.053),q=(.075,.17,.075),sh=(.05,.031),calf=(.05,.12,.052),hand=1))
def man(P):
    d=ell(P,(0,.96,-.008),(.150,.112,.106))
    for s in(1,-1): d=smin(d,ell(P,(s*.07,.92,-.05),(.078,.085,.07)),.05)
    d=smin(d,ell(P,(0,1.12,0),(.134,.14,.092)),.07)
    d=smin(d,ell(P,(0,1.295,-.012),(.172,.165,.112)),.07)
    for s in(1,-1):
        d=smin(d,ell(P,(s*.072,1.335,.058),(.080,.055,.046)),.035)       # chest
        d=smin(d,ell(P,(s*.115,1.26,-.055),(.065,.13,.055)),.05)        # back
        d=smin(d,cone(P,(s*.172,1.418,-.018),(0,1.47,-.024),.048,.060),.05)
    d=smin(d,cone(P,(0,1.42,-.02),(0,1.60,.0),.066,.058),.04)
    return limbs(P,d,dict(delt=(.056,.062,.056),up=(.052,.041),fo=(.0415,.0265),belly=(.0455,.07,.043),th=(.092,.057),q=(.083,.18,.083),sh=(.053,.034),calf=(.056,.125,.058),hand=1.12))
def limbs(P,d,K):
    for s,n in((1,'L'),(-1,'R')):
        a,e,w,h=(J[k+n] for k in('arm','fore','hand','handEnd'))
        arm=smin(ell(P,(a[0]+s*.012,1.400,-.015),K['delt']),cone(P,a,e,*K['up']),.045)
        if MALE: arm=smin(arm,ell(P,np.array(a)*.5+np.array(e)*.5+np.array((0,0,.010)),(.050,.075,.050)),.04)
        arm=smin(arm,cone(P,e,w,*K['fo']),.018)
        arm=smin(arm,ell(P,np.array(e)*.74+np.array(w)*.26,K['belly']),.035)
        g=K['hand'];palm=np.minimum(9,cone(P,w,np.array(w)*.6+np.array(h)*.4,.0205*g,.018*g))
        for q in(-.019,.0,.019): palm=smin(palm,cone(P,np.array(w)*.8+np.array(h)*.2+np.array((0,0,q*.55)),np.array(h)+np.array((0,0,q*1.15*g)),.0145*g,.0135*g),.012)   # a flat palm, not a ball
        t=np.array(h);dr=(t-np.array(w));dr/=np.linalg.norm(dr)
        for i in range(4):
            o=np.array((s*.001,0,(i-1.5)*.0185*g));L=(.066,.078,.080,.070)[i]*g;bend=np.array((-s*.012,-.010,0))      # each finger in two joints, gently bent
            k1=t+o+dr*L*.5;fin=smin(cone(P,t+o-dr*.012,k1,.0092*g,.0084*g),cone(P,k1,k1+o*.12+dr*L*.5+bend,.0084*g,.0070*g),.004);palm=smin(palm,fin,.006)
        q0=np.array(w)+dr*.028+np.array((0,0,.016));q1=q0+dr*.034+np.array((0,0,.026*g));palm=smin(palm,smin(cone(P,q0,q1,.0125*g,.0100*g),cone(P,q1,q1+dr*.030+np.array((0,0,.006)),.0100*g,.0078*g),.005),.012)
        d=smin(d,smin(arm,palm,.016),.040)
        hp,k,f,t=(J[q+n] for q in('thigh','shin','foot','footEnd'))
        leg=cone(P,hp,k,*K['th'])
        leg=smin(leg,ell(P,(s*.1,.75,.02),K['q']),.05)
        leg=smin(leg,cone(P,k,f,*K['sh']),.03)
        leg=smin(leg,ell(P,(s*.108,.37,-.022),K['calf']),.035)      # calf
        ft=smin(cone(P,(f[0],.045,-.05),(t[0],.03,.12),.034,.028),cone(P,(f[0],.075,-.02),(t[0],.035,.09),.033,.026),.03)
        for i in range(5): ft=smin(ft,cone(P,(t[0]+s*(i-2)*.014,.022,.115),(t[0]+s*(i-2)*.0165,.017,.165-.006*i),.0115,.0085),.008)
        ft=smax(ft,-(P[...,1]-.004),.008)
        d=smin(d,smin(leg,ft,.03),.03)
    return d
def head(P):
    d=ell(P,(0,1.665,-.012),(.074,.096,.092))
    if MALE:
        d=smin(d,ell(P,(0,1.612,.020),(.066,.070,.063)),.030)
        for s in(1,-1): d=smin(d,ell(P,(s*.040,1.585,.020),(.022,.022,.034)),.028)   # jaw
        d=smin(d,ell(P,(0,1.564,.052),(.027,.018,.022)),.024);d=smin(d,ell(P,(0,1.6815,.070),(.040,.007,.013)),.016)   # chin, brow
    else: d=smin(d,ell(P,(0,1.615,.022),(.060,.066,.061)),.032)                 # face
    d=smin(d,ell(P,(0,1.567,.050),(.022,.017,.021)),.032)                # chin
    d=smin(d,cone(P,(0,1.46,-.02),(0,1.6,-.005),pick(.046,.0585),pick(.044,.055)),.02)
    for s in(1,-1):
        d=smin(d,ell(P,(s*.037,1.625,.053),(.022,.019,.021)),.024)           # cheekbones
        d=smax(d,-ell(P,(s*.029,1.657,.092),(.018,.0115,.016)),.012)     # sockets
        d=smin(d,ell(P,(s*.076,1.645,-.008),(.009,.026,.016)),.008)      # ears
    d=smin(d,cone(P,(0,1.664,.074),(0,1.627,pick(.0935,.0965)),pick(.0055,.0070),pick(.0085,.0102)),.013)      # nose
    for s in(1,-1): d=smin(d,ell(P,(s*.0078,1.6245,.086),(.0056,.005,.008)),.007)
    Q=P.copy();Q[...,1]-=8*np.minimum(np.abs(P[...,0]),.028)**2          # lips, corners turned up
    d=smin(d,ell(Q,(0,1.5995,.0775),(.0225,pick(.0046,.0034),pick(.0105,.0085))),.006)
    d=smin(d,ell(Q,(0,1.5905,.0765),(.0185,pick(.0056,.0044),pick(.0105,.0090))),.006)
    for s in(1,-1):
        c=np.array((s*.029,1.656,.0705));q=P-c;lid=np.linalg.norm(q,axis=-1)-.0148
        gap=np.maximum(np.abs(q[...,1]+.0004+q[...,0]*s*-.08)-.0056*np.sqrt(np.clip(1-(q[...,0]/.0145)**2,0,1)),-q[...,2])
        inner=np.linalg.norm(q,axis=-1)-.0126
        d=smin(d,lid,.005);d=np.maximum(d,-np.maximum(gap,-.02-0*gap));d=np.maximum(d,-inner)
    return smax(d,-(P[...,1]-1.47),.01)
def strands(P,amp,f=150):
    return amp*np.sin(np.arctan2(P[...,0],P[...,2]+.1)*f*.42+np.sin(P[...,1]*28)*1.2)
def hair(P):
    if MALE:                                              # short, thick and swept over by salt water
        cap=ell(P,(0,1.678,-.016),(.0815,.0965,.1005));cap=smin(cap,ell(P,(.006,1.738,.004),(.066,.044,.082)),.03);cap=smin(cap,ell(P,(.016,1.752,.052),(.050,.022,.034)),.02)
        clump=np.sin(P[...,0]*95+P[...,2]*60+2*np.sin(P[...,2]*45))*np.sin(P[...,2]*70-P[...,0]*35+1.5*np.sin(P[...,0]*60))
        cap=cap-.0042*clump*np.clip((P[...,1]-1.66)/.06,0,1)+strands(P,.0006)
        cap=smax(cap,(P[...,2]-.052)*.75-(P[...,1]-1.7075)*.95,.016)
        return smax(cap,1.612-P[...,1]+np.maximum(0,P[...,2]+.03)*.9,.012)
    cap=ell(P,(0,1.674,-.018),(.0805,.0955,.0985))
    cut=(P[...,2]-.044)*.75-(P[...,1]-1.7045)*.95                          # hairline
    cap=smax(cap,cut,.022); cap=smax(cap,1.60-P[...,1]+np.maximum(0,P[...,2])*.7,.02)
    cap=cap+strands(P,.0007)
    h=[J[k] for k in('hair1','hair2','hair3','hairEnd')]
    tail=smin(cone(P,h[0],h[1],.028,.038),cone(P,h[1],h[2],.038,.034),.02);tail=smin(tail,cone(P,h[2],h[3],.034,.008),.02)
    tail=tail+.0035*np.sin(P[...,0]*230+np.sin(P[...,1]*30)*2)
    return smin(cap,tail,.018)

BONES=[('pelvis','spine',None),('spine','chest','pelvis'),('chest','neck','spine'),('neck','head','chest'),('head','headEnd','neck'),
 ('hair1','hair2','head'),('hair2','hair3','hair1'),('hair3','hairEnd','hair2')]
for n in'LR': BONES+=[('arm'+n,'fore'+n,'chest'),('fore'+n,'hand'+n,'arm'+n),('hand'+n,'handEnd'+n,'fore'+n),('grip'+n,'gripEnd'+n,'hand'+n),
 ('thigh'+n,'shin'+n,'pelvis'),('shin'+n,'foot'+n,'thigh'+n),('foot'+n,'footEnd'+n,'shin'+n)]
RAD=dict(pelvis=.14,spine=.11,chest=.13,neck=.045,head=.08,arm=.045,fore=.035,hand=.03,grip=.012,thigh=.08,shin=.045,foot=.035,hair1=.03,hair2=.035,hair3=.03)

arm=bpy.data.armatures.new('Rig');rig=bpy.data.objects.new('Rig',arm);bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
for n,e,p in BONES:
    b=arm.edit_bones.new(n);b.head=B(J[n]);b.tail=B(J[e]);b.parent=arm.edit_bones[p] if p else None
bpy.ops.object.mode_set(mode='OBJECT')

def material(n,rough,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough
    if 'rgb' in k:b.inputs['Base Color'].default_value=(*k['rgb'],1)
    return m
def add(name,v,f,bones,color,mat,ratio):
    me=bpy.data.meshes.new(name);me.from_pydata([B(p) for p in v],[],f[:,::-1].tolist());me.materials.append(mat)
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
    m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier='d')
    me=o.data;me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    c=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',c);c=c.reshape(-1,3);V=np.stack([c[:,0],c[:,2],-c[:,1]],1)
    D=[]
    for n in bones:
        key=n if n in RAD else n[:-1];e=next(q[1] for q in BONES if q[0]==n)
        D.append(np.maximum(cone(V,J[n],J[e],RAD[key],RAD[key]),0)+dict(arm=.052,chest=.040,fore=.030).get(key,.012))
        if key in('arm','fore','hand','grip','thigh','shin','foot'): D[-1]=D[-1]+np.maximum(0,(-1 if n[-1]=='L' else 1)*V[:,0])*3
    W=np.array(D).T**-3.
    idx=np.argsort(-W,1)[:,:4];M=np.zeros_like(W);np.put_along_axis(M,idx,np.take_along_axis(W,idx,1),1);M/=M.sum(1,keepdims=True)
    for i,n in enumerate(bones):
        g=o.vertex_groups.new(name=n)
        for vi in np.nonzero(M[:,i]>.01)[0]: g.add([int(vi)],float(M[vi,i]),'REPLACE')
    if color:
        ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.c_[color(V),np.ones(len(V))].ravel());me.color_attributes.active_color=ca
    o.parent=rig;a=o.modifiers.new('a','ARMATURE');a.object=rig;o.select_set(False)
    print(name,len(me.vertices),'verts');return o
SKIN=np.array((.47,.215,.12))
def mixc(a,b,t): return a+(b-a)*np.clip(t,0,1)[:,None]
def bodycol(V):
    x,y,z=np.abs(V[:,0]),V[:,1],V[:,2]
    c=np.tile(SKIN,(len(V),1))
    suit=np.array((.012,.02,.032));teal=np.array((.0,.2,.22));coral=np.array((.85,.13,.05))
    e=.004;legs=(y>.70)&(x<.24);inarm=(x>.2)&(y<1.4)
    along=(np.stack([x,y],1)-np.array((.165,1.425)))@np.array((.633,-.774))      # distance down the sleeve
    isarm=(x-.12)*.774+(y-1.3)*.633>.055
    on=np.where(isarm&(x>.17),(.475-along)/e,np.minimum((y-.70)/e,(1.50-y)/e))
    s=np.tile(suit,(len(V),1))
    side=np.where(isarm&(x>.17),0,(x-np.interp(y,[.7,.95,1.12,1.3,1.5],[.135,.125,.088,.115,.2]))/.004)
    s=mixc(s,np.tile(teal,(len(V),1)),side)
    band=1-np.abs(y-1.375-.12*x)/.011;s=mixc(s,np.tile(coral,(len(V),1)),np.where(isarm&(x>.2),0,band*3))
    cuff=1-np.abs(along-.455)/.012;s=mixc(s,np.tile(coral,(len(V),1)),np.where(isarm&(x>.3),cuff*3,0))
    hem=1-np.abs(y-.712)/.01;s=mixc(s,np.tile(coral,(len(V),1)),np.where(x<.24,hem*3,0))
    return mixc(c,s,on)
def headcol(V):
    x,y,z=np.abs(V[:,0]),V[:,1],V[:,2];c=np.tile(SKIN,(len(V),1))
    c=mixc(c,np.tile((.6,.2,.13),(len(V),1)),.38*np.exp(-((x-.040)**2+(y-1.624)**2)/.0005)*(z>.02))
    ly=y-8*np.minimum(x,.028)**2;lip=np.exp(-((x/.0235)**2+((ly-1.595)/.0088)**2)**2)*(z>.06);c=mixc(c,np.tile((.50,.145,.10),(len(V),1)),lip*.8);c=mixc(c,np.tile((.2,.05,.035),(len(V),1)),np.exp(-((x/.022)**4+((ly-1.5952)/.0011)**2))*(z>.06)*.8)
    brow=np.exp(-(((x-.031)/.017)**2+((y-1.6795+.12*np.abs(x-.036))/.0036)**2)**2)*(z>.04);return mixc(c,np.tile((.16,.075,.03),(len(V),1)),brow*.95)
main=[b[0] for b in BONES if not b[0].startswith('hair') and b[0]!='head']
v,f=surface(body,(-.74,-.02,-.2),(.74,1.62,.24),.0052);add('Body',v,f,main,None,material('body',.5),.20)
v,f=surface(head,(-.1,1.44,-.13),(.1,1.8,.13),.0021);add('Head',v,f,['neck','head'],headcol,material('head',.5),.24)
v,f=surface(hair,(-.12,1.27,-.25),(.12,1.83,.12),.0045);add('Hair',v,f,['head','hair1','hair2','hair3'],None,material('hair',.42,rgb=(.42,.2,.06)),.5)
def ball(c,r,n):
    g=np.linspace(-1.2,1.2,34);P=np.stack(np.meshgrid(g,g,g,indexing='ij'),-1)
    v,f,_,_=marching_cubes(1-np.linalg.norm(P,axis=-1),0,spacing=(g[1]-g[0],)*3);v-=1.2;return v*r+np.array(c)
eyes=[]
for s in(1,-1):
    g=np.arange(-.016,.016,.0011);P=np.stack(np.meshgrid(g,g,g,indexing='ij'),-1)
    v,f,_,_=marching_cubes((np.linalg.norm(P,axis=-1)-.0125).astype(np.float32),0,spacing=(.0011,)*3);v=v-.016+np.array((s*.029,1.656,.0705));eyes.append((v,f,s))
v=np.r_[eyes[0][0],eyes[1][0]];f=np.r_[eyes[0][1],eyes[1][1]+len(eyes[0][0])]
def eyecol(V):
    r=np.hypot(np.abs(V[:,0])-.0285,V[:,1]-1.656);c=np.tile((.72,.68,.64),(len(V),1))
    c=mixc(c,np.tile((.05,.16,.13),(len(V),1)),(.0062-r)/.0006);return mixc(c,np.tile((.004,.004,.004),(len(V),1)),(.0031-r)/.0005)
add('Eyes',v,f,['head'],eyecol,material('eyes',.08),.6)

# boards: thin rails, rocker, painted deck. The second is a longboard: round nose, wood stringer, pinlines, one big fin
def make_board(name,L,W,long):
    N,M=190,64;vs=[];cols=[];fs=[]
    for i in range(N+1):
        t=i/N;x=-L/2+L*t+(.12 if long else 0)
        w=max(.004,W*((math.sin(math.pi*min(1,(.16+.76*t)))**.42*min(1,(1-t)/.10)**.5*min(1,(t+.02)/.07)**.5) if long else math.sin(math.pi*min(1,(.13+.87*t)))**.62))
        rock=(.13*max(0,(t-.6)/.4)**2.4+.03*max(0,(.2-t)/.2)**2) if long else .15*max(0,(t-.5)/.5)**2.3+.035*max(0,(.25-t)/.25)**2
        th=.03*min(1,(math.sin(math.pi*(.04+.92*t)))**.45)
        for j in range(M):
            a=2*math.pi*j/M;ca,sa=math.cos(a),math.sin(a);z=w*math.copysign(abs(ca)**.8,ca);y=rock+th*math.copysign(abs(sa)**1.3,sa)
            vs.append(B((x,y,z)));q=z/max(w,.01);c=(.83,.8,.72)
            if long:
                c=(.80,.60,.30) if abs(q)<.86 else (.86,.80,.66)
                if .82<abs(q)<.88:c=(.45,.05,.03)
                if abs(z)<.016:c=(.20,.075,.03)
                if .020<abs(z)<.026:c=(.86,.80,.66)
                if .80<t<.90 and abs(q)<.82:c=(.45,.05,.03)
                if .76<t<.785 and abs(q)<.82:c=(.86,.80,.66)
                if sa<0:c=(.86,.80,.66)
            else:
                if abs(z)<.0045:c=(.2,.09,.04)
                d=t-.62-.10*abs(q)
                if 0<d<.05:c=(.85,.13,.05)
                elif .06<d<.2:c=(.0,.27,.29)
                elif .21<d<.225:c=(.85,.13,.05)
                if t<.2 and t>.04 and sa>0 and abs(q)<.75:c=(.02,.022,.025)
            cols.append((*c,1))
    for i in range(N):
        for j in range(M):
            a=i*M+j;b=i*M+(j+1)%M;fs.append((a,b,b+M,a+M))
    fs+=[tuple(reversed(range(M))),tuple(range(N*M,(N+1)*M))]
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.materials.append(material('board'+name,.18));me.polygons.foreach_set('use_smooth',[True]*len(fs))
    ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.array(cols).ravel());me.color_attributes.active_color=ca
    bm=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(bm)
    q=bmesh.new();q.from_mesh(me);bmesh.ops.recalc_face_normals(q,faces=q.faces);q.to_mesh(me);q.free()
    fv=[];ff=[]
    for x0,z0,s in(((-1.02,0,1.75),) if long else ((-.93,0,1),(-.80,.15,.95),(-.80,-.15,.95))):
        o=len(fv);K=10
        for side in(-1,1):
            for i in range(K+1):
                h=i/K;le=x0+.13*s-.15*s*h**1.4;te=x0-.03*s*math.sin(h*3.1)-.06*s*h
                if h==1:le=te+.004
                for x in(le,te):fv.append(B((x,-.0-.125*s*h,z0+side*.004*(1-h*.8))))
        for sd in(0,1):
            for i in range(K):
                a=o+sd*2*(K+1)+i*2;ff.append((a,a+1,a+3,a+2) if sd else (a,a+2,a+3,a+1))
    me=bpy.data.meshes.new('Fins'+name);me.from_pydata(fv,[],ff);me.materials.append(material('fins'+name,.25,rgb=(.30,.03,.02) if long else (.75,.1,.04)));fo=bpy.data.objects.new('Fins'+name,me);bpy.context.collection.objects.link(fo);fo.parent=bm
import bmesh
if not MALE: make_board('Board',2.05,.262,False);make_board('Longboard',2.75,.285,True)
OUT=pick('surf','surfer_m')
bpy.ops.export_scene.gltf(filepath=OUT+'.glb',export_format='GLB',export_vertex_color='ACTIVE',export_animations=False,export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT+'.blend')
