(function () {
  "use strict";

  const Earth2 = (window.Earth2 = window.Earth2 || {});

  const COLS = 20;
  const ROWS = 15;
  const TILE = 16;
  const WORLD_W = COLS * TILE;
  const WORLD_H = ROWS * TILE;

  const MAP = [
    "###...............rr",
    "#cc..t.............r",
    "#cc...............r.",
    "#cc..............t..",
    "###.................",
    ".....r..............",
    "t...b...............",
    ".........t..........",
    "....................",
    "..........b.........",
    "t...................",
    "......b............r",
    ".............t......",
    "r.................rr",
    "rrr..............rrr",
  ];

  if (MAP.length !== ROWS || MAP.some(function (row) { return row.length !== COLS; })) {
    throw new Error("Caveman map must be 20 by 15");
  }

  const DIRS = [
    { c: 0, r: -1, f: "up" },
    { c: 0, r: 1, f: "down" },
    { c: -1, r: 0, f: "left" },
    { c: 1, r: 0, f: "right" },
  ];

  function tileAt(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return "#";
    return MAP[r][c];
  }

  function walkable(c, r) {
    const tile = tileAt(c, r);
    return tile === "." || tile === "c";
  }

  function R(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  }

  function buildGround() {
    const canvas = document.createElement("canvas");
    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const dirt = ["#a07848", "#8d6840", "#7a5a36", "#b08858", "#6e5030"];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE;
        const y = r * TILE;
        const tile = tileAt(c, r);
        const n = Earth2.hash(c + 3, r + 9);
        if (tile === "#") {
          R(ctx, x, y, TILE, TILE, n > 0.5 ? "#6a6056" : "#5a5148");
          R(ctx, x + 2, y + 3, 5, 2, "#8a8074");
          R(ctx, x + 8, y + 9, 6, 3, "#3e3832");
        } else if (tile === "c") {
          R(ctx, x, y, TILE, TILE, n > 0.5 ? "#3a3228" : "#2c261e");
          R(ctx, x + 4, y + 6, 2, 2, "#241e18");
        } else {
          R(ctx, x, y, TILE, TILE, dirt[Math.floor(n * dirt.length)]);
          if (n > 0.82) {
            R(ctx, x + 4, y + 8, 5, 3, "#6e675c");
            R(ctx, x + 5, y + 7, 2, 2, "#948c80");
          } else if (Earth2.hash(c, r + 4) > 0.78) {
            R(ctx, x + 3, y + 10, 1, 3, "#5c6a38");
            R(ctx, x + 6, y + 9, 1, 4, "#6a7a40");
            R(ctx, x + 10, y + 11, 1, 2, "#4e5c30");
          }
        }
      }
    }
    return canvas;
  }

  function collect() {
    const trees = [];
    const bushes = [];
    const rocks = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const tile = tileAt(c, r);
        if (tile === "t") trees.push({ c: c, r: r, burnt: false, lit: false });
        else if (tile === "b") bushes.push({ c: c, r: r, food: 3, dead: false, regrow: 0 });
        else if (tile === "r") rocks.push({ c: c, r: r, n: Earth2.hash(c, r) });
      }
    }
    return { trees: trees, bushes: bushes, rocks: rocks };
  }

  function nearestWalkable(c, r) {
    if (walkable(c, r)) return { c: c, r: r };
    for (let rad = 1; rad < 20; rad++) {
      for (let y = r - rad; y <= r + rad; y++) {
        for (let x = c - rad; x <= c + rad; x++) {
          if (walkable(x, y)) return { c: x, r: y };
        }
      }
    }
    return { c: 4, r: 8 };
  }

  function makeActor(person, col, row, wait) {
    const spot = nearestWalkable(col, row);
    return {
      person: person,
      x: spot.c,
      y: spot.r,
      dest: null,
      facing: "down",
      wait: wait,
      anim: Math.random() * 2,
      need: 52,
      hurt: 0,
      job: null,
      warmed: false,
    };
  }

  function faceOf(from, to) {
    const dx = to.c - from.c;
    const dy = to.r - from.r;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
    return dy > 0 ? "down" : "up";
  }

  Earth2.mountCaveman = function (canvas, people, hooks) {
    hooks = hooks || {};
    if (people.adam) people.adam.form = "adam";
    if (people.eve) people.eve.form = "eve";
    const stage = canvas.parentElement;
    const ground = buildGround();
    const props = collect();
    const trees = props.trees;
    const bushes = props.bushes;
    const rocks = props.rocks;
    const adam = makeActor(people.adam, 6, 8, 0.2);
    const eve = makeActor(people.eve, 12, 8, 0.45);
    const actors = [adam, eve];
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    stage.querySelectorAll(".name-float").forEach(function (el) { el.remove(); });
    const labels = actors.map(function (actor) {
      const el = document.createElement("div");
      el.className = "name-float";
      el.textContent = actor.person.name;
      stage.appendChild(el);
      return el;
    });
    canvas.setAttribute(
      "aria-label",
      people.adam.name + " and " + people.eve.name + " in the caveman age"
    );
    canvas.style.cursor = "default";

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    let raf = 0;
    let last = performance.now();
    let running = true;
    let sim = 0;
    let shake = 0;
    let fx = null;
    let fires = [];
    let drops = [];
    let debris = [];
    let pops = [];
    const scorch = new Uint8Array(COLS * ROWS);

    function note(text) {
      if (hooks.onNote) hooks.onNote(text);
    }
    function karmaNow() {
      return hooks.karma ? hooks.karma() : 0;
    }
    function busy(on) {
      if (hooks.onBusy) hooks.onBusy(on);
    }

    function fireAt(c, r) {
      for (let i = 0; i < fires.length; i++) {
        if (fires[i].c === c && fires[i].r === r) return true;
      }
      return false;
    }

    function occupied(c, r, other) {
      if (!other) return false;
      if (Math.round(other.x) === c && Math.round(other.y) === r) return true;
      if (other.dest && other.dest.c === c && other.dest.r === r) return true;
      return false;
    }

    function canStep(c, r, other) {
      return walkable(c, r) && !fireAt(c, r) && !occupied(c, r, other);
    }

    function onTile(actor, tile) {
      return Math.round(actor.x) === tile.c && Math.round(actor.y) === tile.r;
    }

    function adjacent(actor, tile) {
      return Math.abs(Math.round(actor.x) - tile.c) + Math.abs(Math.round(actor.y) - tile.r) === 1;
    }

    function stepAway(actor, other, target) {
      const c = Math.round(actor.x);
      const r = Math.round(actor.y);
      let best = null;
      let bestD = Math.abs(c - target.c) + Math.abs(r - target.r);
      DIRS.forEach(function (dir) {
        const nc = c + dir.c;
        const nr = r + dir.r;
        if (!canStep(nc, nr, other)) return;
        const dist = Math.abs(nc - target.c) + Math.abs(nr - target.r);
        if (dist > bestD) {
          bestD = dist;
          best = dir;
        }
      });
      return best;
    }

    function stepToward(actor, other, target) {
      const c = Math.round(actor.x);
      const r = Math.round(actor.y);
      const here = Math.abs(c - target.c) + Math.abs(r - target.r);
      let best = null;
      let bestD = here;
      const options = [];
      DIRS.forEach(function (dir) {
        const nc = c + dir.c;
        const nr = r + dir.r;
        if (!canStep(nc, nr, other)) return;
        options.push(dir);
        const dist = Math.abs(nc - target.c) + Math.abs(nr - target.r);
        if (dist < bestD) {
          bestD = dist;
          best = dir;
        }
      });
      if (best) return best;
      if (!options.length) return null;
      return options[Math.floor(Math.random() * options.length)];
    }

    function chooseStep(actor, other) {
      const c = Math.round(actor.x);
      const r = Math.round(actor.y);
      const options = DIRS.filter(function (dir) {
        return canStep(c + dir.c, r + dir.r, other);
      });
      if (!options.length) return null;
      const ahead = options.find(function (dir) { return dir.f === actor.facing; });
      if (ahead && Math.random() < 0.62) return ahead;
      return options[Math.floor(Math.random() * options.length)];
    }

    function nearestBush(actor) {
      let best = null;
      let bestD = 1e9;
      bushes.forEach(function (bush) {
        if (bush.dead || bush.food <= 0) return;
        const dist = Math.abs(bush.c - actor.x) + Math.abs(bush.r - actor.y);
        if (dist < bestD) {
          bestD = dist;
          best = bush;
        }
      });
      return best;
    }

    function gather(actor, bush) {
      if (bush.dead || bush.food <= 0) return;
      bush.food -= 1;
      if (bush.food <= 0) bush.regrow = karmaNow() < 0 ? 22 : 9;
      actor.need = Math.max(0, actor.need - 32);
      actor.wait = 0.65;
      actor.dest = null;
      pops.push({
        x: bush.c * TILE + 8,
        y: bush.r * TILE + 4,
        life: 0.7,
      });
    }

    function hungerRate() {
      const karma = karmaNow();
      if (karma > 0) return 0.7;
      if (karma < 0) return 2.5;
      return 1.45;
    }

    function updateActor(actor, other, dt) {
      actor.need = Math.min(100, actor.need + dt * hungerRate());
      if (actor.hurt > 0) {
        actor.hurt -= dt;
        actor.dest = null;
        return;
      }
      fires.forEach(function (fire) {
        const dist = Math.abs(actor.x - fire.c) + Math.abs(actor.y - fire.r);
        if (dist <= 1.6) actor.need = Math.max(0, actor.need - dt * 9);
      });
      if (actor.job && sim > actor.job.until) actor.job = null;
      if (!actor.dest) {
        actor.wait -= dt;
        if (actor.wait > 0) return;
        let step = null;
        if (actor.job && actor.job.type === "flee") {
          step = stepAway(actor, other, actor.job);
        } else if (actor.job && actor.job.type === "fire") {
          if (onTile(actor, actor.job)) {
            actor.facing = actor.job.face;
            if (!actor.warmed) {
              actor.warmed = true;
              actor.need = Math.max(0, actor.need - 24);
            }
            actor.wait = 0.3;
            return;
          }
          step = stepToward(actor, other, actor.job);
        } else {
          const bush = actor.need > 40 ? nearestBush(actor) : null;
          if (bush && adjacent(actor, bush)) {
            gather(actor, bush);
            return;
          }
          if (bush) step = stepToward(actor, other, bush);
        }
        if (!step) step = chooseStep(actor, other);
        if (!step) {
          actor.wait = 0.35;
          return;
        }
        actor.dest = {
          c: Math.round(actor.x) + step.c,
          r: Math.round(actor.y) + step.r,
        };
        actor.facing = step.f;
        return;
      }
      const speed = actor.job && actor.job.type === "flee" ? 1.15 : actor.job ? 2.4 : 0.62;
      const dx = actor.dest.c - actor.x;
      const dy = actor.dest.r - actor.y;
      const dist = Math.hypot(dx, dy);
      const step = speed * dt;
      if (dist <= step) {
        actor.x = actor.dest.c;
        actor.y = actor.dest.r;
        actor.dest = null;
        actor.wait = actor.job ? 0.04 : 0.45 + Math.random() * 0.9;
      } else {
        actor.x += (dx / dist) * step;
        actor.y += (dy / dist) * step;
        actor.anim += dt;
      }
    }

    function bothAtFire() {
      return actors.every(function (actor) {
        return actor.job && actor.job.type === "fire" && onTile(actor, actor.job);
      });
    }

    function midpoint() {
      return {
        x: (actors[0].x + actors[1].x) / 2,
        y: (actors[0].y + actors[1].y) / 2,
      };
    }

    function nearestTree(x, y) {
      let best = null;
      let bestD = 1e9;
      trees.forEach(function (tree) {
        if (tree.burnt) return;
        const dist = Math.abs(tree.c - x) + Math.abs(tree.r - y);
        if (dist < bestD) {
          bestD = dist;
          best = tree;
        }
      });
      return best;
    }

    function fireSpotFor(tree, mid) {
      const options = [];
      DIRS.forEach(function (dir) {
        const c = tree.c + dir.c;
        const r = tree.r + dir.r;
        if (walkable(c, r)) options.push({ c: c, r: r });
      });
      if (!options.length) return nearestWalkable(Math.round(mid.x), Math.round(mid.y));
      const south = options.find(function (spot) {
        return spot.c === tree.c && spot.r === tree.r + 1;
      });
      return south || options[0];
    }

    function standTiles(spot) {
      const tiles = [];
      for (let rad = 1; rad <= 3 && tiles.length < 4; rad++) {
        for (let y = spot.r - rad; y <= spot.r + rad; y++) {
          for (let x = spot.c - rad; x <= spot.c + rad; x++) {
            if (Math.abs(x - spot.c) + Math.abs(y - spot.r) !== rad) continue;
            if (!walkable(x, y)) continue;
            if (x === spot.c && y === spot.r) continue;
            tiles.push({ c: x, r: y });
          }
        }
      }
      return tiles;
    }

    function assignFire(spot) {
      const tiles = standTiles(spot);
      const used = {};
      actors.forEach(function (actor) {
        let best = null;
        let bestD = 1e9;
        tiles.forEach(function (tile) {
          const key = tile.c + "," + tile.r;
          if (used[key]) return;
          const dist = Math.abs(tile.c - actor.x) + Math.abs(tile.r - actor.y);
          if (dist < bestD) {
            bestD = dist;
            best = tile;
          }
        });
        if (!best) best = { c: spot.c, r: spot.r + 1 };
        used[best.c + "," + best.r] = true;
        actor.job = {
          type: "fire",
          c: best.c,
          r: best.r,
          face: faceOf(best, spot),
          until: sim + 16,
        };
        actor.dest = null;
        actor.wait = 0;
        actor.warmed = false;
      });
    }

    function makeBolt(target) {
      const x = target.c * TILE + TILE / 2;
      const y = target.r * TILE + 2;
      const pts = [{ x: x, y: 0 }];
      let py = 0;
      while (py < y - 10) {
        py += 12 + Math.floor(Math.random() * 8);
        pts.push({
          x: x + Math.floor(Math.random() * 22) - 11,
          y: Math.min(py, y),
        });
      }
      pts.push({ x: x, y: y });
      return pts;
    }

    function endFx() {
      fx = null;
      busy(false);
    }

    function updateFireFx(dt) {
      if (!fx.sent && fx.t >= 0.4) {
        fx.sent = true;
        fires.push({ c: fx.spot.c, r: fx.spot.r });
        if (fx.tree) fx.tree.lit = true;
        fx.bolt = makeBolt(fx.tree || fx.spot);
        fx.boltUntil = fx.t + 0.55;
        assignFire(fx.spot);
        bushes.forEach(function (bush) {
          if (!bush.dead) bush.food = Math.min(4, bush.food + 1);
        });
        if (hooks.onKarma) hooks.onKarma(25);
        note("Rain falls. Lightning strikes. A fire starts.");
      }
      if (fx.sent && !fx.noted && fx.t > fx.boltUntil + 0.2 && fx.t < 7) {
        fx.bolt = makeBolt(fx.tree || fx.spot);
        fx.boltUntil = fx.t + 0.45;
      }
      if (!fx.noted && (bothAtFire() || fx.t > 7)) {
        fx.noted = true;
        fx.bolt = makeBolt(fx.tree || fx.spot);
        fx.boltUntil = fx.t + (calm ? 0.4 : 4.2);
        note("They learn to keep a fire.");
      }
      if (fx.noted && fx.t > fx.boltUntil) endFx();
      if (dt) return;
    }

    // Damage is local. The cave shelters, and anyone outside the blast is unhurt.
    function blastDist(x, y, c, r) {
      return Math.max(Math.abs(x - c), Math.abs(y - r));
    }

    function inCave(actor) {
      return tileAt(Math.round(actor.x), Math.round(actor.y)) === "c";
    }

    function impact(c, r) {
      const scar = 4;
      for (let y = r - scar; y <= r + scar; y++) {
        for (let x = c - scar; x <= c + scar; x++) {
          if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
          const dist = blastDist(x, y, c, r);
          if (dist > scar) continue;
          scorch[y * COLS + x] = dist <= 1 ? 2 : 1;
        }
      }
      bushes.forEach(function (bush) {
        if (blastDist(bush.c, bush.r, c, r) <= scar) {
          bush.dead = true;
          bush.food = 0;
        }
      });
      trees.forEach(function (tree) {
        if (blastDist(tree.c, tree.r, c, r) <= scar) {
          tree.burnt = true;
          tree.lit = false;
        }
      });
      rocks.forEach(function (rock) {
        if (blastDist(rock.c, rock.r, c, r) <= scar) rock.smashed = true;
      });
      fires = fires.filter(function (fire) {
        return blastDist(fire.c, fire.r, c, r) > 3;
      });
      const safe = [];
      const hurt = [];
      actors.forEach(function (actor) {
        const dist = blastDist(actor.x, actor.y, c, r);
        if (inCave(actor) || dist > 3) {
          safe.push(actor.person.name);
          return;
        }
        hurt.push(actor.person.name);
        const direct = dist <= 1;
        actor.hurt = direct ? 3.4 : 1.7;
        actor.need = Math.min(100, actor.need + (direct ? 40 : 18));
        actor.job = null;
        actor.dest = null;
        actor.warmed = false;
      });
      if (!hurt.length) note("The ground is scarred. They were clear of the blast.");
      else if (!safe.length) note("The ground is scarred. They are hurt, but they live.");
      else note("The ground is scarred. " + safe.join(" and ") + " made it clear.");
      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 24 + Math.random() * 55;
        debris.push({
          x: c * TILE + 8,
          y: r * TILE + 6,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 36,
          life: 1.8 + Math.random() * 0.6,
          color: i % 2 ? "#e07038" : "#6a4a30",
        });
      }
    }

    function updateMeteor() {
      const fall = calm ? 0.25 : 1.7;
      const tx = fx.c * TILE + TILE / 2;
      const ty = fx.r * TILE + 4;
      if (fx.t < fall) {
        const u = fx.t / fall;
        fx.y = -48 + (ty + 48) * Math.pow(u, 1.05);
        fx.x = tx + Math.sin(u * 5) * (1 - u) * 18;
        return;
      }
      fx.x = tx;
      fx.y = ty;
      if (!fx.sent) {
        fx.sent = true;
        impact(fx.c, fx.r);
        shake = calm ? 0 : 0.55;
        if (hooks.onKarma) hooks.onKarma(-25);
      }
      if (fx.t > fall + (calm ? 0.4 : 4)) endFx();
    }

    function updateFx() {
      if (!fx) return;
      if (fx.kind === "fire") updateFireFx();
      else updateMeteor();
    }

    function giftFire() {
      if (fx) return;
      const mid = midpoint();
      const tree = nearestTree(mid.x, mid.y);
      const spot = tree ? fireSpotFor(tree, mid) : nearestWalkable(Math.round(mid.x), Math.round(mid.y));
      fx = {
        kind: "fire",
        t: 0,
        tree: tree,
        spot: spot,
        sent: false,
        noted: false,
        bolt: null,
        boltUntil: 0,
      };
      busy(true);
    }

    function meteor() {
      if (fx) return;
      const mid = midpoint();
      const c = Math.max(2, Math.min(COLS - 3, Math.round(mid.x)));
      const r = Math.max(2, Math.min(ROWS - 3, Math.round(mid.y)));
      fx = { kind: "meteor", t: 0, c: c, r: r, sent: false, x: c * TILE, y: -30 };
      actors.forEach(function (actor) {
        if (inCave(actor)) return;
        actor.job = { type: "flee", c: c, r: r, until: sim + 4 };
        actor.dest = null;
        actor.wait = 0;
      });
      busy(true);
    }

    function resize() {
      const main = stage.parentElement;
      if (!main) return 1;
      const style = getComputedStyle(main);
      const availW = main.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const availH = main.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      if (availW < 8 || availH < 8) return 1;
      const fit = Math.min(availW / WORLD_W, availH / WORLD_H);
      const scale = Math.max(0.75, fit);
      const cssW = Math.max(1, Math.floor(WORLD_W * scale));
      const cssH = Math.max(1, Math.round(cssW * (WORLD_H / WORLD_W)));
      canvas.style.width = cssW + "px";
      canvas.style.height = cssH + "px";
      return cssW / WORLD_W;
    }

    function drawTree(tree, frame) {
      const x = tree.c * TILE + 8;
      const y = tree.r * TILE + 15;
      if (tree.burnt) {
        R(ctx, x - 2, y - 6, 4, 7, "#3a2a22");
        R(ctx, x - 5, y - 7, 4, 2, "#4a382c");
        return;
      }
      R(ctx, x - 2, y - 12, 4, 13, "#6b4a30");
      R(ctx, x - 1, y - 12, 1, 12, "#8d6246");
      R(ctx, x - 6, y - 16, 12, 6, "#3e522c");
      R(ctx, x - 4, y - 20, 8, 6, "#5a7040");
      R(ctx, x - 2, y - 23, 4, 4, "#6d8448");
      R(ctx, x - 7, y - 8, 5, 2, "#6b4a30");
      if (tree.lit) drawFlame(x, y - 8, frame, 0.7);
    }

    function drawBush(bush) {
      const x = bush.c * TILE;
      const y = bush.r * TILE;
      if (bush.dead) {
        R(ctx, x + 3, y + 8, 10, 5, "#3a3028");
        R(ctx, x + 5, y + 6, 6, 3, "#2a221c");
        return;
      }
      R(ctx, x + 2, y + 7, 12, 6, "#3f5a30");
      R(ctx, x + 4, y + 4, 8, 6, "#4e6a38");
      R(ctx, x + 6, y + 5, 3, 2, "#6a8448");
      const berries = ["#c4443a", "#d2c45a", "#c4443a", "#e8e0c8"];
      for (let i = 0; i < bush.food; i++) {
        R(ctx, x + 3 + i * 3, y + 7, 2, 2, berries[i % berries.length]);
      }
    }

    function drawRock(rock) {
      const x = rock.c * TILE;
      const y = rock.r * TILE;
      if (rock.smashed) {
        R(ctx, x + 2, y + 10, 12, 4, "#4a4038");
        R(ctx, x + 4, y + 8, 5, 3, "#6a5c50");
        R(ctx, x + 10, y + 9, 3, 2, "#2e2822");
        return;
      }
      const tall = rock.n > 0.5 ? 2 : 0;
      R(ctx, x + 2, y + 7 - tall, 12, 7 + tall, "#6e675c");
      R(ctx, x + 4, y + 5 - tall, 7, 5, "#8a8376");
      R(ctx, x + 5, y + 6 - tall, 3, 2, "#c2baae");
      R(ctx, x + 9, y + 9, 4, 3, "#4e4942");
    }

    function drawFlame(x, y, frame, scale) {
      const flick = frame % 2;
      const s = scale || 1;
      R(ctx, x - 3 * s, y - 3, 7 * s, 5, "#a82818");
      R(ctx, x - 2 * s, y - 8 - flick, 5 * s, 6, "#e25822");
      R(ctx, x - s, y - 12 - flick, 3 * s, 5, "#f2c14a");
      R(ctx, x, y - 14 - flick, s, 3, "#fff2c0");
    }

    function drawBolt(pts) {
      ctx.fillStyle = "rgba(255, 248, 210, 0.18)";
      ctx.fillRect(0, 0, WORLD_W, 80);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
        for (let s = 0; s <= steps; s++) {
          const x = Math.round(a.x + (b.x - a.x) * (s / steps));
          const y = Math.round(a.y + (b.y - a.y) * (s / steps));
          R(ctx, x - 1, y, 3, 2, "#fff6c2");
          R(ctx, x, y, 1, 2, "#fffef2");
        }
      }
    }

    function drawMeteorBody(x, y) {
      R(ctx, x - 4, y - 58, 8, 40, "#a84820");
      R(ctx, x - 3, y - 46, 6, 30, "#f0a040");
      R(ctx, x - 1, y - 36, 3, 22, "#ffe7a0");
      R(ctx, x, y - 28, 2, 16, "#fff6d0");
      R(ctx, x - 16, y - 8, 32, 20, "#3a281c");
      R(ctx, x - 13, y - 14, 24, 16, "#6a4030");
      R(ctx, x - 9, y - 18, 16, 10, "#c47848");
      R(ctx, x - 5, y - 16, 8, 6, "#f2c878");
      R(ctx, x - 2, y - 14, 4, 3, "#fff4d0");
    }

    function drawActor(actor, frame) {
      const bob = actor.dest && actor.hurt <= 0 && !calm ? Math.floor(actor.anim * 4) % 2 : 0;
      const spr = Earth2.actorSprite(actor.person, actor.facing, bob);
      const foot = Earth2.ACTOR.pad + Earth2.ACTOR.foot;
      let dx = Math.round(actor.x * TILE + TILE / 2 - spr.width / 2);
      let dy = Math.round((actor.y + 1) * TILE - 1 - foot);
      if (actor.hurt > 0) dy += 3;
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.fillRect(Math.round(actor.x * TILE + 3), Math.round((actor.y + 1) * TILE - 3), 10, 2);
      ctx.drawImage(spr, dx, dy);
      if (actor.hurt > 0) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = "#d02018";
        ctx.fillRect(dx + 2, dy + 6, spr.width - 4, 12);
        ctx.restore();
        R(ctx, dx + 2, dy - 4, 2, 2, "#ff5a4a");
        R(ctx, dx + 7, dy - 7, 2, 2, "#ffd0c8");
        R(ctx, dx + 12, dy - 3, 2, 2, "#ff5a4a");
      }
      return { dx: dx, dy: dy, sw: spr.width };
    }

    function render(scale) {
      const frame = Math.floor(sim * 8);
      ctx.save();
      if (shake > 0) {
        const mag = Math.ceil(shake * 4);
        ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
      }
      ctx.drawImage(ground, 0, 0);
      for (let i = 0; i < scorch.length; i++) {
        if (!scorch[i]) continue;
        const c = i % COLS;
        const r = (i / COLS) | 0;
        const n = Earth2.hash(c + 2, r + 5);
        if (scorch[i] === 2) {
          R(ctx, c * TILE, r * TILE, TILE, TILE, "#140c08");
          R(ctx, c * TILE + 2, r * TILE + 7, 12, 2, "#0c0806");
          R(ctx, c * TILE + 7, r * TILE + 3, 2, 2, "#c45a28");
        } else {
          R(ctx, c * TILE, r * TILE, TILE, TILE, n > 0.5 ? "#3a2418" : "#2a1810");
          if (n > 0.4) R(ctx, c * TILE + 2, r * TILE + 3 + ((c + r) % 6), 9, 1, "#140c08");
          if (n < 0.45) R(ctx, c * TILE + 4 + (r % 5), r * TILE + 2, 1, 8, "#140c08");
          if (n > 0.82) R(ctx, c * TILE + 6, r * TILE + 6, 2, 2, "#a84820");
        }
      }
      rocks.forEach(drawRock);
      bushes.forEach(drawBush);
      const queue = [];
      trees.forEach(function (tree) {
        queue.push({
          y: (tree.r + 1) * TILE,
          order: 0,
          draw: function () { drawTree(tree, frame); },
        });
      });
      fires.forEach(function (fire) {
        queue.push({
          y: (fire.r + 1) * TILE - 2,
          order: 0,
          draw: function () {
            const x = fire.c * TILE + TILE / 2;
            const y = (fire.r + 1) * TILE - 2;
            drawFlame(x, y, frame, 1);
          },
        });
      });
      const placed = actors.map(function (actor) {
        return { actor: actor, y: (actor.y + 1) * TILE };
      });
      placed.forEach(function (item) {
        queue.push({
          y: item.y,
          order: 1,
          draw: function () { item.place = drawActor(item.actor, frame); },
        });
      });
      queue.sort(function (a, b) { return a.y - b.y || a.order - b.order; });
      queue.forEach(function (item) { item.draw(); });

      if (fx && fx.kind === "fire") {
        ctx.fillStyle = "rgba(70, 84, 110, 0.28)";
        ctx.fillRect(0, 0, WORLD_W, 34);
        R(ctx, 16, 4, 70, 12, "rgba(180, 190, 206, 0.35)");
        R(ctx, 120, 2, 90, 14, "rgba(160, 172, 190, 0.4)");
        R(ctx, 230, 6, 70, 10, "rgba(190, 198, 210, 0.3)");
        drops.forEach(function (drop) {
          R(ctx, drop.x, drop.y, 1, 4, "rgba(186, 220, 245, 0.85)");
        });
        if (fx.bolt && fx.t <= fx.boltUntil) drawBolt(fx.bolt);
      }
      debris.forEach(function (bit) {
        R(ctx, bit.x, bit.y, 3, 3, bit.color);
      });
      pops.forEach(function (pop) {
        R(ctx, pop.x, pop.y, 2, 2, "#c4443a");
      });
      if (fx && fx.kind === "meteor" && !fx.hideRock) drawMeteorBody(fx.x, fx.y);
      ctx.restore();

      const font = Math.max(11, Math.min(15, 7 * scale));
      actors.forEach(function (actor, i) {
        const place = placed[i].place;
        const label = labels[i];
        if (!place) return;
        label.classList.toggle("hurt", actor.hurt > 0);
        label.style.fontSize = font + "px";
        label.style.left = (place.dx + place.sw / 2) * scale + "px";
        label.style.top = place.dy * scale - 2 + "px";
      });
    }

    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      sim += dt;
      if (shake > 0) shake = Math.max(0, shake - dt);
      bushes.forEach(function (bush) {
        if (bush.dead || bush.food > 0) return;
        bush.regrow -= dt;
        if (bush.regrow <= 0) bush.food = 2;
      });
      if (fx) {
        fx.t += dt;
        updateFx();
      }
      const raining = fx && fx.kind === "fire";
      if (raining && drops.length < 70) {
        drops.push({
          x: Math.random() * WORLD_W,
          y: Math.random() * WORLD_H,
          v: 80 + Math.random() * 70,
        });
      }
      drops.forEach(function (drop) {
        drop.y += drop.v * dt;
        if (drop.y > WORLD_H) {
          drop.y = -4;
          drop.x = Math.random() * WORLD_W;
        }
      });
      if (!raining) drops = drops.filter(function (drop) { return drop.y < WORLD_H && drop.y > 0; });
      debris.forEach(function (bit) {
        bit.life -= dt;
        bit.x += bit.vx * dt;
        bit.y += bit.vy * dt;
        bit.vy += 70 * dt;
      });
      debris = debris.filter(function (bit) { return bit.life > 0; });
      pops.forEach(function (pop) {
        pop.life -= dt;
        pop.y -= 18 * dt;
      });
      pops = pops.filter(function (pop) { return pop.life > 0; });
      actors.forEach(function (actor, index) {
        updateActor(actor, actors[1 - index], dt);
      });
      const scale = resize();
      render(scale);
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    return {
      giftFire: giftFire,
      meteor: meteor,
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
        canvas.style.cursor = "";
        labels.forEach(function (el) { el.remove(); });
      },
    };
  };
})();
