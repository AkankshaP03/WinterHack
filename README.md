# FogLine

**See further than the fog.**

FogLine turns any phone on a car or truck dashboard into a fog co-pilot. It estimates visibility in metres, speaks a safe speed worked out from physics, and warns the cars behind you within about two seconds when you brake hard, before they can see your brake lights.

Built for [Winter Hacks](https://www.wemakedevs.org/aws/winter) (WeMakeDevs × AWS Builder Center, Bharat Builds Tour, 17–20 December 2026) by team **House of Three**.

> **Status:** in active development during the hackathon. The design is complete; the app is being built. Features below are the plan for the submission, not finished work.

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
web/                           phone web app (coming)
amplify/                       AWS backend as code (coming)
scripts/                       voice-clip generation and GPS replay tests (coming)
Winter-Hacks-Project-Ideas.docx  ideas we considered before choosing FogLine
```

## Getting started

Setup and run instructions will be added as the app and backend land.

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
