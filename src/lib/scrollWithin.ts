/**
 * Brings `item` into view inside `box` only. `scrollIntoView` also scrolls every box around it,
 * the open panel included: on a phone, picking the last chip slid the whole panel sideways (2026-12-19).
 * Sideways it centres the item; up and down it moves only as far as needed.
 */
export function scrollWithin(box: HTMLElement | null, item: HTMLElement | null | undefined) {
  if (!box || !item || box.getClientRects().length === 0) return; // a hidden box (the list on a phone) has nothing to show
  const boxRect = box.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const left = box.scrollLeft + itemRect.left - boxRect.left - (box.clientWidth - itemRect.width) / 2;
  let top = box.scrollTop;
  if (itemRect.top < boxRect.top) top += itemRect.top - boxRect.top;
  else if (itemRect.bottom > boxRect.bottom) top += itemRect.bottom - boxRect.bottom;
  box.scrollTo({ left: box.scrollWidth > box.clientWidth ? left : box.scrollLeft, top });
}
