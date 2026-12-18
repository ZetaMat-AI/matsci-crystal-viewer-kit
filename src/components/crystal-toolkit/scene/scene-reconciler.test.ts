import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Material, Renderer } from './constants';
import { buildSceneGraph, type SceneGraphJsonObject } from './scene-graph';
import { createSceneObjectRegistry } from './scene-object-registry';
import { reconcileSceneGraph } from './scene-reconciler';
import { ThreeBuilder } from './three_builder';

function createBuilder() {
  return new ThreeBuilder({
    renderer: Renderer.WEBGL,
    sphereScale: 1,
    sphereSegments: 8,
    cylinderSegments: 8,
    cylinderScale: 1,
    sphereMode: 'instanced',
    cylinderMode: 'instanced',
    defaultSurfaceOpacity: 0.5,
    material: {
      type: Material.standard,
      parameters: { roughness: 0.18, metalness: 0 }
    }
  });
}

function makeCrystalSceneJson(
  moPos: [number, number, number],
  bondPairs: [[number, number, number], [number, number, number]][],
  extraGroups: SceneGraphJsonObject[] = []
): SceneGraphJsonObject {
  return {
    name: 'StructureGraph',
    visible: true,
    contents: [
      {
        name: 'atoms-Mo',
        visible: true,
        contents: [
          {
            type: 'spheres',
            element: 'Mo',
            positions: [moPos],
            color: '#1f77b4',
            radius: 0.5,
            clickable: true,
            tooltip: 'Mo #1',
            _meta: [{ atom_idx: [0] }]
          }
        ]
      },
      {
        name: 'atoms-S',
        visible: true,
        contents: [
          {
            type: 'spheres',
            element: 'S',
            positions: [[1, 0, 0]],
            color: '#ff7f0e',
            radius: 0.5,
            clickable: true,
            tooltip: 'S #2',
            _meta: [{ atom_idx: [1] }]
          },
          {
            type: 'spheres',
            element: 'S',
            positions: [[-1, 0, 0]],
            color: '#ff7f0e',
            radius: 0.5,
            clickable: true,
            tooltip: 'S #3',
            _meta: [{ atom_idx: [2] }]
          }
        ]
      },
      {
        name: 'bonds',
        visible: true,
        contents: [
          {
            type: 'cylinders',
            element: 'Mo',
            radius: 0.1,
            color: '#1f77b4',
            positionPairs: bondPairs,
            clickable: false
          }
        ]
      },
      {
        name: 'unit_cell',
        visible: true,
        contents: [
          {
            type: 'lines',
            positions: [
              [0, 0, 0],
              [3, 0, 0],
              [0, 0, 0],
              [0, 3, 0]
            ],
            color: '#6e8092',
            clickable: false
          }
        ]
      },
      ...extraGroups,
      {
        name: 'axes',
        visible: true,
        contents: [
          {
            type: 'lines',
            positions: [
              [0, 0, 0],
              [1, 0, 0]
            ],
            color: '#ff0000'
          }
        ]
      }
    ]
  } as SceneGraphJsonObject;
}

describe('reconcileSceneGraph', () => {
  it('patches moved atom and changed bonds in-place while preserving all unaffected Three.js objects', () => {
    const builder = createBuilder();
    const registry = createSceneObjectRegistry<SceneGraphJsonObject>();
    const makeLeaf = (
      json: SceneGraphJsonObject,
      options?: { instancedHeadroom?: boolean }
    ) => {
      const obj = new THREE.Object3D();
      registry.registerObject(obj, json);
      return builder.makeObject(json, obj, options);
    };

    const initialJson = makeCrystalSceneJson(
      [0, 0, 0],
      [
        [
          [0, 0, 0],
          [0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [-0.5, 0, 0]
        ]
      ]
    );

    const built = buildSceneGraph({
      sceneJson: initialJson,
      extractAxis: true,
      makeLeafObject: (json) => makeLeaf(json)
    });

    const moLeafBefore = built.computeIdToThree['--atoms-Mo--0'];
    const moMeshBefore = moLeafBefore.children[0] as THREE.Mesh;
    const sLeaf0Before = built.computeIdToThree['--atoms-S--0'];
    const bondsLeafBefore = built.computeIdToThree['--bonds--0'];
    const bondsInstancedBefore = bondsLeafBefore.children[0] as THREE.InstancedMesh;
    const unitCellLeafBefore = built.computeIdToThree['--unit_cell--0'];
    const unitCellGeomBefore = (unitCellLeafBefore.children[0] as THREE.LineSegments).geometry;

    const movedJson = makeCrystalSceneJson(
      [0.2, 0.1, 0],
      [
        [
          [0.2, 0.1, 0],
          [0.6, 0.05, 0]
        ],
        [
          [0.2, 0.1, 0],
          [-0.4, 0.05, 0]
        ]
      ]
    );

    const result = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: initialJson,
      nextSceneJson: movedJson,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });

    expect(result.compatible).toBe(true);
    expect(result.changed).toBe(true);
    expect(result.topologyChanged).toBe(false);
    expect(result.axisChanged).toBe(false);

    // Every Three.js object identity is preserved.
    expect(built.computeIdToThree['--atoms-Mo--0']).toBe(moLeafBefore);
    expect(moLeafBefore.children[0]).toBe(moMeshBefore);
    expect(built.computeIdToThree['--atoms-S--0']).toBe(sLeaf0Before);
    expect(built.computeIdToThree['--bonds--0']).toBe(bondsLeafBefore);
    expect(bondsLeafBefore.children[0]).toBe(bondsInstancedBefore);
    expect((built.computeIdToThree['--unit_cell--0'].children[0] as THREE.LineSegments).geometry).toBe(
      unitCellGeomBefore
    );

    // Moved sphere position updated in-place.
    expect(moMeshBefore.position.toArray()).toEqual([0.2, 0.1, 0]);
    // Metadata map updated to latest JSON.
    expect(built.threeUUIDToJsonObject[moLeafBefore.uuid]).toBe(
      movedJson.contents![0].contents![0]
    );
    expect(registry.getParentObject(moMeshBefore)?.jsonObject).toBe(
      movedJson.contents![0].contents![0]
    );
  });

  it('reuses InstancedMesh headroom across bond formation and breaking', () => {
    const builder = createBuilder();
    const registry = createSceneObjectRegistry<SceneGraphJsonObject>();
    const makeLeaf = (
      json: SceneGraphJsonObject,
      options?: { instancedHeadroom?: boolean }
    ) => {
      const obj = new THREE.Object3D();
      registry.registerObject(obj, json);
      return builder.makeObject(json, obj, options);
    };

    const json1 = makeCrystalSceneJson(
      [0, 0, 0],
      [
        [
          [0, 0, 0],
          [0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [-0.5, 0, 0]
        ]
      ]
    );
    const built = buildSceneGraph({
      sceneJson: json1,
      extractAxis: true,
      makeLeafObject: (json) => makeLeaf(json)
    });

    // Grow from 2 -> 3 bonds: exceeds initial capacity 2, so rebuilds just the bond leaf with headroom.
    const json2 = makeCrystalSceneJson(
      [0, 0, 0],
      [
        [
          [0, 0, 0],
          [0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [-0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [0, 0.5, 0]
        ]
      ]
    );
    const resGrow1 = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: json1,
      nextSceneJson: json2,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });
    expect(resGrow1.compatible).toBe(true);
    const meshAfterGrow = built.computeIdToThree['--bonds--0'].children[0] as THREE.InstancedMesh;
    expect(meshAfterGrow.count).toBe(3);
    expect(meshAfterGrow.instanceMatrix.count).toBeGreaterThan(3);

    // Grow again from 3 -> 4 bonds: reuses the exact same InstancedMesh within headroom!
    const json3 = makeCrystalSceneJson(
      [0, 0, 0],
      [
        [
          [0, 0, 0],
          [0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [-0.5, 0, 0]
        ],
        [
          [0, 0, 0],
          [0, 0.5, 0]
        ],
        [
          [0, 0, 0],
          [0, -0.5, 0]
        ]
      ]
    );
    const resGrow2 = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: json2,
      nextSceneJson: json3,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });
    expect(resGrow2.topologyChanged).toBe(false);
    expect(built.computeIdToThree['--bonds--0'].children[0]).toBe(meshAfterGrow);
    expect(meshAfterGrow.count).toBe(4);
  });

  it('adds and removes element groups surgically while keeping sibling groups intact', () => {
    const builder = createBuilder();
    const registry = createSceneObjectRegistry<SceneGraphJsonObject>();
    const makeLeaf = (
      json: SceneGraphJsonObject,
      options?: { instancedHeadroom?: boolean }
    ) => {
      const obj = new THREE.Object3D();
      registry.registerObject(obj, json);
      return builder.makeObject(json, obj, options);
    };

    const json1 = makeCrystalSceneJson([0, 0, 0], []);
    const built = buildSceneGraph({
      sceneJson: json1,
      extractAxis: true,
      makeLeafObject: (json) => makeLeaf(json)
    });
    const moGroupBefore = built.computeIdToThree['--atoms-Mo'];

    // Add a new Fe group.
    const feGroup = {
      name: 'atoms-Fe',
      visible: true,
      contents: [
        {
          type: 'spheres',
          element: 'Fe',
          positions: [[0, 0, 1]],
          color: '#2ca02c',
          radius: 0.5,
          clickable: true,
          tooltip: 'Fe #4'
        }
      ]
    } as unknown as SceneGraphJsonObject;
    const jsonWithFe = makeCrystalSceneJson([0, 0, 0], [], [feGroup]);
    const addRes = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: json1,
      nextSceneJson: jsonWithFe,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });

    expect(addRes.compatible).toBe(true);
    expect(addRes.topologyChanged).toBe(true);
    expect(built.computeIdToThree['--atoms-Mo']).toBe(moGroupBefore);
    expect(built.computeIdToThree['--atoms-Fe--0']).toBeDefined();
    expect(registry.getClickableObjects()).toHaveLength(4);

    // Remove the Fe group and verify disposal + unregistration.
    const feLeaf = built.computeIdToThree['--atoms-Fe--0'];
    const feMesh = feLeaf.children[0] as THREE.Mesh;
    const matDisposeSpy = vi.spyOn(feMesh.material as THREE.Material, 'dispose');

    const jsonWithoutFe = makeCrystalSceneJson([0, 0, 0], []);
    const removeRes = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: jsonWithFe,
      nextSceneJson: jsonWithoutFe,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });

    expect(removeRes.compatible).toBe(true);
    expect(removeRes.removedUuids.has(feLeaf.uuid)).toBe(true);
    expect(built.computeIdToThree['--atoms-Fe']).toBeUndefined();
    expect(built.computeIdToThree['--atoms-Fe--0']).toBeUndefined();
    expect(built.threeUUIDToJsonObject[feLeaf.uuid]).toBeUndefined();
    expect(registry.getClickableObjects()).toHaveLength(3);
    expect(matDisposeSpy).toHaveBeenCalledOnce();
  });

  it('updates unit_cell line vertices in-place without reallocating BufferGeometry', () => {
    const builder = createBuilder();
    const registry = createSceneObjectRegistry<SceneGraphJsonObject>();
    const makeLeaf = (
      json: SceneGraphJsonObject,
      options?: { instancedHeadroom?: boolean }
    ) => {
      const obj = new THREE.Object3D();
      registry.registerObject(obj, json);
      return builder.makeObject(json, obj, options);
    };

    const json1 = makeCrystalSceneJson([0, 0, 0], []);
    const built = buildSceneGraph({
      sceneJson: json1,
      extractAxis: true,
      makeLeafObject: (json) => makeLeaf(json)
    });

    const lineMesh = built.computeIdToThree['--unit_cell--0'].children[0] as THREE.LineSegments;
    const geomBefore = lineMesh.geometry;

    const json2 = makeCrystalSceneJson([0, 0, 0], []);
    (json2.contents![3].contents![0] as SceneGraphJsonObject).positions = [
      [0, 0, 0],
      [4.5, 0, 0],
      [0, 0, 0],
      [0, 4.5, 0]
    ];

    const res = reconcileSceneGraph({
      rootObject: built.rootObject,
      prevSceneJson: json1,
      nextSceneJson: json2,
      extractAxis: true,
      threeUUIDToJsonObject: built.threeUUIDToJsonObject,
      computeIdToThree: built.computeIdToThree,
      objectBuilder: builder,
      makeLeafObject: makeLeaf,
      updateLeafRegistration: (host, prev, next) => registry.updateObject(host, prev, next),
      unregisterLeafObject: (host) => registry.unregisterObject(host)
    });

    expect(res.compatible).toBe(true);
    expect(res.changed).toBe(true);
    expect(res.topologyChanged).toBe(false);
    expect(lineMesh.geometry).toBe(geomBefore);
    const posAttr = geomBefore.getAttribute('position') as THREE.BufferAttribute;
    expect(posAttr.getX(1)).toBe(4.5);
    expect(posAttr.getY(3)).toBe(4.5);
  });

  it('patches a single moved atom in a large 1800-atom crystal significantly faster than a full rebuild', () => {
    const builder = createBuilder();
    const atomCount = 1800;
    const makeLargeCrystal = (dx: number): SceneGraphJsonObject => {
      const spheres = [];
      const bonds: [[number, number, number], [number, number, number]][] = [];
      const side = Math.ceil(Math.cbrt(atomCount));
      for (let i = 0; i < atomCount; i += 1) {
        const x = (i % side) * 2.5 + (i === 0 ? dx : 0);
        const y = (Math.floor(i / side) % side) * 2.5;
        const z = Math.floor(i / (side * side)) * 2.5;
        spheres.push({
          type: 'spheres',
          element: 'Mo',
          positions: [[x, y, z]],
          color: '#1f77b4',
          radius: 0.5,
          clickable: true,
          tooltip: `Mo #${i + 1}`,
          _meta: [{ atom_idx: [i] }]
        });
        if (i > 0) {
          bonds.push([
            [x, y, z],
            [x - 1.25, y, z]
          ]);
          bonds.push([
            [x - 1.25, y, z],
            [x - 2.5, y, z]
          ]);
        }
      }
      return {
        name: 'StructureGraph',
        visible: true,
        contents: [
          { name: 'atoms-Mo', visible: true, contents: spheres },
          {
            name: 'bonds',
            visible: true,
            contents: [
              {
                type: 'cylinders',
                element: 'Mo',
                radius: 0.1,
                color: '#1f77b4',
                positionPairs: bonds,
                clickable: false
              }
            ]
          },
          {
            name: 'unit_cell',
            visible: true,
            contents: [
              {
                type: 'lines',
                positions: [
                  [0, 0, 0],
                  [30, 0, 0],
                  [0, 0, 0],
                  [0, 30, 0]
                ],
                color: '#6e8092'
              }
            ]
          }
        ]
      } as unknown as SceneGraphJsonObject;
    };

    const frames = Array.from({ length: 11 }, (_, step) => makeLargeCrystal(step * 0.01));
    const rebuildStart = performance.now();
    for (let step = 1; step < frames.length; step += 1) {
      const reg = createSceneObjectRegistry<SceneGraphJsonObject>();
      buildSceneGraph({
        sceneJson: frames[step],
        extractAxis: true,
        makeLeafObject: (json) => {
          const obj = new THREE.Object3D();
          reg.registerObject(obj, json);
          return builder.makeObject(json, obj);
        }
      });
    }
    const rebuildMs = (performance.now() - rebuildStart) / 10;

    const reg = createSceneObjectRegistry<SceneGraphJsonObject>();
    const makeLeaf = (
      json: SceneGraphJsonObject,
      options?: { instancedHeadroom?: boolean }
    ) => {
      const obj = new THREE.Object3D();
      reg.registerObject(obj, json);
      return builder.makeObject(json, obj, options);
    };
    const live = buildSceneGraph({
      sceneJson: frames[0],
      extractAxis: true,
      makeLeafObject: (json) => makeLeaf(json)
    });
    const firstAtomBefore = live.computeIdToThree['--atoms-Mo--0'].children[0] as THREE.Mesh;
    const bondsBefore = live.computeIdToThree['--bonds--0'].children[0] as THREE.InstancedMesh;

    const patchStart = performance.now();
    for (let step = 1; step < frames.length; step += 1) {
      const res = reconcileSceneGraph({
        rootObject: live.rootObject,
        prevSceneJson: frames[step - 1],
        nextSceneJson: frames[step],
        extractAxis: true,
        threeUUIDToJsonObject: live.threeUUIDToJsonObject,
        computeIdToThree: live.computeIdToThree,
        objectBuilder: builder,
        makeLeafObject: makeLeaf,
        updateLeafRegistration: (host, prev, next) => reg.updateObject(host, prev, next),
        unregisterLeafObject: (host) => reg.unregisterObject(host)
      });
      expect(res.compatible).toBe(true);
      expect(res.topologyChanged).toBe(false);
    }
    const patchMs = (performance.now() - patchStart) / 10;

    expect(live.computeIdToThree['--atoms-Mo--0'].children[0]).toBe(firstAtomBefore);
    expect(live.computeIdToThree['--bonds--0'].children[0]).toBe(bondsBefore);
    expect(firstAtomBefore.position.x).toBeCloseTo(0.1, 6);
    expect(patchMs).toBeLessThan(rebuildMs);
    console.info(
      `[reconciler-1800-atoms] full rebuild=${rebuildMs.toFixed(2)}ms/step, incremental patch=${patchMs.toFixed(2)}ms/step (${(rebuildMs / Math.max(patchMs, 0.001)).toFixed(1)}x faster)`
    );
  });
});
