// raw GLB → WebP 텍스처 + meshopt. 노드 이름·원점·위치는 그대로 둔다(위치는 양자화하지 않음).
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import fs from 'fs';
const req = createRequire(process.env.HERO_NODE_MODULES + '/x.js');
const imp = async (m) => import(pathToFileURL(req.resolve(m)).href);
const { NodeIO, Logger } = await imp('@gltf-transform/core');
const { ALL_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions');
const fn = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer');
const sharp = (await imp('sharp')).default;
const [, , src, dst, kind] = process.argv;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
const Q = { crayon: 82, shell_color: 84, shell_orm: 78, bumper_color: 82, bumper_orm: 76, cat_color: 86 };
// 위치를 2^-17 m(7.6마이크로미터, 고양이는 2^-15) 격자에 맞춰 압축이 잘 되게 한다
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const a = p.getAttribute('POSITION').getArray(), g = kind === 'cat' ? 32768 : 131072;
  for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * g) / g;
}
const steps = [fn.dedup(), fn.weld()];
await doc.transform(...steps);
for (const t of doc.getRoot().listTextures()) {
  const n = t.getName() || t.getURI();
  const q = Object.entries(Q).find(([k]) => n.includes(k));
  const lossless = n.includes('screen_eyes');
  const buf = await sharp(Buffer.from(t.getImage())).webp(lossless ? { lossless: true } : { quality: q ? q[1] : 82, alphaQuality: 80, effort: 6, smartSubsample: true }).toBuffer();
  t.setImage(new Uint8Array(buf)).setMimeType('image/webp').setURI('');
}
const { EXTTextureWebP, KHRMeshQuantization } = await imp('@gltf-transform/extensions');
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const mat = p.getMaterial();
  if (mat && !mat.getBaseColorTexture() && !mat.getEmissiveTexture()) p.setAttribute('TEXCOORD_0', null);
}
// 30fps로 딱 떨어지지 않는 길이는 여기서 맞춘다
const RETIME = { trot: .55 };
for (const an of doc.getRoot().listAnimations()) if (RETIME[an.getName()]) {
  const done = new Set();
  for (const sm of an.listSamplers()) {
    let inp = sm.getInput();
    if (inp.listParents().filter(x => x.propertyType === 'AnimationSampler').some(x => !an.listSamplers().includes(x))) { inp = inp.clone(); sm.setInput(inp); }
    if (done.has(inp)) continue;
    done.add(inp);
    sm.setInput(inp); const b = inp.getArray().slice(), k = RETIME[an.getName()] / b[b.length - 1];
    if (b.length > 1) inp.setArray(b.map(x => x * k));
  }
}
if (kind === 'cat') await doc.transform(fn.resample({ tolerance: 1e-4 }));
// 회전 키는 16비트 정수로(오차 0.004도 이하)
if (kind === 'cat') for (const an of doc.getRoot().listAnimations()) for (const ch of an.listChannels()) if (ch.getTargetPath() === 'rotation') {
  const o = ch.getSampler().getOutput();
  if (o.getComponentType() === 5126) { const f = o.getArray(); o.setArray(Int16Array.from(f, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767))).setNormalized(true); }
}
await doc.transform(
  fn.reorder({ encoder: MeshoptEncoder, target: 'performance' }),
  fn.quantize({ pattern: /^(NORMAL|TEXCOORD_0|COLOR_0|WEIGHTS_0|JOINTS_0)$/, quantizeNormal: kind === 'cat' ? 10 : 12, quantizeTexcoord: 14, quantizeColor: 8, quantizeWeight: 8 }),
  fn.prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
);
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, doc);
let tris = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
console.log(dst, (fs.statSync(dst).size / 1024).toFixed(1) + ' KB', tris + ' tris');
for (const t of doc.getRoot().listTextures()) console.log('  tex', t.getName(), t.getSize()?.join('x'), (t.getImage().length / 1024).toFixed(1) + ' KB');
