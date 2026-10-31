import { useState } from "react";
import { Layers3, ChevronRight } from "lucide-react";
import { api } from "../api";
export default function ReturnTab() {
  const [error, setError] = useState("");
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
