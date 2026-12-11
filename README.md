# QR Snake

![A snake leaving a QR code maze](demo.gif)

Upload or paste a QR code. Black modules become walls, white modules become paths, and a snake leaves the maze.

It walks every route between two openings, longest first, without retracing a cell or playing the same route backwards. Click the maze or drop another image to replace it.

```bash
npm install
npm run dev
```

`npm test` runs the unit tests.
