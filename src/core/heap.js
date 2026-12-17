/** A small heap of cells, the cheapest first. Equal prices come out by cell number. */
export class CellHeap {
  constructor() {
    /** @type {number[]} */
    this.cells = [];
    /** @type {number[]} */
    this.prices = [];
  }

  get size() {
    return this.cells.length;
  }

  /** @param {number} cell @param {number} price */
  push(cell, price) {
    let i = this.cells.length;
    this.cells.push(cell);
    this.prices.push(price);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.#before(i, parent)) break;
      this.#swap(i, parent);
      i = parent;
    }
  }

  /** @returns {{cell: number, price: number} | undefined} */
  pop() {
    const cell = this.cells[0];
    const price = this.prices[0];
    if (cell === undefined || price === undefined) return undefined;
    this.#swap(0, this.cells.length - 1);
    this.cells.pop();
    this.prices.pop();
    let i = 0;
    for (;;) {
      let least = i;
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < this.cells.length && this.#before(child, least)) least = child;
      }
      if (least === i) break;
      this.#swap(i, least);
      i = least;
    }
    return { cell, price };
  }

  /** @param {number} a @param {number} b */
  #before(a, b) {
    const pa = /** @type {number} */ (this.prices[a]);
    const pb = /** @type {number} */ (this.prices[b]);
    return pa < pb || (pa === pb && /** @type {number} */ (this.cells[a]) < /** @type {number} */ (this.cells[b]));
  }

  /** @param {number} a @param {number} b */
  #swap(a, b) {
    for (const list of [this.cells, this.prices]) {
      const kept = /** @type {number} */ (list[a]);
      list[a] = /** @type {number} */ (list[b]);
      list[b] = kept;
    }
  }
}
