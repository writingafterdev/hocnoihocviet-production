import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyboardRoom } from '../src/components/shell/keyboard-room';

const page = { floor: 760, tallest: 760 };

test('no keyboard', () => assert.equal(keyboardRoom({ ...page, top: 0, height: 760 }).up, false));
test('the browser bar folding away is not a keyboard', () => assert.equal(keyboardRoom({ ...page, top: 0, height: 680 }).up, false));
test('keyboard up, page in its place: the sheet rises by the keyboard', () => assert.deepEqual(keyboardRoom({ ...page, top: 0, height: 440 }), { up: true, under: 320, cover: 320 }));
test('Safari slid the page part of the way: the sheet rises by what is left', () => assert.deepEqual(keyboardRoom({ ...page, top: 250, height: 440 }), { up: true, under: 70, cover: 320 }));
test('Safari slid the page all the way: still a keyboard, and the sheet is already on it', () => assert.deepEqual(keyboardRoom({ ...page, top: 320, height: 440 }), { up: true, under: 0, cover: 320 }));
test('an old offset larger than the keyboard does not push the sheet under it', () => assert.equal(keyboardRoom({ ...page, top: 400, height: 440 }).under, 0));
