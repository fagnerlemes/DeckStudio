import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import StorageWidget, {
  StorageDriveChoice,
} from "../../src/components/StorageWidget";
import FileEntry from "../../src/components/FileEntry";
import { newWidget } from "../../src/model";
function Fixture() {
  const [widget, setWidget] = useState({
    ...newWidget("storage"),
    drive: "D:\\",
    drives: ["D:\\", "C:\\", "E:\\"],
  });
  const [selected, select] = useState(false),
    [opens, open] = useState(0),
    [menus, menu] = useState(0),
    [drags, drag] = useState(0);
  const state: any = {
    hardware: {
      sampledAt: Date.now(),
      drives: ["C:\\", "D:\\", "E:\\"].map((id, i) => ({
        id,
        name: ["Sistema", "Dados", "USB"][i],
        freeBytes: 100e9,
        totalBytes: 500e9,
      })),
    },
  };
  return (
    <main className="desktop-root">
      <div className="deck-canvas">
        <article
          id="storage"
          className="widget-card widget-storage storage-compact"
          style={{
            width: 250,
            height: 160,
            display: "flex",
            flexDirection: "column",
            padding: 14,
            containerType: "size",
            containerName: "widget",
          }}
        >
          <h2>Armazenamento</h2>
          <StorageWidget widget={widget} state={state} />
        </article>
      </div>
      <StorageDriveChoice
        widget={widget}
        state={state}
        busy={false}
        change={async (w) => {
          setWidget(w as typeof widget);
          return true;
        }}
      />
      <FileEntry
        name="Arquivo.txt"
        active
        disabled={false}
        selected={selected}
        select={() => select(true)}
        open={() => open((n) => n + 1)}
        menu={() => menu((n) => n + 1)}
        drag={() => drag((n) => n + 1)}
      >
        Arquivo.txt
      </FileEntry>
      <output id="events">
        {JSON.stringify({ selected, opens, menus, drags })}
      </output>
      <output id="saved">{JSON.stringify(widget)}</output>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Fixture />);

