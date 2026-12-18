# FogLine

**See further than the fog.**

FogLine turns any phone on a car or truck dashboard into a fog co-pilot. It estimates visibility in metres, speaks a safe speed worked out from physics, and warns the cars behind you within about two seconds when you brake hard, before they can see your brake lights.

Built for [Winter Hacks](https://www.wemakedevs.org/aws/winter) (WeMakeDevs × AWS Builder Center, Bharat Builds Tour, 17–20 December 2026) by team **House of Three**.

> **Status:** in active development during the hackathon. Working now: the on-device fog camera (haze score from the camera, shown here on a physics-based fog simulator) and the Pile-up Shield (hard-brake detection, the hairpin-safe "am I behind it" check, alerts and voice) running on replayed GPS traces, plus its AWS backend defined as code. Still to come: the Bedrock visibility check, the pre-trip briefing, and Polly voice clips.

![FogLine architecture](docs/fogline-architecture.png)

## The problem

Every winter, dense fog settles over North Indian highways at night, and thick mist and rain cover South India's hill ghat roads. Visibility drops to a few tens of metres. Drivers keep their usual speed because nothing tells them how far they can actually see, and when one vehicle brakes, the ones behind cannot see its brake lights in time. The result is the multi-vehicle pile-up that makes the news every December and January.

## What FogLine does

| Feature | What the driver gets |
|---|---|
| **Visibility and safe speed** | The camera estimates visibility in metres. A voice says the safe speed: the fastest speed whose stopping distance fits inside what you can see, with a wetter-road version for rain. |
| **Pile-up Shield** | When a phone detects a hard brake in fog, phones up to 1.5 km behind on the same road get a spoken warning with the distance. It follows the road's actual path, so it works on hairpin bends. |
| **Fog and rain briefing** | Before the trip, the fog and rain risk for the route, hour by hour. |
| **Voice in the driver's language** | Hindi, English and Tamil first; Kannada, Malayalam and Telugu next. |

No touching while driving: one glanceable screen and voice alerts only.

## Where it matters

- **North Indian plains:** Yamuna Expressway, Delhi to Agra, NH 44, Lucknow to Agra Expressway
- **Tamil Nadu hills:** the Nilgiris ghat roads to Ooty, Kodaikanal, Yercaud, Valparai
- **Kerala:** Munnar, Wayanad
- **Karnataka:** Charmadi, Shiradi and Agumbe ghats, Kodagu, Chikkamagaluru
- **Andhra Pradesh:** Araku Valley, Lambasingi

## Built on AWS

| Part | AWS service |
|---|---|
| Phone web app | AWS Amplify Hosting |
| Visibility estimate | Amazon API Gateway, AWS Lambda, Amazon Bedrock (multimodal model) |
| Real-time hazard alerts | AWS AppSync subscriptions, Amazon DynamoDB with TTL |
| Guest access, no sign-up | Amazon Cognito |
| Voice clips | Amazon Polly, Amazon S3 |
| Fog and rain forecast | Amazon EventBridge Scheduler, AWS Lambda, Amazon DynamoDB |
| Monitoring and alert latency | Amazon CloudWatch |
| Trip summary (stretch goal) | Strands Agents with Amazon Bedrock |

Everything runs on the AWS Free plan. Forecast data comes from [Open-Meteo](https://open-meteo.com/).

## Safety and privacy

- FogLine is a **driving aid, not autopilot**. The driver is always responsible for driving safely.
- When unsure, it assumes worse visibility and a slower speed. It never raises the speed advice on low confidence.
- Camera frames are processed and discarded. No faces or number plates are read or stored. Hazard reports hold only position, heading and speed, and expire after 10 minutes. There are no user accounts.
- The team does not test or film the app while driving.

## Repository layout

```
docs/                          design document and architecture diagram
web/                           phone web app (React, Vite, TypeScript)
  src/core/                    pure FogLine logic shared with the backend, with unit tests
  src/replay/                  synthetic GPS traces and the end-to-end replay test
  src/adapters/                hazard transport (local or AWS AppSync) and voice
  src/ui/                      start screen, drive screen, split-screen demo
amplify/                       AWS backend as code (Amplify Gen 2): AppSync, Lambda, DynamoDB, Cognito
docs/decisions.md              why we chose what we chose
docs/tech-debt.md              every known shortcut, in the open
Winter-Hacks-Project-Ideas.docx  ideas we considered before choosing FogLine
```

## Getting started

You need Node.js 22 or later.

**Run the replay demo (no AWS account needed):**

```bash
cd web
npm install
npm run dev
```

Open the URL Vite prints, then either:

- press **Split-screen demo** to watch three vehicles side by side: car A brakes hard, car B behind it is warned within milliseconds, and car C on the other carriageway is not; or
- open the page in two tabs, choose car A in one and car B in the other, and press **Start** in both within a few seconds.

Press **Fog camera** to watch the on-device haze score follow simulated fog rolling in and lifting, with the safe speed and voice changing as it goes. It can also use the phone's rear camera or a recorded video file.

Both a Yamuna Expressway scenario and a Nilgiris ghat road with hairpin bends are included. FogLine uses replayed GPS traces here: never test it while driving.

**Run the checks:**

```bash
cd web
npm test            # unit tests and the end-to-end replay test
npm run typecheck
npm run lint
```

**Deploy the AWS backend** (needs AWS credentials on your machine):

```bash
npm install
npx ampx sandbox
```

This writes `amplify_outputs.json`; the app then sends hazards through AWS AppSync automatically and says so on the drive screen. Add `?bus=local` to the URL to force the local transport.

## Documentation

- [FogLine design document](docs/FogLine-Design.docx): use cases, architecture, AI design, safety, demo plan
- [Project ideas](Winter-Hacks-Project-Ideas.docx): the 27 ideas we compared

## AI tools used

As the hackathon rules require, we list the AI tools used while building:

- **Claude Code** (Anthropic): research, ideation, design documentation and coding assistance

## Team

**House of Three:** Akanksha Polineni and teammates.

## Licence

[MIT](LICENSE)
