![Pawnshop: my photo is 38 chess games](pictures/cover.png)

# Pawnshop

Hand over a picture and it leaves as chess games. Bring the games back and the picture returns, piece by piece. By Berat Yurgiden.

Each game is legal from the first move to the last, and opens on [chess.com's analysis board](https://www.chess.com/analysis) like any other. This one is the first corner of the picture above:

```
1. f3 a5 2. e3 d5 3. a3 Na6 4. Nc3 Nf6 5. g3 Kd7 6. Bc4 Nb8 7. f4 c5 8. Bxd5 …
```

## Try it

[Node.js](https://nodejs.org) 22 or newer. There is nothing to install.

```
npm start
```

Then open <http://localhost:4664>. Everything stays in your browser.

- **Hide**: choose a picture, or any file up to 64 KB. Click a part of the picture to watch the game that holds it. Copy that game, or save all of them as one `.pgn`.
- **Get back**: paste one game or all of them, in any order. All 38 of the picture above are in [`examples/nod.pgn`](examples/nod.pgn).

Files also work without the page:

```
node cli.js hide secret.txt games.pgn
node cli.js back games.pgn
```

`npm test` runs the tests.

## How a move can hold anything

At the start of a game there are 20 legal moves. Put them in alphabetical order, and playing the 7th one says "7". On the next turn there are 20 again, later 30 or 40, and every choice says a little more.

So the bytes become one very large number. Divide it by the number of legal moves: the remainder is the move to play, and what is left goes on to the next turn, until nothing is left. Reading does the same backwards.

- A move carries just under 5 bits. One game of about 63 moves a side holds 64 bytes, plus 12 to say which piece it is and to notice mistakes.
- Moves that would end the game are skipped, because there may be more to say.
- A picture becomes 16 colours, and one game holds a tile of 16 by 8 dots. That is why a missing game leaves a hole in a known place.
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
- It is made for the analysis board, one paste at a time. It does not log in, play or upload anything by itself. Please don't play these moves against people: they came for a game.
- A picture gets smaller and loses colours. For the exact file, hide it as a file: a `.zip` stays as it is.

## Others were here first

James Stanley hid short messages in chess games [in 2018](https://incoherency.co.uk/blog/stories/chess-steg.html), with the same idea of dividing by the number of legal moves. WintrCat stored whole files in them ([code](https://github.com/wintrcat/chessencryption), [video](https://youtu.be/TUtafoC4-7k)). What is different here: one game is one visible part of the picture, games can come in any order, and lost ones can be made up for. The code is written from scratch.

## Inside

`board.js` knows the rules, checked against the [known counts of positions](https://www.chessprogramming.org/Perft_Results). `pgn.js` reads and writes moves the way people do, `game.js` turns bytes into a game, `parcel.js` cuts things into games and mends them, `picture.js` and `file.js` prepare what goes in, and `app.js` is the page.

The picture is Nod, the T-Rex from [Nodosaur](https://github.com/beratyurgiden/nodosaur). The lettering is Figtree (`fonts/OFL.txt`).

Made by Berat Yurgiden. MIT licence, © 2026 Berat Yurgiden. Not connected to Chess.com.
