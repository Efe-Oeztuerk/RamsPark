import json,math,sys,os,glob
import numpy as np
from scipy.interpolate import griddata
dirs=sys.argv[1:-1];dst=sys.argv[-1]
k=math.cos(math.radians(41.10278));mx,my=3227214.377011845,5027513.530874478;CX,CY=28.9,67.4
def L(p):return [round((p[0]-mx)*k-CX,1),round(-((p[1]-my)*k-CY),1)]
def flat(r):return [v for p in r for v in L(p)]
def J(d,pre):
    f=[n for n in os.listdir(d) if n.startswith(pre)]
    return json.load(open(os.path.join(d,f[0])))['features'] if f else []
out={'bearing':34.1,'buildings':[],'roads':[],'rails':[],'trees':[],'green':[],'water':[]}
seenB=set();seenR=set();seenT=set();seenG=set();pts=[];vals=[]
for d in dirs:
    for f in J(d,'buildings'):
        g=f['geometry'];polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        r0=polys[0][0];cx=sum(p[0] for p in r0)/len(r0);cy=sum(p[1] for p in r0)/len(r0)
        key=(round(cx),round(cy))
        if key in seenB:continue
        seenB.add(key)
        if len(r0)==48 and abs(cx-mx)<200:continue
        for poly in polys:out['buildings'].append([f['properties']['height'],f['properties'].get('min_height') or 0,[flat(r) for r in poly]])
    for f in J(d,'roads'):
        g=f['geometry'];ls=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for l in ls:
            key=(round(l[0][0]),round(l[0][1]),round(l[-1][0]),round(l[-1][1]))
            if key in seenR:continue
            seenR.add(key);out['roads'].append([f['properties'].get('width',6),f['properties'].get('type',''),flat(l)])
    for f in J(d,'railways'):
        g=f['geometry'];ls=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for l in ls:out['rails'].append(flat(l))
    for f in J(d,'trees'):
        c=f['geometry']['coordinates'];key=(round(c[0]),round(c[1]))
        if key in seenT:continue
        seenT.add(key);p=f['properties'];out['trees'].append(L(c)+[round(p.get('height') or 8),round(p.get('crown_diameter') or 5,1)])
    for f in J(d,'green_areas'):
        g=f['geometry'];polys=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
        for poly in polys:
            key=(round(poly[0][0][0]),round(poly[0][0][1]),len(poly[0]))
            if key in seenG:continue
            seenG.add(key);out['green'].append([flat(r) for r in poly])
    for f in J(d,'contours'):
        g=f['geometry'];ls=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for l in ls:
            for a,b in zip(l,l[1:]):
                A=L(a);B=L(b);n=max(1,int(math.hypot(B[0]-A[0],B[1]-A[1])/5))
                for i in range(n):pts.append((A[0]+(B[0]-A[0])*i/n,A[1]+(B[1]-A[1])*i/n));vals.append(f['properties']['elevation'])
# Bäume ausdünnen
import random;random.seed(1)
tr=out['trees'];random.shuffle(tr);tr=tr[:14000];out['trees']=[v for t in tr for v in t]
pts=np.array(pts);vals=np.array(vals)
X0,Z0,STEP=-1060,-940,10;NX,NZ=222,178
gx,gz=np.meshgrid(np.arange(NX)*STEP+X0,np.arange(NZ)*STEP+Z0)
H=griddata(pts,vals,(gx,gz),method='linear');Hn=griddata(pts,vals,(gx,gz),method='nearest');H=np.where(np.isnan(H),Hn,H)
base=85.0;r=np.hypot(gx,gz);w=np.clip((r-135)/60,0,1);w=w*w*(3-2*w);H=base+(H-base)*w
out['terrain']={'x0':X0,'z0':Z0,'step':STEP,'nx':NX,'nz':NZ,'h':[round(float(v)-base,1) for v in H.flatten()]}
json.dump(out,open(dst,'w'),separators=(',',':'))
print({k:len(v) for k,v in out.items() if isinstance(v,list)},os.path.getsize(dst))
