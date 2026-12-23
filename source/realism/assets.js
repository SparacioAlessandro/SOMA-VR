// Loads the baked skies and landscapes and the photo textures (see CREDITS.md). In the single-file build the bundler
// replaces EMBEDDED with the files themselves, so the page also opens from disk and makes no network request.
const EMBEDDED = null;
const COLOUR = ['leaf_oak', 'leaf_small', 'bough', 'conifer_far', 'bark_oak', 'bark_birch', 'bark_pine', 'soil', 'turf', 'rock', 'canopy', 'hedge', 'tuft', 'person_traveller', 'person_wader', 'person_gardener', 'person_sitter', 'person_traveller_face', 'person_wader_face', 'person_gardener_face', 'person_sitter_face'];
const DATA = ['bark_oak_n', 'bark_birch_n', 'bark_pine_n', 'soil_n', 'rock_n', 'person_traveller_n', 'person_wader_n', 'person_gardener_n', 'person_sitter_n', 'clouds', 'suncloud', 'alpine', 'river', 'hills'];   // sky layers hold sqrt(radiance / 2)
export async function loadAssets(THREE) {
  const A = {}, image = async name => {
    const im = new Image(); im.src = EMBEDDED ? 'data:image/webp;base64,' + EMBEDDED[name] : new URL('assets/' + name + '.webp', document.baseURI).href;
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Image ' + name + ' could not be loaded.')); }); return im;
  };
  await Promise.all([...COLOUR, ...DATA].map(async name => {
    const t = new THREE.Texture(await image(name)), layer = ['suncloud', 'alpine', 'river', 'hills', 'clouds'].includes(name);
    t.wrapS = layer && name !== 'suncloud' ? THREE.RepeatWrapping : layer ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.wrapT = layer ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (['leaf_oak', 'leaf_small', 'bough', 'conifer_far', 'tuft'].includes(name)) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (name.endsWith('_face')) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (COLOUR.includes(name)) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = layer ? 1 : 4; t.needsUpdate = true; A[name] = t;
  }));
  const bin = async n => EMBEDDED ? Uint8Array.from(atob(EMBEDDED[n + '.bin']), c => c.charCodeAt(0)).buffer : (await fetch(new URL('assets/' + n + '.bin', document.baseURI))).arrayBuffer();
  const buf = await bin('sky'); A.bin = {}; await Promise.all(['person_traveller', 'person_wader', 'person_gardener', 'person_sitter'].map(async n => { A.bin[n] = await bin(n); }));
  A.sky = new THREE.DataTexture(new Uint16Array(buf), 64, 64, THREE.RGBAFormat, THREE.HalfFloatType); A.sky.minFilter = A.sky.magFilter = THREE.LinearFilter; A.sky.needsUpdate = true;
  return A;
}
