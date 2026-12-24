import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaults } from './constants';
import { createInsetController } from './inset-helper';
import { ThreeBuilder } from './three_builder';

const axisJson: Parameters<typeof createInsetController>[1] = {
  name: 'axes',
  contents: [
    {
      type: 'arrows',
      positionPairs: [[[0, 0, 0], [1, 0, 0]]],
      color: 'red',
      radius: 0.07,
      headLength: 0.24,
      headWidth: 0.14
    },
    {
      type: 'arrows',
      positionPairs: [[[0, 0, 0], [0, 1, 0]]],
      color: 'green',
      radius: 0.07,
      headLength: 0.24,
      headWidth: 0.14
    },
    {
      type: 'arrows',
      positionPairs: [[[0, 0, 0], [0, 0, 1]]],
      color: 'blue',
      radius: 0.07,
      headLength: 0.24,
      headWidth: 0.14
    }
  ]
};

const createAxis = (builder: ThreeBuilder) => {
  const axis = new THREE.Object3D();
  axisJson.contents?.forEach((objectJson) =>
    axis.add(builder.makeObject(objectJson as Record<string, any>, new THREE.Object3D()))
  );
  return axis;
};

const getArrowRadius = (axis: THREE.Object3D) =>
  ((axis.children[0].children[0] as THREE.Mesh).geometry as THREE.CylinderGeometry).parameters.radiusTop;

describe('Inset controller', () => {
  it('keeps the axis scale stable after returning from a selected object', () => {
    const builder = new ThreeBuilder(defaults);
    const axis = createAxis(builder);
    const baseScene = new THREE.Scene();
    const lights = new THREE.Object3D();
    lights.name = 'lights';
    baseScene.add(lights);
    const controller = createInsetController(
      axis,
      structuredClone(axisJson),
      baseScene,
      [0, 0, 4],
      new THREE.OrthographicCamera()
    );
    const selectedObject = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());

    controller.showAxis();
    const initialRadius = getArrowRadius(axis);

    controller.showObject([selectedObject]);
    controller.showAxis();

    expect(getArrowRadius(axis)).toBeCloseTo(initialRadius);
  });

  it('adds a/b/c tip label sprites for axis arrows and hides them while showing selected objects', () => {
    const builder = new ThreeBuilder(defaults);
    const axis = createAxis(builder);
    const baseScene = new THREE.Scene();
    const lights = new THREE.Object3D();
    lights.name = 'lights';
    baseScene.add(lights);
    const controller = createInsetController(
      axis,
      structuredClone(axisJson),
      baseScene,
      [0, 0, 0],
      new THREE.OrthographicCamera()
    );

    const insetScene = axis.parent as THREE.Scene;
    const labelsGroup = insetScene.getObjectByName('mcv-axis-labels') as THREE.Group | undefined;
    expect(labelsGroup).toBeDefined();
    expect(labelsGroup?.visible).toBe(true);
    expect(labelsGroup?.children.map((child) => child.name)).toEqual([
      'mcv-axis-label-a',
      'mcv-axis-label-b',
      'mcv-axis-label-c'
    ]);

    const labelA = labelsGroup?.getObjectByName('mcv-axis-label-a');
    expect(labelA?.position.x).toBeGreaterThan(1);
    expect(labelA?.position.y).toBeCloseTo(0);
    expect(labelA?.position.z).toBeCloseTo(0);

    const selectedObject = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.MeshBasicMaterial());
    controller.showObject([selectedObject]);
    expect(labelsGroup?.visible).toBe(false);

    controller.showAxis();
    expect(labelsGroup?.visible).toBe(true);
  });
});
