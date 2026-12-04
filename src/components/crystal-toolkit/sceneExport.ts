import { WebGLRenderer } from 'three';
import { ExportType } from './scene/constants';
import Scene from './scene/Scene';
import { createDownloadLink, downloadBlob } from '../../utils/download';

export type SceneRendererLike = WebGLRenderer | { domElement: SVGElement };
export type SetProps = (value: any) => any;
export type SceneExportFileNames = Partial<Record<ExportType, string>>;
export interface SceneExportStatusEvent {
  status: 'start' | 'success' | 'error';
  filetype: ExportType;
  filename: string;
  error?: unknown;
}
export interface SceneExportNamingOptions {
  exportFilePrefix?: string;
  exportFileNames?: SceneExportFileNames;
  downloadPng?: boolean;
  onExportStatusChange?: (event: SceneExportStatusEvent) => void;
}
const DEFAULT_EXPORT_BASENAME = 'matsci_scene';
const EXPORT_EXTENSION: Record<ExportType, string> = {
  [ExportType.png]: 'png',
  [ExportType.dae]: 'dae',
  [ExportType.gltf]: 'gltf',
  [ExportType.glb]: 'glb',
  [ExportType.usdz]: 'usdz'
};

function ensureExtension(filename: string, extension: string) {
  return filename.toLowerCase().endsWith(`.${extension.toLowerCase()}`)
    ? filename
    : `${filename}.${extension}`;
}

export function resolveExportFilename(
  filetype: ExportType,
  naming: SceneExportNamingOptions = {},
  filenameOverride?: string
) {
  const extension = EXPORT_EXTENSION[filetype];
  const explicitFilename = filenameOverride?.trim();
  if (explicitFilename) {
    return ensureExtension(explicitFilename, extension);
  }

  const mappedFilename = naming.exportFileNames?.[filetype]?.trim();
  if (mappedFilename) {
    return ensureExtension(mappedFilename, extension);
  }

  const prefix = naming.exportFilePrefix?.trim();
  if (prefix) {
    return `${prefix}_scene.${extension}`;
  }

  return `${DEFAULT_EXPORT_BASENAME}.${extension}`;
}

function serializeSvgToDataUrl(svgElement: SVGElement): string {
  const serialized =
    typeof XMLSerializer !== 'undefined'
      ? new XMLSerializer().serializeToString(svgElement)
      : svgElement.outerHTML;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
}

async function svgElementToPngDataUrl(svgElement: SVGElement): Promise<string> {
  const svgDataUrl = serializeSvgToDataUrl(svgElement);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return svgDataUrl;
  }

  const width =
    svgElement.clientWidth ||
    Number(svgElement.getAttribute('width')) ||
    svgElement.getBoundingClientRect?.().width ||
    500;
  const height =
    svgElement.clientHeight ||
    Number(svgElement.getAttribute('height')) ||
    svgElement.getBoundingClientRect?.().height ||
    500;

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(svgDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(svgDataUrl);
      }
    };
    img.onerror = () => resolve(svgDataUrl);
    img.src = svgDataUrl;
  });
}

const setPngData = async (
  sceneComponent: Scene,
  setProps: SetProps,
  naming: SceneExportNamingOptions = {},
  filenameOverride?: string
) => {
  const renderer = sceneComponent.getRenderer() as SceneRendererLike;
  const imageFilename = resolveExportFilename(ExportType.png, naming, filenameOverride);
  if (renderer instanceof WebGLRenderer) {
    sceneComponent.renderScene();
    const imageData = renderer.domElement.toDataURL('image/png');
    const imageDataTimestamp = Date.now();
    if (naming.downloadPng) {
      createDownloadLink(imageData, imageFilename);
    }
    setProps({ imageData, imageDataTimestamp, imageFilename });
    setTimeout(() => {
      sceneComponent.renderScene();
    });
    return;
  }

  sceneComponent.renderScene();
  const imageData = await svgElementToPngDataUrl(renderer.domElement);
  const imageDataTimestamp = Date.now();
  if (naming.downloadPng) {
    createDownloadLink(imageData, imageFilename);
  }
  setProps({ imageData, imageDataTimestamp, imageFilename });
};

const downloadGltf = async (
  sceneComponent: Scene,
  binary = false,
  naming: SceneExportNamingOptions = {},
  filenameOverride?: string
) => {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const gltfExporter = new GLTFExporter();
  await new Promise<void>((resolve, reject) => {
    gltfExporter.parse(
      sceneComponent.scene,
      (gltf) => {
        const blobPart: BlobPart = binary
          ? gltf instanceof ArrayBuffer
            ? gltf
            : JSON.stringify(gltf)
          : JSON.stringify(gltf);
        const blob = new Blob([blobPart], {
          type: binary ? 'model/gltf-binary' : 'model/vnd.gltf+json'
        });
        downloadBlob(
          blob,
          resolveExportFilename(binary ? ExportType.glb : ExportType.gltf, naming, filenameOverride)
        );
        resolve();
      },
      (error) => {
        console.error('GLTF export failed:', error);
        reject(error);
      },
      binary ? { binary: true } : undefined
    );
  });
};

type UsdzExporterCompat = {
  parseAsync?: (scene: unknown) => Promise<Uint8Array | ArrayBuffer>;
  parse: (...args: unknown[]) => unknown;
};

const downloadUsdz = async (
  sceneComponent: Scene,
  naming: SceneExportNamingOptions = {},
  filenameOverride?: string
) => {
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js');
  const usdzExporter = new USDZExporter() as unknown as UsdzExporterCompat;
  // Three.js r169+ replaced promise-returning parse() with parseAsync().
  const arrayBuffer =
    typeof usdzExporter.parseAsync === 'function'
      ? await usdzExporter.parseAsync(sceneComponent.scene)
      : await (usdzExporter.parse(sceneComponent.scene) as Promise<Uint8Array | ArrayBuffer>);
  const blob = new Blob([arrayBuffer as unknown as BlobPart], { type: 'model/vnd.usdz+zip' });
  downloadBlob(blob, resolveExportFilename(ExportType.usdz, naming, filenameOverride));
};

export const requestSceneExport = async (
  filetype: ExportType,
  sceneComponent: Scene | null | undefined,
  setProps: SetProps,
  naming: SceneExportNamingOptions = {},
  filenameOverride?: string
) => {
  if (!sceneComponent) {
    return;
  }

  if (filetype === ExportType.dae) {
    console.warn('DAE export is no longer supported in the React 18 package.');
    return;
  }

  const filename = resolveExportFilename(filetype, naming, filenameOverride);
  naming.onExportStatusChange?.({ status: 'start', filetype, filename });

  try {
    switch (filetype) {
      case ExportType.png:
        await setPngData(sceneComponent, setProps, naming, filenameOverride);
        break;
      case ExportType.gltf:
        await downloadGltf(sceneComponent, false, naming, filenameOverride);
        break;
      case ExportType.glb:
        await downloadGltf(sceneComponent, true, naming, filenameOverride);
        break;
      case ExportType.usdz:
        await downloadUsdz(sceneComponent, naming, filenameOverride);
        break;
      default:
        throw new Error('Unknown filetype.');
    }
    naming.onExportStatusChange?.({ status: 'success', filetype, filename });
  } catch (error) {
    naming.onExportStatusChange?.({ status: 'error', filetype, filename, error });
    throw error;
  }
};
