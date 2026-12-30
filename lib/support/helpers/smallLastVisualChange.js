// A change below this share of the screen is hard to see, but it still
// sets Last Visual Change, sometimes seconds after the page looked done.
const SMALL_CHANGE_SHARE = 1;

/**
 * Get the Last Visual Change frame diff when that change is small. Needs
 * the FrameDiffs from browsertime --videoParams.filmstripDiff.
 * @returns {{time: number, changedPixels: number, changedShare: number,
 *   box: object|undefined, lastLargeChange: number|undefined}|undefined}
 */
export function smallLastVisualChange(visualMetrics) {
  const diffs = visualMetrics && visualMetrics.FrameDiffs;
  const time = visualMetrics && visualMetrics.LastVisualChange;
  if (!Array.isArray(diffs) || !time) {
    return;
  }
  const diff = diffs.find(d => d.time === time);
  // 0 changed pixels happens: the video analysis compares full size
  // frames, the frame diff the smaller filmstrip frames, where a faint
  // change can disappear.
  if (!diff || diff.changedShare >= SMALL_CHANGE_SHARE) {
    return;
  }
  const lastLarge = diffs.findLast(
    d => d.time < time && d.changedShare >= SMALL_CHANGE_SHARE
  );
  return {
    time,
    changedPixels: diff.changedPixels,
    changedShare: diff.changedShare,
    box: diff.box,
    lastLargeChange: lastLarge ? lastLarge.time : undefined
  };
}
