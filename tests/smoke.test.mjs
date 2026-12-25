import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const [html, game] = await Promise.all([
  readFile(new URL('../index.html', import.meta.url), 'utf8'),
  readFile(new URL('../main.js', import.meta.url), 'utf8')
]);

test('the game HTML exposes every element read by the gameplay script', () => {
  const referencedIds = [...game.matchAll(/\$\('([^']+)'\)/g)].map((match) => match[1]);
  const missing = [...new Set(referencedIds)].filter((id) => !html.includes('id="' + id + '"') && !html.includes("id='" + id + "'"));
  assert.deepEqual(missing, [], 'Missing HTML element IDs: ' + missing.join(', '));
});

test('the page loads the Three.js renderer and the game module', () => {
  assert.match(html, /"three":\s*"https:\/\/cdn\.jsdelivr\.net\/npm\/three@/);
  assert.match(html, /<script type="module" src="\.\/main\.js"><\/script>/);
  assert.match(game, /new THREE\.WebGLRenderer/);
});

test('the core repeatable progression loop stays wired', () => {
  for (const feature of ['function handleStop', 'function doBoost', 'function buyUpgrade', 'function checkMission', 'function doPrestige', 'function save']) {
    assert.ok(game.includes(feature), 'Missing game feature: ' + feature);
  }
  assert.match(game, /localStorage\.setItem\(SAVE_KEY/);
});

test('keyboard and touch controls are present', () => {
  assert.match(html, /id="boost-button"/);
  assert.match(game, /event\.code==='Space'/);
  assert.match(game, /addEventListener\('click',doBoost\)/);
});


test('station deliveries refresh the HUD and expose the next destination', () => {
  assert.match(game, /addDeliveryPop\(STOP_MARKS\[index\],reward\);checkMission\(\);save\(\);renderHud\(\);/);
  assert.match(game, /\$\('next-stop'\)\.textContent=stationLabels\[stationPointer\]/);
  assert.match(game, /\$\('level'\)\.textContent=level\.toString\(\)/);
  assert.match(html, /id="next-stop"/);
  assert.match(html, /id="level"/);
});

test('the low-poly world includes animated ambience and visible reward popups', () => {
  assert.match(game, /function addWindmill/);
  assert.match(game, /function addBalloon/);
  assert.match(game, /tagCtx\.fillText\('\+'\+Math\.round\(amount\)\+' ¢'/);
});


test('animated scenery is initialized before its first object is added', () => {
  const rotorDeclaration = game.indexOf('const windmillRotors=[]');
  const rotorCreation = game.indexOf('addWindmill(7,-6.5)');
  const balloonDeclaration = game.indexOf('const balloonActors=[]');
  const balloonCreation = game.indexOf('addBalloon(-7,4.7,-4.2)');
  assert.ok(rotorDeclaration >= 0 && rotorDeclaration < rotorCreation);
  assert.ok(balloonDeclaration >= 0 && balloonDeclaration < balloonCreation);
});


test('the optional 3D locomotive has a safe default before train construction', () => {
  const declaration = game.indexOf('let importedLocomotive = null');
  const locomotiveFactory = game.indexOf('function makeLocomotive');
  const firstTrainBuild = game.indexOf('rebuildTrain();');
  assert.ok(declaration >= 0, 'Missing safe importedLocomotive declaration');
  assert.ok(declaration < locomotiveFactory, 'The optional GLB variable must exist before makeLocomotive');
  assert.ok(declaration < firstTrainBuild, 'The optional GLB variable must exist before the first train build');
  assert.ok(game.includes('if(importedLocomotive)return importedLocomotive.clone(true);'));
});


test('V3 uses a detailed diesel train and a textured miniature track', () => {
  assert.match(game, /V3 yellow diesel locomotive/);
  assert.match(game, /function addBox/);
  assert.match(game, /function makeWagon/);
  assert.ok(game.includes('const bed=new THREE.Mesh(new THREE.TubeGeometry(railPath'));
  assert.ok(game.includes('const stoneInstances=new THREE.InstancedMesh'));
  assert.match(game, /const grassTexture=/);
  assert.match(html, /V3 · DIORAMA FERROVIAIRE 3D/);
});

test('the V3 train wheels rotate while the locomotive follows the loop', () => {
  assert.ok(game.includes('car.userData.wheels?.forEach(wheel=>{wheel.rotation.x=wheelSpin;});'));
  assert.ok(game.includes('wheelSpin=distance*railLength/.145'));
});


test('V3 wheelsets match the 0.38 metre rail gauge', () => {
  assert.ok(game.includes('for(const x of [-.19,.19])'));
  assert.ok(game.includes('f.side,sign*.19'));
  assert.equal((game.match(/for\(const x of \[-\.19,\.19\]\)/g)||[]).length, 2);
});
