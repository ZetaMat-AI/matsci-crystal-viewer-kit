import React, {
  ReactNode,
  RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef
} from 'react';
import * as THREE from 'three';
import { CameraContext } from './CameraContextProvider';
import {
  cameraReducer,
  CameraActionPayload,
  CameraReducerAction,
  CameraState,
  initialState
} from './CameraContextProvider/camera-reducer';
import { ExportType } from './scene/constants';
import { SceneJsonObject } from './scene/scene-types';
import type { SceneHighlightsProp } from './scene/highlight-controller';
import type {
  SceneMeasurementProp,
  SceneMeasurementSnapshot
} from './scene/measurement-controller';
import Scene, { type SceneContextMenuEvent } from './scene/Scene';
import { ScenePosition } from './scene/inset-helper';
import { subscribe, type Subscription } from './scene/download-event';
import {
  requestSceneExport,
  type SceneExportFileNames,
  type SceneExportStatusEvent,
  type SetProps
} from './sceneExport';
import { hasRenderableSceneData, type SceneDataLike } from './sceneComponentUtils';

type CameraDispatchFn = (
  position: THREE.Vector3,
  quaternion: THREE.Quaternion,
  zoom: number,
  target?: THREE.Vector3,
  worldUnitsPerPixel?: number
) => void;
type CompleteCameraState = CameraState & {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  zoom: number;
};
type SceneLifecycleConfig = {
  id?: string;
  data: any;
  mountNode: Element;
  settings?: any;
  inletSize?: number;
  inletPadding?: number;
  exportFilePrefix?: string;
  exportFileNames?: SceneExportFileNames;
  mountNodeDebug?: Element;
  onObjectClicked?: (objects: any) => void;
  onObjectContextMenu?: (event: SceneContextMenuEvent) => void;
  onCameraChange: CameraDispatchFn;
  onCameraChangeEnd?: () => void;
  setProps: SetProps;
  getExportConfig?: () => {
    setProps: SetProps;
    exportFilePrefix?: string;
    exportFileNames?: SceneExportFileNames;
    downloadPng?: boolean;
    onExportStatusChange?: (event: SceneExportStatusEvent) => void;
  };
  removeListeners?: boolean;
  animateOnMount?: boolean;
};
export type SceneMeasurementAction =
  | { type: 'clear'; timestamp?: number }
  | { type: 'remove'; id: string; timestamp?: number };

type UseSceneSharedEffectsConfig = {
  scene: RefObject<Scene | null>;
  mountNodeDebugRef: RefObject<Element | null>;
  debug?: boolean;
  data: any;
  settings?: Record<string, any>;
  toggleVisibility?: any;
  highlights?: SceneHighlightsProp;
  measurement?: SceneMeasurementProp;
  measurementAction?: SceneMeasurementAction;
  onMeasurementChange?: (snapshot: SceneMeasurementSnapshot) => void;
  inletSize?: number;
  inletPadding?: number;
  axisView?: string;
  sceneSize?: number | string;
  imageRequest?: { filetype?: ExportType; filename?: string };
  exportFilePrefix?: string;
  exportFileNames?: SceneExportFileNames;
  downloadPng?: boolean;
  onExportStatusChange?: (event: SceneExportStatusEvent) => void;
  setProps: SetProps;
  animation?: string;
  cameraResetTrigger?: number | string;
  incrementalUpdate?: boolean;
  preserveCamera?: boolean;
  bypassRenderingOnData: boolean;
  forceRerenderKeys?: readonly unknown[];
};

let sceneComponentId = 0;
const CAMERA_STATE_UPDATE_INTERVAL_MS = 50;

const nextSceneComponentId = () => (++sceneComponentId).toString();

const hasCompleteCameraState = (
  cameraState?: CameraState | null
): cameraState is CompleteCameraState =>
  Boolean(cameraState?.position && cameraState.quaternion && cameraState.zoom !== undefined);

export const useScenePanels = (children?: ReactNode) => {
  const panels = useMemo(() => React.Children.toArray(children), [children]);
  const [settingsPanel, bottomPanel] = panels;
  return {
    settingsPanel,
    bottomPanel,
    hasSettingsPanel: Boolean(settingsPanel),
    hasBottomPanel: Boolean(bottomPanel)
  };
};

export const createSceneLifecycle = ({
  id,
  data,
  mountNode,
  settings,
  inletSize = 130,
  inletPadding = 0,
  exportFilePrefix,
  exportFileNames,
  mountNodeDebug,
  onObjectClicked,
  onObjectContextMenu,
  onCameraChange,
  onCameraChangeEnd,
  setProps,
  getExportConfig,
  removeListeners = false,
  animateOnMount = false
}: SceneLifecycleConfig): { scene: Scene; subscription: Subscription } => {
  const scene = new Scene(
    data,
    mountNode,
    settings,
    inletSize,
    inletPadding,
    (objects) => {
      onObjectClicked?.(objects);
    },
    onCameraChange,
    onCameraChangeEnd,
    mountNodeDebug ?? undefined
  );

  if (onObjectContextMenu) {
    scene.setContextMenuCallback?.(onObjectContextMenu);
  }

  if (removeListeners) {
    scene.removeListener();
  }
  if (animateOnMount) {
    scene.animate();
  }

  const subscription = subscribe(({ filetype, filename }) => {
    const resolved = getExportConfig?.() ?? {
      setProps,
      exportFilePrefix,
      exportFileNames,
      downloadPng: undefined,
      onExportStatusChange: undefined
    };
    void requestSceneExport(
      filetype,
      scene,
      resolved.setProps,
      {
        exportFilePrefix: resolved.exportFilePrefix,
        exportFileNames: resolved.exportFileNames,
        downloadPng: resolved.downloadPng,
        onExportStatusChange: resolved.onExportStatusChange
      },
      filename
    ).catch((error) => {
      console.error('Scene export failed:', error);
    });
  }, id);
  return { scene, subscription };
};

export const useDismissiblePanel = (open: boolean, onClose: () => void) => {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }

      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }

      const targetElement = target instanceof Element ? target : target.parentElement;
      const portaledListbox = targetElement?.closest<HTMLElement>('[role="listbox"]');
      const listboxId = portaledListbox?.id;
      const belongsToPanel = listboxId
        ? Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[aria-controls]') ?? []).some(
            (control) => control.getAttribute('aria-controls') === listboxId
          )
        : false;

      // A Select menu is rendered in a body-level portal. It is still owned by
      // this panel when its trigger points to the listbox via aria-controls.
      if (belongsToPanel) {
        return;
      }

      onClose();
    };

    // Observe in capture phase. Radix and other portaled controls can dismiss
    // themselves during bubble handling, which would otherwise make a valid
    // in-panel target look detached to this outside-click guard.
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
    };
  }, [onClose, open]);

  return { panelRef, triggerRef };
};

export const useSceneCameraSync = ({
  scene,
  setProps,
  customCameraState
}: {
  scene: RefObject<Scene | null>;
  setProps: SetProps;
  customCameraState?: CameraState;
}) => {
  const cameraContext = useContext(CameraContext);
  const [cameraReducerState, cameraReducerDispatch] = useReducer(cameraReducer, initialState);
  const cameraState = cameraContext ? cameraContext.state : cameraReducerState;
  const cameraDispatch = cameraContext ? cameraContext.dispatch : cameraReducerDispatch;
  const componentIdRef = useRef(nextSceneComponentId());
  const originalCameraStateRef = useRef<CameraState | null>(null);
  const pendingCameraStateRef = useRef<CameraActionPayload | null>(null);
  const cameraUpdateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCameraUpdateTimeRef = useRef(0);

  const flushCameraUpdate = useCallback(() => {
    cameraUpdateTimerRef.current = null;
    const payload = pendingCameraStateRef.current;
    if (!payload) {
      return;
    }

    pendingCameraStateRef.current = null;
    lastCameraUpdateTimeRef.current = performance.now();
    cameraDispatch?.({
      type: CameraReducerAction.NEW_POSITION,
      payload,
    });
  }, [cameraDispatch]);

  const queueCameraUpdate = useCallback(
    (
      position: THREE.Vector3,
      quaternion: THREE.Quaternion,
      zoom: number,
      target?: THREE.Vector3,
      worldUnitsPerPixel?: number
    ) => {
      // Controls emit a change event for nearly every pointer movement. Keep the
      // mutable Three.js values in refs and publish a coalesced immutable snapshot.
      pendingCameraStateRef.current = {
        componentId: componentIdRef.current,
        position: position.clone(),
        quaternion: quaternion.clone(),
        target: target?.clone(),
        zoom,
        worldUnitsPerPixel,
      };

      if (cameraUpdateTimerRef.current != null) {
        return;
      }

      const elapsed = performance.now() - lastCameraUpdateTimeRef.current;
      const delay = Math.max(0, CAMERA_STATE_UPDATE_INTERVAL_MS - elapsed);
      cameraUpdateTimerRef.current = setTimeout(flushCameraUpdate, delay);
    },
    [flushCameraUpdate],
  );

  const flushQueuedCameraUpdate = useCallback(() => {
    if (cameraUpdateTimerRef.current != null) {
      clearTimeout(cameraUpdateTimerRef.current);
      cameraUpdateTimerRef.current = null;
    }
    flushCameraUpdate();
  }, [flushCameraUpdate]);

  useEffect(
    () => () => {
      if (cameraUpdateTimerRef.current != null) {
        clearTimeout(cameraUpdateTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!cameraState) {
      return;
    }

    setProps({ currentCameraState: cameraState });

    if (!scene.current || !hasCompleteCameraState(cameraState)) {
      return;
    }

    if (cameraState.setByComponentId !== componentIdRef.current) {
      scene.current.updateCamera(
        cameraState.position,
        cameraState.quaternion,
        cameraState.zoom,
        cameraState.target
      );
    }

    if (!originalCameraStateRef.current) {
      originalCameraStateRef.current = { ...cameraState };
    }
  }, [cameraState, scene, setProps]);

  useEffect(() => {
    if (!scene.current || !customCameraState) {
      return;
    }

    const { position: p, quaternion: q, zoom, target: t, worldUnitsPerPixel } = customCameraState;
    const quaternion = new THREE.Quaternion(q?.x, q?.y, q?.z, q?.w);
    const position = new THREE.Vector3(p?.x, p?.y, p?.z);
    const target = t ? new THREE.Vector3(t.x, t.y, t.z) : undefined;
    scene.current.updateCamera(position, quaternion, zoom, target);
    cameraDispatch?.({
      type: CameraReducerAction.NEW_POSITION,
      payload: {
        componentId: componentIdRef.current,
        position,
        quaternion,
        target,
        zoom,
        worldUnitsPerPixel: worldUnitsPerPixel ?? scene.current.getCameraWorldUnitsPerPixel?.()
      }
    });
  }, [cameraDispatch, customCameraState, scene]);

  const resetCamera = useCallback(() => {
    if (!scene.current) {
      return;
    }
    if (hasCompleteCameraState(originalCameraStateRef.current)) {
      const originalCameraState = originalCameraStateRef.current;
      scene.current.updateCamera(
        originalCameraState.position,
        originalCameraState.quaternion,
        originalCameraState.zoom,
        originalCameraState.target
      );
      return;
    }
    scene.current.resetCamera?.();
  }, [scene]);

  return {
    cameraDispatch,
    componentIdRef,
    flushQueuedCameraUpdate,
    queueCameraUpdate,
    resetCamera
  };
};

export const useSceneSharedEffects = ({
  scene,
  mountNodeDebugRef,
  debug,
  data,
  settings,
  toggleVisibility,
  highlights,
  measurement,
  measurementAction,
  onMeasurementChange,
  inletSize,
  inletPadding,
  axisView,
  sceneSize,
  imageRequest,
  exportFilePrefix,
  exportFileNames,
  downloadPng,
  onExportStatusChange,
  setProps,
  animation,
  cameraResetTrigger,
  incrementalUpdate = false,
  preserveCamera = false,
  bypassRenderingOnData,
  forceRerenderKeys = []
}: UseSceneSharedEffectsConfig) => {
  const settingsSignature = useMemo(() => JSON.stringify(settings ?? null), [settings]);
  const hasInitializedSceneRef = useRef(false);
  const prevDataRef = useRef<any>(undefined);
  const prevSettingsSignatureRef = useRef<string | null>(null);
  const hasAppliedCameraResetRef = useRef(false);
  const toggleVisibilityRef = useRef(toggleVisibility);
  toggleVisibilityRef.current = toggleVisibility;
  const incrementalUpdateRef = useRef(incrementalUpdate);
  incrementalUpdateRef.current = incrementalUpdate;
  const preserveCameraRef = useRef(preserveCamera);
  preserveCameraRef.current = preserveCamera;

  useEffect(() => {
    if (!scene.current || !mountNodeDebugRef.current) {
      return;
    }
    scene.current.enableDebug(Boolean(debug), mountNodeDebugRef.current);
  }, [debug, mountNodeDebugRef, scene]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }

    const applySceneData = (options?: { allowIncremental?: boolean; allowPreserveCamera?: boolean }) => {
      if (!scene.current) {
        return;
      }
      if (!hasRenderableSceneData(data)) {
        console.warn('no data passed ( or missing name /content ), scene will not be updated', data);
        return;
      }

      const useIncremental = Boolean(incrementalUpdateRef.current && options?.allowIncremental);
      const usePreserveCamera = Boolean(preserveCameraRef.current && options?.allowPreserveCamera);
      const updateResult =
        useIncremental || usePreserveCamera
          ? scene.current.addToScene(data, bypassRenderingOnData, {
              incremental: useIncremental,
              preserveCamera: usePreserveCamera
            })
          : scene.current.addToScene(data, bypassRenderingOnData);

      if (toggleVisibilityRef.current !== undefined) {
        scene.current.toggleVisibility(toggleVisibilityRef.current as any);
      }

      if (bypassRenderingOnData) {
        const patchedInPlace =
          updateResult?.mode === 'patched' && scene.current.isMainViewportConfigured?.();
        if (patchedInPlace) {
          if (updateResult.changed || !usePreserveCamera) {
            scene.current.scheduleRender?.();
          }
        } else {
          scene.current.resizeRendererToDisplaySize();
          scene.current.renderScene();
        }
      }
    };

    if (!hasInitializedSceneRef.current) {
      hasInitializedSceneRef.current = true;
      prevDataRef.current = data;
      prevSettingsSignatureRef.current = settingsSignature;
      applySceneData({ allowIncremental: false, allowPreserveCamera: false });
      return;
    }

    const dataChanged = prevDataRef.current !== data;
    const settingsChanged = prevSettingsSignatureRef.current !== settingsSignature;
    prevDataRef.current = data;
    prevSettingsSignatureRef.current = settingsSignature;

    if (settingsChanged && dataChanged) {
      const needsRebuild = Boolean(
        scene.current.updateSettings?.(
          settings,
          preserveCameraRef.current
            ? { deferRender: true, preserveCamera: true }
            : { deferRender: true }
        )
      );
      applySceneData({ allowIncremental: !needsRebuild, allowPreserveCamera: true });
      return;
    }

    if (settingsChanged) {
      const needsRebuild = preserveCameraRef.current
        ? scene.current.updateSettings?.(settings, { preserveCamera: true })
        : scene.current.updateSettings?.(settings);
      if (needsRebuild && hasRenderableSceneData(data)) {
        applySceneData({ allowIncremental: false, allowPreserveCamera: true });
      }
      return;
    }

    applySceneData({ allowIncremental: true, allowPreserveCamera: true });
  }, [bypassRenderingOnData, data, scene, settingsSignature, ...forceRerenderKeys]);

  useEffect(() => {
    if (!hasAppliedCameraResetRef.current) {
      hasAppliedCameraResetRef.current = true;
      return;
    }
    if (cameraResetTrigger === undefined || !scene.current) {
      return;
    }
    scene.current.resetCamera?.();
  }, [cameraResetTrigger, scene]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    scene.current.toggleVisibility(toggleVisibility as any);
  }, [scene, toggleVisibility]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    scene.current.setHighlights?.(highlights);
  }, [highlights, scene]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    scene.current.setMeasurement?.(measurement, onMeasurementChange);
  }, [measurement, onMeasurementChange, scene]);

  useEffect(() => {
    if (!scene.current || !measurementAction) {
      return;
    }
    if (measurementAction.type === 'clear') {
      scene.current.clearMeasurements?.();
    } else if (measurementAction.type === 'remove') {
      scene.current.removeMeasurement?.(measurementAction.id);
    }
  }, [measurementAction, scene]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    const resolvedAxisView = (axisView as ScenePosition | undefined) ?? ScenePosition.NW;
    scene.current.updateInsetSettings(inletSize ?? 130, inletPadding ?? 0, resolvedAxisView);
  }, [axisView, inletPadding, inletSize, scene]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    scene.current.scheduleRendererResize();
  }, [scene, sceneSize]);

  useEffect(() => {
    if (!scene.current) {
      return;
    }
    const { filetype, filename } = imageRequest ?? {};
    if (filetype) {
      void requestSceneExport(
        filetype,
        scene.current,
        setProps,
        { exportFilePrefix, exportFileNames, downloadPng, onExportStatusChange },
        filename
      ).catch((error) => {
        console.error('Scene export failed:', error);
      });
    }
  }, [downloadPng, exportFileNames, exportFilePrefix, imageRequest, onExportStatusChange, scene, setProps]);

  useEffect(() => {
    if (!scene.current || !animation) {
      return;
    }
    scene.current.updateAnimationStyle(animation as any);
  }, [animation, scene]);
};
