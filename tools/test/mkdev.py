# Dev-only (SOMA-VR 0.9+): copy a soma-vr folder into a served folder and inject a seek hook into source/index.html.
# Production files are never modified. Usage: python3 mkdev.py <soma-vr dir> <out dir>   then open /source/index.html
import sys, shutil, os
src, out = sys.argv[1], sys.argv[2]
shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out, ignore=shutil.ignore_patterns('.git', 'tools', 'index.html.bak'))
p = os.path.join(out, 'source', 'index.html'); s = open(p).read()
hook = '''
// ---- DEV HOOK (dev build only) ----
window.__dev = {
  analyse, THREE, scene, camera, renderer, themeInst, themeCtx, A, skyDome, THEME_MODS, EVENTS, activateTheme, placeSunCloud,
  readCueSheet, timelineFor, cueTemplate, makeTimeline, strictProblems, voiceLevel: () => LEVELLED.get(narrationBuf) || null,
  setSheet(id, cond, sh) { S.theme = id; S.cond = cond; S.dur = sh ? sh.dur : -1; S.sheet = sh ? { ...sh, uid: Math.random() } : null; tlCache.clear(); },
  stop() { renderer.setAnimationLoop(null); },
  seek(id, st, dur, cond, opt = {}) {
    document.querySelector('#theme').value = id; activateTheme(id);
    themeCtx.U.time.value = opt.t != null ? opt.t : st;   // water, grass and clouds move with the same clock
    const inst = themeInst[id]; if (inst) inst.update(st, dur, cond, opt.t != null ? opt.t : st);
    const cloudOff = opt.cloud != null ? opt.cloud : 260; placeSunCloud(cloudOff);
    { const shade = 1 - 0.62 * smooth(1 - Math.abs(cloudOff) / 95);
      sun.intensity = SUN_I * shade; hemi.intensity = HEMI_I * (0.8 + 0.2 * shade);
      for (const [m, base] of envMats) m.envMapIntensity = base * (0.7 + 0.3 * shade);
      skyDome.uniforms.uDim.value = 0.85 + 0.15 * shade; skyDome.uniforms.uDisk.value = Math.max(0, (shade - 0.38) / 0.62); }
    if (opt.cam) { camera.position.fromArray(opt.cam.pos).sub(new THREE.Vector3(0, 1.2, 0)); camera.updateMatrixWorld(); camera.lookAt(new THREE.Vector3(...opt.cam.at)); }
    else { camera.position.set(0, 0, 0); camera.rotation.set(opt.pitch ?? -0.05, opt.yaw ?? 0, opt.roll ?? 0, 'YXZ'); }
    if (opt.fov) { camera.fov = opt.fov; camera.updateProjectionMatrix(); }
    renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera);
  },
};
'''
assert 'renderer.setAnimationLoop(frame);' in s
s = s.replace('renderer.setAnimationLoop(frame);', 'renderer.setAnimationLoop(frame);' + hook, 1)
s = s.replace("new THREE.WebGLRenderer({ canvas, antialias: true })", "new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })", 1)
open(p, 'w').write(s)
print('dev build at', out, '-> open /source/index.html')
