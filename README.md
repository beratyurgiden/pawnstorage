[![My photo is 38 chess games](pictures/cover.png)](https://beratyurgiden.github.io/pawnstorage/)

# Pawnstorage

Google said my storage is full. So I put my photo in chess.

## [Try it here](https://beratyurgiden.github.io/pawnstorage/)

1. **Give Piyo a photo.** Piyo is the octopus. He eats it.
2. **Keep the games.** Your photo is now 38 chess games, legal from the first move to the last, in one file. Upload that file to a [Game Collection](https://www.chess.com/analysis/collections) on chess.com and your photo lives there.
3. **Get your photo back.** Give him the games, in any order. Lost one? He can work it out.

It is free, there is nothing to install, and nothing you give him leaves your browser. The photo above is in [`examples/photo.pgn`](examples/photo.pgn): open that file under "I have games".

## How a move can hold anything

At the start of a game there are 20 legal moves. Put them in alphabetical order, and playing number 7 says "7". On the next turn there are 20 again, later 30 or 40, and every choice says a little more.

So the bytes become one very large number. Divide it by the number of legal moves: the remainder is the move to play, and what is left goes on to the next turn, until nothing is left. Reading does the same backwards.

- A move carries just under 5 bits. One game of about 63 moves a side holds 64 bytes, plus 12 to say which piece it is and to notice mistakes.
- Moves that would end the game are skipped, because there may be more to say.
- A photo becomes 16 colours, and one game holds a tile of 16 by 8 dots. That is why a missing game leaves a hole in a known place.
- For every eight games there is a spare one. Lose one of the eight, and it is worked out from the others.

| Dots | Games |
|---|---|
| 32 × 32 | 11 |
| 64 × 64 | 38 |
| 96 × 96 | 83 |
| 128 × 128 | 146 |

## Good to know

- The moves are legal, not good. Anyone who plays chess sees that something is odd, so this hides *what* you say and not *that* you say something.
- Without a password, anyone with this program can read the games. With one, the contents are locked with AES-GCM (the key comes from PBKDF2, 600,000 rounds). A forgotten password cannot be recovered.
- Tested with a real, free chess.com account: 38 games went into a collection, came back as one download, and gave the same photo, dot for dot. This page does not log in, play or upload anything by itself; you do that. Please don't play these moves against people: they came for a game.
- A photo gets small and loses colours, so keep the real one too. A file that is not a picture, such as a `.zip` up to 64 KB, comes back exactly as it was.

## Inside

`board.js` knows the rules, checked against the [known counts of positions](https://www.chessprogramming.org/Perft_Results). `pgn.js` reads and writes moves the way people do, `game.js` turns bytes into a game, `parcel.js` cuts things into games and mends them, `picture.js` and `file.js` prepare what goes in, `app.js` is the page, and `catch.js` is what happens when you poke Piyo too often.

The lettering is Baloo 2 and Figtree (licences in `fonts/`).

## On your own computer

With [Node.js](https://nodejs.org) 22 or newer, `npm start` shows the page at <http://localhost:4664> and `npm test` runs the tests. Files work without the page too:

```
node cli.js hide secret.txt games.pgn
node cli.js back games.pgn
```

Made by Berat Yurgiden. MIT licence, © 2026 Berat Yurgiden. Not connected to Chess.com.
