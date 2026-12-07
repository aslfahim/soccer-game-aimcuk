// Monsoon Cup — input: keyboard and mouse, with edge-triggered actions.
// One job: turn raw key/mouse state into one action object per frame.

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'shoot', KeyX: 'pass', KeyC: 'slide',
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, consumed once per frame
  let mouse = { x: 0, y: 0, down: false, clicked: false };
  let anyKey = false;

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    e.preventDefault();
    if (!keys.has(action)) pressed.add(action);
    keys.add(action);
    anyKey = true;
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = true;
    anyKey = true;
  }
  function onMouseUp() { mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // Read once per frame; pass/shoot/slide/click fire exactly once.
    read() {
      let mx = 0, my = 0;
      if (keys.has('up')) my -= 1;
      if (keys.has('down')) my += 1;
      if (keys.has('left')) mx -= 1;
      if (keys.has('right')) mx += 1;
      const move = (mx || my) ? { x: mx, y: my } : null;
      const out = {
        move,
        sprint: keys.has('sprint'),
        shoot: pressed.has('shoot'),
        pass: pressed.has('pass') || mouse.clicked,
        slide: pressed.has('slide'),
        aim: { x: mouse.x, y: mouse.y },
        active: anyKey,
      };
      pressed.clear();
      mouse.clicked = false;
      return out;
    },
    // A pass aimed with the mouse goes toward the pointer; a keyboard pass
    // goes to the best-placed mate. The caller decides the target.
    consumeActivity() { const a = anyKey; anyKey = false; return a; },
  };
}
