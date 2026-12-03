import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { defaults } from './constants';
import {
  createHighlightController,
  HIGHLIGHTS_GROUP_NAME
} from './highlight-controller';
import { buildSceneGraph } from './scene-graph';
import { ThreeBuilder } from './three_builder';

function buildFixtureScene(sphereMode: 'instanced' | 'individual' = 'instanced') {
  const rootScene = new THREE.Scene();
  const builder = new ThreeBuilder({ ...defaults, sphereMode });
  const sceneJson = {
    name: 'crystal-scene',
    contents: [
      {
        name: 'atoms-Cr',
        contents: [
          {
            type: 'spheres' as const,
            color: '#4f7cac',
            radius: 0.6,
            positions: [
              [0, 0, 0] as [number, number, number],
              [2, 0, 0] as [number, number, number]
            ],
            _meta: [{ atom_idx: [0, 1] }]
          }
        ]
      },
      {
        name: 'atoms-Br',
        contents: [
          {
            type: 'spheres' as const,
            color: '#a855f7',
            radius: 0.5,
            positions: [[0, 2, 0] as [number, number, number]],
            atomNumber: 3
          },
          {
            type: 'spheres' as const,
            color: '#a855f7',
            radius: 0.5,
            positions: [[2, 2, 0] as [number, number, number]],
            atomNumber: 3
          }
        ]
      }
    ]
  };

  const graph = buildSceneGraph({
    sceneJson,
    extractAxis: false,
    makeLeafObject: (objectJson) => builder.makeObject(objectJson, new THREE.Object3D())
  });
  rootScene.add(graph.rootObject);

  const objectNameIndex = new Map<string, THREE.Object3D>();
  rootScene.traverse((obj) => {
    if (obj.name && !objectNameIndex.has(obj.name)) {
      objectNameIndex.set(obj.name, obj);
    }
  });

  return {
    rootScene,
    builder,
    context: {
      threeUUIDToJsonObject: graph.threeUUIDToJsonObject,
      computeIdToThree: graph.computeIdToThree,
      objectNameIndex,
      sphereScale: 1
    }
  };
}

describe('highlight-controller', () => {
  it('stays disabled and creates no meshes when highlights are omitted or disabled', () => {
    const { rootScene, builder, context } = buildFixtureScene('instanced');
    const controller = createHighlightController(rootScene);

    const omitted = controller.sync(undefined, context);
    expect(omitted).toEqual({ enabled: false, suppressSelectionIndicator: false, markerCount: 0 });
    expect(controller.isEnabled()).toBe(false);
    expect(rootScene.getObjectByName(HIGHLIGHTS_GROUP_NAME)).toBeUndefined();

    const disabledFlag = controller.sync(false, context);
    expect(disabledFlag.enabled).toBe(false);
    expect(rootScene.getObjectByName(HIGHLIGHTS_GROUP_NAME)).toBeUndefined();

    const disabledConfig = controller.sync({ enabled: false, siteIndices: [0, 2] }, context);
    expect(disabledConfig.enabled).toBe(false);
    expect(rootScene.getObjectByName(HIGHLIGHTS_GROUP_NAME)).toBeUndefined();

    controller.destroy();
    builder.dispose();
  });

  it('highlights multiple sites across instanced and periodic sphere nodes', () => {
    const { rootScene, builder, context } = buildFixtureScene('instanced');
    const controller = createHighlightController(rootScene);

    const result = controller.sync({ siteIndices: [0, 2] }, context);
    expect(result.enabled).toBe(true);
    expect(result.suppressSelectionIndicator).toBe(true);
    // Site 0 has 1 position (instanced) + site 2 (atomNumber 3) has 2 periodic positions = 3 markers
    expect(result.markerCount).toBe(3);

    const group = rootScene.getObjectByName(HIGHLIGHTS_GROUP_NAME);
    expect(group).toBeDefined();
    // Default minimal style creates 1 clean BackSide silhouette rim Mesh per marker = 3 children
    expect(group!.children).toHaveLength(3);

    // Clearing siteIndices keeps highlights mode enabled with 0 markers
    const cleared = controller.sync({ siteIndices: [] }, context);
    expect(cleared).toEqual({ enabled: true, suppressSelectionIndicator: true, markerCount: 0 });
    expect(rootScene.getObjectByName(HIGHLIGHTS_GROUP_NAME)).toBeUndefined();

    controller.destroy();
    builder.dispose();
  });

  it('respects parent visibility and supports objectNames with custom styles', () => {
    const { rootScene, builder, context } = buildFixtureScene('individual');
    const controller = createHighlightController(rootScene);

    const crGroup = context.objectNameIndex.get('atoms-Cr')!;
    crGroup.visible = false;

    const hiddenResult = controller.sync(
      {
        items: [
          { siteIndex: 0 },
          { objectName: 'atoms-Br', style: { haloColor: '#f59e0b', ringOpacity: 0.8 } }
        ],
        suppressSelectionIndicator: false
      },
      context
    );

    expect(hiddenResult.enabled).toBe(true);
    expect(hiddenResult.suppressSelectionIndicator).toBe(false);
    // atoms-Cr is hidden so site 0 is skipped; atoms-Br has 2 sphere positions
    expect(hiddenResult.markerCount).toBe(2);
    // ringOpacity > 0 opts into optional rings: 2 halo meshes + 2 ring LineSegments = 4 children
    expect(controller.getGroup().children).toHaveLength(4);

    controller.destroy();
    builder.dispose();
  });
});
