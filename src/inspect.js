import * as THREE from "three";
import { createDetailedModel } from "./orbitModels.js";

export function createOrbitInspect(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  camera.position.set(2.6, 1.3, 3.4);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xb7c6d2, 0.7));
  const sun = new THREE.DirectionalLight(0xffe2b8, 1.6);
  sun.position.set(-3, 2, 4);
  scene.add(sun);

  let model = null;

  function resize() {
    const width = canvas.clientWidth || 250;
    const height = canvas.clientHeight || 180;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function clear() {
    if (!model) return;
    scene.remove(model);
    model.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
    model = null;
  }

  function show(object) {
    clear();
    if (!object) {
      canvas.hidden = true;
      return;
    }
    canvas.hidden = false;
    resize();
    model = createDetailedModel(object);
    scene.add(model);
  }

  function frame() {
    if (!model || canvas.hidden) return;
    model.rotation.y += 0.012;
    model.rotation.x = 0.18;
    renderer.render(scene, camera);
  }

  canvas.hidden = true;
  resize();
  window.addEventListener("resize", resize);
  return { show, frame, clear };
}
