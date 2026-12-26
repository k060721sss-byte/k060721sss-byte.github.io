# 원본 glb의 UV0을 1/1024 단위로 고른다. 눈에 안 보이고 훨씬 잘 눌린다: uvr.py in out
import json,struct,sys,numpy as np
d=open(sys.argv[1],'rb').read(); n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); b=bytearray(d[28+n:]); seen=set(); c=0
for m in j['meshes']:
    for p in m['primitives']:
        a=p['attributes'].get('TEXCOORD_0')
        if a is None or a in seen: continue
        seen.add(a); ac=j['accessors'][a]; v=j['bufferViews'][ac['bufferView']]
        if ac['componentType']!=5126 or v.get('byteStride') not in (None,8): continue
        o=v.get('byteOffset',0)+ac.get('byteOffset',0); x=np.frombuffer(bytes(b[o:o+ac['count']*8]),'<f4').copy(); t=x.reshape(-1,2); t-=np.floor(t.min(0)) if p.get('material') is not None and t.max()>1.0001 or t.min()<-.0001 else 0
        q=1024.; x=(np.round(x*q)/q).astype('<f4'); b[o:o+ac['count']*8]=x.tobytes(); c+=ac['count']
        if 'min' in ac: ac['min']=x.reshape(-1,2).min(0).tolist(); ac['max']=x.reshape(-1,2).max(0).tolist()
s=json.dumps(j).encode(); s+=b' '*(-len(s)%4)
open(sys.argv[2],'wb').write(struct.pack('<4sII',b'glTF',2,28+len(s)+len(b))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(b),b'BIN\0')+bytes(b)); print('uv',c)
