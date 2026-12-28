# assets/*.glb → *.glz (gzip). 깃허브 페이지는 glb를 눌러 보내지 않아서 미리 누른다.
# 다시 풀기: gunzip -c house.glz > house.glb
import glob, os, sys, zopfli.gzip
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
for f in sorted(glob.glob(A + '/*.glb')):
    d = open(f, 'rb').read(); z = zopfli.gzip.compress(d, numiterations=5); open(f[:-4] + '.glz', 'wb').write(z); os.remove(f); print(os.path.basename(f), len(d), '->', len(z))
