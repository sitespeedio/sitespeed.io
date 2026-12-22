import { Stats } from 'fast-stats';
import { summarizeStats } from '../../support/statsHelpers.js';

// The Firefox counters (--firefox.perfStats) that explain the rendering and
// the CPU work. Most of the others are 0, or the network time of all
// requests together.
const GECKO_PERF_STATS = [
  'Styling',
  'Reflowing',
  'FrameBuilding',
  'DisplayListBuilding',
  'Rasterizing',
  'Compositing',
  'MinorGC',
  'MajorGC'
];

export function summarizeGeckoPerfStats(runs = []) {
  const statistics = {};
  for (const metric of GECKO_PERF_STATS) {
    const stats = new Stats();
    for (const run of runs) {
      if (Number.isFinite(run?.[metric])) {
        stats.push(run[metric]);
      }
    }
    const summary = summarizeStats(stats);
    if (summary) {
      statistics[metric] = summary;
    }
  }
  return Object.keys(statistics).length > 0 ? statistics : undefined;
}
