# 1장을 파일 하나로 묶는다. python3 src/ch1_pack.py 결과.html  (esbuild 경로는 ESBUILD로 준다)
import base64, json, os, re, subprocess, sys, tempfile
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); os.chdir(D); out = sys.argv[1]
with tempfile.TemporaryDirectory() as t:
    js = os.path.join(t, 'a.js')
    subprocess.run([os.environ.get('ESBUILD', 'esbuild'), 'js/ch1/main.js', '--bundle', '--format=iife', '--minify', '--charset=utf8', '--outfile=' + js], check=True)
    code = open(js, encoding='utf8').read().replace('</script', '<\\/script')
A = ['assets/%s.glz' % n for n in ('house', 'props', 'robot', 'cat', 'mom', 'dad', 'kid')] + ['assets/light.json', 'assets/level.json', 'assets/cat_lod.bin']
for g in ('kid', 'living', 'kitchen', 'hall'):
    for k in ('lm', 'dyn'): A += ['assets/%s_%s%s.webp' % (k, g, s) for s in (('_s',) if g == 'kid' else ('_s', '_t'))]
used = ['ui_ok', 'tick', 'mumble_dad', 'mumble_mom', 'mumble_kid', 'door_creak', 'door_lever', 'motor', 'suction', 'bump_soft', 'bump_hard', 'boost', 'voice_blip', 'blocks', 'slipper', 'cloth',
        'paper', 'gulp', 'hiss', 'swipe', 'glitch', 'lock', 'box_fall', 'jingle_error', 'ornament', 'meow_1', 'snow_glide']
ix = json.load(open('audio/index.json')); ix = ix.get('files', ix); ix = {k: v for k, v in ix.items() if k in used}
F = {a: base64.b64encode(open(a, 'rb').read()).decode() for a in A}
F.update({'audio/' + v['file']: base64.b64encode(open('audio/' + v['file'], 'rb').read()).decode() for v in ix.values()})
F['audio/index.json'] = base64.b64encode(json.dumps(ix).encode()).decode()
MT = {'webp': 'image/webp', 'json': 'application/json', 'mp3': 'audio/mpeg'}
boot = '''(function(){var F=window.PACK,B={},f0=window.fetch;function by(k){var s=atob(F[k]),n=s.length,a=new Uint8Array(n);for(var i=0;i<n;i++)a[i]=s.charCodeAt(i);return a}
function key(u){u=String(u&&u.url||u).split('?')[0];if(F[u])return u;u=u.replace('_s.webp','.webp');return F[u.replace('.webp','_s.webp')]?u.replace('.webp','_s.webp'):null}
window.fetch=function(u,o){var k=key(u);return k?Promise.resolve(new Response(by(k))):f0.call(window,u,o)};
window.PACKURL=function(u){var k=key(u);if(!k)return u;return B[k]||(B[k]=URL.createObjectURL(new Blob([by(k)],{type:'%s'})))}})();''' % MT['webp']
h = open('ch1.html', encoding='utf8').read(); css = ''.join(open(f, encoding='utf8').read() for f in ('ch1.css', 'ch1-panels.css'))
h = h.replace('<link rel="stylesheet" href="ch1-panels.css">', '').replace('<link rel="stylesheet" href="ch1.css">', '<style>' + css + '</style>')
h = re.sub(r'<script type="module" src="js/ch1/main.js".*?</script>', lambda m: '<script>window.PACK=' + json.dumps(F) + ';' + boot + '</script>\n<script>' + code + '</script>', h)
open(out, 'w', encoding='utf8').write(h); print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
