# Sky Sling Demo

## Run locally
1. Start a local server:
   ```bash
   python3 -m http.server 5173 --directory /Users/bytedance/Documents/Codes/skills_test
   ```
2. Open `http://localhost:5173` in your browser.
3. Click **Start** to play.

## Controls
- Drag the bird to aim, release to launch.
- `R` = restart
- `F` = toggle fullscreen

## Notes
- The game runs in a single canvas for simple hosting.
- Deterministic stepping is exposed via `window.advanceTime(ms)` for automated tests.
