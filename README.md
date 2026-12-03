[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/JayZoo01/word-game-20261203/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/JayZoo01/word-game-20261203/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# MIRRORWORD — the palindrome forge

Build words that read the same backwards — the mirror does the rest. Every letter
tile you place on the left side of the rack is automatically mirrored on the right,
so whatever you build always reads the same backwards. From a hand of 14 letter
tiles (6 pairs + 2 singles), build the best palindrome before the clock runs out.
Real English palindrome words — LEVEL, RADAR, RACECAR — score DOUBLE.

## How to play

- **Click a tile or type its letter** — each one mirrors to both sides of the rack.
- **Click the gold centre** to aim your middle letter there (MOM, LEVEL). The mirror
  is smart too: a letter that finishes a real word slips into the centre on its own.
- **Enter (or LOCK IN)** banks your palindrome. 3 letters minimum. Length x 10 points,
  doubled for a real palindrome word.
- **Click a placed pair** to take it back; **Backspace** undoes the last placement.
- 3 rounds, 75 seconds each. Best word and best score are remembered in your browser.

## Run it

Serve `game/` with any static server and open `index.html` in desktop Chrome — no
install, no network. For local testing: `node serve.ts`, then open
http://localhost:8080. `?seed=N` fixes the hands; `?shot=title|play|lock|end&seed=N`
stages a screenshot scene.
