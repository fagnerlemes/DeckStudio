import {test,expect} from 'vitest';
import {fitCanvasViewport} from './canvasViewport';
import {CELL, fitShortcutDrop} from './layout';
test('extra vertical space accepts a compact shortcut without shrinking existing cells',()=>{
 const fit=fitCanvasViewport(30*CELL,16.5*CELL,30,15);
 expect(fit.scale).toBe(1);
 expect(fit.rows).toBe(16.5);
 expect(fitShortcutDrop({a:{x:0,y:0,w:1.5,h:1.5}},'a',{x:1,y:16},{x:0.5,y:0.5},fit.rows,[],fit.columns)).not.toBeNull();
});
