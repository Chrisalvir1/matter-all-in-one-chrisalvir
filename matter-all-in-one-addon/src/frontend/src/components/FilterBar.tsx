import React from "react";
import { FilterType } from "../hooks/useAddonState";

interface FilterBarProps {
  activeFilter: FilterType;
  stats: {
    totalCameras: number;
    scryptedTotal?: number;
    camerauiTotal?: number;
    haCamsTotal?: number;
  };
  scryptedConfig: {
    connectionStatus?: string;
    serverUrl?: string;
    cameraCount?: number;
  } | null;
  cameraUiConfig?: {
    enabled?: boolean;
    serverUrl?: string;
  } | null;
  onOpenScryptedModal: () => void;
  onOpenCameraUiModal: () => void;
  onSyncCameras: () => void;
  isSyncing: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  activeFilter,
}) => {
  if (activeFilter !== "cameras" && activeFilter !== "paired") {
    return null;
  }

  return (
    <div
      className="scrypted-header-bar"
      style={{ display: "none" }}
      aria-hidden="true"
    />
  );
};
