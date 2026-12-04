---
title: "Calibrate on one video, then try someone else's"
summary: "Thresholds tuned on one input will look great on that input. Calibrate on ground truth you can count, keep a list of what you don't know, then run it on footage you didn't tune on."
project: "pokepipe"
date: 2026-12-01
updated: 2026-12-02
tags: [evals, computer-vision]
tools: [python]
---
## The problem

My pipeline matches every card in a pack-opening video against reference scans using CLIP embeddings (OpenCLIP ViT-B-32). Its settings (how similar counts as a match, how many frames make a reveal, how big a gap splits packs) were chosen by me. Settings chosen on one video are a guess about every other video.

## The setup

- **Calibration video:** a third-party 10.6-minute 1080p60 opening of 12 packs, 120 cards, which I could count exactly. For development only. I don't publish anything made from footage I don't own.
- **Test video:** my first real creator footage, a vertical 4K HDR phone video of 9 packs and 90 cards.
- **A per-frame dump** of every score, so I could choose thresholds by looking at the data.
- **Me:** the ground truth, counted from the footage.

## The loop

1. **AI:** run detection and dump per-frame scores.
2. **Me and AI:** compare to the counted truth. Look at which cards were missed and why.
3. **AI:** change one thing, then re-run.
4. **AI:** write down the thresholds and the data they came from.
5. **Me:** try footage that isn't the calibration set, and write down what broke.

## A real example

- **First version, 114 of 120.** All 114 were right. The 6 misses were trainers, a Snorlax, two Squirtles and a Caterpie.
- **The cause was how I cropped the reference scans.** The stock centre-crop dropped the name bar and attack text. Using the whole card on both sides raised top-1 on a synthetic benchmark from 87.9% to 92.8%, and top-5 from 93.7% to 99.5%. The video then gave 120 of 120 in 89 seconds on a mid-range GPU.
- **A genuine reveal scores 0.80–0.89 and everything else stays under about 0.71,** so a vote of 0.68 with a 0.03 lead, and a segment peak of 0.72, drew the line. I wrote the numbers and the video they came from next to the code.
- **Decoys.** Every pack has a basic Energy that isn't a pull, but real pulls can be Energy too. So the index also holds basic Energies as decoys, and a reveal that best matches a decoy is dropped.
- **Then the phone video: 86 of 90.** The four misses were understood: near-identical art, a borderline frame, and a reverse-holo copy merged as a repeat. It also broke three things I'd never have found on the first video. Phones store vertical video as landscape frames with a rotation flag, so the picture was squashed. Decoding was 0.9× real time until I moved it to the GPU and reached 6.6×. And card height in a vertical frame is a different fraction of the picture.

- **Then more footage, and the number dropped.** Across four creator videos, 280 cards that a person confirmed one by one in review, the detector alone found 260 (92.9%), and 260 of its 262 detections were right. On the video the thresholds were tuned on it found 97%. On the newest, a 12-pack booster box, it found 89%. That's the generalisation gap to expect from one camera and one room, and the fix is more labelled videos, not more tuning.

## What I measured and didn't adopt

- **Reading the card's corner (OCR) as the main identifier.** It got 97 of 120 right and ran 5× slower than CLIP. It's kept as a future tie-breaker, not the identifier.
- **Zero-shot CLIP for the pack tear.** A prompt like "tearing a booster pack" fired on almost every frame, because a display of boxes sits behind every shot. High-passed audio worked where vision didn't: tearing foil is -25 to -40 dB in an otherwise quiet room.
- **OpenCLIP's default centre crop.** Described above: it dropped the text that tells similar cards apart.

## What works

- **Ground truth you can count.** "120 of 120" means something. "Looks right" doesn't.
- **Keep the data behind a threshold.** A dump flag costs nothing and settled arguments with myself.
- **Fix one cause, not one symptom.** Changing the crop fixed six misses together.
- **A known-limitations list.** "One video is not a benchmark" is in the project notes, so I don't forget it.
- **Test on someone else's input.** The second video found three problems the first couldn't, and the fourth showed how far recall falls on footage nobody tuned on.
- **Write down the rejects with their numbers.** "OCR got 97 of 120 and ran 5× slower" ends the argument the next time someone suggests it.

## Gotchas

- **The calibration set can flatter you.** The agent for missed cards was also designed on the phone video, so its 3 of 3 on that video isn't a clean test. See [Use an agent for the gaps](../workflows/agent-for-the-gaps.md).
- **Confidence was hand-weighted.** It's a heuristic until it's fitted on confirmed labels, which is what my review data is for.
- **Full-art foil matches worst** (0.62 for one hit), because foil differs from a flat scan. Review shows hits first.

## The code

In [pokepipe](https://github.com/cshipleygit/pokepipe):

- [`cards/embeddings.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/cards/embeddings.py): the whole-card fit next to OpenCLIP's centre crop, so both can be measured
- [`cards/index.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/cards/index.py): the reference index on the GPU, decoys included
- [`detection/segment.py`](https://github.com/cshipleygit/pokepipe/blob/main/src/pokepipe/detection/segment.py): the thresholds, each with a comment saying what it means (`frame_min_score: float = 0.68`, `frame_min_margin: float = 0.03`, `min_peak: float = 0.72`)

## When not to use this

- A single known input you'll never change.
- When you have no way to count the truth. Build that first.
