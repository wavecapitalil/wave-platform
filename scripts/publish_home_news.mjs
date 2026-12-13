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
const body = {
  generated_at: now.toISOString(),
  snapshots: [newsSnapshotRecord(payload, now)],
  failures: [],
};
mkdirSync(dirname(output), {recursive: true});
writeFileSync(output, JSON.stringify(body));
console.log(`wrote ${output}`);
