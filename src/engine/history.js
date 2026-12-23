// Sheets are immutable after publication. History entries share their unchanged marks.
export class History {
  #past = [];
  #future = [];

  constructor(sheet, limit = 100) {
    this.current = sheet;
    this.limit = limit;
  }

  get canUndo() {
    return this.#past.length > 0;
  }

  get canRedo() {
    return this.#future.length > 0;
  }

  push(next) {
    if (this.current === next) return;
    this.#past.push(this.current);
    if (this.#past.length > this.limit) this.#past.shift();
    this.#future.length = 0;
    this.current = next;
  }

  undo() {
    if (!this.canUndo) return false;
    this.#future.push(this.current);
    this.current = this.#past.pop();
    return true;
  }

  redo() {
    if (!this.canRedo) return false;
    this.#past.push(this.current);
    this.current = this.#future.pop();
    return true;
  }
}
