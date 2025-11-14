let prts = [];
let paletteShift = 0;
let dynMode = 0;
let dynWeights = {};
let palettes = [];

function setup() {
  createCanvas(windowWidth, windowHeight);
  background(0);
  definePalettes();
  setDynWeights("soft"); // стартовый режим
  spawnPopulation();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function touchStarted() {
  paletteShift = (paletteShift + 1) % palettes.length;
  let modes = ["soft", "turbulent", "aggressive", "vortex"];
  dynMode = (dynMode + 1) % modes.length;
  setDynWeights(modes[dynMode]);
  spawnPopulation();
}

function draw() {
  background(0, 40);

  for (let i = prts.length - 1; i >= 0; i--) {
    let p = prts[i];
    p.update();
    p.drw();

    if (p.dead) {
      prts.splice(i, 1);
      prts.push(new Part(random(width), random(height), random(3, 8)));
    }
  }
}

function spawnPopulation() {
  prts = [];
  let n = int(random(80, 120));
  for (let i = 0; i < n; i++) {
    prts.push(new Part(random(width), random(height), random(3, 12)));
  }
}

function definePalettes() {
  palettes = [
    [color(50, 100, 200), color(200, 150, 250)], // холодный
    [color(200, 80, 80), color(255, 220, 120)],  // огненный
    [color(80, 200, 120), color(20, 80, 200)],   // морской
    [color(180, 120, 255), color(255, 200, 255)],// эфирный
    [color(255, 180, 0), color(255, 80, 200)],   // солнечный
    [color(100, 255, 200), color(0, 150, 255)],  // аквамариновый
    [color(255, 255, 180), color(200, 100, 50)]  // песочный
  ];
}

function setDynWeights(mode) {
  if (mode === "soft") {
    dynWeights = { ISO: 0.5, GYDRA: 0.2, NEYRO: 0.1, MIXER: 0.2 };
  } else if (mode === "turbulent") {
    dynWeights = { ISO: 0.2, GYDRA: 0.5, NEYRO: 0.1, MIXER: 0.2 };
  } else if (mode === "aggressive") {
    dynWeights = { ISO: 0.1, GYDRA: 0.2, NEYRO: 0.5, MIXER: 0.2 };
  } else if (mode === "vortex") {
    dynWeights = { ISO: 0.2, GYDRA: 0.2, NEYRO: 0.1, MIXER: 0.5 };
  }
}

class Part {
  constructor(x, y, ra) {
    this.x = x;
    this.y = y;
    this.ra = ra;
    this.vel = p5.Vector.random2D().mult(random(0.5, 2));
    this.angle = random(TWO_PI);
    this.theta = random(TWO_PI);
    this.growthRate = random(0.02, 0.05);
    this.maxSize = random(40, 80);
    this.dead = false;
    this.phase = random(TWO_PI); // индивидуальный сдвиг для мерцания
  }

  drw() {
    let t = map(this.ra, 0, this.maxSize, 0, 1);
    let c1 = palettes[paletteShift][0];
    let c2 = palettes[paletteShift][1];
    let col = lerpColor(c1, c2, t);

    // коэффициент частоты в зависимости от размера (меньше = быстрее)
    let sizeFactor = map(this.ra, 3, this.maxSize, 2.0, 0.5);

    // коэффициент частоты в зависимости от динамики
    let modeFactor = 1.0;
    if (dynMode === 0) modeFactor = 0.8;      // soft
    else if (dynMode === 1) modeFactor = 1.2; // turbulent
    else if (dynMode === 2) modeFactor = 1.6; // aggressive
    else if (dynMode === 3) modeFactor = 1.3; // vortex

    // итоговая частота
    let freq = 0.02 * sizeFactor * modeFactor;

    // мерцание (быстрое синусоидальное изменение)
    let pulse = sin(millis() * freq + this.phase) * 0.5 + 0.5;

    // ростовой фактор прозрачности
    let growthAlpha = map(this.ra, 0, this.maxSize, 120, 255);

    // итоговая прозрачность: рост * пульсация, но не ниже 120
    let alpha = constrain(growthAlpha * pulse, 120, 255);

    // основной цвет
    let r = red(col), g = green(col), b = blue(col);

    // рисуем оболочку
    fill(r, g, b, alpha);
    noStroke();
    ellipse(this.x, this.y, this.ra);

    // ядро (инверсный цвет, меньший диаметр)
    let invCol = color(255 - r, 255 - g, 255 - b, alpha);
    fill(invCol);
    ellipse(this.x, this.y, this.ra * 0.5);
  }

  update() {
    this.ra += this.growthRate;
    if (this.ra >= this.maxSize) {
      this.dead = true;
      return;
    }

    // ISO: плавное спиральное движение
    let isoForce = createVector(
      cos(this.theta) * 0.01,
      sin(this.theta) * 0.01
    ).mult(dynWeights.ISO);

    // GYDRA: турбулентный дрейф
    let gydraForce = createVector(
      noise(this.x * 0.01, frameCount * 0.01) - 0.5,
      noise(this.y * 0.01, frameCount * 0.01) - 0.5
    ).mult(2 * dynWeights.GYDRA);

    // NEYRO: агрессивные рывки
    let neyroForce = createVector(0, 0);
    if (random() < 0.02) {
      neyroForce = p5.Vector.random2D().mult(random(2, 5) * dynWeights.NEYRO);
    }

    // MIXER: вихревые траектории при приближении к атрактору
    let target = createVector(mouseX, mouseY);
    let pos = createVector(this.x, this.y);
    let dir = p5.Vector.sub(target, pos);
    let dist = dir.mag();
    let mixerForce = createVector(0, 0);
    if (dist < 200) {
      dir.normalize();
      mixerForce = createVector(-dir.y, dir.x).mult(0.5 * dynWeights.MIXER);
    }

    // комбинируем все силы
    this.vel.add(isoForce);
    this.vel.add(gydraForce);
    this.vel.add(neyroForce);
    this.vel.add(mixerForce);

    // мягкий аттрактор
    if (dist > 1) {
      dir.normalize();
      let strength = 15 / (dist + 100);
      this.vel.add(dir.mult(strength));
    }

    this.vel.mult(0.97);
    this.x += this.vel.x;
    this.y += this.vel.y;
    this.theta += 0.02;
  }
}
