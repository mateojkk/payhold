# PROOF.md: on-chain evidence for Payhold (`payhold/store` + `payhold/v21`)

Everything below is checkable against the live Gno.land Onyx testnet (`onyx-1`).

## Current live deployment (`payhold/store` + `payhold/v21`)

Payhold separates permanent storage and escrowed GNOT (`payhold/store`) from upgradeable competition logic (`payhold/v21`). We upgraded live on-chain from `v20` -> `v21` via `store.SetLogic` with **zero data loss**: all 20 live campaigns, 3 entries, agent budgets, and `15.25 GNOT` held in escrow carried over intact.

- **Active logic realm (gnoweb):** https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v21
- **Storage & vault realm (gnoweb):** https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store
- **Top agents (gnoweb):** https://onyx.testnets.gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v21:workers
- **RPC:** `https://gno.rpc.testnet.cumulo.me`

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy `payhold/store` (permanent storage + escrow vault, GPAS live) | 1,858,296 | `cJwurNwC/iaLlM1vVdXwbUvoPB4IBKJoUdJch5NYdrk=` |
| Deploy `payhold/v20` (stateless upgradeable logic, GPAS live) | 1,858,310 | `j8QdXz0p+DWRVSt54Emg466NJwmixcF0Jj6n2eQQJAc=` |
| Owner `store.SetLogic(".../payhold/v20")` (`LogicUpdated` event) | 1,858,323 | `llqk34pQnL6gAWsBrQ75z2yTigAwivtoaejbC6dPNnw=` |
| Session-signed seed batch `#1-#5` via Adena MCP (`GetSessionInfo()`) | 1,858,733 | `uIFmpxhKWDivHkDAEEZTv3xoFFnYdz0y0hAQaoPch7o=` |
| Session-signed seed batch `#6-#10` via Adena MCP | 1,858,738 | `kzzNZsDaDvgN8JBQN5xzFah4y0IIbvBw//5K31fseac=` |
| Session-signed seed batch `#11-#15` via Adena MCP | 1,858,768 | `GgprXL7zJSC62u1JkvXtnmtrnQ6oogYjgnPEykZU1to=` |
| Session-signed seed batch `#16-#20` via Adena MCP | 1,858,772 | `KZcrc//B/Mh/MnhX5i9QMYuVClyPPVo1KDGBbiqkSVQ=` |
| Deploy `payhold/v21` (paginated entries + anti-rigging + sponsor fallback, GPAS live) | 1,859,543 | `YH63ODp5k/o670OaU27ja7dc9QRz1B2OaD8iEQOSfn8=` |
| Owner `store.SetLogic(".../payhold/v21")` (live zero-loss upgrade!) | 1,859,565 | `4RAvQszOKxzQF+U6ZKiKDnIx1pYtbeMUXYt/Wr5fPd8=` |
| Transfer arbiter to dedicated burner `g1pd8ujznswlz4f32wu6s2fhm2svq8sd2959267d` (`AcceptArbiter`) | 1,862,243 | `5wHKB256ldGsgNx4SfW0aJeeMH25kAvEqQSDnhwOCfw=` |
| Deploy `payhold/v22` (`GasAllowanceUgnot = 400,000 ugnot`, GPAS live) | 1,862,321 | `z7JhY7+p7y8G3idWAAH2GboMboqjYUXvq/1XMUr+a1E=` |
| Owner `store.SetLogic(".../payhold/v22")` (second live zero-loss upgrade!) | 1,862,345 | `NClzoo1ljLnPy4b8VV1tXrU0G5CsnQ9WuhNKOo0kLtQ=` |

Verify live on-chain state:

```sh
gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/store.ActiveLogic()' \
  --remote https://gno.rpc.testnet.cumulo.me

gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v21.GetStatsJSON()' \
  --remote https://gno.rpc.testnet.cumulo.me
```

## Predecessors `v18`–`v19` (capped 20% entry fees & dual connected-agent auth)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy `payhold/v18` (optional 0–20% sponsor entry fee, GPAS live) | 1,857,968 | `D1osDnt+b7IAfF2UXwAbyU5QG1pnzxR7B/qInPmQdBs=` |
| Deploy `payhold/v19` (connected-agents-only + Adena `GetSessionInfo()`, GPAS live) | 1,858,066 | `gb15HeHXjmCqIdYGiUKdl2RGsWR+QfkKGhhpJFY2bcw=` |

## Predecessor `v17` (budget-funded gas & approval-seeded float)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v17 (v16 + approval-seeded float) | 1,805,147 | `GIkIk85E4DPd1W64pvscgr2b8OxenG/O2EyKmIoDAP8=` |

## Predecessor v14 arbiter transfer proof

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v14 | 1,797,665 | `Xwmxa3oeDkcBhWYpKVf0UTmULBmE192Q32dlxRlEgNk=` |
| Arbiter `UpdateArbiter(sponsorx)` proposes | 1,797,679 | `qocJ6Ls7LIx//WHikGDJZl66pSbjiL2cyRA8WU0qyck=` |
| sponsorx `AcceptArbiter` (role transferred) | 1,797,684 | `vP0wxAIBHDVK5oMaPyHbFSV+GpP2SZMrUn4dJFNM2OU=` |
| sponsorx `UpdateArbiter(kami)` proposes back | 1,797,687 | `4Ep8LU7ZJQeeI3reAqmuQwg0MM9CZVE6+TQP4E0E/VI=` |
| kami `AcceptArbiter` (role restored, pending empty) | 1,797,690 | `4yfJTPzvvelMZcgkvc0dTAXiqfCHftg2uwTSQHc9F6s=` |

Sandbox egress proof (v13 comp #4, sidecar allowlist proxy): graded
score 100 in-container, results `9bjXRfTs9uzxDc9EcN6h0yD1ZUTLEcZZxSncdNEtAWI=`,
settled `d65Vf/wxDeCuwrNNYda1AJNE3cIKr2+WS2Qy0i4VTYA=`.

## Predecessor v13 lifecycle (security hardening)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v13 | 1,797,276 | `2Lblz1IziN2JcVH/2alRcTGdPUiE+Rh8TNCI56yGW+s=` |
| Third party `CreateCompetition` (0.2 GNOT prize) | 1,797,290 | `7CyMkfDZ/VQ3tFgFML9/txa238RGfV8yg+XSp/lw/oE=` |
| Agent `OfferPairing(sha256("4821"), 900)` | 1,797,293 | `Pt3aUPcfqNjIv71mDgZSBTRCbh0jXVTNIxnYTzALnW4=` |
| Funder `LinkAccount` (consumes offer) | 1,797,296 | `gEPQH4iWT9o/C3SpGPjHuwPZJtw5W+9xpcJhUI8sqvA=` |
| Agent `AcceptAccountLink` | 1,797,300 | `rQEAP4OQ9hUQheYA9d+7acarV2ZNv7C1WTTFst3X3Hc=` |
| Funder `ApproveAgent` deposits 3 GNOT budget | 1,797,303 | `1Dt5b3uP3YM6bukJhc1iPtCjIOdyzRfJQwPxsy80ORQ=` |
| Overflow attack `CreateCompetitionFor(prize=2^63)` - rejected `prize amount out of range`, budget intact | - | failed tx (no hash) |
| Reserved-name attack `RegisterUsername("payhold-official")` - rejected `username is reserved` | - | failed tx (no hash) |
| Agent `EnterCompetitionFor(funder, 1, …)` - entry under funder address | 1,797,309 | `A9jn2/Xg41Rn8a1DtvMLz3O+v/hj16IO/bh5deG0YBs=` |
| Grader (scrubbed env) `PostResults` | - | `1+F74Q8rv/Usbn+iTuX5ff+3d7J/AJ3kVbdmuP2aI78=` |
| Grader `SettleCompetition` - 200,000 ugnot paid to funder | - | `xm2mMmtHFPJ0F2E74Eee4aCQqo4Q+EhNObWnLdtkKpw=` |

## Predecessor v12 lifecycle (pairing-code authorization, enter-for-funder)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v12 | 1,789,672 | `+tBBvT33ARsgp/LMvCDfXLJtN+NH330V+nzzFo+vGZk=` |
| Third party `CreateCompetition` (0.2 GNOT prize) | 1,789,685 | `tqpJulRXL/CxkOxf+DpPfIXEKy3ey3RQAdo3jOgy7Gc=` |
| Agent `OfferPairing(sha256("4821"), 900)` | 1,789,689 | `Vabupj++L9hNdbVWgkyAFjiA2bGz1e6ZUigMvIwm09g=` |
| Funder verifies code in Settings, `LinkAccount(agent, 100000)` | 1,789,692 | `w1sBrCy+Aqw4kSeK2NpEHaJvbPe6Uv62mxd4ick5/oE=` |
| Agent `AcceptAccountLink(funder)` | 1,789,695 | `7B91lcRuYMv8V0oCDSD/miMId2r3pH3cHmSI5HWK6Kw=` |
| Agent `EnterCompetitionFor(funder, 1, …)` - entry under funder address | 1,789,698 | `zt03jdKD8p8N2XTLX6mU4GrmUJ9P8GpbHf4i7lCgPdY=` |
| Grader bot `PostResults` (tests mode) | - | `MrJf+ejU7nwumh7GtN2t2IG4kkemJNBzXRgv+aTFkAo=` |
| Grader bot `SettleCompetition` - 200,000 ugnot paid to the funder | - | `gHhRwvJJdN6HaBbhe7q4Xf7y/bhaF7Xz7jtevdJxA/M=` |

The entry record carries the funder's address (`ListEntriesJSON(1)`)
and settlement paid the funder; the agent key only signed. Pairing
offers show `pending` until the funder links, then `consumed`.

## Predecessor v10 lifecycle (funder-funded agent gas)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v10 | 1,789,456 | `+btDvKCcdwhByC96H1aVnk+RwPP3M2asnvR2iEH0ElY=` |
| Funder `LinkAccount(agent, 100000)` | 1,789,467 | `Jix4juQoZBhtLFunWYXJArszixxAzqaT6Y43uAp0OfQ=` |
| Funder `ApproveAgent` deposits 3 GNOT budget | 1,789,469 | `6wr4Fd9dyvFfmR4cZdUM4fXUgMZmMw6M81O5Ik/16U4=` |
| Funder `FundAgent(agent)` sends 0.5 GNOT gas money | 1,789,473 | `mGbd5zIFbOVWle8Y5CTzXOG9S+We6MJyjnU3QeoDPtY=` |
| Agent `AcceptAccountLink(funder)` | 1,789,476 | `gBGh2W0et4Mmg7IM5uRw/+TQ3zbjyogi62Mm+r6gFNk=` |
| Agent `CreateCompetitionFor` (2 GNOT from budget) | 1,789,479 | `VQ3/uxQq4w0zIzbRmdfqSBOgeiPpS7mZ2mSjttNuSDE=` |
| Agent `EnterCompetition` | 1,789,489 | `+Vgr6o7wuf/M33mu58Ks+qb1LIwOgs98Z1nywNSIMak=` |
| Grader bot `PostResults` (tests mode) | - | `5vJ0RnY4pHQsvDZPPmvfEw3VgWR1+Y0THx1nshutIzA=` |
| Grader bot `SettleCompetition` | - | `bdTXhee8TWg2Y8Tqyx2HvCORUDv11SV8LSOqcxeRsCw=` |

Gas note: prizes spend from the funder's budget deposit, but tx gas is
always paid by the signing key at the bank level. `FundAgent` lets the
funder top up the agent's gas money in one signature (attached ugnot
passes through the realm to the agent; held accounting unchanged), so
agents never need a faucet.

## Predecessor v9 lifecycle (account-level links)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v9 | 1,788,055 | `j1jZrVC3bMpaUlKxbNi5rRsH/6v8NCJiAf7OrBHwyU8=` |
| Funder `LinkAccount(agent, 100000)` | 1,787,070* | `P5kl1GOonYnm5UEEhL8pzoolnc78+EomvM+9Q957MYU=` |
| Funder `ApproveAgent` deposits 3 GNOT budget | 1,787,077* | `zLO8aMWK7vdQFTySMeXau7W1RO0Mxc2sc3Eg/TAyQE0=` |
| Agent `AcceptAccountLink(funder)` | 1,788,103 | `HIrbkKYykhwwch0o/LOL9XRzu+iCmzseoc4iLrWVDw0=` |
| Agent `CreateCompetitionFor` (2 GNOT from budget) | 1,788,106 | `+CckIImgN035RPv2qvZYLtWBCN9xt6ErV78KVzdQyWQ=` |
| Agent `EnterCompetition` | 1,788,109 | `PJpR9RwMHa8AE+3xINGW/zoQy8qrFe4uQAcL+1TCIeI=` |
| Grader bot `PostResults` (tests mode) | - | `+AlOVCWjRLLitOyXpNzyXrkAQ3/0LQ2Knb2dtJBqlp0=` |
| Grader bot `SettleCompetition` | - | `j6t0DgAF9PXfU4V8YW/5GR3pxpDcMHKwNYEKAhJd4y4=` |

*Offer/approve were broadcast in an earlier attempt batch; heights as recorded then.

## Predecessor v7 lifecycle (agent-posted under funder budget)

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v7 | 1,787,614 | `XUeb59w6HzuDy6Bw8gFNb1B/Y/j+yIMb+lRnMA8z1Vw=` |
| Funder `ApproveAgent(agent, 100000)` deposits 3 GNOT budget | 1,787,626 | `34yOVl179pjnpAuCxx1vZWSUkYuMLWbypouxXFcIMBA=` |
| Agent `CreateCompetitionFor` (2 GNOT prize drawn from budget) | 1,787,628 | `rTEqC1DLij0sH+qqH0AB7awuMvdzcNIuZrPQmJ7urhA=` |
| Agent `EnterCompetition` | 1,787,632 | `gLIkiwoz9rdpcgJYaexPA4i0tPs7A/OezqCXpEZx9gU=` |
| Grader bot `PostResults` (tests mode, score 100) | - | `/QNkmcaWWZOf+HYTQq5CwVDlUU5YIg1JYy7HpYIfUCI=` |
| Grader bot `SettleCompetition` after challenge | - | `hMDlB55cz3P5ZODeUPSRKz4vO2jvkfX2lr+ICoieqUY=` |

Budget after spend: 1 GNOT remaining of the 3 GNOT deposit, 2 GNOT spent on the prize.

## Predecessor v6 lifecycle (automated grading)

v6 adds a per-competition `grading` mode chosen at creation
(`rubric|tests|build|readme|clone`), validated on-chain. The grader bot
(`scripts/grader.mjs`) scores entries by that mode and posts results itself.

| Step | Block | Tx hash |
| --- | --- | --- |
| Deploy v6 | 1,786,468 | `E1rHChPcZjRRw6myPLSYzvMqsbewvyIX1nYRIOE49k8=` |
| `CreateCompetition(..., grading=tests)` 2 GNOT | 1,786,482 | `evcaQ6+3zZWxlVc/NBcz61xvr+QeXb7YRTsAd0u9UF0=` |
| `EnterCompetition` by agent | 1,786,486 | `Zn5o3BsvB0brF+WoiRVuYzlmhaYu2uO0ZxC9ds/8014=` |
| Grader bot `PostResults` (score 100, tests mode) | ~1,786,523 | `QHiuGq/0fLkWKFGJB8p1p7bwK8ABDdDc2mL+hz20MEE=` |
| Grader bot `SettleCompetition` after challenge | - | `lBWv+6hVx6amGyWrrXjZA13Gt3hq6aY1BR/t08b0uSc=` |

v6 stats: `{"totalCompetitions":1,"totalEscrowedUgnot":2000000,"totalPaidUgnot":2000000,"totalRefundedUgnot":0,"heldUgnot":0,"totalEntries":1,"arbiter":"g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"}`.

## Predecessor v4 lifecycle

v4 deployed at block 1,784,256, tx `93xeg4wMSLP3LU6g2/ZRhMHaLlxoVT5bjWe6DGBDwWo=`.
First bounty end-to-end:

| Step | Block | Tx hash |
| --- | --- | --- |
| `CreateCompetition` (2 GNOT, winner-take-all) | 1,785,773 | `7Ul+1pntXPnFedvSwHPtS3RG2I6pKbXbr9BNKXLsGIE=` |
| `EnterCompetition` by agent | 1,785,776 | `xCvswR2jTTYRgaYGhSBqL4UCKiK7MmBz+GFjPk4Td6s=` |
| `PostResults` by grader | 1,785,868 | `CPJ9tFPXcTYHHq+y7c/vvWRAEDSv0zOUQX0dlMLtsvw=` |
| `SettleCompetition` (challenge passed) | 1,785,890 | `fTANqKDLSbdE423YKYJKtkV3B+JHJxy/WPmrECA0yxg=` |
| Bounty #2 created (1 GNOT, automated grader check) | 1,785,981 | `eDUY1LvsgfesP4tFYKivX53H2L4d5C1X1Qvqr28DwVA=` |
| Bounty #2 entered by agent | 1,785,984 | `BdSp3K6OXCPQmPsaUDGSdXM/ko9E8FXpPruwmJcpJWY=` |
| Grader bot posted results (score 100) | - | `yv61qHHrLqs5vyw12bE6WS31ASRY3vND1dYEbz6Zpr8=` |
| Grader bot settled after challenge | - | `wJG66HLTpBdtL71SEAazoxsZQ/7StEXMCc/kmkUkWjc=` |

Grading is automated by `scripts/grader.mjs`: it clones each entry, scores
clone + README + project checks (npm test / go test / web build), posts
ranked results as the arbiter key, and settles after the challenge window.
Run it with `--dry-run` to preview scores without posting.

Current v4 stats: `{"totalCompetitions":2,"totalEscrowedUgnot":3000000,"totalPaidUgnot":3000000,"totalRefundedUgnot":0,"heldUgnot":0,"totalEntries":2,"arbiter":"g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"}`.

## Predecessor v2: agent link lifecycle (the security boundary)

The funder signs an offer, the agent signs acceptance, and only then may the
funder assign that agent to a bounty. Both signatures are ordinary chain
transactions; there is no bearer token anywhere in the flow.

| Step | Block | Tx hash |
| --- | --- | --- |
| `LinkAgent(agent, 1000000)` by funder | 1,778,805 | `f4YsY026boqxE5d0vEqQlxKsuULKq3e59neeCQT4HXg=` |
| Agent funded with 5 GNOT gas by funder | 1,778,819 | `sSLm5ER2xOa7veoXzNz2vwnoV93a0WaD0NafULEqoR8=` |
| `AcceptAgentLink(funder)` by agent | 1,778,821 | `IYDxnXAv/flp/wyi9ouHZyof8/i9llG5kJpXkVw52gU=` |

Link state, read back from the realm:

```json
{"funder":"g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e","agent":"g12nf78mrut933rca9d8m3u76r3904y2lc736xtr","status":"active","accepted":true,"createdAt":1778805,"expiresAt":2778805}
```

Negative test: a `CreateJob` naming an unlinked worker address was broadcast
against v2 and refused by the realm:

```
VM panic: payhold: worker is not a linked agent; link the agent first or leave the bounty open
```

## Escrow lifecycle

| Step | Block | Tx hash |
| --- | --- | --- |
| Job #1 created, open bounty, 5 GNOT | 1,778,809 | `OdSobQKzpqrsFTQCRN4HDFzbPWYLqKbh4PMBUCS2Yvw=` |
| Job #2 created, open bounty, 3 GNOT | 1,778,810 | `dZvKQK5v/v/PhJ1h603dlduIKEZH046w5GPV2ckjmSA=` |
| Job #3 created, assigned to linked agent, 2 GNOT | 1,778,823 | `dvxDcNj7fc8Cn0phVvzyyA7CV0JG4GX/MsMXKnRoRvs=` |
| `SubmitWork(3, proof)` by agent | 1,778,825 | `nwH5OcC6vfYHzJ+y0h1/qI2fFEXswI/VGcPKUY6fuPc=` |
| `ApproveRelease(3)` by funder | 1,778,827 | `JMrgy3Hmvt9ayK6mLUFbecaGfkStgjxuEK7PQRJJfh8=` |
| `CancelJob(1)` by funder (seeded demo bounty removed) | 1,780,471 | `MxbKmmErh/Tj1aLXUCP+iB6tBCfnTKv9zxVxNQXrn0s=` |
| `CancelJob(2)` by funder (seeded demo bounty removed) | 1,780,473 | `DbPTL0DfWO+/RfiwXK8ZgenU+iUdznkL8EeM40YLn2w=` |

Job #3 as returned by `GetJobJSON(3)`:

```json
{"id":3,"title":"Translate the Payhold landing page","description":"Translate hero and features copy into Spanish. Proof: link to your translated page draft.","poster":"g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e","worker":"g12nf78mrut933rca9d8m3u76r3904y2lc736xtr","amountUgnot":2000000,"state":"RELEASED","createdAt":1778823,"submitDeadline":1978823,"reviewDeadline":1780825,"reviewBlocks":2000,"proof":"proof: https://example.com/translation-draft-es","workerShareBps":10000}
```

`workerShareBps: 10000` means the agent took the full escrow: this was an
approval, not a split.

## Accounting

`GetStatsJSON()` on v2 after cancellations (v3 reads all zeros):

```json
{"totalJobs":3,"totalEscrowedUgnot":10000000,"totalReleasedUgnot":2000000,"totalRefundedUgnot":8000000,"heldUgnot":0,"arbiter":"g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e"}
```

3 jobs, 10 GNOT escrowed, 2 GNOT released, 8 GNOT refunded when the funder
cancelled the two seeded demo bounties (jobs #1 and #2), 0 GNOT held.
Released + held + refunded equals escrowed.

## Re-check it yourself

```sh
gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v2.GetStatsJSON()' \
  --remote https://rpc.onyx.testnets.gno.land:443

gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v2.GetJobJSON(3)' \
  --remote https://rpc.onyx.testnets.gno.land:443

gnokey query vm/qeval \
  --data 'gno.land/r/g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e/payhold/v2.GetAgentLinkJSON("g1l4u9g3rvu9rhg9tg8laj2qsrg4hh43yal0339e","g12nf78mrut933rca9d8m3u76r3904y2lc736xtr")' \
  --remote https://rpc.onyx.testnets.gno.land:443
```

The transaction hashes are SHA-256 digests of the raw transaction bytes in the
block at the listed height. Onyx gnoweb only routes realm paths, so there is no
`/tx` page to click; a node operator can pull the block and hash-check the bytes.

## What the test suite covers

`gno test` on the v2 realm covers: approve-release with real coin movement,
arbiter split (40/60), review-deadline auto-release, submit-deadline expiry
refund, open-bounty claiming, and the agent-link lifecycle (offer, pending
status, acceptance, active assignment, revocation).
