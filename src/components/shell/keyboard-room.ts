/**
 * Where a phone's keyboard leaves room, in the page's own coordinates.
 * `floor`: where "bottom: 0" is. `top` and `height`: the part of the page in view (visualViewport). `tallest`: that height with no keyboard.
 *
 * `up` goes by how much shorter the view became, not by what is hidden under it: iPhone Safari also slides the whole page up when a box is
 * tapped, and then little or nothing is left under the view although the keyboard is there.
 * `under` is how far a sheet has to rise to stand on the keyboard; `cover` is the keyboard's height once the page is back in its place.
 */
export function keyboardRoom({ floor, top, height, tallest }: { floor: number; top: number; height: number; tallest: number }) {
  // The page can't really slide further than the keyboard is tall; Safari sometimes keeps an old, larger number.
  const slid = Math.max(0, Math.min(top, floor - height));
  const under = Math.max(0, Math.round(floor - height - slid));
  return { up: tallest - height > 120 || under > 120, under, cover: Math.max(0, Math.round(floor - height)) };
}
