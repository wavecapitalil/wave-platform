/** Write the homepage news snapshot for the OIDC publisher. */
import {mkdirSync, writeFileSync} from "node:fs";
import {dirname} from "node:path";
import {collectHomeNews, newsSnapshotRecord} from "../supabase/functions/wave-data/home-news.ts";

const output = process.argv[2] || "artifacts/data_snapshots.json";
const now = new Date();
const payload = await collectHomeNews(now);
const lead = payload.stories[0];
console.log(`lead [${lead.catalyst}] ${lead.source}: ${lead.title}`);
console.log(`stories ${payload.stories.length} session ${payload.session_date} banner ${lead.banner}`);
const primary = newsSnapshotRecord(payload, now);
// The gateway that is live today serves api:/api/top-stories from this key.
// After wave-data deploy, /api/top-stories reads content:home-news instead.
const legacy = {
  ...primary,
  dataset_key: "api:/api/top-stories",
  data: {
    _response_type: "json",
    _status_code: 200,
    _route: "/api/top-stories",
    _query: {},
    payload,
  },
};
const body = {
  generated_at: now.toISOString(),
  snapshots: [primary, legacy],
  failures: [],
};
mkdirSync(dirname(output), {recursive: true});
writeFileSync(output, JSON.stringify(body));
console.log(`wrote ${output}`);
