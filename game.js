const SOURCE_COLORS = {
  shirt: [0x4d, 0x36, 0x46],
  skin: [0xf2, 0xd9, 0xc3],
  hair: [0x25, 0x18, 0x0e],
};

const SHIRT_COLORS = [
  "#ef476f",
  "#06d6a0",
  "#118ab2",
  "#ffd166",
  "#f77f00",
  "#7b2cbf",
  "#2ec4b6",
  "#3a86ff",
  "#fb5607",
  "#8ac926",
];

const SKIN_COLORS = ["#FDD7BD", "#e8b894", "#c98962", "#8f563b", "#5f392a"];
const HAIR_COLORS = ["#2A160A", "#5c3421", "#111111", "#8a5a2b", "#6b2f19"];

const GAME_WIDTH = 360;
const GAME_HEIGHT = 280;
const SPRITE_SIZE = 12;
const ROUND_SECONDS = 5;

const buildings = document.querySelector("#buildings");
const canvas = document.querySelector("#peopleCanvas");
const ctx = canvas.getContext("2d");
const welcomeScreen = document.querySelector("#welcomeScreen");
const messageOverlay = document.querySelector("#messageOverlay");
const guessForm = document.querySelector("#guessForm");
const guessInput = document.querySelector("#guessInput");
const aboutPanel = document.querySelector("#aboutPanel");
const playButton = document.querySelector("#playButton");
const aboutButton = document.querySelector("#aboutButton");
const closeAboutButton = document.querySelector("#closeAboutButton");

let spriteFrames = [];
let people = [];
let answer = 0;
let animationId = null;
let roundToken = 0;

playButton.addEventListener("click", startRound);
aboutButton.addEventListener("click", showAbout);
closeAboutButton.addEventListener("click", hideAbout);
guessForm.addEventListener("submit", submitGuess);

loadSpriteFrames();

async function loadSpriteFrames() {
  const paths = ["sprite/sprite_1.png", "sprite/sprite_2.png"];
  spriteFrames = await Promise.all(paths.map(loadImage));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function startRound() {
  roundToken += 1;
  const token = roundToken;

  await ensureSpritesLoaded();
  resetRound();

  welcomeScreen.classList.add("hidden");
  buildings.classList.add("visible");
  showMessage("Can you guess how many people are on line?");

  await wait(1500, token);
  await countdown(["3", "2", "1", "GO"], 750, token);

  if (token !== roundToken) {
    return;
  }

  createPeople();
  startAnimation();
  await countdown(["5", "4", "3", "2", "1"], 1000, token);

  if (token !== roundToken) {
    return;
  }

  showGuessForm();
}

function ensureSpritesLoaded() {
  if (spriteFrames.length === 2) {
    return Promise.resolve();
  }

  return loadSpriteFrames();
}

function resetRound() {
  stopAnimation();
  people = [];
  answer = 0;
  guessInput.value = "";
  guessForm.classList.add("hidden");
  aboutPanel.classList.add("hidden");
  ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}

function showAbout() {
  welcomeScreen.classList.add("hidden");
  aboutPanel.classList.remove("hidden");
}

function hideAbout() {
  aboutPanel.classList.add("hidden");
  welcomeScreen.classList.remove("hidden");
}

function createPeople() {
  answer = randomInt(8, 48);
  people = Array.from({ length: answer }, (_, index) => {
    const target = getLinePosition(index);
    const palette = {
      shirt: randomItem(SHIRT_COLORS),
      skin: randomItem(SKIN_COLORS),
      hair: randomItem(HAIR_COLORS),
    };

    return {
      targetX: target.x,
      targetY: target.y,
      startX: GAME_WIDTH + randomInt(4, 24),
      startY: 218 + randomInt(-2, 2),
      spawnDelay: index * randomFloat(0.045, 0.09),
      walkTime: randomFloat(0.45, 1.1),
      frameSpeed: randomFloat(5, 10),
      frames: spriteFrames.map((frame) => recolorSprite(frame, palette)),
    };
  });
}

function getLinePosition(index) {
  const perRow = 21;
  const row = Math.floor(index / perRow);
  const column = index % perRow;
  const rowOffset = row % 2 === 0 ? 0 : 5;

  return {
    x: 104 + column * 10 + rowOffset,
    y: 218 + row * 14 + randomInt(-1, 2),
  };
}

function recolorSprite(image, palette) {
  const offscreen = document.createElement("canvas");
  offscreen.width = image.width;
  offscreen.height = image.height;

  const offscreenCtx = offscreen.getContext("2d");
  offscreenCtx.imageSmoothingEnabled = false;
  offscreenCtx.drawImage(image, 0, 0);

  const imageData = offscreenCtx.getImageData(
    0,
    0,
    offscreen.width,
    offscreen.height,
  );
  const pixels = imageData.data;
  for (let index = 0; index < pixels.length; index += 4) {
    const colorName = findNearestSourceColor(pixels, index);

    if (colorName) {
      const replacement = hexToRgb(palette[colorName]);
      pixels[index] = replacement[0];
      pixels[index + 1] = replacement[1];
      pixels[index + 2] = replacement[2];
    }
  }

  offscreenCtx.putImageData(imageData, 0, 0);
  return offscreen;
}

function startAnimation() {
  const startedAt = performance.now();

  function draw(now) {
    const elapsed = (now - startedAt) / 1000;
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.imageSmoothingEnabled = false;

    for (const person of people) {
      const localTime = elapsed - person.spawnDelay;

      if (localTime < 0) {
        continue;
      }

      const travel = clamp(localTime / person.walkTime, 0, 1);
      const easedTravel = easeOutBack(travel);
      const x = lerp(person.startX, person.targetX, easedTravel);
      const baseY = lerp(person.startY, person.targetY, easedTravel);
      const frameIndex =
        Math.floor(localTime * person.frameSpeed) % person.frames.length;

      ctx.drawImage(
        person.frames[frameIndex],
        Math.round(x),
        Math.round(baseY),
        SPRITE_SIZE,
        SPRITE_SIZE,
      );
    }

    animationId = requestAnimationFrame(draw);
  }

  animationId = requestAnimationFrame(draw);
}

function stopAnimation() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

async function countdown(values, delay, token) {
  for (const value of values) {
    if (token !== roundToken) {
      return;
    }

    showMessage(value, true);
    await wait(delay, token);
  }
}

function showGuessForm() {
  showMessage("");
  messageOverlay.classList.add("hidden");
  guessForm.classList.remove("hidden");
  guessInput.focus();
}

function submitGuess(event) {
  event.preventDefault();

  const guess = Number(guessInput.value);
  const result =
    guess === answer
      ? `Exactly. ${answer} people were on line.`
      : `Nope. ${answer} people were on line.`;

  guessForm.classList.add("hidden");
  showMessage(`${result} Play again?`);

  const replayButton = document.createElement("button");
  replayButton.type = "button";
  replayButton.className = "replay-button";
  replayButton.textContent = "play";
  replayButton.addEventListener("click", startRound, { once: true });
  messageOverlay.appendChild(replayButton);
}

function showMessage(text, isBig = false) {
  messageOverlay.textContent = text;
  messageOverlay.classList.toggle("big", isBig);
  messageOverlay.classList.toggle("hidden", text.length === 0);
}

function wait(ms, token) {
  return new Promise((resolve) => {
    window.setTimeout(() => {
      if (token === roundToken) {
        resolve();
        return;
      }

      resolve();
    }, ms);
  });
}

function findNearestSourceColor(pixels, index) {
  if (pixels[index + 3] === 0) {
    return null;
  }

  const maxDistance = 36;
  let closestName = null;
  let closestDistance = Infinity;

  for (const [name, source] of Object.entries(SOURCE_COLORS)) {
    const distance =
      Math.abs(pixels[index] - source[0]) +
      Math.abs(pixels[index + 1] - source[1]) +
      Math.abs(pixels[index + 2] - source[2]);

    if (distance < closestDistance) {
      closestName = name;
      closestDistance = distance;
    }
  }

  return closestDistance <= maxDistance ? closestName : null;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function easeOutBack(value) {
  const overshoot = 1.2;
  return (
    1 +
    (overshoot + 1) * Math.pow(value - 1, 3) +
    overshoot * Math.pow(value - 1, 2)
  );
}
