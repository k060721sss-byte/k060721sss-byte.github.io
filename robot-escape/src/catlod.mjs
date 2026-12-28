// 고양이 털 껍질용 저폴리 인덱스.  HERO_NODE_MODULES=… node catlod.mjs
// 꼭짓점은 cat.glb 것을 그대로 쓰고 삼각형 목록만 줄인다. assets/cat_lod.bin = [꼭짓점수, 개수, uint16…]
import { createRequire } from 'module'; import { pathToFileURL, fileURLToPath } from 'url'; import fs from 'fs'; import path from 'path';
const req = createRequire(process.env.HERO_NODE_MODULES + '/x.js'), imp = m => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), { MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer');
await MeshoptDecoder.ready; await MeshoptSimplifier.ready; const A = path.join(path.dirname(fileURLToPath(import.meta.url)), '../assets/');
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(A + 'cat.glb'); let best = null;
for (const n of doc.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) { const c = p.getIndices().getCount() / 3; console.log(n.getName(), p.getMaterial()?.getName(), c, p.getAttribute('POSITION').getCount()); if (n.getName().startsWith('cat_body') && (!best || c > best.c)) best = { c, p }; }
const p = best.p, nv = p.getAttribute('POSITION').getCount(), P = new Float32Array(nv * 3), I = new Uint32Array(p.getIndices().getArray()), v = []; for (let i = 0; i < nv; i++) { p.getAttribute('POSITION').getElement(i, v); P.set(v, i * 3); }
const [out, err] = MeshoptSimplifier.simplify(I, P, 3, 4200 * 3, .02, []); const b = Buffer.alloc(8 + out.length * 2); b.writeUInt32LE(nv, 0); b.writeUInt32LE(out.length, 4); out.forEach((x, i) => b.writeUInt16LE(x, 8 + i * 2)); fs.writeFileSync(A + 'cat_lod.bin', b); console.log('lod tris', out.length / 3, 'err', err, 'verts', nv, b.length);
