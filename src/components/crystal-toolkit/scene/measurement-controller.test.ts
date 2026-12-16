import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import {
  MEASUREMENTS_GROUP_NAME,
  buildAngleArcGeometryData,
  computeBondAngle,
  computeDihedralAngle,
  computeDistance,
  createMeasurementController,
  type SceneMeasurementAtom,
  type SceneMeasurementSnapshot
} from './measurement-controller';

function makeAtom(
  id: string,
  position: [number, number, number],
  element = 'Mo',
  radius = 0.6
): SceneMeasurementAtom {
  return {
    id,
    position,
    radius,
    element,
    label: `${element} #${id}`
  };
}

describe('measurement geometry math', () => {
  it('computes Euclidean distance accurately', () => {
    expect(computeDistance([0, 0, 0], [3, 4, 0])).toBeCloseTo(5, 6);
    expect(computeDistance([1, 2, 3], [1, 2, 3])).toBe(0);
  });

  it('computes bond angle ∠ABC accurately for right, linear, and 60° geometries', () => {
    expect(computeBondAngle([1, 0, 0], [0, 0, 0], [0, 1, 0])).toBeCloseTo(90, 6);
    expect(computeBondAngle([-1, 0, 0], [0, 0, 0], [1, 0, 0])).toBeCloseTo(180, 6);
    expect(
      computeBondAngle([1, 0, 0], [0, 0, 0], [0.5, Math.sqrt(3) / 2, 0])
    ).toBeCloseTo(60, 6);
  });

  it('computes signed dihedral angle A–B–C–D accurately for cis, trans, and ±90° torsions', () => {
    // Cis (0°)
    expect(
      computeDihedralAngle([0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0])
    ).toBeCloseTo(0, 5);
    // Trans (180°)
    expect(
      Math.abs(computeDihedralAngle([0, 1, 0], [0, 0, 0], [1, 0, 0], [1, -1, 0]))
    ).toBeCloseTo(180, 5);
    // 90° torsion
    expect(
      Math.abs(computeDihedralAngle([0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]))
    ).toBeCloseTo(90, 5);
  });

  it('builds smooth angle arc points and label anchor in the ABC plane', () => {
    const { arcPoints, labelPosition } = buildAngleArcGeometryData(
      [2, 0, 0],
      [0, 0, 0],
      [0, 2, 0],
      16
    );
    expect(arcPoints).toHaveLength(17);
    expect(labelPosition.x).toBeGreaterThan(0);
    expect(labelPosition.y).toBeGreaterThan(0);
    expect(labelPosition.z).toBeCloseTo(0, 6);
  });
});

describe('createMeasurementController', () => {
  it('measures bond lengths on 2-atom picks and renders overlay objects', () => {
    const rootScene = new THREE.Scene();
    const controller = createMeasurementController(rootScene);
    const onChange = vi.fn<(snapshot: SceneMeasurementSnapshot) => void>();

    controller.configure({ enabled: true, mode: 'distance' }, onChange);
    expect(controller.isEnabled()).toBe(true);
    expect(controller.shouldSuppressSelectionIndicator()).toBe(true);
    expect(controller.getGroup().name).toBe(MEASUREMENTS_GROUP_NAME);

    const a1 = makeAtom('1', [0, 0, 0], 'Mo');
    const a2 = makeAtom('2', [0, 0, 2.41], 'S');

    expect(controller.pickAtom(a1)).toBe(true);
    expect(controller.getSnapshot().draftAtoms).toHaveLength(1);
    // Duplicate click on the exact same atom is ignored.
    expect(controller.pickAtom(a1)).toBe(false);

    expect(controller.pickAtom(a2)).toBe(true);
    const snapshot = controller.getSnapshot();
    expect(snapshot.draftAtoms).toHaveLength(0);
    expect(snapshot.measurements).toHaveLength(1);
    expect(snapshot.measurements[0].kind).toBe('distance');
    expect(snapshot.measurements[0].value).toBeCloseTo(2.41, 4);
    expect(snapshot.measurements[0].formattedValue).toBe('2.41 Å');
    expect(controller.getGroup().visible).toBe(true);
    expect(controller.getGroup().children.length).toBeGreaterThan(0);

    controller.destroy();
    expect(rootScene.getObjectByName(MEASUREMENTS_GROUP_NAME)).toBeUndefined();
  });

  it('measures bond angles on 3-atom picks and dihedral angles on 4-atom picks', () => {
    const rootScene = new THREE.Scene();
    const controller = createMeasurementController(rootScene);
    controller.configure({ enabled: true, mode: 'angle', keepMultiple: true });

    controller.pickAtom(makeAtom('1', [1, 0, 0], 'S'));
    controller.pickAtom(makeAtom('2', [0, 0, 0], 'Mo'));
    controller.pickAtom(makeAtom('3', [0, 1, 0], 'S'));

    const angleSnap = controller.getSnapshot();
    expect(angleSnap.measurements).toHaveLength(1);
    expect(angleSnap.measurements[0].kind).toBe('angle');
    expect(angleSnap.measurements[0].value).toBeCloseTo(90, 4);
    expect(angleSnap.measurements[0].formattedValue).toBe('90.0°');

    controller.configure({ enabled: true, mode: 'dihedral', keepMultiple: true });
    controller.pickAtom(makeAtom('1', [0, 1, 0], 'S'));
    controller.pickAtom(makeAtom('2', [0, 0, 0], 'Mo'));
    controller.pickAtom(makeAtom('3', [1, 0, 0], 'Mo'));
    controller.pickAtom(makeAtom('4', [1, 0, 1], 'S'));

    const dihedralSnap = controller.getSnapshot();
    expect(dihedralSnap.measurements).toHaveLength(2);
    expect(dihedralSnap.measurements[1].kind).toBe('dihedral');
    expect(Math.abs(dihedralSnap.measurements[1].value)).toBeCloseTo(90, 4);

    controller.destroy();
  });

  it('automatically clears the previous measurement when starting a new pick by default (keepMultiple: false)', () => {
    const rootScene = new THREE.Scene();
    const controller = createMeasurementController(rootScene);
    controller.configure({ enabled: true, mode: 'distance' });

    controller.pickAtom(makeAtom('1', [0, 0, 0], 'Mo'));
    controller.pickAtom(makeAtom('2', [0, 0, 2.4], 'S'));
    expect(controller.getSnapshot().measurements).toHaveLength(1);

    // Clicking the first atom of the next measurement immediately clears the old annotation.
    controller.pickAtom(makeAtom('3', [1, 0, 0], 'Mo'));
    expect(controller.getSnapshot().measurements).toHaveLength(0);
    expect(controller.getSnapshot().draftAtoms).toHaveLength(1);

    controller.pickAtom(makeAtom('4', [1, 0, 1.8], 'S'));
    expect(controller.getSnapshot().measurements).toHaveLength(1);
    expect(controller.getSnapshot().measurements[0].formattedValue).toBe('1.80 Å');

    // Switching mode clears previous measurement when keepMultiple is false.
    controller.configure({ enabled: true, mode: 'angle' });
    expect(controller.getSnapshot().measurements).toHaveLength(0);

    controller.destroy();
  });

  it('supports keepMultiple: false, removeMeasurement, clearDraft, clearMeasurements, and precision updates', () => {
    const rootScene = new THREE.Scene();
    const controller = createMeasurementController(rootScene);
    controller.configure({
      enabled: true,
      mode: 'distance',
      keepMultiple: false,
      style: { distancePrecision: 3 }
    });

    controller.pickAtom(makeAtom('1', [0, 0, 0]));
    controller.pickAtom(makeAtom('2', [0, 0, 2.3456]));
    expect(controller.getSnapshot().measurements[0].formattedValue).toBe('2.346 Å');

    controller.pickAtom(makeAtom('3', [0, 0, 0]));
    controller.pickAtom(makeAtom('4', [0, 0, 1.5]));
    expect(controller.getSnapshot().measurements).toHaveLength(1);
    expect(controller.getSnapshot().measurements[0].formattedValue).toBe('1.500 Å');

    // Precision change updates existing formatted values.
    controller.configure({
      enabled: true,
      mode: 'distance',
      keepMultiple: false,
      style: { distancePrecision: 1 }
    });
    expect(controller.getSnapshot().measurements[0].formattedValue).toBe('1.5 Å');

    // Single removal, then draft clear
    const id = controller.getSnapshot().measurements[0].id;
    expect(controller.removeMeasurement(id)).toBe(true);
    expect(controller.getSnapshot().measurements).toHaveLength(0);

    controller.pickAtom(makeAtom('5', [1, 1, 1]));
    expect(controller.clearDraft()).toBe(true);
    expect(controller.getSnapshot().draftAtoms).toHaveLength(0);

    controller.pickAtom(makeAtom('1', [0, 0, 0]));
    controller.pickAtom(makeAtom('2', [1, 0, 0]));
    expect(controller.clearMeasurements()).toBe(true);
    expect(controller.getSnapshot().measurements).toHaveLength(0);
    expect(controller.getGroup().visible).toBe(false);

    controller.destroy();
  });

  it('dims background meshes and hides polyhedra surfaces on completion, then restores cleanly', () => {
    const rootScene = new THREE.Scene();
    const crystalRoot = new THREE.Group();
    const sphereHost = new THREE.Object3D();
    const sphereMat = new THREE.MeshStandardMaterial({ color: '#334155' });
    const sphereMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5), sphereMat);
    sphereHost.add(sphereMesh);

    const surfaceHost = new THREE.Object3D();
    const surfaceMat = new THREE.MeshStandardMaterial({
      color: '#0284c7',
      transparent: true,
      opacity: 0.4
    });
    const surfaceMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), surfaceMat);
    surfaceHost.add(surfaceMesh);

    crystalRoot.add(sphereHost, surfaceHost);
    rootScene.add(crystalRoot);

    const controller = createMeasurementController(rootScene);
    controller.setFocusContext({
      rootObject: crystalRoot,
      threeUUIDToJsonObject: {
        [sphereHost.uuid]: { type: 'spheres' },
        [surfaceHost.uuid]: { type: 'convex' }
      }
    });
    controller.configure({ enabled: true, mode: 'distance' });

    // During draft pick: no dimming yet so the user can pick the next atom easily.
    controller.pickAtom(makeAtom('1', [0, 0, 0]));
    expect(controller.isDimmingActive()).toBe(false);
    expect(sphereMesh.material).toBe(sphereMat);
    expect(surfaceMesh.visible).toBe(true);

    // Completed measurement: surrounding spheres dimmed (via cloned material), polyhedra hidden.
    controller.pickAtom(makeAtom('2', [0, 0, 2.4]));
    expect(controller.isDimmingActive()).toBe(true);
    expect(sphereMesh.material).not.toBe(sphereMat);
    expect((sphereMesh.material as THREE.Material).opacity).toBeCloseTo(0.22, 4);
    expect(surfaceMesh.visible).toBe(false);
    // Shared original material must remain untouched.
    expect(sphereMat.opacity).toBe(1);

    // Starting next pick immediately restores original materials and polyhedra visibility.
    controller.pickAtom(makeAtom('3', [1, 0, 0]));
    expect(controller.isDimmingActive()).toBe(false);
    expect(sphereMesh.material).toBe(sphereMat);
    expect(surfaceMesh.visible).toBe(true);

    // Multi-measurement mode disables dimming by default unless explicitly enabled.
    controller.configure({ enabled: true, mode: 'distance', keepMultiple: true });
    controller.pickAtom(makeAtom('1', [0, 0, 0]));
    controller.pickAtom(makeAtom('2', [0, 0, 2.4]));
    expect(controller.isDimmingActive()).toBe(false);
    expect(surfaceMesh.visible).toBe(true);

    controller.destroy();
  });

  it('invokes onBeforeDimChange before capturing or restoring dimmed materials so hover tints never stick', () => {
    const rootScene = new THREE.Scene();
    const crystalRoot = new THREE.Group();
    const sphereHost = new THREE.Object3D();
    const baseHex = '#c89b2c';
    const hoverHex = '#ffff55';
    const sphereMat = new THREE.MeshStandardMaterial({ color: baseHex });
    const sphereMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5), sphereMat);
    sphereHost.add(sphereMesh);
    crystalRoot.add(sphereHost);
    rootScene.add(crystalRoot);

    let hovered = false;
    const clearHover = () => {
      if (!hovered) return;
      hovered = false;
      (sphereMesh.material as THREE.MeshStandardMaterial).color.set(baseHex);
    };

    const controller = createMeasurementController(rootScene, {
      onBeforeDimChange: clearHover
    });
    controller.setFocusContext({
      rootObject: crystalRoot,
      threeUUIDToJsonObject: { [sphereHost.uuid]: { type: 'spheres' } }
    });
    controller.configure({ enabled: true, mode: 'distance' });

    // Simulate hovering over the atom right as the user clicks to complete the measurement.
    controller.pickAtom(makeAtom('1', [0, 0, 0]));
    hovered = true;
    sphereMat.color.set(hoverHex);
    controller.pickAtom(makeAtom('2', [0, 0, 2.4]));

    expect(controller.isDimmingActive()).toBe(true);
    expect(hovered).toBe(false);
    // Original material must have been restored to baseHex BEFORE dimming swapped it out.
    expect(`#${sphereMat.color.getHexString()}`).toBe(baseHex);

    // Closing measurement mode restores the clean base-colored original material immediately.
    controller.configure({ enabled: false, mode: 'distance' });
    expect(controller.isDimmingActive()).toBe(false);
    expect(sphereMesh.material).toBe(sphereMat);
    expect(`#${(sphereMesh.material as THREE.MeshStandardMaterial).color.getHexString()}`).toBe(
      baseHex
    );

    controller.destroy();
  });
});
