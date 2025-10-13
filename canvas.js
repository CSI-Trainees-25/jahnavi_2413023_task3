const canvas = document.querySelector("canvas");
const c = canvas.getContext("2d");

canvas.width = 1024;
canvas.height = 576;

const gravity = 1.2;

// Helper to load images
function createImage(src) {
  const image = new Image();
  image.src = src;
  return image;
}

// Load assets
const platformImg = createImage("./platform.png");
const backgroundImg = createImage("./background.jpg");
const hillsImg = createImage("./hills.png");

// ---------------- CLASSES ----------------

class Player {
  constructor() {
    this.speed = 8;
    this.position = { x: 100, y: 100 };
    this.velocity = { x: 0, y: 1 };
    this.width = 30;
    this.height = 30;
  }

  draw() {
    c.fillStyle = "red";
    c.fillRect(this.position.x, this.position.y, this.width, this.height);
  }

  update() {
    this.draw();
    this.position.x += this.velocity.x;
    this.position.y += this.velocity.y;

    // Apply gravity
    if (this.position.y + this.height + this.velocity.y <= canvas.height)
      this.velocity.y += gravity;
    else this.velocity.y = 0;
  }
}

class Platform {
  constructor({ x, y, image }) {
    this.position = { x, y };
    this.image = image;
    this.width = image.width;
    this.height = image.height;
  }

  draw() {
    c.drawImage(this.image, this.position.x, this.position.y);
  }
}

class GenericObject {
  constructor({ x, y, image }) {
    this.position = { x, y };
    this.image = image;
    this.width = image.width;
    this.height = image.height;
  }

  draw() {
    c.drawImage(this.image, this.position.x, this.position.y);
  }
}

// ---------------- GAME INITIALISATION ----------------
let player;
let platforms = [];
let genericObjects = [];
let scrollOffset = 0;

function init() {
  player = new Player();

  // Background layers
  genericObjects = [
    new GenericObject({
      x: 0,
      y: 0,
      image: backgroundImg,
    }),
    new GenericObject({
      x: 0,
      y: 0,
      image: hillsImg,
    }),
  ];

  // Level design (platforms)
  platforms = [
    // Main ground
    new Platform({ x: -1, y: 470, image: platformImg }),
    new Platform({ x: platformImg.width - 3, y: 470, image: platformImg }),
    new Platform({ x: platformImg.width * 2 + 100, y: 470, image: platformImg }),
    new Platform({ x: platformImg.width * 3 + 400, y: 470, image: platformImg }),

    // Floating platforms
    new Platform({ x: 600, y: 300, image: platformImg }),
    new Platform({ x: 900, y: 250, image: platformImg }),
    new Platform({ x: 1300, y: 350, image: platformImg }),
    new Platform({ x: 1800, y: 200, image: platformImg }),
  ];

  scrollOffset = 0;
}

// ---------------- ANIMATION LOOP ----------------
function animate() {
  requestAnimationFrame(animate);
  c.fillStyle = "white";
  c.fillRect(0, 0, canvas.width, canvas.height);

  genericObjects.forEach((obj) => obj.draw());
  platforms.forEach((platform) => platform.draw());
  player.update();

  // Movement
  if (keys.right.pressed && player.position.x < 400) {
    player.velocity.x = player.speed;
  } else if (keys.left.pressed && player.position.x > 100) {
    player.velocity.x = -player.speed;
  } else {
    player.velocity.x = 0;

    if (keys.right.pressed) {
      scrollOffset += player.speed;
      platforms.forEach((p) => (p.position.x -= player.speed));
      genericObjects.forEach((obj) => (obj.position.x -= player.speed * 0.6));
    } else if (keys.left.pressed && scrollOffset > 0) {
      scrollOffset -= player.speed;
      platforms.forEach((p) => (p.position.x += player.speed));
      genericObjects.forEach((obj) => (obj.position.x += player.speed * 0.6));
    }
  }

  // Platform collision detection
  platforms.forEach((platform) => {
    if (
      player.position.y + player.height <= platform.position.y &&
      player.position.y + player.height + player.velocity.y >= platform.position.y &&
      player.position.x + player.width >= platform.position.x &&
      player.position.x <= platform.position.x + platform.width
    ) {
      player.velocity.y = 0;
    }
  });

  // Death pit condition
  if (player.position.y > canvas.height) {
    init(); // restart level
  }

  // Win condition
  if (scrollOffset > 2500) {
    console.log("You Win!");
  }
}

// ---------------- CONTROLS ----------------
const keys = {
  right: { pressed: false },
  left: { pressed: false },
};

addEventListener("keydown", ({ keyCode }) => {
  switch (keyCode) {
    case 65: // A
      keys.left.pressed = true;
      break;
    case 68: // D
      keys.right.pressed = true;
      break;
    case 87: // W
      player.velocity.y = -20;
      break;
  }
});

addEventListener("keyup", ({ keyCode }) => {
  switch (keyCode) {
    case 65:
      keys.left.pressed = false;
      break;
    case 68:
      keys.right.pressed = false;
      break;
  }
});

// Start game after platform image loads
platformImg.onload = () => {
  init();
  animate();
};


