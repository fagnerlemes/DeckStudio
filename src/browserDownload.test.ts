import { describe, expect, it } from "vitest";
import { downloadText, type DownloadNotice } from "./components/BrowserWidget";

const notice = (state: DownloadNotice["state"], extra: Partial<DownloadNotice> = {}) =>
  ({ widgetId: "w", id: 1, state, name: "foto (1).png", path: "", ...extra }) as DownloadNotice;

describe("browser download notice", () => {
  it("describes each state in Portuguese", () => {
    expect(downloadText(notice("started"))).toBe("Baixando foto (1).png…");
    expect(downloadText(notice("completed"))).toBe(
      "Concluído: foto (1).png (pasta Downloads)",
    );
    expect(downloadText(notice("failed"))).toBe(
      "Não foi possível baixar foto (1).png.",
    );
    expect(downloadText(notice("external"))).toContain("navegador padrão");
  });
  it("shows a local message instead, e.g. when the file was moved", () => {
    expect(
      downloadText(notice("failed", { message: "O arquivo não está mais na pasta Downloads." })),
    ).toBe("O arquivo não está mais na pasta Downloads.");
  });
});
