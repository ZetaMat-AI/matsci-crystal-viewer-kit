import React, { type ReactNode, type SVGProps } from 'react';
import clsx from 'clsx';

export type SceneIconProps = SVGProps<SVGSVGElement>;

function IconSvg({ className, children, ...props }: SceneIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={clsx('mcv-icon', className)}
      {...props}
    >
      {children}
    </svg>
  );
}

export function MaximizeIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </IconSvg>
  );
}

export function MinimizeIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </IconSvg>
  );
}

export function SettingsIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </IconSvg>
  );
}

export function ResetCameraIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
    </IconSvg>
  );
}

export function CameraIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </IconSvg>
  );
}

export function LoaderCircleIcon({ className, ...props }: SceneIconProps) {
  return (
    <IconSvg className={clsx('mcv-spin', className)} {...props}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </IconSvg>
  );
}

export function DownloadIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </IconSvg>
  );
}

export function ChevronDownIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="m6 9 6 6 6-6" />
    </IconSvg>
  );
}

export function ChevronUpIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="m18 15-6-6-6 6" />
    </IconSvg>
  );
}

export function RulerIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
      <path d="m14.5 12.5 2-2" />
      <path d="m11.5 9.5 2-2" />
      <path d="m8.5 6.5 2-2" />
      <path d="m17.5 15.5 2-2" />
    </IconSvg>
  );
}

export function MoreHorizontalIcon(props: SceneIconProps) {
  return (
    <IconSvg {...props}>
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </IconSvg>
  );
}

/**
 * Optional icon overrides for `CrystalToolkitScene` toolbar actions.
 * Any omitted slot falls back to the built-in zero-dependency SVG icon.
 */
export interface CrystalToolkitSceneIcons {
  enterFullScreen: ReactNode;
  exitFullScreen: ReactNode;
  settings: ReactNode;
  measurement: ReactNode;
  resetCamera: ReactNode;
  captureImage: ReactNode;
  exportingImage: ReactNode;
  exportFile: ReactNode;
  moreActions: ReactNode;
}

export const DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS: CrystalToolkitSceneIcons = {
  enterFullScreen: <MaximizeIcon />,
  exitFullScreen: <MinimizeIcon />,
  settings: <SettingsIcon />,
  measurement: <RulerIcon />,
  resetCamera: <ResetCameraIcon />,
  captureImage: <CameraIcon />,
  exportingImage: <LoaderCircleIcon />,
  exportFile: <DownloadIcon />,
  moreActions: <MoreHorizontalIcon />
};

export function mergeSceneIcons(
  overrides?: Partial<CrystalToolkitSceneIcons>
): CrystalToolkitSceneIcons {
  if (!overrides) {
    return DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS;
  }
  return {
    enterFullScreen: overrides.enterFullScreen ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.enterFullScreen,
    exitFullScreen: overrides.exitFullScreen ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.exitFullScreen,
    settings: overrides.settings ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.settings,
    measurement: overrides.measurement ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.measurement,
    resetCamera: overrides.resetCamera ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.resetCamera,
    captureImage: overrides.captureImage ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.captureImage,
    exportingImage: overrides.exportingImage ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.exportingImage,
    exportFile: overrides.exportFile ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.exportFile,
    moreActions: overrides.moreActions ?? DEFAULT_CRYSTAL_TOOLKIT_SCENE_ICONS.moreActions
  };
}
