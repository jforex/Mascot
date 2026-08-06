// Direct test of the filing-window gate logic (types.ts + pipeline.ts's use
// of it), independent of any live oracle fetch. Necessary because every
// oracle source bounds its own search to RECENT_DAYS=14 days, so no live
// event can ever be old enough to exercise the 30-day rejection path through
// a real HTTP call — see conversation for why this is the honest way to test it.
import { withinDays, FILING_WINDOW_DAYS, MatchedEvent } from "./src/oracles/types.js";

function check(label: string, daysAgo: number, expectWithin: boolean) {
  const eventDate = new Date(Date.now() - daysAgo * 86400000).toISOString();
  const event: MatchedEvent = { source: "USGS", eventId: "test-synthetic", eventDate };
  const actual = withinDays(event.eventDate, FILING_WINDOW_DAYS);
  const pass = actual === expectWithin;
  console.log(`${pass ? "PASS" : "FAIL"}  ${label}: ${daysAgo}d ago -> withinFilingWindow=${actual} (expected ${expectWithin})`);
  return pass;
}

console.log(`FILING_WINDOW_DAYS = ${FILING_WINDOW_DAYS}\n`);

const results = [
  check("just now", 0, true),
  check("well within window", 10, true),
  check("right at the boundary (29d)", 29, true),
  check("just past the boundary (31d)", 31, false),
  check("well outside window", 45, false),
  check("far outside window", 90, false),
  check("future-dated event (clock skew / bad data)", -5, false),
];

const allPass = results.every(Boolean);
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
if (!allPass) process.exit(1);
