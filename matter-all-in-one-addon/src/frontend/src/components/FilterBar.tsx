import React from "react";
import { FilterType } from "../hooks/useAddonState";

interface FilterBarProps {
  activeFilter: FilterType;
}

export const FilterBar: React.FC<FilterBarProps> = ({ activeFilter }) => {
  if (activeFilter !== "cameras" && activeFilter !== "paired") {
    return null;
  }

  return (
    <div
      className="camera-header-bar"
      style={{ display: "none" }}
      aria-hidden="true"
    />
  );
};
