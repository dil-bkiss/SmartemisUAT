// SMARTEMIS UAT sandbox entrypoint.
//
// Every seeded-vulnerable dependency is REACHABLE here (one real import + use),
// so the SMARTEMIS grep enricher marks it isReachable: true. Without a real
// import the enricher labels the finding not-actionable-unreachable and it never
// reaches L3 — defeating the positive test.

import { Cookie } from "tough-cookie"; // CVE-2023-26136 — patch fix 4.1.2 -> 4.1.3 (POSITIVE / L3)
import wrap from "word-wrap"; //           CVE-2023-26115 — patch fix 1.2.3 -> 1.2.4 (DENYLIST negative)
import minimist from "minimist"; //        vuln fix requires MAJOR 0.0.8 -> 1.2.6 (L2 negative)

// tough-cookie — reachable use
const cookie = Cookie.parse("sid=abc; Domain=example.com; Path=/");
console.log("cookie:", cookie?.toString());

// word-wrap — reachable use
console.log(wrap("smartemis uat sandbox", { width: 10 }));

// minimist — reachable use
const argv = minimist(process.argv.slice(2));
console.log("argv:", argv);
