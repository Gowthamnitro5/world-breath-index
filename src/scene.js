import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { hazeColor, latLonToVec3, windVector } from "./geo.js";
import { orbitPath, propagateObject, SPACE_KINDS } from "./space.js";
import { createDetailedModel, createModelGeometry, MODEL_CLASSES, MODEL_COLORS, modelClass, modelScale } from "./orbitModels.js";
import { waterColor } from "./water.js";

const EARTH_DAY = `${import.meta.env.BASE_URL}textures/earth-blue-marble.jpg`;
const EARTH_NIGHT = `${import.meta.env.BASE_URL}textures/earth-night.jpg`;

const SPACE_STYLE = {
  active: { color: 0xd7f4ff, size: 0.028, opacity: 0.95 },
  inactive: { color: 0xe2b56a, size: 0.032, opacity: 0.9 },
  rocket: { color: 0xe07a45, size: 0.034, opacity: 0.88 },
  debris: { color: 0xc46a58, size: 0.02, opacity: 0.7 },
  unknown: { color: 0x9aa3ad, size: 0.018, opacity: 0.6 },
};

function makeStars() {
  const count = 1800;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const r = 36 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xf4efe4, size: 0.05, transparent: true, opacity: 0.78 }),
  );
}

function makeAtmosphere() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(4.42, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        glow: { value: new THREE.Color(0x7fb0c8) },
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 glow;
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.72 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.4);
          gl_FragColor = vec4(glow, 1.0) * intensity;
        }
      `,
    }),
  );
}

function makeBuildings() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: 0x6d7b86, roughness: 0.55, emissive: 0x1a242c, emissiveIntensity: 0.35 });
  for (let i = 0; i < 46; i += 1) {
    const h = 0.35 + ((i * 17) % 10) * 0.12;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), material);
    const angle = (i / 46) * Math.PI * 2;
    const radius = 0.85 + (i % 6) * 0.32;
    mesh.position.set(Math.cos(angle) * radius, h / 2, Math.sin(angle) * radius);
    group.add(mesh);
  }
  return group;
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070b);
  scene.add(makeStars());

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 220);
  camera.position.set(0.4, 1.1, 16.8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.minDistance = 7.2;
  controls.maxDistance = 52;

  scene.add(new THREE.AmbientLight(0xb7c6d2, 0.55));
  const sun = new THREE.DirectionalLight(0xffe2b8, 1.85);
  sun.position.set(-10, 5, 7);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x6f93b0, 0.45);
  rim.position.set(8, -2, -6);
  scene.add(rim);

  const globeGroup = new THREE.Group();
  const spaceGroup = new THREE.Group();
  const worldWaterGroup = new THREE.Group();
  const labGroup = new THREE.Group();
  const airGroup = new THREE.Group();
  const waterGroup = new THREE.Group();
  scene.add(globeGroup, spaceGroup, labGroup);
  globeGroup.add(worldWaterGroup);
  labGroup.add(airGroup, waterGroup);
  let room = "air";
  const worldWaterLines = [];

  const loader = new THREE.TextureLoader();
  const earthMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.04,
    emissive: 0x1a2833,
    emissiveIntensity: 0.55,
  });
  loader.load(EARTH_DAY, (day) => {
    day.colorSpace = THREE.SRGBColorSpace;
    earthMat.map = day;
    earthMat.needsUpdate = true;
    loader.load(EARTH_NIGHT, (night) => {
      night.colorSpace = THREE.SRGBColorSpace;
      earthMat.emissiveMap = night;
      earthMat.emissive.set(0xffffff);
      earthMat.emissiveIntensity = 0.55;
      earthMat.needsUpdate = true;
    });
  });

  globeGroup.add(new THREE.Mesh(new THREE.SphereGeometry(4.15, 72, 48), earthMat));
  globeGroup.add(makeAtmosphere());

  const markers = new Map();
  const markerGeo = new THREE.SphereGeometry(0.07, 12, 12);
  const spaceLayers = {};
  let spaceObjects = [];
  let spaceFilters = { active: true, inactive: true, rocket: true, debris: true, unknown: false };
  let constellationNorads = null;

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(5.2, 64),
    new THREE.MeshStandardMaterial({ color: 0x243038, roughness: 0.92 }),
  );
  ground.rotation.x = -Math.PI / 2;
  labGroup.add(ground);
  const placeholderBuildings = makeBuildings();
  const buildingGroup = new THREE.Group();
  labGroup.add(placeholderBuildings, buildingGroup);
  const buildingMeshes = [];

  const cityCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.26, 1.35, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2b56a, emissive: 0xe2b56a, emissiveIntensity: 0.4 }),
  );
  cityCore.position.y = 0.68;
  labGroup.add(cityCore);

  const windArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1.5, 0), 1.8, 0x9ec4d4, 0.3, 0.16);
  labGroup.add(windArrow);

  const hazeDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xc4b48a, transparent: true, opacity: 0.16, depthWrite: false }),
  );
  hazeDome.position.y = 0.9;
  labGroup.add(hazeDome);

  const puffGeo = new THREE.SphereGeometry(0.2, 10, 10);
  const puffMats = {
    fire: new THREE.MeshBasicMaterial({ color: 0xff8a4c, transparent: true, opacity: 0.22, depthWrite: false }),
    industry: new THREE.MeshBasicMaterial({ color: 0xe6d3a3, transparent: true, opacity: 0.16, depthWrite: false }),
    traffic: new THREE.MeshBasicMaterial({ color: 0xe8e0d2, transparent: true, opacity: 0.14, depthWrite: false }),
  };

  function labPoint(city, lat, lon, scale) {
    return {
      x: (lon - city.lon) * scale,
      z: -(lat - city.lat) * scale,
    };
  }

  let mode = "world";
  let labLayer = "air";
  let selectedSpace = null;
  const orbitLines = [];
  const selectedMark = new THREE.Group();
  selectedMark.visible = false;
  spaceGroup.add(selectedMark);

  function filterKind(modelKey) {
    if (modelKey === "dead" || modelKey === "deadStarlink") return "inactive";
    if (modelKey.startsWith("rocket")) return "rocket";
    if (modelKey === "debris") return "debris";
    return "active";
  }

  function clearSelectedModel() {
    while (selectedMark.children.length) {
      const child = selectedMark.children[0];
      selectedMark.remove(child);
      child.traverse?.((node) => {
        if (node.geometry) node.geometry.dispose();
        if (node.material) node.material.dispose();
      });
    }
  }
  const hexMeshes = [];
  const waterMeshes = [];
  const sourceMeshes = [];
  const sourceGroup = new THREE.Group();
  labGroup.add(sourceGroup);
  let downwindLine = null;

  function setMarkers(cities) {
    for (const marker of markers.values()) globeGroup.remove(marker);
    markers.clear();
    for (const city of cities) {
      const p = latLonToVec3(city.lat, city.lon, 4.22);
      const size = 1.05 + Math.min(city.breath, 320) / 220;
      const marker = new THREE.Mesh(
        markerGeo,
        new THREE.MeshStandardMaterial({
          color: hazeColor(city.pm25),
          emissive: hazeColor(city.pm25),
          emissiveIntensity: 0.85,
        }),
      );
      marker.position.set(p.x, p.y, p.z);
      marker.scale.setScalar(size);
      marker.userData.cityId = city.id;
      marker.visible = room === "air";
      globeGroup.add(marker);
      markers.set(city.id, marker);
    }
  }

  const dummy = new THREE.Object3D();

  function setSpaceCatalog(objects) {
    spaceObjects = objects;
    for (const layer of Object.values(spaceLayers)) {
      spaceGroup.remove(layer.mesh);
      layer.mesh.geometry.dispose();
      layer.mesh.material.dispose();
    }
    for (const key of MODEL_CLASSES) {
      const members = objects.filter((object) => object.kind !== "unknown" && modelClass(object) === key);
      const mesh = new THREE.InstancedMesh(
        createModelGeometry(key),
        new THREE.MeshStandardMaterial({
          color: MODEL_COLORS[key],
          metalness: 0.35,
          roughness: 0.42,
          emissive: MODEL_COLORS[key],
          emissiveIntensity: 0.18,
        }),
        Math.max(members.length, 1),
      );
      mesh.count = members.length;
      mesh.userData.members = members;
      mesh.userData.kind = filterKind(key);
      mesh.frustumCulled = false;
      spaceGroup.add(mesh);
      spaceLayers[key] = { mesh, members };
    }
    updateSpace(new Date());
    setSpaceFilters(spaceFilters);
  }

  function setSpaceFilters(next) {
    spaceFilters = { ...spaceFilters, ...next };
    for (const layer of Object.values(spaceLayers)) {
      if (layer.mesh) layer.mesh.visible = Boolean(spaceFilters[layer.mesh.userData.kind]);
    }
  }

  function setConstellationFilter(norads) {
    constellationNorads = norads ? new Set(norads) : null;
    updateSpace(new Date());
  }

  function inConstellation(object) {
    return !constellationNorads || constellationNorads.has(object.norad);
  }

  function clearOrbits() {
    for (const line of orbitLines) {
      spaceGroup.remove(line);
      line.geometry.dispose();
    }
    orbitLines.length = 0;
  }

  function addOrbit(object, color, date) {
    const path = orbitPath(object, date);
    if (path.length < 2) return;
    const geometry = new THREE.BufferGeometry().setFromPoints(
      path.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
    );
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }),
    );
    spaceGroup.add(line);
    orbitLines.push(line);
  }

  function showSpaceSelection(object) {
    selectedSpace = object;
    clearOrbits();
    clearSelectedModel();
    if (!object) {
      selectedMark.visible = false;
      return;
    }
    const now = new Date();
    addOrbit(object, 0xf4efe4, now);
    if (!constellationNorads) {
      const debrisSample = spaceObjects.filter((item) => item.kind === "debris").slice(0, 18);
      for (const item of debrisSample) {
        if (item.norad !== object.norad) addOrbit(item, 0xc46a58, now);
      }
    }
    const hero = createDetailedModel(object);
    hero.scale.setScalar(0.08);
    selectedMark.add(hero);
    if (object.last) {
      selectedMark.position.set(object.last.x, object.last.y, object.last.z);
      selectedMark.lookAt(0, 0, 0);
      selectedMark.visible = true;
    }
  }

  function updateSpace(date) {
    if (!spaceObjects.length) return;
    for (const layer of Object.values(spaceLayers)) {
      if (!layer.mesh) continue;
      layer.members.forEach((object, i) => {
        const pos = propagateObject(object, date);
        if (!pos || !inConstellation(object)) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          layer.mesh.setMatrixAt(i, dummy.matrix);
          if (pos) object.last = pos;
          return;
        }
        object.last = pos;
        dummy.position.set(pos.x, pos.y, pos.z);
        dummy.lookAt(0, 0, 0);
        dummy.scale.setScalar(modelScale(object) * 0.2);
        dummy.updateMatrix();
        layer.mesh.setMatrixAt(i, dummy.matrix);
      });
      layer.mesh.instanceMatrix.needsUpdate = true;
    }
    if (selectedSpace?.last) {
      selectedMark.position.set(selectedSpace.last.x, selectedSpace.last.y, selectedSpace.last.z);
      selectedMark.lookAt(0, 0, 0);
    }
  }

  function setRoom(next) {
    room = next;
    if (mode !== "world") return;
    spaceGroup.visible = room === "orbit";
    worldWaterGroup.visible = room === "water";
    for (const marker of markers.values()) marker.visible = room === "air";
    if (downwindLine) downwindLine.visible = room === "air";
  }

  function setWorldWater(bodies) {
    for (const line of worldWaterLines) {
      worldWaterGroup.remove(line);
      line.geometry.dispose();
      line.material.dispose();
    }
    worldWaterLines.length = 0;
    for (const body of bodies) {
      const points = body.path.map(([lon, lat]) => {
        const p = latLonToVec3(lat, lon, 4.2);
        return new THREE.Vector3(p.x, p.y, p.z);
      });
      const color = waterColor(body.score);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: body.score == null ? 0.28 : 0.92,
        }),
      );
      line.userData.body = body;
      worldWaterGroup.add(line);
      worldWaterLines.push(line);
    }
    worldWaterGroup.visible = room === "water";
  }

  function pickWorldWater(event) {
    if (mode !== "world" || room !== "water") return null;
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const projected = new THREE.Vector3();
    let best = null;
    let bestDist = 14;
    for (const line of worldWaterLines) {
      const body = line.userData.body;
      const p = latLonToVec3(body.lat, body.lon, 4.2);
      projected.set(p.x, p.y, p.z).project(camera);
      if (projected.z > 1) continue;
      const sx = (projected.x * 0.5 + 0.5) * rect.width;
      const sy = (-projected.y * 0.5 + 0.5) * rect.height;
      const dist = Math.hypot(sx - mx, sy - my);
      if (dist < bestDist) {
        bestDist = dist;
        best = body;
      }
    }
    return best;
  }

  function showWorld() {
    mode = "world";
    globeGroup.visible = true;
    spaceGroup.visible = room === "orbit";
    worldWaterGroup.visible = room === "water";
    labGroup.visible = false;
    airGroup.visible = false;
    waterGroup.visible = false;
    camera.position.set(0.4, 1.1, 16.8);
    controls.target.set(0, 0, 0);
    controls.minDistance = 7.2;
    controls.maxDistance = 52;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.28;
  }

  function clearGroup(group, bucket) {
    for (const mesh of bucket) {
      group.remove(mesh);
      mesh.geometry?.dispose?.();
    }
    bucket.length = 0;
  }

  function setLabLayer(layer) {
    labLayer = layer;
    airGroup.visible = layer === "air";
    sourceGroup.visible = layer === "air";
    waterGroup.visible = layer === "water";
    hazeDome.visible = layer === "air";
    windArrow.visible = layer === "air";
  }

  function setDownwindPath(city, path) {
    if (downwindLine) {
      globeGroup.remove(downwindLine);
      downwindLine.geometry.dispose();
      downwindLine.material.dispose();
      downwindLine = null;
    }
    if (!city || !path.length) return;
    const points = [city, ...path.map((row) => row.city)].map((item) => {
      const p = latLonToVec3(item.lat, item.lon, 4.24);
      return new THREE.Vector3(p.x, p.y, p.z);
    });
    downwindLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0xe2b56a, transparent: true, opacity: 0.9 }),
    );
    if (downwindLine) downwindLine.visible = room === "air";
    globeGroup.add(downwindLine);
  }

  function setAirSources(city, mapped) {
    clearGroup(sourceGroup, sourceMeshes);
    for (const road of mapped.roads || []) {
      const points = road.path.map(([lon, lat]) => {
        const p = labPoint(city, lat, lon, 118);
        return new THREE.Vector3(p.x, 0.08, p.z);
      });
      if (points.length < 2) continue;
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({ color: 0xe8e0d2, transparent: true, opacity: 0.85 }),
      );
      sourceGroup.add(line);
      sourceMeshes.push(line);
    }
    for (const site of mapped.industry || []) {
      const p = labPoint(city, site.lat, site.lon, 118);
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: 0xe6d3a3, emissive: 0xe6d3a3, emissiveIntensity: 0.35 }),
      );
      mesh.position.set(p.x, 0.16, p.z);
      sourceGroup.add(mesh);
      sourceMeshes.push(mesh);
    }
    for (const fire of mapped.fires || []) {
      const raw = labPoint(city, fire.lat, fire.lon, 118);
      const dist = Math.hypot(raw.x, raw.z) || 1;
      const p = dist > 4.5 ? { x: raw.x / dist * 4.5, z: raw.z / dist * 4.5 } : raw;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(dist > 4.5 ? 0.12 : 0.09, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xff8a4c, emissive: 0xff8a4c, emissiveIntensity: 0.8 }),
      );
      mesh.position.set(p.x, 0.16, p.z);
      sourceGroup.add(mesh);
      sourceMeshes.push(mesh);
    }
    sourceGroup.visible = labLayer === "air";
  }

  function setCityBuildings(city, buildings = []) {
    clearGroup(buildingGroup, buildingMeshes);
    placeholderBuildings.visible = buildings.length === 0;
    cityCore.visible = buildings.length === 0;
    const material = new THREE.MeshStandardMaterial({
      color: 0x8b97a1,
      roughness: 0.62,
      metalness: 0.08,
      emissive: 0x1a242c,
      emissiveIntensity: 0.22,
    });
    for (const building of buildings) {
      if (!building.ring || building.ring.length < 4) continue;
      const shape = new THREE.Shape();
      building.ring.forEach(([lon, lat], index) => {
        const point = labPoint(city, lat, lon, 118);
        if (index === 0) shape.moveTo(point.x, -point.z);
        else shape.lineTo(point.x, -point.z);
      });
      const height = Math.max(0.14, Math.min(3.4, building.height * 0.032));
      const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false }), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.building = building;
      buildingGroup.add(mesh);
      buildingMeshes.push(mesh);
    }
    if (buildings.length && mode === "lab") {
      camera.position.set(2.1, 2.4, 2.8);
      controls.target.set(0, 0.25, 0);
      controls.minDistance = 1.4;
      controls.maxDistance = 9;
    }
  }

  function setAirZones(city, zones) {
    clearGroup(airGroup, hexMeshes);
    for (const zone of zones) {
      const shape = new THREE.Shape();
      zone.boundary.forEach(([lat, lon], i) => {
        const p = labPoint(city, lat, lon, 118);
        if (i === 0) shape.moveTo(p.x, -p.z);
        else shape.lineTo(p.x, -p.z);
      });
      const mesh = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({
          color: hazeColor(zone.pm25),
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.04;
      mesh.userData.zone = zone;
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(mesh.geometry),
        new THREE.LineBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.55 }),
      );
      edges.rotation.x = -Math.PI / 2;
      edges.position.y = 0.045;
      airGroup.add(mesh, edges);
      hexMeshes.push(mesh);
    }
    setLabLayer(labLayer);
  }

  function addTube(points, color, radius) {
    if (points.length < 2) return;
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, 0.08, p.z)));
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(curve, Math.max(24, points.length), radius, 6, false),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.35 }),
    );
    waterGroup.add(mesh);
    waterMeshes.push(mesh);
    return mesh;
  }

  function setWaterFractals(bodies, score) {
    clearGroup(waterGroup, waterMeshes);
    const color = waterColor(score);
    for (const body of bodies) {
      if (body.kind === "lake") {
        const shape = new THREE.Shape();
        body.path.forEach((p, i) => {
          if (i === 0) shape.moveTo(p.x, -p.z);
          else shape.lineTo(p.x, -p.z);
        });
        const mesh = new THREE.Mesh(
          new THREE.ShapeGeometry(shape),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = 0.05;
        mesh.userData.body = body;
        waterGroup.add(mesh);
        waterMeshes.push(mesh);
      } else {
        const mesh = addTube(body.path, color, body.kind === "coast" ? 0.05 : 0.07);
        if (mesh) mesh.userData.body = body;
        const pick = addTube(body.path, color, 0.28);
        if (pick) {
          pick.material.transparent = true;
          pick.material.opacity = 0.01;
          pick.material.depthWrite = false;
          pick.userData.body = body;
        }
        for (const branch of body.branches) {
          const twig = addTube(branch, color, 0.03);
          if (twig) twig.userData.body = body;
        }
      }
    }
    setLabLayer(labLayer);
  }

  function showLab(city, layer = "air") {
    mode = "lab";
    globeGroup.visible = false;
    spaceGroup.visible = false;
    labGroup.visible = true;
    camera.position.set(6.4, 7.6, 9.2);
    controls.target.set(0, 0.6, 0);
    controls.minDistance = 5;
    controls.maxDistance = 14;
    controls.autoRotate = false;
    const wind = windVector(city.windFrom, city.windKmh);
    windArrow.setDirection(new THREE.Vector3(wind.x, 0, wind.z).normalize());
    windArrow.setLength(1 + city.windKmh * 0.07, 0.24, 0.12);
    cityCore.material.color.setHex(hazeColor(city.pm25));
    cityCore.material.emissive.setHex(hazeColor(city.pm25));
    setLabLayer(layer);
  }

  function attachPuff(puff) {
    if (puff.mesh) return;
    // Shared per-kind materials: cloning per puff leaked ~15 materials a second.
    puff.mesh = new THREE.Mesh(puffGeo, puffMats[puff.kind]);
    airGroup.add(puff.mesh);
  }

  function syncPuffs(puffs) {
    for (const puff of puffs) {
      attachPuff(puff);
      const p = puff.body.translation();
      puff.mesh.position.set(p.x, p.y, p.z);
      puff.mesh.scale.setScalar(Math.min(1.9, 0.7 + puff.age * 0.1));
    }
  }

  function setHaze(load, pm25) {
    const t = Math.min(1, load / 10);
    // Capped so the dome stays inside the city instead of filling the camera.
    hazeDome.scale.setScalar(0.9 + t * 0.5 + Math.min(pm25, 250) / 500);
    hazeDome.material.opacity = 0.05 + t * 0.15;
  }

  function pointerFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  function pickHex(event) {
    if (mode !== "lab" || labLayer !== "air") return null;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointerFromEvent(event), camera);
    const hits = raycaster.intersectObjects(hexMeshes);
    return hits[0]?.object.userData.zone ?? null;
  }

  function pickWater(event) {
    if (mode !== "lab" || labLayer !== "water") return null;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointerFromEvent(event), camera);
    const hits = raycaster.intersectObjects(waterMeshes);
    return hits[0]?.object.userData.body ?? null;
  }

  function pickCity(event) {
    if (mode !== "world") return null;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointerFromEvent(event), camera);
    const hits = raycaster.intersectObjects([...markers.values()]);
    return hits[0]?.object.userData.cityId ?? null;
  }

  function pickSpace(event) {
    if (mode !== "world") return null;
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const projected = new THREE.Vector3();
    let best = null;
    let bestDist = 16;
    for (const object of spaceObjects) {
      if (object.kind === "unknown" || !spaceFilters[object.kind] || !object.last || !inConstellation(object)) continue;
      projected.set(object.last.x, object.last.y, object.last.z).project(camera);
      if (projected.z > 1) continue;
      const sx = (projected.x * 0.5 + 0.5) * rect.width;
      const sy = (-projected.y * 0.5 + 0.5) * rect.height;
      const dist = Math.hypot(sx - mx, sy - my);
      if (dist < bestDist) {
        bestDist = dist;
        best = object;
      }
    }
    return best;
  }

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener("resize", resize);
  showWorld();

  return {
    renderer, scene, camera, controls,
    setMarkers, setSpaceCatalog, setSpaceFilters, setConstellationFilter, updateSpace, showSpaceSelection,
    showWorld, showLab, setLabLayer, setAirZones, setCityBuildings, setAirSources, setDownwindPath, setWaterFractals, setWorldWater, setRoom,
    syncPuffs, setHaze, pickCity, pickSpace, pickHex, pickWater, pickWorldWater,
  };
}
