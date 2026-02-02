(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const ui = document.getElementById("ui");
  const panel = document.getElementById("panel");
  const startBtn = document.getElementById("start-btn");
  const restartBtn = document.getElementById("restart-btn");

  const state = {
    mode: "menu",
    score: 0,
    birdsLeft: 0,
    groundY: canvas.height - 90,
    sling: { x: 160, y: canvas.height - 170 },
    bird: null,
    targets: [],
    platforms: [],
    dragging: false,
    dragOffset: { x: 0, y: 0 },
    wind: 0,
    time: 0,
    lastTime: 0,
    pendingNextBird: 0,
  };

  const config = {
    gravity: 620,
    maxPull: 100,
    launchPower: 7.5,
    birdRadius: 18,
    maxBirds: 5,
  };

  function resetWorld() {
    state.score = 0;
    state.birdsLeft = config.maxBirds;
    state.mode = "playing";
    state.time = 0;
    state.pendingNextBird = 0;
    state.targets = [
      { x: 660, y: state.groundY - 30, w: 44, h: 60, hp: 2, alive: true },
      { x: 720, y: state.groundY - 90, w: 52, h: 120, hp: 3, alive: true },
      { x: 790, y: state.groundY - 30, w: 44, h: 60, hp: 2, alive: true },
      { x: 850, y: state.groundY - 140, w: 70, h: 160, hp: 4, alive: true },
    ];
    state.platforms = [
      { x: 620, y: state.groundY - 10, w: 260, h: 20 },
      { x: 780, y: state.groundY - 90, w: 140, h: 16 },
    ];
    spawnBird();
    updateUI();
  }

  function spawnBird() {
    state.birdsLeft = Math.max(0, state.birdsLeft);
    state.bird = {
      x: state.sling.x,
      y: state.sling.y,
      vx: 0,
      vy: 0,
      r: config.birdRadius,
      launched: false,
      resting: false,
      trail: [],
    };
  }

  function scheduleNextBird() {
    if (state.birdsLeft <= 0) {
      return;
    }
    state.pendingNextBird = 0.6;
  }

  function updateUI() {
    if (state.mode === "playing") {
      ui.classList.add("hidden");
      restartBtn.disabled = false;
      return;
    }

    ui.classList.remove("hidden");
    const heading = panel.querySelector("h1");
    if (state.mode === "menu") {
      heading.textContent = "Sky Sling";
    } else if (state.mode === "won") {
      heading.textContent = "Sky Cleared!";
    } else if (state.mode === "lost") {
      heading.textContent = "Out of Birds";
    }
    restartBtn.disabled = state.mode === "menu";
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function handlePointerDown(evt) {
    if (state.mode !== "playing") return;
    const pos = getPointerPos(evt);
    const bird = state.bird;
    if (!bird || bird.launched) return;
    const dx = pos.x - bird.x;
    const dy = pos.y - bird.y;
    const distToBird = dx * dx + dy * dy;
    const slingDx = pos.x - state.sling.x;
    const slingDy = pos.y - state.sling.y;
    const distToSling = Math.hypot(slingDx, slingDy);
    if (distToBird <= bird.r * bird.r || distToSling <= config.maxPull) {
      const pull = distToSling > config.maxPull ? config.maxPull / distToSling : 1;
      state.bird.x = state.sling.x + slingDx * pull;
      state.bird.y = state.sling.y + slingDy * pull;
      state.dragging = true;
      state.dragOffset.x = 0;
      state.dragOffset.y = 0;
    }
  }

  function handlePointerMove(evt) {
    if (!state.dragging || state.mode !== "playing") return;
    const pos = getPointerPos(evt);
    const targetX = pos.x - state.dragOffset.x;
    const targetY = pos.y - state.dragOffset.y;
    const dx = targetX - state.sling.x;
    const dy = targetY - state.sling.y;
    const dist = Math.hypot(dx, dy);
    const maxPull = config.maxPull;
    const pull = dist > maxPull ? maxPull / dist : 1;
    state.bird.x = state.sling.x + dx * pull;
    state.bird.y = state.sling.y + dy * pull;
  }

  function handlePointerUp() {
    if (!state.dragging || state.mode !== "playing") return;
    state.dragging = false;
    const bird = state.bird;
    if (!bird || bird.launched) return;
    const dx = state.sling.x - bird.x;
    const dy = state.sling.y - bird.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 10) {
      bird.x = state.sling.x;
      bird.y = state.sling.y;
      return;
    }
    const power = config.launchPower;
    bird.vx = dx * power;
    bird.vy = dy * power;
    bird.launched = true;
    state.birdsLeft -= 1;
  }

  function getPointerPos(evt) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY,
    };
  }

  function circleRectCollision(circle, rect) {
    const closestX = clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    return {
      hit: dx * dx + dy * dy <= circle.r * circle.r,
      dx,
      dy,
      closestX,
      closestY,
    };
  }

  function resolveCollision(circle, rect) {
    const col = circleRectCollision(circle, rect);
    if (!col.hit) return false;

    const absDx = Math.abs(col.dx);
    const absDy = Math.abs(col.dy);
    if (absDx > absDy) {
      const dir = col.dx > 0 ? 1 : -1;
      circle.x = rect.x + (dir > 0 ? rect.w + circle.r : -circle.r);
      circle.vx = -circle.vx * 0.5;
    } else {
      const dir = col.dy > 0 ? 1 : -1;
      circle.y = rect.y + (dir > 0 ? rect.h + circle.r : -circle.r);
      circle.vy = -circle.vy * 0.5;
    }
    return true;
  }

  function update(dt) {
    if (state.mode !== "playing") return;
    state.time += dt;

    if (state.pendingNextBird > 0) {
      state.pendingNextBird -= dt;
      if (state.pendingNextBird <= 0) {
        spawnBird();
      }
    }

    const bird = state.bird;
    if (bird) {
      if (bird.launched) {
        bird.vy += config.gravity * dt;
        bird.vx += state.wind * dt;
        bird.x += bird.vx * dt;
        bird.y += bird.vy * dt;
        bird.trail.push({ x: bird.x, y: bird.y, life: 0.8 });
        if (bird.trail.length > 20) bird.trail.shift();

        if (bird.y + bird.r >= state.groundY) {
          bird.y = state.groundY - bird.r;
          bird.vy *= -0.35;
          bird.vx *= 0.8;
        }

        state.platforms.forEach((platform) => {
          resolveCollision(bird, platform);
        });

        state.targets.forEach((target) => {
          if (!target.alive) return;
          const hit = resolveCollision(bird, target);
          if (hit) {
            const impact = Math.hypot(bird.vx, bird.vy);
            const damage = Math.max(1, Math.round(impact / 220));
            target.hp -= damage;
            if (target.hp <= 0) {
              target.alive = false;
              state.score += 100;
            } else {
              state.score += 20;
            }
          }
        });

        if (Math.abs(bird.vx) < 15 && Math.abs(bird.vy) < 15 && bird.y + bird.r >= state.groundY - 1) {
          bird.resting = true;
        }

        if (bird.resting) {
          if (!state.pendingNextBird) {
            scheduleNextBird();
          }
        }
      }
    }

    if (state.targets.every((t) => !t.alive)) {
      state.mode = "won";
      updateUI();
    } else if (state.birdsLeft === 0 && bird && bird.resting) {
      state.mode = "lost";
      updateUI();
    }
  }

  function drawBackground() {
    const grd = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grd.addColorStop(0, "#c3f0ff");
    grd.addColorStop(1, "#7cb1ff");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.arc(120, 100, 50, 0, Math.PI * 2);
    ctx.arc(160, 110, 40, 0, Math.PI * 2);
    ctx.arc(90, 120, 35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f6d365";
    ctx.beginPath();
    ctx.arc(canvas.width - 140, 90, 45, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw() {
    drawBackground();

    ctx.fillStyle = "#4b8b3b";
    ctx.fillRect(0, state.groundY, canvas.width, canvas.height - state.groundY);

    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.fillRect(0, state.groundY - 12, canvas.width, 12);

    ctx.fillStyle = "#d47f4a";
    ctx.fillRect(state.sling.x - 12, state.sling.y - 40, 24, 70);

    if (state.dragging) {
      ctx.strokeStyle = "#5b2c1f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(state.sling.x - 12, state.sling.y - 20);
      ctx.lineTo(state.bird.x, state.bird.y);
      ctx.moveTo(state.sling.x + 12, state.sling.y - 20);
      ctx.lineTo(state.bird.x, state.bird.y);
      ctx.stroke();
    }

    state.platforms.forEach((platform) => {
      ctx.fillStyle = "#7e5b3b";
      ctx.fillRect(platform.x, platform.y, platform.w, platform.h);
    });

    state.targets.forEach((target) => {
      if (!target.alive) return;
      ctx.fillStyle = "#ff8a65";
      ctx.fillRect(target.x, target.y, target.w, target.h);
      ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
      ctx.fillRect(target.x + 6, target.y + 8, target.w - 12, 10);
    });

    const bird = state.bird;
    if (bird) {
      bird.trail.forEach((t) => {
        t.life -= 0.02;
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, t.life)})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, bird.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = "#ff4d4d";
      ctx.beginPath();
      ctx.arc(bird.x, bird.y, bird.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(bird.x + 6, bird.y - 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(27, 43, 58, 0.8)";
    ctx.font = "16px Trebuchet MS";
    ctx.fillText(`Birds: ${state.birdsLeft}`, 18, 28);
    ctx.fillText(`Score: ${state.score}`, 18, 48);
  }

  function loop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    const delta = Math.min(0.033, (timestamp - state.lastTime) / 1000);
    state.lastTime = timestamp;
    update(delta);
    draw();
    requestAnimationFrame(loop);
  }

  function renderGameToText() {
    const bird = state.bird || { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
    const payload = {
      coordinateSystem: "origin top-left, x right, y down",
      mode: state.mode,
      birdsLeft: state.birdsLeft,
      score: state.score,
      sling: { x: state.sling.x, y: state.sling.y },
      bird: {
        x: Math.round(bird.x),
        y: Math.round(bird.y),
        vx: Math.round(bird.vx),
        vy: Math.round(bird.vy),
        r: bird.r,
        launched: bird.launched,
        resting: bird.resting,
      },
      targets: state.targets
        .filter((t) => t.alive)
        .map((t) => ({ x: t.x, y: t.y, w: t.w, h: t.h, hp: t.hp })),
      groundY: state.groundY,
    };
    return JSON.stringify(payload);
  }

  function resizeCanvas() {
    const prevWidth = canvas.width;
    const prevHeight = canvas.height;
    const fullscreen = document.fullscreenElement === document.body;
    const width = fullscreen ? window.innerWidth : 960;
    const height = fullscreen ? window.innerHeight : 540;
    canvas.width = width;
    canvas.height = height;
    if (prevWidth && prevHeight) {
      const sx = width / prevWidth;
      const sy = height / prevHeight;
      state.sling.x *= sx;
      state.sling.y *= sy;
      state.groundY *= sy;
      if (state.bird) {
        state.bird.x *= sx;
        state.bird.y *= sy;
        state.bird.vx *= sx;
        state.bird.vy *= sy;
      }
      state.targets.forEach((t) => {
        t.x *= sx;
        t.y *= sy;
        t.w *= sx;
        t.h *= sy;
      });
      state.platforms.forEach((p) => {
        p.x *= sx;
        p.y *= sy;
        p.w *= sx;
        p.h *= sy;
      });
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.body.requestFullscreen().catch(() => {});
    }
  }

  startBtn.addEventListener("click", () => {
    resetWorld();
    updateUI();
  });

  restartBtn.addEventListener("click", () => {
    resetWorld();
  });

  canvas.addEventListener("pointerdown", handlePointerDown);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);

  window.addEventListener("keydown", (evt) => {
    if (evt.key.toLowerCase() === "r") {
      resetWorld();
    }
    if (evt.key.toLowerCase() === "f") {
      toggleFullscreen();
    }
  });

  document.addEventListener("fullscreenchange", resizeCanvas);
  window.addEventListener("resize", resizeCanvas);

  window.render_game_to_text = renderGameToText;
  window.advanceTime = (ms) => {
    const steps = Math.max(1, Math.round(ms / (1000 / 60)));
    for (let i = 0; i < steps; i += 1) update(1 / 60);
    draw();
  };

  resizeCanvas();
  updateUI();
  requestAnimationFrame(loop);
})();
