export function attachPointers(canvas, studio, activate) {
  const key = (event) => 'pointer' + event.pointerId;
  const position = (event) => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || studio.paused) return;
    event.preventDefault();
    canvas.classList.add('pointer-focus');
    canvas.focus({ preventScroll: true });
    activate();
    canvas.setPointerCapture(event.pointerId);
    studio.begin(key(event), ...position(event));
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!studio.active.has(key(event))) return;
    const coalesced = event.getCoalescedEvents?.();
    for (const point of coalesced?.length ? coalesced : [event]) {
      studio.move(key(event), ...position(point));
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    studio.move(key(event), ...position(event));
    studio.end(key(event));
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    canvas.addEventListener(type, (event) => studio.end(key(event)));
  }
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('blur', () => studio.finish());
}
