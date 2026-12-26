# 받는 양 줄이기. pack.sh와 glz.py 다음에 한 번 돌린다: share.py <house_raw.glb>
#  1) 집 그림(바닥, 러그, 낙서)을 원본에서 조금 더 눌러 담는다
#  2) props와 yard에 집과 똑같은 그림이 또 들어 있으면 빼고, 어느 집 재질의 것인지만 적어 둔다 (js/house.js shareTex가 이어 붙인다)
import json, struct, gzip, hashlib, io, os, sys
import zopfli.gzip
from PIL import Image
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
Q = {'floor': 74, 'rug': 77, 'runner': 74, 'crayon_map': 62, 'crayon_home': 66, 'crayon_cat': 66, 'family': 76, 'growth': 70}

def rd(p):
    d = open(p, 'rb').read(); d = gzip.decompress(d) if p.endswith('.glz') else d
    n = struct.unpack('<I', d[12:16])[0]; return json.loads(d[20:20 + n]), d[28 + n:]
def wr(p, j, b):
    s = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); s += b' ' * (-len(s) % 4); b += b'\0' * (-len(b) % 4)
    d = struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(b), b'BIN\0') + b
    z = zopfli.gzip.compress(d, numiterations=5); print(os.path.basename(p), os.path.getsize(p), '->', len(z)); open(p, 'wb').write(z)
def src(j, t): t = j['textures'][t]; return t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
def img(j, b, i): v = j['bufferViews'][j['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return b[o:o + v['byteLength']]
def rebuild(j, b, new):   # 그림 바이트를 바꾸거나(new[i]) 비우고 버퍼를 다시 잇는다
    bv = {j['images'][i]['bufferView']: x for i, x in new.items()}; out = b''; mo = 0
    for k, v in enumerate(j['bufferViews']):
        e = v.get('extensions', {}); e = e.get('EXT_meshopt_compression') or e.get('KHR_meshopt_compression'); h = e or v
        x = bv.get(k); x = b[h.get('byteOffset', 0):h.get('byteOffset', 0) + h['byteLength']] if x is None else x
        out += b'\0' * (-len(out) % 4); h['byteOffset'] = len(out); h['byteLength'] = len(x); out += x
    j['buffers'][0]['byteLength'] = len(out); return out

NQ = {'floor': (1024, 78), 'terry_white': (384, 70), 'knit_cream': (384, 70), 'mustard': (384, 74), 'knit_navy': (384, 72), 'runner': (384, 74)}; RQ = {'floor': (512, 62)}   # 올이 촘촘한 결은 조금 줄여도 티가 나지 않는다
H = os.path.join(A, 'house.glz'); j, b = rd(H)
if not j['asset'].get('extras', {}).get('q'):
    rj, rb = rd(sys.argv[1]); raw = {m['name']: src(rj, m['pbrMetallicRoughness']['baseColorTexture']['index']) for m in rj['materials'] if 'baseColorTexture' in m.get('pbrMetallicRoughness', {})}; new = {}
    for m in j['materials']:
        t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if m['name'] in Q and t:
            i = src(j, t['index']); size = Image.open(io.BytesIO(img(j, b, i))).size; im = Image.open(io.BytesIO(img(rj, rb, raw[m['name']]))); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') and im.convert('RGBA').getextrema()[3][0] < 255 else 'RGB')
            if im.size != size: im = im.resize(size, Image.LANCZOS)
            o = io.BytesIO(); im.save(o, 'webp', quality=Q[m['name']], method=6); print(' ', m['name'], len(img(j, b, i)), '->', len(o.getvalue())); new[i] = o.getvalue()
    for tab, get in ((NQ, lambda m: m.get('normalTexture')), (RQ, lambda m: m.get('pbrMetallicRoughness', {}).get('metallicRoughnessTexture'))):
        rr = {m['name']: src(rj, get(m)['index']) for m in rj['materials'] if get(m)}
        for m in j['materials']:
            if m['name'] in tab and get(m):
                i = src(j, get(m)['index']); z, q = tab[m['name']]; im = Image.open(io.BytesIO(img(rj, rb, rr[m['name']]))).convert('RGB')
                if im.size[0] > z: im = im.resize((z, z), Image.LANCZOS)
                o = io.BytesIO(); im.save(o, 'webp', quality=q, method=6); print(' ', m['name'], '결', len(img(j, b, i)), '->', len(o.getvalue()))
                if len(o.getvalue()) < len(img(j, b, i)): new[i] = o.getvalue()
    b = rebuild(j, b, new); j['asset'].setdefault('extras', {})['q'] = 1; wr(H, j, b)
own = {}
for m in j['materials']:
    for k, t in (('normalMap', m.get('normalTexture')), ('map', m.get('pbrMetallicRoughness', {}).get('baseColorTexture'))):
        if t: own.setdefault(hashlib.md5(img(j, b, src(j, t['index']))).hexdigest(), (m['name'], k))
fam = [m['name'] for m in j['materials']]
for f in ('props', 'yard'):
    p = os.path.join(A, f + '.glz'); q, c = rd(p); cut = {}
    for m in q['materials']:
        for k, box, key in (('normalMap', m, 'normalTexture'), ('map', m.get('pbrMetallicRoughness', {}), 'baseColorTexture')):
            t = box.get(key)
            if not t: continue
            i = src(q, t['index']); w = own.get(hashlib.md5(img(q, c, i)).hexdigest()) or (('family', 'map') if m['name'] == 'p_family' and k == 'map' else None)
            if w: m.setdefault('extras', {}).setdefault('share', []).append([k, w[0], w[1], t.get('scale', 1)]); del box[key]; cut[i] = 1
    if not cut: continue
    tx = [i for i in range(len(q['textures'])) if src(q, i) not in cut]; im = [i for i in range(len(q['images'])) if i not in cut]; dead = {q['images'][i]['bufferView'] for i in cut}; keep = [i for i in range(len(q['bufferViews'])) if i not in dead]
    q['textures'] = [q['textures'][i] for i in tx]; bm = {o: n for n, o in enumerate(keep)}; imm = {o: n for n, o in enumerate(im)}; tm = {o: n for n, o in enumerate(tx)}
    for t in q['textures']:
        if 'source' in t: t['source'] = imm[t['source']]
        if 'EXT_texture_webp' in t.get('extensions', {}): t['extensions']['EXT_texture_webp']['source'] = imm[t['extensions']['EXT_texture_webp']['source']]
    q['images'] = [q['images'][i] for i in im]; q['bufferViews'] = [q['bufferViews'][i] for i in keep]
    for i in q['images']: i['bufferView'] = bm[i['bufferView']]
    for a in q['accessors']:
        if 'bufferView' in a: a['bufferView'] = bm[a['bufferView']]
    def fix(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k.endswith('Texture') and isinstance(v, dict): v['index'] = tm[v['index']]
                else: fix(v)
    for m in q['materials']: fix(m)
    if not q['images']: del q['images'], q['textures']
    c = rebuild(q, c, {}); wr(p, q, c)
