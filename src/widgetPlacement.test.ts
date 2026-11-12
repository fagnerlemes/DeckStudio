import { describe, it, expect } from "vitest";
import { initialConfig, newWidget } from "./model";
import { beginEdit, edit, undo, redo } from "./editing";
import {
  pendingWidgetPlacements,
  cancelWidgetPlacements,
} from "./widgetPlacement";

function fixture(rows = 13, collapsed = false) {
  const base = initialConfig();
  base.sidebarCollapsed = collapsed;
  const page = base.profiles[0].pages[0];
  page.buttons = [];
  page.widgets = [{ ...newWidget("spacer"), id: "old" }];
  page.layout = { old: { x: 0, y: 0, w: 24, h: rows } };
  const draft = structuredClone(base),
    target = draft.profiles[0].pages[0];
  target.widgets.push({ ...newWidget("spacer"), id: "added" });
  target.layout!.added = { x: 0, y: rows, w: 4, h: 4 };
  return { base, draft, target };
}
describe("new widget placement", () => {
  it("allows placement in measured side columns but never accepts overflow rows", () => {
    const { base, draft, target } = fixture();
    const visible = { [target.id]: 28 };
    expect(pendingWidgetPlacements(base, draft, visible)).toHaveLength(1);
    target.layout!.added = { x:24, y:0, w:4, h:4 };
    expect(pendingWidgetPlacements(base, draft, visible)).toEqual([]);
    expect(pendingWidgetPlacements(base, draft)).toHaveLength(1);
    target.layout!.added.y = 13;
    expect(pendingWidgetPlacements(base, draft, visible)).toHaveLength(1);
  });
  it("requires placement after expansion and accepts resizing/moving inside the original canvas", () => {
    const { base, draft, target } = fixture();
    expect(pendingWidgetPlacements(base, draft)[0].widgetIds).toEqual([
      "added",
    ]);
    target.layout!.old.w = 20;
    target.layout!.added = { x: 20, y: 0, w: 4, h: 4 };
    expect(pendingWidgetPlacements(base, draft)).toEqual([]);
  });
  it("does not grandfather an added widget by swapping an old item into the extra area", () => {
    const { base, draft, target } = fixture();
    target.layout = {
      added: { x: 0, y: 0, w: 4, h: 4 },
      old: { x: 0, y: 13, w: 24, h: 13 },
    };
    expect(pendingWidgetPlacements(base, draft)).toHaveLength(1);
  });
  it("respects preexisting tall canvases and the usable columns of the collapsed sidebar", () => {
    const { base, draft, target } = fixture(20, true);
    target.layout!.added = { x: 24, y: 16, w: 4, h: 4 };
    expect(pendingWidgetPlacements(base, draft)).toEqual([]);
    target.layout!.added.y = 20;
    expect(pendingWidgetPlacements(base, draft)).toHaveLength(1);
  });
  it("cancels only pending additions, preserving already placed new widgets and other edits", () => {
    const { base, draft, target } = fixture();
    target.name = "Edited";
    target.layout!.old.w = 20;
    target.widgets.push({ ...newWidget("spacer"), id: "placed" });
    target.layout!.placed = { x: 20, y: 0, w: 4, h: 4 };
    target.locked = ["added", "old"];
    const next = cancelWidgetPlacements(
      draft,
      pendingWidgetPlacements(base, draft),
    );
    const page = next.profiles[0].pages[0];
    expect(page.widgets.map((w) => w.id)).toEqual(["old", "placed"]);
    expect(page.layout!.old.w).toBe(20);
    expect(page.name).toBe("Edited");
    expect(page.locked).toEqual(["old"]);
    expect(pendingWidgetPlacements(base, next)).toEqual([]);
    expect(target.widgets).toHaveLength(3);
  });
  it("tracks undo and redo without marking existing widgets as new", () => {
    const { base, draft } = fixture();
    const session = edit(beginEdit(base), draft),
      previous = undo(session);
    expect(pendingWidgetPlacements(previous.base, previous.draft)).toEqual([]);
    const again = redo(previous);
    expect(pendingWidgetPlacements(again.base, again.draft)).toHaveLength(1);
    const onlyOld = structuredClone(base);
    onlyOld.profiles[0].pages[0].layout!.old.y = 20;
    expect(pendingWidgetPlacements(base, onlyOld)).toEqual([]);
  });
});

it('accepts measured footer space but refuses staging space beyond the viewport',()=>{
 const {base,draft,target}=fixture();
 target.layout!.added={x:0,y:13,w:4,h:2};
 expect(pendingWidgetPlacements(base,draft,{}, {[target.id]:15})).toEqual([]);
 target.layout!.added.y=15;
 expect(pendingWidgetPlacements(base,draft,{}, {[target.id]:15})).toHaveLength(1);
});
