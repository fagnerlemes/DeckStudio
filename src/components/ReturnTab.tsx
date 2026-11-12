import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Layers3, ChevronRight } from "lucide-react";
import { api } from "../api";
export default function ReturnTab() {
  const [error, setError] = useState("");
  useEffect(() => {
    void invoke<{ tabOpacity: number }>("docking_preferences")
      .then((p) => {
        document.documentElement.style.setProperty(
          "--tab-opacity",
          String(p.tabOpacity / 100),
        );
      })
      .catch(() => {});
  }, []);
  return (
    <button
      className="return-tab"
      aria-label="Restaurar Deck Studio"
      title={error || "Restaurar Deck Studio"}
      onClick={() => void api.restoreDeck().catch((e) => setError(String(e)))}
    >
      <Layers3 size={22} />
      <ChevronRight size={18} />
    </button>
  );
}
