// Tự viết: a paragraph split off in the last edit (also with a blank line between) is its own Thân bài when the essay is graded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freeSectionsFor, withBodies } from '@/features/task2/essay/write/sections';

test('every filled paragraph is graded, blank lines are not', () => {
  const secs = freeSectionsFor(withBodies({ intro: 'a', body1: 'old', conclusion: 'z' }, 'one\n\ntwo\n\nthree'));
  assert.deepEqual(secs.map((s) => [s.id, s.label]), [['intro', 'Mở bài'], ['body1', 'Thân bài 1'], ['body3', 'Thân bài 2'], ['body5', 'Thân bài 3'], ['conclusion', 'Kết bài']]);
});
