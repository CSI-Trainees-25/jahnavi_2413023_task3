
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');


const startBtn = document.getElementById('start-btn');
const instructionsBtn = document.getElementById('instructions-btn');
const instBack = document.getElementById('inst-back');
const instructionsOverlay = document.getElementById('instructions');
const titleScreen = document.getElementById('title-screen');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const speedEl = document.getElementById('speed');
const gameOverOverlay = document.getElementById('game-over');
const finalScore = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');
const menuBtn = document.getElementById('menu-btn');

let keys = {};
let lastTime = 0;

/* Make canvas responsive to CSS sizing while keeping internal resolution */
function resizeCanvasToDisplaySize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(300, Math.floor(rect.width * dpr));
  const height = Math.max(200, Math.floor(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}
window.addEventListener('resize', () => resizeCanvasToDisplaySize());

/* beep sound  */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function beep(freq = 440, duration = 0.08, type = 'sine') {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  g.connect(audioCtx.destination);
  g.gain.value = 0.08;
  o.start();
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
  o.stop(audioCtx.currentTime + duration + 0.02);
}

/*  game parts */

/* Player class: rectangle runner with gravity and jump */
class Player {
  constructor(x, y, w, h, color = '#1e293b') {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.color = color;
    this.vx = 0;
    this.vy = 0;
    this.speed = 100; 
    this.jumpStrength = 600;
    this.onGround = false;
    this.maxLives = 3;
  }

  update(dt, input, groundY) {
    // x dir movement
    this.vx = 0;
    if (input.left) this.vx = -this.speed;
    if (input.right) this.vx = this.speed;

    // vel
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gravity
    this.vy += 2200 * dt;

    if (this.y + this.h >= groundY) {
      this.y = groundY - this.h;
      this.vy = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    // Boundaries (keep inside canvas horizontally)
    this.x = Math.max(8, Math.min(this.x, canvas.width - this.w - 8));
  }

  jump() {
    if (this.onGround) {
      this.vy = -this.jumpStrength;
      this.onGround = false;
      beep(660, 0.06, 'triangle');
    }
  }

  draw(ctx, scale) {
    const px = this.x, py = this.y, pw = this.w, ph = this.h;
    ctx.save();
    ctx.translate(0, 0);
    // body
    roundRect(ctx, px, py, pw, ph, 6);
    ctx.fillStyle = this.color;
    ctx.fill();
    // cap (a small rectangle on top)
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(px + pw * 0.12, py - ph * 0.18, pw * 0.76, ph * 0.18);
    // eye
    ctx.fillStyle = '#081826';
    ctx.fillRect(px + pw * 0.68, py + ph * 0.36, Math.max(2, pw * 0.06), Math.max(2, ph * 0.06));
    ctx.restore();
  }

  getBounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
}

/* Book collectible */
class Book {
  constructor(x, y, size = 20) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.collected = false;
    this.pulse = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.pulse += dt * 6;
  }

  draw(ctx) {
    if (this.collected) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    // simple book: rotated rectangle and a line
    ctx.fillStyle = '#f97316'; // orange book cover
    ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size * 0.7);
    ctx.fillStyle = '#fff';
    ctx.fillRect(-this.size / 2 + 2, -this.size / 2 + 6, this.size - 4, 4);
    ctx.restore();
  }

  getBounds() {
    return { x: this.x - this.size / 2, y: this.y - this.size / 2, w: this.size, h: this.size * 0.7 };
  }
}

/* Obstacle */
class Obstacle {
  constructor(x, y, w = 40, h = 40, speed = 100, type = 'pothole') {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.speed = speed;
    this.type = type; 
  }

  update(dt) {
    this.x -= this.speed * dt; // obstacles move left
  }

  draw(ctx) {
    ctx.save();
    if (this.type === 'pothole') {
      // draw a dark oval
      ctx.fillStyle = '#0f1724';
      ctx.beginPath();
      ctx.ellipse(this.x + this.w / 2, this.y + this.h / 2 + 6, this.w / 2, this.h / 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // rim
      ctx.strokeStyle = '#111827';
      ctx.stroke();
    } else {
      // teacher: rectangle with tie
      ctx.fillStyle = '#0ea5a4';
      roundRect(ctx, this.x, this.y, this.w, this.h, 6);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(this.x + this.w * 0.42, this.y + this.h * 0.2, this.w * 0.16, this.h * 0.4); // tie
    }
    ctx.restore();
  }

  getBounds() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }
}


function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* Simple AABB collision */
function isColliding(a, b) {
  return a.x < b.x + b.w &&
         a.x + a.w > b.x &&
         a.y < b.y + b.h &&
         a.y + a.h > b.y;
}

/* -------------------------
   GAME CONTROLLER
   ------------------------- */
class Game {
  constructor() {
    this.reset();
  }

  reset() {
    resizeCanvasToDisplaySize();
    // ground location (y coordinate)
    this.groundY = canvas.height * 0.78;

    // Player position starts near left
    const playerW = Math.max(34, canvas.width * 0.038);
    const playerH = Math.max(46, canvas.height * 0.082);
    this.player = new Player(70, this.groundY - playerH, playerW, playerH);

    // Game state
    this.score = 0;
    this.lives = 3;
    this.level = 1;
    this.baseSpeed = 1.0; // difficulty multiplier
    this.obstacles = [];
    this.books = [];
    this.spawnTimer = 0;
    this.bookTimer = 0;
    this.spawnInterval = 1.6; // seconds between obstacles (will shrink as level rises)
    this.bookInterval = 1.1;
    this.isRunning = false;
    this.isGameOver = false;

    // thresholds for level up
    this.nextLevelScore = 50;

    // background parallax (simple)
    this.bgOffset = 0;
  }

  start() {
    this.reset();
    this.isRunning = true;
    this.isGameOver = false;
    titleScreen.classList.add('hidden');
    gameOverOverlay.classList.add('hidden');
    hud.style.display = 'flex';
    lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    this.isRunning = false;
  }

  loop(timestamp) {
    if (!this.isRunning) return;
    const dt = Math.min(0.05, (timestamp - lastTime) / 1000); // cap dt for stability
    lastTime = timestamp;
    this.update(dt);
    this.render();
    if (!this.isGameOver) {
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  update(dt) {
    resizeCanvasToDisplaySize();
    // update ground Y if canvas size changed
    this.groundY = canvas.height * 0.78;

    // Input mapping
    const input = {
      left: keys['ArrowLeft'] || keys['a'] || keys['A'],
      right: keys['ArrowRight'] || keys['d'] || keys['D'],
      up: keys['ArrowUp'] || keys['w'] || keys['W'] || keys[' ']
    };

    // Player jump when pressing up/space (single press)
    if (input.up && !this._jumpPressed) {
      this.player.jump();
      this._jumpPressed = true;
    } else if (!input.up) {
      this._jumpPressed = false;
    }

    // Update player with scaled speed by baseSpeed multiplier
    this.player.speed = 360 * (1 + (this.baseSpeed - 1) * 0.95);
    this.player.jumpStrength = 760;
    this.player.update(dt, input, this.groundY);

    // spawn obstacles periodically
    this.spawnTimer += dt;
    if (this.spawnTimer >= this.spawnInterval / this.baseSpeed) {
      this.spawnTimer = 0;
      this.spawnObstacle();
    }

    // spawn books periodically
    this.bookTimer += dt;
    if (this.bookTimer >= this.bookInterval) {
      this.bookTimer = 0;
      this.spawnBook();
    }

    // update obstacles and remove off-screen ones
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.speed = 160 * this.baseSpeed * (1 + (this.level - 1) * 0.18);
      ob.update(dt);
      if (ob.x + ob.w < -50) this.obstacles.splice(i, 1);
    }

    // update books
    for (let i = this.books.length - 1; i >= 0; i--) {
      const b = this.books[i];
      b.update(dt);
      // simple floating effect
      b.y += Math.sin(b.pulse) * 0.2;
      if (b.y > this.groundY - 30) b.y = this.groundY - 30;
    }

    // collisions: player <-> obstacle
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (isColliding(this.player.getBounds(), this.obstacles[i].getBounds())) {
        // lose life and remove obstacle
        this.obstacles.splice(i, 1);
        this.lives -= 1;
        beep(220, 0.12, 'sawtooth');
        this.player.x = Math.max(8, this.player.x - 40); // knockback
        if (this.lives <= 0) {
          this.gameOver();
          return;
        }
      }
    }

    // collisions: player <-> books
    for (let i = this.books.length - 1; i >= 0; i--) {
      const b = this.books[i];
      if (b.collected) continue;
      if (isColliding(this.player.getBounds(), b.getBounds())) {
        b.collected = true;
        this.score += 10;
        beep(880, 0.06, 'sine');
        // small chance to give extra life
        if (this.score % 200 === 0) {
          this.lives = Math.min(this.player.maxLives, this.lives + 1);
        }
      }
    }

    // remove collected books
    this.books = this.books.filter(b => !b.collected);

    // Level progression
    if (this.score >= this.nextLevelScore) {
      this.levelUp();
    }

    // parallax
    this.bgOffset += dt * 30 * this.baseSpeed;

    // Update HUD
    scoreEl.textContent = this.score;
    livesEl.textContent = this.lives;
    levelEl.textContent = this.level;
    speedEl.textContent = (this.baseSpeed).toFixed(2) + 'x';
  }

  spawnObstacle() {
    const w = 36 + Math.random() * 32;
    const h = 26 + Math.random() * 38;
    const x = canvas.width + 40 + Math.random() * 120;
    const y = this.groundY - h;
    const type = Math.random() < 0.4 ? 'pothole' : 'teacher';
    const speed = 120 + Math.random() * 120;
    const ob = new Obstacle(x, y, w, h, speed);
    this.obstacles.push(ob);
  }

  spawnBook() {
    const x = canvas.width + 40 + Math.random() * 200;
    const y = this.groundY - 70 - Math.random() * 90;
    const b = new Book(x, y, 22);
    // Make book move left as well so it enters screen
    // We'll simulate by reducing x inside update loop via obstacles' speed shadow:
    b.update = (dt) => { b.pulse += dt * 6; b.x -= 160 * this.baseSpeed * dt; };
    this.books.push(b);
  }

  levelUp() {
    this.level += 1;
    this.baseSpeed *= 1.18; // increase speed/difficulty
    this.spawnInterval = Math.max(0.6, this.spawnInterval * 0.92);
    this.bookInterval = Math.max(0.6, this.bookInterval * 0.95);
    // next threshold increases progressively
    this.nextLevelScore = Math.floor(this.nextLevelScore * 1.8 + 80);
      this.showLevelUpBanner();

    beep(1100, 0.16, 'sine');
  }

  gameOver() {
    this.isGameOver = true;
    this.isRunning = false;
    finalScore.textContent = `Score: ${this.score}`;
    gameOverOverlay.classList.remove('hidden');
    hud.style.display = 'none';
  }

  render() {
    // clear
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw background: simple campus skyline and ground
    this.drawBackground();

    // draw books
    for (const b of this.books) b.draw(ctx);

    // draw obstacles
    for (const ob of this.obstacles) ob.draw(ctx);

    // draw player
    this.player.draw(ctx);

    // draw ground line
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, this.groundY, canvas.width, canvas.height - this.groundY);

    // HUD on canvas (decorative)
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(12, 12, 220, 46);
    ctx.restore(); 
  }
  showLevelUpBanner() {
  const banner = document.createElement('div');
  banner.textContent = `Level ${this.level} Reached!`;
  banner.style.position = 'absolute';
  banner.style.left = '50%';
  banner.style.top = '40%';
  banner.style.transform = 'translate(-50%, -50%)';
  banner.style.background = 'rgba(245,158,11,0.9)';
  banner.style.color = '#0b1220';
  banner.style.padding = '16px 24px';
  banner.style.borderRadius = '10px';
  banner.style.fontSize = '28px';
  banner.style.fontWeight = 'bold';
  banner.style.boxShadow = '0 4px 20px rgba(0,0,0,0.4)';
  banner.style.transition = 'opacity 0.6s ease';
  banner.style.zIndex = '9999';
  document.body.appendChild(banner);

  // fade out & remove
  setTimeout(() => { banner.style.opacity = '0'; }, 1200);
  setTimeout(() => { banner.remove(); }, 1800);
}


  drawBackground() {
    // sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, '#9BD3FF');
    skyGrad.addColorStop(0.45, '#ffffff');
    skyGrad.addColorStop(1, '#cfe7ff');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const buildingCount = 10;
    for (let i = 0; i < buildingCount; i++) {
      const bw = 80 + (i % 3) * 30;
      const bh = 60 + (i % 5) * 40;
      const bx = ((i * 220) - (this.bgOffset * (i % 3 + 0.3))) % (canvas.width + 400) - 200;
      const by = this.groundY - bh - 30;
      ctx.fillStyle = `rgba(15,25,40,${0.12 + (i % 3) * 0.06})`;
      roundRect(ctx, bx, by, bw, bh, 6);
      ctx.fill();
    }


    ctx.fillStyle = '#84cc16';
    ctx.fillRect(0, this.groundY + 8, canvas.width, canvas.height - this.groundY - 8);
  
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.moveTo(0, this.groundY + 6);
    ctx.lineTo(canvas.width, this.groundY + 6);
    ctx.stroke();
  }
}

/* -------------------------
   GAME  INPUT
   ------------------------- */
const game = new Game();

/* Keyboard listeners */
window.addEventListener('keydown', (e) => {
  keys[e.key] = true;

  // prevent default scrolling for space and arrows
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

/* Buttons */
startBtn.addEventListener('click', () => {
  // resume audio context for some browsers that demand interaction
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  game.start();
});
instructionsBtn.addEventListener('click', () => {
  titleScreen.classList.add('hidden');
  instructionsOverlay.classList.remove('hidden');
});
instBack.addEventListener('click', () => {
  instructionsOverlay.classList.add('hidden');
  titleScreen.classList.remove('hidden');
});
restartBtn.addEventListener('click', () => {
  game.start();
});
menuBtn.addEventListener('click', () => {
  game.reset();
  titleScreen.classList.remove('hidden');
  gameOverOverlay.classList.add('hidden');
});

/* Click canvas to resume (optional) */
canvas.addEventListener('click', () => {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
});

/* Start with title + HUD hidden */
hud.style.display = 'none';

/* Small demo touch controls for mobile (tap left/right half to move) */
let touchStartX = null;
canvas.addEventListener('touchstart', (e) => {
  if (e.touches.length === 0) return;
  touchStartX = e.touches[0].clientX;
  const w = canvas.getBoundingClientRect().width;
  if (touchStartX < w / 3) keys['ArrowLeft'] = true;
  else if (touchStartX > (2 * w / 3)) keys['ArrowRight'] = true;
  else {
    // middle => jump
    keys[' '] = true;
  }
});
canvas.addEventListener('touchend', (e) => {
  keys['ArrowLeft'] = keys['ArrowRight'] = keys[' '] = false;
});

/* -------------------------
   INITIAL DRAW (title screen)
   ------------------------- */
function initialDraw() {
  resizeCanvasToDisplaySize();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // decorate canvas with faint campus art behind title
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#8fd4ff');
  grad.addColorStop(1, '#dfefff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(15,25,40,0.3)';
  ctx.fillRect(0, canvas.height * 0.7, canvas.width, canvas.height * 0.3);

  ctx.fillStyle = '#fff';
  ctx.font = `${Math.floor(Math.max(18, canvas.width * 0.04))}px system-ui, Arial`;
  ctx.textAlign = 'center';
  ctx.fillText('Campus Runner', canvas.width / 2, canvas.height / 2 - 30);
  ctx.font = `${Math.floor(Math.max(12, canvas.width * 0.02))}px system-ui, Arial`;
  ctx.fillText('Collect books. Avoid obstacles. Click Start to play.', canvas.width / 2, canvas.height / 2 + 4);
}
initialDraw();

/* Expose for debugging in console if needed */
window._game = game;
