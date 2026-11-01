import { useEffect, useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { api, desktop, type UpdateStatus } from "../api";
import {
  cachedUpdate,
  checkDailyUpdate,
  newerVersion,
  UPDATE_STATUS_EVENT,
} from "../updateNotice";

export default function UpdateNotice({
  open,
  disabled,
}: {
  open: () => void;
  disabled: boolean;
}) {
  const [version, setVersion] = useState(() =>
    desktop ? cachedUpdate(localStorage) : null,
  );
  useEffect(() => {
    const receive = (event: Event) => {
      const status = (event as CustomEvent<UpdateStatus>).detail;
      if (status.phase === "current") setVersion(null);
      else if (newerVersion(status.version)) setVersion(status.version);
    };
    window.addEventListener(UPDATE_STATUS_EVENT, receive);
    // Let the panel open first; checking never opens a dialog or starts a download.
    const timer = desktop
      ? window.setTimeout(() => {
          void checkDailyUpdate(async () => {
            const status = await api.updateState();
            if (
              [
                "checking",
                "downloading",
                "verifying",
                "ready",
                "installing",
              ].includes(status.phase)
            )
              return status;
            return api.checkUpdate();
          }, localStorage);
        }, 2500)
      : undefined;
    return () => {
      window.removeEventListener(UPDATE_STATUS_EVENT, receive);
      window.clearTimeout(timer);
    };
  }, []);
  if (!version) return null;
  return (
    <button
      type="button"
      className="update-notice"
      aria-label={`Atualização ${version} disponível. Abrir atualizações`}
      title={`Versão ${version} disponível · Ver atualização`}
      disabled={disabled}
      onClick={open}
    >
      <span className="update-notice-face">
        <ArrowDownToLine size={20} aria-hidden="true" />
      </span>
    </button>
  );
}
