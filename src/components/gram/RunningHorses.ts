import * as THREE from 'three';

/** Articulated glass horses share the stage material and one animation clock. */
export function buildRunningHorses(material: THREE.Material) {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const horses: { root: THREE.Group; legs: THREE.Group[]; knees: THREE.Group[]; tail: THREE.Group; phase: number }[] = [];
  const oval = new THREE.SphereGeometry(1, 16, 10);
  const limb = new THREE.CylinderGeometry(0.055, 0.038, 0.43, 8);
  const ear = new THREE.ConeGeometry(0.07, 0.24, 8);
  geometries.push(oval, limb, ear);
  const mesh = (parent: THREE.Group, geometry: THREE.BufferGeometry, position: [number, number, number], scale: [number, number, number], angle = 0) => {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(...position);
    part.scale.set(...scale);
    part.rotation.z = angle;
    parent.add(part);
  };
  for (let i = 0; i < 3; i++) {
    const root = new THREE.Group();
    root.scale.setScalar(i === 0 ? 0.85 : 0.62);
    group.add(root);
    // Barrel, powerful shoulder and haunch, long raised neck, muzzle and ears.
    mesh(root, oval, [0, 0.2, 0], [0.69, 0.29, 0.24]);
    mesh(root, oval, [0.42, 0.23, 0], [0.26, 0.34, 0.23]);
    mesh(root, oval, [-0.47, 0.23, 0], [0.29, 0.31, 0.25]);
    mesh(root, oval, [0.62, 0.62, 0], [0.18, 0.49, 0.16], -0.42);
    mesh(root, oval, [0.83, 0.99, 0], [0.25, 0.16, 0.13], -0.2);
    mesh(root, oval, [1.02, 0.89, 0], [0.2, 0.11, 0.11], -0.45);
    for (const z of [-0.09, 0.09]) mesh(root, ear, [0.77, 1.2, z], [1, 1, 0.7], -0.2);
    for (let m = 0; m < 6; m++) {
      mesh(root, oval, [0.37 + m * 0.045, 0.47 + m * 0.105, 0], [0.12, 0.17, 0.19], -0.7);
    }
    const tail = new THREE.Group();
    tail.position.set(-0.65, 0.37, 0);
    mesh(tail, oval, [-0.32, -0.04, 0], [0.4, 0.08, 0.09], 0.22);
    mesh(tail, oval, [-0.55, -0.12, 0], [0.21, 0.11, 0.09], 0.4);
    root.add(tail);
    const legs: THREE.Group[] = [], knees: THREE.Group[] = [];
    for (let l = 0; l < 4; l++) {
      const leg = new THREE.Group();
      leg.position.set(l < 2 ? 0.43 : -0.48, 0.09, l % 2 ? 0.17 : -0.17);
      mesh(leg, limb, [0, -0.2, 0], [1.6, 1, 1.5]);
      const knee = new THREE.Group();
      knee.position.y = -0.4;
      mesh(knee, limb, [0, -0.2, 0], [0.85, 1, 0.9]);
      mesh(knee, oval, [0.045, -0.42, 0], [0.105, 0.065, 0.075]);
      leg.add(knee);
      root.add(leg);
      legs.push(leg);
      knees.push(knee);
    }
    horses.push({ root, legs, knees, tail, phase: i * 1.7 });
  }
  return {
    name: 'home' as const, group, geometries,
    update(elapsed: number, _dt: number) {
      horses.forEach((horse, i) => {
        const stride = elapsed * 8 + horse.phase;
        const travel = ((elapsed * 0.27 + i * 0.31) % 1) * 3.5 - 1.75;
        horse.root.position.set(travel, (i - 1) * 0.78 + Math.sin(stride * 2) * 0.045, -i * 0.25);
        horse.root.rotation.z = Math.sin(stride) * 0.035;
        horse.tail.rotation.z = Math.sin(stride + 1) * 0.18;
        horse.legs.forEach((leg, l) => {
          const beat = stride + (l % 2 ? 0.65 : 0) + (l < 2 ? 0 : Math.PI);
          leg.rotation.z = Math.sin(beat) * 0.85;
          const knee = horse.knees[l];
          if (knee) knee.rotation.z = (l < 2 ? 1 : -1) * Math.max(0, Math.cos(beat)) * 1.05;
        });
      });
    },
  };
}