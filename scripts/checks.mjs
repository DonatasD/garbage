// End-to-end sanity checks on the merged schedule. Parsing can "succeed" and
// still leave a stream without dates (file missing, renamed, or read into the
// wrong stream), so look at the result rather than at how we got there.

// Warn when the schedule does not reach this far. The workflow runs weekly, and
// operators publish the next quarter only in the last days of the previous one,
// so 7 days warns before the gap starts without a false alarm every quarter.
const HORIZON_DAYS = 7;

// Longest run of covered months that may have no pickup at all.
const STREAMS = {
  mixed: { maxEmptyMonths: 0 },
  packaging: { maxEmptyMonths: 0 },
  glass: { maxEmptyMonths: 2 }, // collected once a quarter
  green: { season: [4, 11] },   // covered months are derived from its dates
};

export function findProblems(schedule, today = new Date()) {
  const problems = [];
  const thisMonth = today.toISOString().slice(0, 7);
  const target = new Date(today.getTime() + HORIZON_DAYS * 86_400_000).toISOString().slice(0, 7);

  for (const [key, { maxEmptyMonths, season }] of Object.entries(STREAMS)) {
    const { dates, sources = {} } = schedule.streams[key];
    const month = Number(target.slice(5));
    const inSeason = !season || (month >= season[0] && month <= season[1]);
    if (inSeason && !sources[target]) {
      problems.push(`${key}: no schedule found for ${target} — the calendar has no ${key} dates from then on`);
    }
    if (maxEmptyMonths === undefined) continue;

    let empty = [];
    for (const m of Object.keys(sources).sort()) {
      empty = dates.some(d => d.startsWith(m)) ? [] : [...empty, m];
      if (empty.length > maxEmptyMonths && m >= thisMonth) {
        problems.push(`${key}: schedule covers ${empty.join(", ")} but no pickup dates were read — check ${sources[m]}`);
        empty = [];
      }
    }
  }
  return problems;
}
