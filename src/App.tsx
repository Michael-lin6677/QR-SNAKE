import { useCallback, useEffect, useRef, useState } from "react";
import { solveMaze, type SolvedMaze } from "./maze/paths";
import { extractGridFromFile } from "./qr/extractGrid";
import { mountMaze } from "./render/mazeView";

function imageFromClipboard(data: DataTransfer | null): File | undefined {
  if (!data) return;
  const pasted = [...data.files].find((file) => file.type.startsWith("image/"));
  if (pasted) return pasted;
  for (const item of data.items) {
    if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
    const file = item.getAsFile();
    if (file) return file;
  }
}

export function App() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState("Upload or paste");
  const [maze, setMaze] = useState<SolvedMaze | null>(null);

  const onFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setMaze(null);
    setHint("Reading…");
    try {
      const grid = await extractGridFromFile(file);
      setMaze(solveMaze(grid.walls));
    } catch (error) {
      setMaze(null);
      setHint(error instanceof Error ? error.message : "Couldn't read that QR code");
    }
  }, []);

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const file = imageFromClipboard(event.clipboardData);
      if (!file) return;
      event.preventDefault();
      void onFile(file);
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [onFile]);

  return (
    <main>
      <h1>QR Snake</h1>
      <div className="stage">
        {maze ? (
          <MazeCanvas
            maze={maze}
            onPick={() => inputRef.current?.click()}
            onFile={onFile}
          />
        ) : (
          <label
            className="drop"
            htmlFor="qr-file"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              void onFile(event.dataTransfer.files[0]);
            }}
          >
            {hint}
          </label>
        )}
      </div>
      <input
        id="qr-file"
        ref={inputRef}
        className="file"
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void onFile(file);
        }}
      />
    </main>
  );
}

function MazeCanvas({
  maze,
  onPick,
  onFile,
}: {
  maze: SolvedMaze;
  onPick: () => void;
  onFile: (file: File | undefined) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return mountMaze(canvas, maze);
  }, [maze]);

  return (
    <canvas
      ref={canvasRef}
      className="maze"
      aria-label="Upload or paste"
      onClick={onPick}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onFile(event.dataTransfer.files[0]);
      }}
    />
  );
}
