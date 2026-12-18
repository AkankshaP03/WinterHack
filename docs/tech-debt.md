# Tech debt

Every shortcut is listed here and marked `TODO(owner)` in code. Nothing hidden.

| Item | Why it is a shortcut | Fix |
|---|---|---|
| Voice uses the browser's speech engine (`web/src/adapters/voice.ts`) | Works offline for the demo, but voices and languages vary by phone, and Tamil may be missing | Pre-generated Polly clips in S3, plus recorded clips where Polly has no voice |
| No per-phone rate limit on `reportHazard` | AppSync has no built-in per-caller throttle; WAF would cost money | Count reports per reporterId in the Lambda, or add an AppSync API cache and WAF on a Paid plan |
| Hazards just across a geohash cell border are not merged | The Lambda queries only the report's own cell | Also query the neighbour cell when the report is near a border |
| Brake-to-alert time across two real phones trusts both phone clocks | Fine in one browser; real phones can be seconds apart | Send the server receive time with the hazard and measure from that |
| `BrakeToAlertMs` is not yet sent to CloudWatch | Shown on screen only | Log it as a CloudWatch embedded metric from a small Lambda or from report-hazard |
| The Amplify backend is typechecked but not yet deployed | No AWS credentials on the build machine | Run `npx ampx sandbox` and the replay against AppSync |
| Web bundle includes aws-amplify even on the local bus | Simpler code | Load the AppSync adapter with a dynamic import |
