import bpy,numpy as np,sys,math,time
from skimage.measure import marching_cubes
from scipy.ndimage import gaussian_filter
B=sys.argv[1];OUT=sys.argv[2];RX=int(sys.argv[3]);SPP=int(sys.argv[4]);DENS=float(sys.argv[5]);T0=time.time()
rng=np.random.default_rng(3)
nrm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
A=lambda *a:np.array(a,float)
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k)
def ell(p,c,r,R=None):
    q=p-c
    if R is not None:q=q@R
    r=A(*r);k0=np.linalg.norm(q/r,axis=-1);k1=np.linalg.norm(q/(r*r),axis=-1);return k0*(k0-1)/(k1+1e-9)
def cone(p,a,b,ra,rb):
    a,b=A(*a),A(*b);ab=b-a;t=np.clip(((p-a)@ab)/(ab@ab),0,1);return np.linalg.norm(p-a-t[...,None]*ab,axis=-1)-(ra+(rb-ra)*t)
def basis(n,up=(0,0,1)):n=nrm(A(*n));x=nrm(np.cross(up,n));z=np.cross(n,x);return np.stack([x,z,n],1)
BR=B=='brahman'
EY=[A(s*.258,-.175,.180) for s in(-1,1)];EN=[nrm(A(s*.80,-.60,.12)) for s in(-1,1)]
def body(p):
    d=ell(p,A(0,.85,-.62),(.60,.78,.80))
    d=smin(d,ell(p,A(0,1.75,-.62),(.74,1.0,.80)),.35)
    d=smin(d,cone(p,(0,.16,.06),(0,.95,-.32),.30,.56),.22)
    d=smin(d,ell(p,A(0,.55,-1.15),(.42,.45,.85)),.25);d=smin(d,ell(p,A(0,1.2,-1.5),(.72,.8,.9)),.3)
    if BR:d=smin(d,ell(p,A(0,1.05,.42),(.33,.42,.42)),.18);d=smin(d,ell(p,A(0,.12,-.72),(.085,.40,.55)),.14)
    return d
def head(p):
    ax=np.abs(p[...,0]);q=np.stack([ax,p[...,1],p[...,2]],-1)
    L=1.12 if BR else 1
    d=ell(p,A(0,.02,.30),(.265,.25,.235))
    d=smin(d,cone(p*A(.92,1,1),(0,-.06,.24),(0,-.50*L,-.30),.235,.158),.10)
    d=smin(d,cone(q,(.115,.06,.02),(.06,-.40*L,-.35),.165,.10),.09)
    d=smin(d,ell(q,A(.215,-.10,.265),(.085,.11,.06)),.07)            # brow
    d=smin(d,ell(p,A(0,-.575*L,-.375),(.205,.165,.150)),.09)          # muzzle
    d=smin(d,ell(q,A(.105,-.655*L,-.355),(.095,.085,.085)),.05)       # nostril wings
    d=smin(d,ell(p,A(0,-.535*L,-.515),(.135,.135,.075)),.045)         # chin
    d=smin(d,ell(p,A(0,.03,.50),(.11,.10,.07)),.09)                   # poll
    # nostrils
    R=basis((.45,-1,.05));n=ell(q,A(.112,-.748*L,-.345),(.055,.034,.05),R);d=smax(d,-n,.022)
    d=smax(d,-ell(q,A(.150,-.722*L,-.318),(.03,.014,.045),R),.018)
    # lip line
    m=np.maximum(np.abs(p[...,2]+.462+.10*ax-.25*ax*ax*4*.2)-.008,-(-.30*L-p[...,1]));d=smax(d,-np.maximum(m,-(d+.03)),.016)
    d=smax(d,-(np.maximum(np.maximum(ax-.006,np.abs(p[...,2]+.42)-.05),-(d+.012))),.012)
    # lids
    for i,e in enumerate(EY):
        d=smin(d,np.linalg.norm(p-e,axis=-1)-.098,.045);R=basis(EN[i]);d=smax(d,-ell(p,e+EN[i]*.088,(.080,.043,.086),R),.012)
    return d
def full(p):return smin(head(p),body(p),.13)
def ear(p,s):
    if BR:c=A(s*.40,.06,-.05);ax=nrm(A(s*.42,-.06,-1));L,W=.40,.135;f=nrm(A(s*.55,-1,.2))
    else:c=A(s*.485,.08,.275);ax=nrm(A(s*1,.10,-.10 if B!='highland' else -.28));L,W=.26,.125;f=nrm(A(s*.1,-1,-.12))
    f=nrm(f-ax*(f@ax));w=np.cross(ax,f);R=np.stack([ax,w,f],1)
    d=ell(p,c,(L,W,.075),R);d=smax(d,-ell(p,c+f*.062+ax*.02,(L*.86,W*.80,.082),R),.02)
    return smin(d,cone(p,(s*.20,.05,.27),c-ax*L*.62,.075,.055),.05),c,ax,w,f,L,W
def grid(fn,lo,hi,h):
    ax=[np.arange(lo[i],hi[i]+h,h) for i in range(3)];out=np.empty([len(a) for a in ax],np.float32)
    Y,Z=np.meshgrid(ax[1],ax[2],indexing='ij')
    for i,x in enumerate(ax[0]):out[i]=fn(np.stack([np.full_like(Y,x),Y,Z],-1))
    v,f,n,_=marching_cubes(out,0,spacing=(h,)*3);return v+A(*lo),f[:,::-1]
def grad(fn,p,e=.004):return nrm(np.stack([fn(p+A(*(np.eye(3)[i]*e)))-fn(p-A(*(np.eye(3)[i]*e))) for i in range(3)],-1))
# ---- pattern
G=gaussian_filter(np.random.default_rng(11).standard_normal((64,64,64)),2.2,mode='wrap');G/=G.std();G2=gaussian_filter(np.random.default_rng(5).standard_normal((64,64,64)),1.0,mode='wrap');G2/=G2.std()
from scipy.ndimage import map_coordinates
noi=lambda p,s,g=G:map_coordinates(g,((p*s)%64).T,order=1,mode='wrap')
C=dict(k=A(.009,.006,.006),red=A(.36,.085,.026),org=A(.46,.115,.026),w=A(.93,.88,.80),fawn=A(.50,.27,.13),dk=A(.055,.035,.028),grey=A(.50,.475,.46),dg=A(.10,.095,.10),pink=A(.55,.27,.22),spot=A(.42,.115,.032))
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t:a*(1-t[:,None])+b*t[:,None]
def color(p):
    n=noi(p,14);x,y,z=p.T;ax=np.abs(x);one=np.ones((len(p),1))
    eye=np.min([np.linalg.norm(p-e,axis=1) for e in EY],0);mz=np.linalg.norm((p-A(0,-.60*(1.12 if BR else 1),-.40))/A(1.1,1,1),axis=1)
    if B=='angus':return C['k']*one
    if B=='highland':return mix(C['org']*one,C['red']*one,np.clip(.35+.3*n,0,1))
    if B=='hereford':
        t=sst(.0,.05,.27-y+.03*n)*sst(0,.05,.60-ax);t=np.maximum(t,sst(0,.08,-.62-z+.08*n)*sst(0,.05,.34-ax+.05*n)*(y<.7));t=np.where((ax>.31)&(z>.1),0,t);return mix(C['red']*one,C['w']*one,t)
    if B=='holstein':
        bl=sst(0,.025,.045+.02*n+.13*sst(.12,-.25,z)+.05*sst(.3,.5,z)-ax)*(y<.25);b=(noi(p+3.1,8)>.05)*(y>.33);return mix(C['k']*one,C['w']*one,np.clip(bl+b+(mz<.27),0,1))
    if B=='jersey':
        c=mix(C['fawn']*one,C['fawn']*.45*one,np.clip(sst(.5,.1,y)*.55+.15*n,0,1));c=mix(c,C['fawn']*1.35*one,sst(.17,.10,eye));return mix(c,C['w']*one,sst(.33,.27,mz))
    if B=='longhorn':
        t=((noi(p,17)>.75)|(noi(p+5,34,G2)>1.75)).astype(float);t=np.maximum(t,(eye<.125)*1.);t=np.maximum(t,((ax>.34)&(z>.1)&(y<.3))*1.);t=np.maximum(t,(noi(p+9,8)>.35)*(y>.45)*1.);return mix(C['w']*one,C['spot']*one,t)
    if B=='belted':return mix(C['k']*one,C['w']*one,sst(0,.03,y-1.02+.02*n))
    if BR:c=mix(C['grey']*one,C['dg']*2.2*one,np.clip(sst(.35,1.2,y)*.5+.12*n,0,1));c=mix(c,C['dg']*one,sst(.15,.08,eye)*.9);return mix(c,C['dg']*1.3*one,sst(.36,.2,mz))
NC={'hereford':C['pink'],'highland':A(.42,.20,.15),'holstein':A(.16,.09,.085),'longhorn':C['pink']*.9}.get(B,A(.028,.024,.026))
def nose(p):
    L=1.12 if BR else 1;ax=np.abs(p[:,0]);return np.maximum(sst(.012,-.012,ell(p,A(0,-.72*L,-.372),(.182,.135,.118))),sst(.03,.0,np.abs(p[:,2]+.462+.10*ax))*(p[:,1]<-.44*L))
# ---- scene
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def link(o):S.collection.objects.link(o);return o
def mat(name,rough,attr=None,col=None,spec=.5,coat=0,bump=0,sss=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;b.inputs['Coat Weight'].default_value=coat
    if attr:a=t.nodes.new('ShaderNodeAttribute');a.attribute_name=attr;t.links.new(a.outputs['Color'],b.inputs['Base Color'])
    if col is not None:b.inputs['Base Color'].default_value=(*col,1)
    if bump:
        v=t.nodes.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=55;u=t.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=bump;u.inputs['Distance'].default_value=.01;c=t.nodes.new('ShaderNodeTexCoord');t.links.new(c.outputs['Object'],v.inputs['Vector']);t.links.new(v.outputs['Distance'],u.inputs['Height']);t.links.new(u.outputs['Normal'],b.inputs['Normal'])
    return m
def mesh(name,v,f,m,col=None):
    me=bpy.data.meshes.new(name);me.from_pydata(v.tolist(),[],f.tolist());me.polygons.foreach_set('use_smooth',[True]*len(f))
    if col is not None:a=me.color_attributes.new('col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype(np.float32).ravel())
    me.materials.append(m);return link(bpy.data.objects.new(name,me))
skin=mat('skin',.55,'col',spec=.3);wet=mat('nose',.32,'col',spec=.6,bump=.35)
hv,hf=grid(full,(-1.0,-.95,-1.75),(1.0,2.2,.95),.014 if RX>300 else .02)
def nearlo(v):return v
hn=nose(hv);hc=mix(color(hv)*(.45-.35*sst(.125,.10,np.min([np.linalg.norm(hv-e,axis=1) for e in EY],0)))[:,None],NC[None]*np.ones((len(hv),1)),hn)
fn=hn[hf].mean(1)>.5;mesh('head',hv,hf[~fn],skin,hc);
used=hf[fn];mesh('nose',hv,used,wet,hc)
# ---- grooming: strands walk along the coat, pushed out of the body
def sample(v,f,n,wt):
    a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ar=np.linalg.norm(a,axis=1)*wt;i=rng.choice(len(f),n,p=ar/ar.sum());r=np.sqrt(rng.random(n));u=rng.random(n);w=np.c_[1-r,r*(1-u),r*u];return (v[f[i]]*w[...,None]).sum(1)
def groom(roots,fn,length,flow,lift,grav,steps,wav=0,clump=None,sd=0):
    n=grad(fn,roots);P=[roots-n*.004];p=roots.copy();d0=nrm(flow-n*(flow*n).sum(1,keepdims=True));jit=rng.standard_normal((len(roots),3))*sd
    ph=rng.random(len(roots))*6.28;st=length/steps;side=nrm(np.cross(n,d0))
    for k in range(steps):
        t=(k+1)/steps;d=nrm(d0*(1-lift)+n*lift*(1-t*.8)+jit+A(0,0,-1)*grav*t);p=p+d*st[:,None]+side*(np.cos(ph+t*7)*wav*st)[:,None]
        s=fn(p);bad=s<.004
        if bad.any():p[bad]+=grad(fn,p[bad])*(.004-s[bad])[:,None]
        P.append(p.copy())
    return np.stack(P,1)
def hair(name,P,col,r0,m):
    n,k,_=P.shape;c=bpy.data.hair_curves.new(name);c.add_curves([k]*n);c.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel())
    r=(np.asarray(r0)*np.ones(n))[:,None]*np.linspace(1,.18,k)[None]
    (c.attributes.get('radius') or c.attributes.new('radius','FLOAT','POINT')).data.foreach_set('value',r.astype(np.float32).ravel())
    a=c.attributes.new('col','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.c_[col,np.ones(n)].astype(np.float32).ravel());c.materials.append(m);return link(bpy.data.objects.new(name,c))
def hairmat():
    m=bpy.data.materials.new('fur');m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');h=t.nodes.new('ShaderNodeBsdfHairPrincipled');h.parametrization='COLOR';h.inputs['Roughness'].default_value=.38;h.inputs['Radial Roughness'].default_value=.5;h.inputs['Coat'].default_value=.0;a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='col';t.links.new(a.outputs['Color'],h.inputs['Color']);t.links.new(h.outputs[0],o.inputs[0]);return m
fur=hairmat()
long=B=='highland';shag=B in('belted','highland');
cen=hv[hf].mean(1);wt=np.where(cen[:,1]<.35,2.6,.8)*(cen[:,1]<1.9)*(1-hn[hf].mean(1)).clip(0,1)
fe=np.min([np.linalg.norm(cen-e,axis=1) for e in EY],0);wt=wt*(fe>.092)
N=int(230000*DENS);R0=sample(hv,hf,N,wt);x,y,z=R0.T
face=sst(.35,.05,y);hl=.030*face+.055*(1-face);hl*=.75+.5*rng.random(N)
hl=hl*(1-.55*sst(-.2,-.45,z)*(y<-.2))
if B=='angus':hl*=1.15
if B=='belted':hl=hl*1.9
if long:hl=.055*face+.30*(1-face);hl*=.7+.6*rng.random(N);hl=np.where((z<-.15)&(y<-.2),hl*.6,hl)
flow=np.where((y<.3)[:,None],A(0,-.55,-.8),A(0,.15,-1))+np.c_[np.sign(x)*.35*np.minimum(np.abs(x)/.2,1),0*x,0*x]
top=(z>.36)&(y<.25);flow[top]+=A(0,-.4,.3)
P=groom(R0,full,hl,flow,.34 if not long else .22,.0 if not long else .6,6 if not long else 9,wav=.0 if not shag else .55,sd=.10 if not shag else .2)
var=(1+.28*rng.standard_normal(N)).clip(.45,1.7)[:,None]
hair('coat',P,(color(R0)*var).clip(0,.95),(.0024 if not long else .0030)/max(DENS,.3)**.4,fur)
# poll tuft
def tuft(n,c,r,L,flw,lift,grav,wav,sd,steps=10,rad=.003,shade=1.0):
    w=np.exp(-((cen-A(*c))/A(*r))**2).prod(1);w[w<.05]=0;q=sample(hv,hf,n,w);l=L*(.55+.6*rng.random(n));f=np.tile(A(*flw),(n,1));f[:,0]+=np.sign(q[:,0])*.45*np.minimum(np.abs(q[:,0])/.12,1.2)+rng.standard_normal(n)*.12
    # clump: strands lean toward a nearby guide
    g=q[rng.integers(0,n,max(8,n//70))];from scipy.spatial import cKDTree;gi=cKDTree(g).query(q)[1];P=groom(q,full,l,f,lift,grav,steps,wav=wav,sd=sd);Gd=groom(g,full,np.full(len(g),L),np.tile(A(*flw),(len(g),1))+np.c_[np.sign(g[:,0])*.45*np.minimum(np.abs(g[:,0])/.12,1.2),0*g[:,0],0*g[:,0]],lift,grav,steps,wav=wav*1.4,sd=sd*1.6)
    t=(np.linspace(0,1,steps+1)**1.3*.72)[None,:,None];P=P*(1-t)+Gd[gi]*t;s=full(P.reshape(-1,3));pp=P.reshape(-1,3);b=s<.004;pp[b]+=grad(full,pp[b])*(.004-s[b])[:,None];P=pp.reshape(P.shape)
    hair('tuft',P,(color(q)*shade*(1+.3*rng.standard_normal(n)).clip(.45,1.8)[:,None]).clip(0,.95),rad,fur)
d=max(DENS,.35)
if long:
    tuft(int(26000*d),(0,.0,.50),(.20,.17,.13),.62,(0,-1,-.15),.30,1.3,.75,.10,16,.0032,1.12);tuft(int(9000*d),(0,-.06,.44),(.24,.12,.13),.46,(0,-1,-.5),.25,1.2,.9,.14,14,.0032,1.3)
elif B=='belted':tuft(int(16000*d),(0,.02,.50),(.15,.13,.10),.20,(0,-1,.1),.5,.7,.9,.22,10)
elif B in('hereford','angus'):tuft(int(14000*d),(0,.02,.50),(.13,.12,.09),.15 if B=='hereford' else .12,(0,-1,.15),.5,.5,.9,.2)
else:tuft(int(9000*d),(0,.02,.50),(.10,.10,.07),.10,(0,-1,.0),.45,.5,.5,.14)
# ears
for s in(-1,1):
    fnE=lambda p:ear(p,s)[0];_,c,ax,w,f,L,W=ear(np.zeros((1,3)),s);lo=np.minimum(c-.46,A(s*.2,0,.2)-.1);hi=np.maximum(c+.46,A(s*.2,0,.3)+.1)
    ev,ef=grid(fnE,lo,hi,.010);en=grad(fnE,ev);inn=((en@f)>.35)&(np.linalg.norm((ev-c)@np.stack([ax/L,w/W],1),axis=1)<.86);base=color(ev)
    ink=C['pink']*.55 if B in('hereford','longhorn','highland') else A(.10,.06,.055) if B!='jersey' else A(.25,.13,.09)
    mesh('ear',ev,ef,skin,np.where(inn[:,None],ink,base*.5))
    ec=ev[ef].mean(1);ei=inn[ef].mean(1)>.5;n=int(26000*d);q=sample(ev,ef,n,np.where(ei,.10,1.));fl=np.tile(ax+A(0,0,-.25),(n,1));l=(.05 if not long else .20)*(.6+.8*rng.random(n));P=groom(q,fnE,l,fl,.25,.15 if not long else 1.2,8,wav=.2 if not long else .7,sd=.12);hair('earfur',P,(color(q)*(1+.28*rng.standard_normal(n)).clip(.45,1.7)[:,None]).clip(0,.95),.0026,fur)
    # long pale hairs from the ear edges
    rim=np.abs(np.linalg.norm((ec-c)@np.stack([ax/L,w/W],1),axis=1)-.86)<.10;n=int(5000*d);q=sample(ev,ef,n,(rim&((en[ef].mean(1)@f)>-.1))*1.+1e-9);fl=np.tile(ax*.9+f*.5,(n,1))-w*0;q0=(q-c)@w;fl-=np.outer(np.sign(q0),w)*.9;P=groom(q,fnE,(.09 if not long else .22)*(.5+.8*rng.random(n)),fl,.45,.25 if not long else 1.3,8,wav=.3,sd=.2)
    pale={'angus':C['k']*3,'belted':C['k']*3,'holstein':C['k']*4,'brahman':C['grey']*1.1,'jersey':C['w']*.8,'highland':C['org']*1.2}.get(B,C['w']);hair('earlong',P,(pale*(1+.25*rng.standard_normal(n)).clip(.5,1.6)[:,None]).clip(0,.95),.0024,fur)
    if s==1: # tag
        o=c+ax*(L*.22 if not BR else L*.35)+f*.03-w*0;ctr=o+A(0,-.075,-.12);bpy.ops.mesh.primitive_cube_add(size=1,location=ctr);t=bpy.context.object;t.scale=(.125,.018,.165);t.rotation_euler=(.10,.07,-.06);bv=t.modifiers.new('b','BEVEL');bv.width=.03;bv.segments=5;t.data.materials.append(mat('tag',.35,col=(.235,.47,.76)));bpy.ops.object.shade_smooth()
        bpy.ops.mesh.primitive_cylinder_add(radius=.021,depth=.03,location=ctr+A(-.004,-.018,.055),rotation=(1.57,0,0));bpy.context.object.data.materials.append(mat('stud',.3,col=(.9,.88,.82)))
# eyes
eb=mat('eye',.04,col=(.012,.006,.004),spec=.8,coat=1)
for i,e in enumerate(EY):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.081,location=e+EN[i]*.006,segments=48,ring_count=24);bpy.ops.object.shade_smooth();bpy.context.object.data.materials.append(eb)
    R=basis(EN[i]);n=170;a=np.linspace(.12,.88,n)*math.pi+rng.standard_normal(n)*.02;rt=e+EN[i]*.072+(R[:,0][None]*np.cos(a)[:,None]*.079+R[:,1][None]*np.sin(a)[:,None]*.043);out=nrm(EN[i]*1.0+R[:,1]*.25+R[:,0][None]*np.cos(a)[:,None]*.5);l=.06*(.7+.5*rng.random(n));t=np.linspace(0,1,7)[None,:,None];Pp=rt[:,None]+out[:,None]*l[:,None,None]*t+A(0,0,1)*(t**2)*.014-A(0,0,1)*t*.010
    lc=C['w']*.8 if B in('hereford','longhorn') else C['k'] if B!='highland' else C['org']*.7;hair('lash',Pp,np.tile(lc,(n,1)),.0022,fur)
# horns
def horn(pts,r,m):
    for s in(-1,1):
        P=np.array(pts,float);P[:,0]*=s;k=140;t=np.linspace(0,1,k);u=np.linspace(0,1,len(P));from scipy.interpolate import CubicSpline;Q=CubicSpline(u,P)(t);T=nrm(np.gradient(Q,axis=0));N0=nrm(np.cross(T,A(0,1,.01)));B0=np.cross(T,N0);an=np.linspace(0,2*np.pi,28,endpoint=False);rr=r*(1-t**1.7)**.75*(1+.018*np.sin(t*95)*(t<.45))+.002
        v=(Q[:,None]+rr[:,None,None]*(N0[:,None]*np.cos(an)[None,:,None]+B0[:,None]*np.sin(an)[None,:,None])).reshape(-1,3);f=np.array([(i*28+j,i*28+(j+1)%28,(i+1)*28+(j+1)%28,(i+1)*28+j) for i in range(k-1) for j in range(28)]);tt=np.repeat(t,28);c=mix(A(.62,.50,.36)*np.ones((len(v),1)),A(.05,.035,.03)*np.ones((len(v),1)),sst(.68,.97,tt));c=mix(c,A(.42,.33,.24)*np.ones((len(v),1)),sst(.2,.0,tt)*.8);
        if B=='brahman':c=c*.16
        mesh('horn',v,f,m,c)
hm=mat('horn',.34,'col',spec=.5)
if long:horn([(.17,.06,.42),(.42,.05,.47),(.70,-.04,.55),(.86,-.10,.80),(.90,-.06,1.02)],.068,hm)
if B=='longhorn':horn([(.16,.06,.42),(.45,.06,.47),(.80,-.03,.50),(1.10,-.10,.60),(1.27,-.10,.84)],.072,hm)
if BR:horn([(.15,.08,.42),(.23,.12,.56),(.28,.17,.70)],.060,hm)
# camera and light
cam=bpy.data.cameras.new('c');co=link(bpy.data.objects.new('c',cam));S.camera=co;cam.lens=112
from mathutils import Vector
yaw=math.radians(-22 if B!='longhorn' else -10);dist=6.3 if B not in('longhorn','highland') else 9.8 if B=='longhorn' else 7.7
tg=Vector((.0,0,-.18 if B not in('longhorn','highland') else -.02 if B=='longhorn' else .0));co.location=tg+Vector((math.sin(yaw)*dist,-math.cos(yaw)*dist,.42));co.rotation_euler=(tg-co.location).to_track_quat('-Z','Y').to_euler()
def area(loc,size,e,col):
    l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=size;l.color=col;o=link(bpy.data.objects.new('l',l));o.location=loc;o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
dark=B in('angus','belted','holstein');g=dict(angus=1.35,belted=1.25,holstein=1.15,hereford=1.05,longhorn=1.1,brahman=.8,jersey=1.0,highland=.85)[B]
area((-2.6,-3.2,3.0),1.6,250*g,(1,.93,.84));area((3.4,1.0,2.4),1.4,300*g,(1,.80,.62));area((-3.2,1.8,1.4),1.6,150*g,(.70,.84,1));area((2.0,-4,-.6),3,34*g,(1,.9,.85))
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.42,.42,1);w.node_tree.nodes['Background'].inputs[1].default_value=.22
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SPP;S.cycles.use_denoising=True;S.cycles.max_bounces=6;S.cycles.transparent_max_bounces=8;S.render.film_transparent=True;S.render.resolution_x=RX;S.render.resolution_y=RX;S.render.resolution_percentage=100;S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA';S.view_settings.view_transform='Standard';S.render.threads_mode='FIXED';S.render.threads=int(sys.argv[6]) if len(sys.argv)>6 else 4;S.cycles_curves.shape='RIBBONS' if hasattr(S,'cycles_curves') else None
S.render.filepath=OUT;print('built',time.time()-T0,flush=True);bpy.ops.render.render(write_still=True);print('done',time.time()-T0)
