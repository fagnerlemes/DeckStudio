import { describe, it, expect } from "vitest";
import {
  beginEdit,
  edit,
  undo,
  redo,
  mergeEdit,
  copyItem,
  copyButtons,
  toggleLock,
} from "./editing";
import { initialConfig, newWidget } from "./model";
import {
  fitLayout,
  resolveLayout,
  moveItem,
  resizeWidget,
  overlaps,
} from "./layout";
import { referenceLayout } from "./referenceLayout";

describe("editing transactions", () => {
  it("keeps base untouched, bounds history, drops redo after a new action", () => {
    const base = initialConfig();
    let s = beginEdit(base);
    for (let n = 0; n < 40; n++)
      s = edit(s, {
        ...s.draft,
        appearance: { ...s.draft.appearance, glow: n },
      });
    expect(base.appearance.glow).toBe(80);
    expect(s.past).toHaveLength(30);
    const previous = s;
    s = undo(s);
    expect(s.draft.appearance.glow).toBe(38);
    expect(redo(s).draft).toBe(previous.draft);
    expect(
      edit(s, { ...s.draft, appearance: { ...s.draft.appearance, glow: 5 } })
        .future,
    ).toHaveLength(0);
    expect(edit(s, s.draft)).toBe(s);
  });
  it("merges only edited fields, retaining live tasks and other pages", () => {
    const base = initialConfig(),
      draft = structuredClone(base),
      latest = structuredClone(base);
    const pg = draft.profiles[0].pages[0],
      key = pg.buttons[0].id;
    pg.buttons[0].name = "Nome editado";
    const taskWidget = latest.profiles[0].pages[0].widgets.find(
      (w) => w.kind === "tasks",
    )!;
    taskWidget.tasks.push({
      id: "live-task",
      text: "Tarefa recebida",
      done: false,
    });
    latest.profiles[1].name = "Nome externo";
    const merged = mergeEdit(edit(beginEdit(base), draft), latest);
    expect(
      merged.profiles[0].pages[0].buttons.find((b) => b.id === key)?.name,
    ).toBe("Nome editado");
    expect(
      merged.profiles[0].pages[0].widgets.find((w) => w.kind === "tasks")
        ?.tasks,
    ).toEqual(taskWidget.tasks);
    expect(merged.profiles[1].name).toBe("Nome externo");
  });
  it("rejects conflicts and deletion of an edited item, without changing draft", () => {
    const base = initialConfig(),
      draft = structuredClone(base),
      latest = structuredClone(base);
    draft.profiles[0].pages[0].buttons[0].name = "Meu nome";
    latest.profiles[0].pages[0].buttons[0].name = "Outro nome";
    const s = edit(beginEdit(base), draft);
    expect(() => mergeEdit(s, latest)).toThrow(/rascunho/);
    latest.profiles[0].pages[0].buttons.shift();
    expect(() => mergeEdit(s, latest)).toThrow(/rascunho/);
    expect(s.draft.profiles[0].pages[0].buttons[0].name).toBe("Meu nome");
  });
  it("copies the buttons that fit in visual order, skipping a large shortcut when a compact one still fits", () => {
    const config = initialConfig();
    const source = config.profiles[0].pages[0];
    const target = config.profiles[1].pages[0];
    const [large, second, first] = source.buttons;
    source.widgets = [];
    source.buttons = [large, second, first];
    source.layout = {
      [large.id]: { x: 0, y: 0, w: 3, h: 3 },
      [first.id]: { x: 3, y: 0, w: 1.5, h: 1.5 },
      [second.id]: { x: 5, y: 0, w: 1.5, h: 1.5 },
    };
    const block = newWidget("spacer");
    target.widgets = [block];
    target.layout = { [block.id]: { x: 0, y: 0, w: 24, h: 11 } };
    const result = copyButtons(
      config,
      source,
      [second.id, large.id, block.id, first.id],
      target.id,
    );
    expect(result.copied).toEqual([first.id, second.id]);
    expect(result.next.profiles[1].pages[0].buttons.map((b) => b.name)).toEqual(
      [first.name, second.name],
    );
    expect(target.buttons).toHaveLength(0);
  });
  it("copies images and tasks with new IDs; refuses repeated widgets and full destinations", () => {
    const config = initialConfig(),
      source = config.profiles[0].pages[0],
      destination = config.profiles[1].pages[0];
    source.buttons[0].image = "data:image/png;base64,test";
    source.locked = [source.buttons[0].id];
    let copied = copyItem(config, source, source.buttons[0].id, destination.id);
    const button = copied.profiles[1].pages[0].buttons[0];
    expect(button.id).not.toBe(source.buttons[0].id);
    expect(button.image).toBe(source.buttons[0].image);
    expect(copied.profiles[1].pages[0].locked || []).toEqual([]);
    const widget = source.widgets.find((w) => w.kind === "tasks")!;
    widget.tasks = [{ id: "original-task", text: "Lembrar", done: true }];
    copied = copyItem(copied, source, widget.id, destination.id);
    expect(copied.profiles[1].pages[0].widgets[0].tasks[0].id).not.toBe(
      "original-task",
    );
    expect(() => copyItem(copied, source, widget.id, destination.id)).toThrow(
      /já existe/,
    );
    for (let i = 1; i < 120; i++)
      copied = copyItem(copied, source, source.buttons[0].id, destination.id);
    expect(() =>
      copyItem(copied, source, source.buttons[0].id, destination.id),
    ).toThrow(/120/);
  });
});
describe("locked layout packing", () => {
  it("preserves usable shortcut spaces instead of expanding widgets into all free cells", () => {
    const page = {
      id: "free",
      name: "Livre",
      buttons: [],
      widgets: [newWidget("network"), newWidget("tasks")],
    };
    const layout = fitLayout(page);
    const rows = Math.max(...Object.values(layout).map((r) => r.y + r.h));
    const usable = Array.from({ length: 22 }, (_, x) => ({
      x,
      y: 0,
      w: 3,
      h: 3,
    })).some(
      (rect) =>
        rect.h <= rows &&
        !Object.values(layout).some((other) => overlaps(rect, other)),
    );
    expect(usable).toBe(true);
  });
  it("rejects moving, swapping and resizing locked blocks", () => {
    const layout = {
      a: { x: 0, y: 0, w: 3, h: 3 },
      b: { x: 3, y: 0, w: 3, h: 3 },
    };
    expect(moveItem(layout, "a", 0, 3, ["a"])).toBeNull();
    expect(moveItem(layout, "b", 0, 0, ["a"])).toBeNull();
    expect(
      resizeWidget(layout, "a", "cpu", { x: 0, y: 0, w: 3, h: 4 }, 14, ["a"]),
    ).toBeNull();
  });
  it("both automatic compositions preserve locks and fit remaining items without overlap", () => {
    const page = initialConfig().profiles[0].pages[0];
    page.layout = resolveLayout(page);
    const key = page.widgets[0].id;
    const locked = toggleLock(page, key);
    for (const fit of [fitLayout, referenceLayout]) {
      const layout = fit(locked);
      expect(layout[key]).toEqual(page.layout[key]);
      const rects = Object.values(layout);
      expect(rects).toHaveLength(page.widgets.length + page.buttons.length);
      rects.forEach((r, i) => {
        expect(Object.keys(r).sort()).toEqual(["h", "w", "x", "y"]);
        expect(rects.slice(i + 1).some((other) => overlaps(r, other))).toBe(
          false,
        );
      });
    }
  });
  it("fills a free corner before growing a new row around locked obstacles", () => {
    const cpu = newWidget("cpu"),
      network = newWidget("network");
    const page = {
      id: "p",
      name: "p",
      buttons: [],
      widgets: [cpu, network],
      locked: [cpu.id],
      layout: { [cpu.id]: { x: 6, y: 0, w: 18, h: 4 } },
    };
    expect(fitLayout(page)[network.id]).toEqual({ x: 0, y: 0, w: 6, h: 4 });
  });
});
