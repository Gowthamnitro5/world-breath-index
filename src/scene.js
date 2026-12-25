import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { hazeColor, latLonToVec3, windVector } from "./geo.js";

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10141a);
  scene.fog = new THREE.FogExp2(0x10141a, 0.028);

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
  camera.position.set(0, 2.2, 12);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 6;
  controls.maxDistance = 20;

  scene.add(new THREE.HemisphereLight(0x9eb6c9, 0x2a2118, 0.9));
  const sun = new THREE.DirectionalLight(0xffd7a8, 1.2);
  sun.position.set(-6, 8, 4);
  scene.add(sun);

  const globeGroup = new THREE.Group();
  const labGroup = new THREE.Group();
  scene.add(globeGroup, labGroup);

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(4.2, 48, 32),
    new THREE.MeshStandardMaterial({ color: 0x3a5160, roughness: 0.78, metalness: 0.06 }),
  );
  globeGroup.add(globe);
  globeGroup.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(4.24, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0x8fb4c9, wireframe: true, transparent: true, opacity: 0.16 }),
    ),
  );

  const markerGeo = new THREE.SphereGeometry(0.09, 12, 12);
  const markers = new Map();

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(8, 48),
    new THREE.MeshStandardMaterial({ color: 0x1b2229, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  labGroup.add(ground);

  const cityCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1.1, 16),
    new THREE.MeshStandardMaterial({ color: 0xe0a15a, emissive: 0xe0a15a, emissiveIntensity: 0.35 }),
  );
  cityCore.position.y = 0.55;
  labGroup.add(cityCore);

  const windArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.7, 0), 1.6, 0x8fb4c9, 0.28, 0.16);
  labGroup.add(windArrow);

  const hazeDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xc4b48a, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  hazeDome.position.y = 0.8;
  labGroup.add(hazeDome);

  const puffGeo = new THREE.IcosahedronGeometry(0.28, 1);
  const puffMats = {
    fire: new THREE.MeshStandardMaterial({ color: 0xff8a4c, transparent: true, opacity: 0.88, emissive: 0xd4653a, emissiveIntensity: 0.7 }),
    industry: new THREE.MeshStandardMaterial({ color: 0xe6d3a3, transparent: true, opacity: 0.82 }),
    traffic: new THREE.MeshStandardMaterial({ color: 0xd9d2c5, transparent: true, opacity: 0.8 }),
  };

  let mode = "world";

  function setMarkers(cities) {
    for (const marker of markers.values()) globeGroup.remove(marker);
    markers.clear();
    for (const city of cities) {
      const p = latLonToVec3(city.lat, city.lon, 4.28);
      const marker = new THREE.Mesh(
        markerGeo,
        new THREE.MeshStandardMaterial({
          color: hazeColor(city.pm25),
          emissive: hazeColor(city.pm25),
          emissiveIntensity: 0.55,
        }),
      );
      marker.position.set(p.x, p.y, p.z);
      marker.userData.cityId = city.id;
      globeGroup.add(marker);
      markers.set(city.id, marker);
    }
  }

  function showWorld() {
    mode = "world";
    globeGroup.visible = true;
    labGroup.visible = false;
    camera.position.set(0, 2.2, 12);
    controls.target.set(0, 0, 0);
    controls.minDistance = 6;
    controls.maxDistance = 20;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
  }

  function showLab(city) {
    mode = "lab";
    globeGroup.visible = false;
    labGroup.visible = true;
    camera.position.set(0.4, 6.8, 7.4);
    controls.target.set(0, 0.3, 0);
    controls.minDistance = 4;
    controls.maxDistance = 14;
    controls.autoRotate = false;
    const wind = windVector(city.windFrom, city.windKmh);
    windArrow.setDirection(new THREE.Vector3(wind.x, 0, wind.z).normalize());
    windArrow.setLength(0.9 + city.windKmh * 0.08, 0.22, 0.12);
    cityCore.material.color.setHex(hazeColor(city.pm25));
    cityCore.material.emissive.setHex(hazeColor(city.pm25));
  }

  function attachPuff(puff) {
    if (puff.mesh) return;
    puff.mesh = new THREE.Mesh(puffGeo, puffMats[puff.kind].clone());
    labGroup.add(puff.mesh);
  }

  function syncPuffs(puffs) {
    for (const puff of puffs) {
      attachPuff(puff);
      const p = puff.body.translation();
      const r = puff.body.rotation();
      puff.mesh.position.set(p.x, p.y, p.z);
      puff.mesh.quaternion.set(r.x, r.y, r.z, r.w);
      const fade = Math.max(0.12, 1 - puff.age / 12);
      puff.mesh.scale.setScalar(Math.min(2.2, 1.2 + puff.age * 0.14));
      puff.mesh.material.opacity = 0.4 + fade * 0.45;
    }
  }

  function setHaze(load, pm25) {
    const t = Math.min(1, load / 8);
    hazeDome.scale.setScalar(0.8 + t * 1.5 + pm25 / 180);
    hazeDome.material.opacity = 0.12 + t * 0.28;
  }

  function pickCity(event) {
    if (mode !== "world") return null;
    const rect = canvas.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects([...markers.values()]);
    return hits[0]?.object.userData.cityId ?? null;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener("resize", resize);
  showWorld();

  return { renderer, scene, camera, controls, setMarkers, showWorld, showLab, syncPuffs, setHaze, pickCity };
}
