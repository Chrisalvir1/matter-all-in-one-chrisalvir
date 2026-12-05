export interface CameraRealEntity {
  id: string;
  domain:
    | "binary_sensor"
    | "light"
    | "siren"
    | "switch"
    | "event"
    | "button"
    | "number";
  type:
    "motion" | "light" | "siren" | "doorbell" | "switch" | "button" | "number";
  name: string;
  state: boolean;
  value?: number;
  min?: number;
  max?: number;
  step?: number;
  matterExported?: boolean;
  matterPairingCode?: string;
  matterManualCode?: string;
  topic?: string;
}
