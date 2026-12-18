import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

type TooltipJson = {
  color?: string;
  tooltip?: string;
} & Record<string, any>;

type TooltipState = {
  tooltipedJsonObject: TooltipJson | null;
  tooltipedThreeObject: THREE.Object3D | null;
  tooltipedInstanceId: number | undefined;
};

const OFFSCREEN_COORDINATE = Number.MAX_SAFE_INTEGER;
const BRIGHTEN_FACTOR = 1 / 0.7;
const scratchHighlightColor = new THREE.Color();
const scratchSrgb = { r: 0, g: 0, b: 0 };

const getTooltipText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const moveTooltipOffscreen = (tooltip: CSS2DObject) => {
  tooltip.visible = false;
  tooltip.position.set(OFFSCREEN_COORDINATE, OFFSCREEN_COORDINATE, OFFSCREEN_COORDINATE);
};

const resolveHighlightColor = (colorValue: string, brighten: boolean) => {
  scratchHighlightColor.set(colorValue);
  if (!brighten) {
    return scratchHighlightColor;
  }

  // Matches d3-color rgb().brighter(1) luminance lift in sRGB space without external deps.
  scratchHighlightColor.getRGB(scratchSrgb, THREE.SRGBColorSpace);
  const nextR = Math.min(1, scratchSrgb.r === 0 ? 0.12 : scratchSrgb.r * BRIGHTEN_FACTOR);
  const nextG = Math.min(1, scratchSrgb.g === 0 ? 0.12 : scratchSrgb.g * BRIGHTEN_FACTOR);
  const nextB = Math.min(1, scratchSrgb.b === 0 ? 0.12 : scratchSrgb.b * BRIGHTEN_FACTOR);
  scratchHighlightColor.setRGB(nextR, nextG, nextB, THREE.SRGBColorSpace);
  return scratchHighlightColor;
};

const setMeshColor = (mesh: THREE.Mesh, resolvedColor: THREE.Color) => {
  const material = mesh.material;
  if (Array.isArray(material)) {
    material.forEach((item) => {
      if ('color' in item && (item as THREE.MeshStandardMaterial).color instanceof THREE.Color) {
        (item as THREE.MeshStandardMaterial).color.copy(resolvedColor);
      }
    });
    return;
  }
  if ('color' in material && (material as THREE.MeshStandardMaterial).color instanceof THREE.Color) {
    (material as THREE.MeshStandardMaterial).color.copy(resolvedColor);
  }
};

const updateHighlightedMeshes = (
  sceneObject: THREE.Object3D,
  color: string,
  brighten = false,
  instanceId?: number
) => {
  const resolvedColor = resolveHighlightColor(color, brighten);
  sceneObject.children.forEach((child) => {
    if (child instanceof THREE.InstancedMesh && instanceId !== undefined) {
      child.setColorAt(instanceId, resolvedColor);
      if (child.instanceColor) {
        child.instanceColor.needsUpdate = true;
      }
      return;
    }
    if (child instanceof THREE.Mesh) {
      setMeshColor(child, resolvedColor);
    }
  });
};

export interface TooltipController {
  readonly tooltip: CSS2DObject;
  isVisible(): boolean;
  updateTooltip(
    point: THREE.Vector3,
    jsonObject: TooltipJson,
    sceneObject: THREE.Object3D,
    instanceId?: number
  ): boolean;
  hideTooltipIfNeeded(): boolean;
}

export function createTooltipController(): TooltipController {
  const label = document.createElement('div');
  label.className = 'ms-tooltiptext';
  const hoverLabel = document.createElement('span');
  label.appendChild(hoverLabel);

  const tooltip = new CSS2DObject(label);
  const state: TooltipState = {
    tooltipedJsonObject: null,
    tooltipedThreeObject: null,
    tooltipedInstanceId: undefined
  };

  moveTooltipOffscreen(tooltip);

  const clearActiveTooltip = () => {
    if (!state.tooltipedThreeObject) {
      return false;
    }

    if (typeof state.tooltipedJsonObject?.color === 'string') {
      updateHighlightedMeshes(
        state.tooltipedThreeObject,
        state.tooltipedJsonObject.color,
        false,
        state.tooltipedInstanceId
      );
    }

    state.tooltipedThreeObject = null;
    state.tooltipedJsonObject = null;
    state.tooltipedInstanceId = undefined;
    moveTooltipOffscreen(tooltip);
    return true;
  };

  return {
    tooltip,
    isVisible() {
      return Boolean(state.tooltipedThreeObject);
    },
    updateTooltip(point, jsonObject, sceneObject, instanceId) {
      const tooltipText = getTooltipText(jsonObject.tooltip);
      if (!tooltipText) {
        return this.hideTooltipIfNeeded();
      }

      const isCurrentObject =
        state.tooltipedJsonObject === jsonObject &&
        state.tooltipedThreeObject === sceneObject &&
        state.tooltipedInstanceId === instanceId;
      if (!isCurrentObject) {
        clearActiveTooltip();
        if (typeof jsonObject.color === 'string') {
          updateHighlightedMeshes(sceneObject, jsonObject.color, true, instanceId);
        }
        state.tooltipedJsonObject = jsonObject;
        state.tooltipedThreeObject = sceneObject;
        state.tooltipedInstanceId = instanceId;
      }
      tooltip.visible = true;
      tooltip.position.copy(point);
      tooltip.element.textContent = tooltipText;
      return true;
    },
    hideTooltipIfNeeded() {
      return clearActiveTooltip();
    }
  };
}
