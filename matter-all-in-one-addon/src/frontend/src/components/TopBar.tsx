import React from "react";
import { Settings, RotateCw } from "lucide-react";
import { GlassButton } from "./MotionPrimitives";
import { StatusResponse } from "../types";

interface TopBarProps {
  status: StatusResponse | null;
  onOpenSettings: () => void;
  onRestartService: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  status,
  onOpenSettings,
  onRestartService,
}) => {
  const isOnline = status?.haStatus === "conectado";
  const matterVer = status?.matterVersion || "1.6.1";

  return (
    <header
      className="topbar lg-topbar"
      role="banner"
      aria-label="Barra superior de servicio"
    >
      <div className="topbar-left">
        <div className="topbar-brand">
          <img
            className="topbar-logo"
            src="./logo.png"
            alt="MAIOC"
            width={40}
            height={40}
          />
          <div className="topbar-brand-info">
            <p className="eyebrow">MAIOC · MATTER {matterVer}</p>
            <h1>Matter All In One</h1>
          </div>
        </div>

        <div className="topbar-status-badge lg-status-pill" aria-live="polite">
          <span
            className={`status-orb ${isOnline ? "online" : "offline"}`}
            id="bridge-orb"
          />
          <div className="topbar-status-desc">
            <strong id="bridge-title">
              {status
                ? isOnline
                  ? "Conectado"
                  : "Desconectado"
                : "Iniciando…"}
            </strong>
          </div>
          {status?.version && (
            <span
              className="version-pill"
              id="version"
              title="Versión del addon"
            >
              v{status.version}
            </span>
          )}
        </div>
      </div>

      <div className="topbar-actions">
        <GlassButton
          className="button button-secondary button-topbar lg-btn"
          id="settings-button"
          type="button"
          onClick={onOpenSettings}
        >
          <Settings size={15} strokeWidth={2} aria-hidden="true" />
          <span className="lg-btn-label">Ajustes</span>
        </GlassButton>
        <GlassButton
          className="button button-secondary button-restart-quick button-topbar lg-btn"
          id="quick-restart-button"
          type="button"
          onClick={onRestartService}
        >
          <RotateCw size={15} strokeWidth={2} aria-hidden="true" />
          <span className="lg-btn-label">Reiniciar</span>
        </GlassButton>
      </div>
    </header>
  );
};
