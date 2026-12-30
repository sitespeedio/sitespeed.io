import test from 'ava';

import { smallLastVisualChange } from '../lib/support/helpers/smallLastVisualChange.js';

// The frame diffs that changed in a real run of a Wikipedia article: the
// last change is 23 pixels of an icon, 5 s after the last large change.
const wikipedia = {
  LastVisualChange: 10_567,
  FrameDiffs: [
    { time: 2567, changedPixels: 12_166, changedShare: 16.8 },
    { time: 3467, changedPixels: 6667, changedShare: 9.21 },
    { time: 5300, changedPixels: 689, changedShare: 0.95 },
    { time: 5434, changedPixels: 928, changedShare: 1.28 },
    { time: 5467, changedPixels: 16, changedShare: 0.02 },
    { time: 9634, changedPixels: 0, changedShare: 0 },
    {
      time: 10_567,
      changedPixels: 23,
      changedShare: 0.03,
      box: { x: 76, y: 24.31, width: 1.25, height: 3.31 }
    }
  ]
};

test('A small Last Visual Change gets its share, box and the last large change', t => {
  t.deepEqual(smallLastVisualChange(wikipedia), {
    time: 10_567,
    changedPixels: 23,
    changedShare: 0.03,
    box: { x: 76, y: 24.31, width: 1.25, height: 3.31 },
    lastLargeChange: 5434
  });
});

test('A large Last Visual Change is not small', t => {
  t.is(
    smallLastVisualChange({
      LastVisualChange: 3467,
      FrameDiffs: wikipedia.FrameDiffs
    }),
    undefined
  );
});

test('Without a large change there is no last large change', t => {
  const result = smallLastVisualChange({
    LastVisualChange: 5467,
    FrameDiffs: [{ time: 5467, changedPixels: 16, changedShare: 0.02 }]
  });
  t.is(result.lastLargeChange, undefined);
});

test('A Last Visual Change with 0 changed pixels is small', t => {
  const result = smallLastVisualChange({
    LastVisualChange: 6000,
    FrameDiffs: [
      { time: 383, changedPixels: 706, changedShare: 0.98 },
      { time: 324, changedPixels: 6704, changedShare: 9.26 },
      { time: 6000, changedPixels: 0, changedShare: 0 }
    ]
  });
  t.is(result.changedPixels, 0);
  t.is(result.box, undefined);
  t.is(result.lastLargeChange, 324);
});

test('Without frame diffs there is nothing to say', t => {
  t.is(smallLastVisualChange({ LastVisualChange: 10_567 }), undefined);
  t.is(smallLastVisualChange(), undefined);
});
