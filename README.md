# Sunday League Tactics — 7v7, Formations, Set Pieces

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/indrairawan4503-cmd/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/indrairawan4503-cmd/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 7v7 Sunday league soccer game built for the make.fun "Make the best soccer game" bounty.

**Sunday League Tactics** is a complete match: two 2-minute halves, formations that stretch and fold with the ball, through balls, a pressing trigger that sends the two nearest players closing down, corners and free kicks with mouse aim, and stamina that makes sprinting a real decision — tired legs are slow legs. Score, and the crowd erupts.

You play Northbank Rovers (navy) against Redcliffe Athletic (white/red).

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080).

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move the highlighted player |
| Shift | Sprint (drains stamina) |
| Space | Pass — the ball leads the receiver |
| K | Through ball to a forward in space |
| J or mouse click | Shoot — shots rise |
| X | Tackle (mistimed tackles give away a free kick) |
| Tab / Q | Switch to the teammate nearest the ball |
| Enter | Kick off / start the second half |
| R | Play again after full time |
| M | Mute |

Set pieces: aim with the mouse, press Space to take the corner, free kick or goal kick.

## What's inside

- `game/src/config.js` — pitch, teams, formations and tuning
- `game/src/state.js` — the match state and kickoff resets
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sounds (kick, whistle, crowd)
- `game/src/stamina.js` — stamina drain, recovery and speed
- `game/src/ball.js` — ball physics, passes that lead, rising shots
- `game/src/players.js` — movement, AI positioning, pressing and tackling
- `game/src/crowd.js` — the stands and their reactions
- `game/src/match.js` — clock, halves, goals and set pieces
- `game/src/render.js` — pitch, kits, ball, scoreboard and screens
- `game/src/main.js` — the game loop

No external assets: every script, sound and image is local. Sounds are synthesised with WebAudio.

## License

MIT — see `LICENSE`.
