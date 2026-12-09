(function () {
  "use strict";

  const Earth2 = (window.Earth2 = window.Earth2 || {});

  const COLS = 20;
  const ROWS = 15;
  const TILE = 16;
  const WORLD_W = COLS * TILE;
  const WORLD_H = ROWS * TILE;

  const MAP = [
    "....................",
    "t..ww..t....t......t",
    "...www.......t.....t",
    "t..www..............",
    "....ww.............t",
    "t...ww......t.......",
    ".....ww.............",
    "....ww...KK.........",
    "...www...KK....t....",
    "t..www............t.",
    "..wwww.t............",
    ".wwwww.......t......",
    "wwwwww.............t",
    "twwwww........t.....",
    ".wwww....tt....tt.tt",
  ];

  if (MAP.length !== ROWS || MAP.some(function (row) { return row.length !== COLS; })) {
    throw new Error("Garden map must be 20 by 15");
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

  function isWater(c, r) {
    return tileAt(c, r) === "w";
  }

  function walkable(c, r) {
    return tileAt(c, r) === ".";
  }

  const FLOWER_COLORS = ["#f4f6f2", "#f2d35c", "#ee88b0", "#c9b0f0", "#f0a05a"];

  function buildGround() {
    const canvas = document.createElement("canvas");
    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = c * TILE;
        const y = r * TILE;
        const dist = Math.abs(c - 9.5) + Math.abs(r - 7.6);
        const light = dist < 3.15;
        const n = Earth2.hash(c, r);
        let color;
        if (light) color = n > 0.66 ? "#98d46a" : n > 0.33 ? "#86c85c" : "#78be52";
        else color = n > 0.75 ? "#6fbe50" : n > 0.5 ? "#63b246" : n > 0.25 ? "#58a63e" : "#4f9838";
        ctx.fillStyle = color;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = light ? "#5ea844" : "#3f7a2c";
        const blades = 2 + Math.floor(Earth2.hash(c + 4, r) * 3);
        for (let b = 0; b < blades; b++) {
          const bx = x + 2 + Math.floor(Earth2.hash(c, r + b + 1) * 12);
          const by = y + 2 + Math.floor(Earth2.hash(b + 8, c + r) * 11);
          ctx.fillRect(bx, by, 1, Earth2.hash(b, c) > 0.6 ? 3 : 2);
        }
        if (light) {
          ctx.fillStyle = "rgba(230, 195, 106, 0.18)";
          ctx.fillRect(x + Math.floor(n * 10), y + 4, 2, 1);
        }
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!walkable(c, r)) continue;
        if ((c === 6 && r === 8) || (c === 13 && r === 8)) continue;
        const dist = Math.abs(c - 9.5) + Math.abs(r - 7.6);
        const threshold = dist < 4.2 ? 0.7 : 0.9;
        if (Earth2.hash(c + 20, r + 3) <= threshold) continue;
        const color = FLOWER_COLORS[Math.floor(Earth2.hash(c, r + 9) * FLOWER_COLORS.length)];
        const fx = c * TILE + 3 + Math.floor(Earth2.hash(c + 2, r) * 9);
        const fy = r * TILE + 3 + Math.floor(Earth2.hash(r, c + 6) * 8);
        ctx.fillStyle = "#2f6a28";
        ctx.fillRect(fx, fy + 2, 1, 3);
        ctx.fillStyle = color;
        ctx.fillRect(fx - 1, fy, 3, 2);
        ctx.fillStyle = "#fff8e8";
        ctx.fillRect(fx, fy, 1, 1);
      }
    }

    return canvas;
  }

  function drawWater(ctx, phase) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!isWater(c, r)) continue;
        const x = c * TILE;
        const y = r * TILE;
        ctx.fillStyle = "#2a6eae";
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = "#3c88c4";
        ctx.fillRect(x, y + 2, TILE, 11);
        const sx = (c * 5 + phase * 3) % 12;
        ctx.fillStyle = "rgba(186, 226, 250, 0.7)";
        ctx.fillRect(x + sx, y + 4 + ((r + phase) % 3) * 3, 4, 1);
        ctx.fillStyle = "#b7e3d4";
        if (!isWater(c, r - 1)) ctx.fillRect(x, y, TILE, 2);
        if (!isWater(c, r + 1)) ctx.fillRect(x, y + 14, TILE, 2);
        if (!isWater(c - 1, r)) ctx.fillRect(x, y, 2, TILE);
        if (!isWater(c + 1, r)) ctx.fillRect(x + 14, y, 2, TILE);

        const shore = !isWater(c, r - 1) || !isWater(c, r + 1) || !isWater(c - 1, r) || !isWater(c + 1, r);
        if (!shore && Earth2.hash(c, r) > 0.72) {
          ctx.fillStyle = "#b7d36a";
          ctx.fillRect(x + 4, y + 8, 7, 3);
          ctx.fillStyle = "#f7f4ea";
          ctx.fillRect(x + 6, y + 7, 2, 2);
          ctx.fillStyle = "#e7a0c0";
          ctx.fillRect(x + 6, y + 6, 1, 1);
        }
      }
    }
  }

  function collectTrees() {
    const trees = [];
    let know = null;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = tileAt(c, r);
        if (t === "t") {
          trees.push({
            c: c,
            r: r,
            variant: Math.floor(Earth2.hash(c + 1, r + 4) * 3),
          });
        } else if (t === "K") {
          if (!know) know = { minC: c, maxC: c, minR: r, maxR: r };
          else {
            know.minC = Math.min(know.minC, c);
            know.maxC = Math.max(know.maxC, c);
            know.minR = Math.min(know.minR, r);
            know.maxR = Math.max(know.maxR, r);
          }
        }
      }
    }
    return { trees: trees, know: know };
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
    return { c: 1, r: 1 };
  }

  function blocks(col, row, other) {
    if (!other) return false;
    if (Math.round(other.x) === col && Math.round(other.y) === row) return true;
    if (other.dest && other.dest.c === col && other.dest.r === row) return true;
    return false;
  }

  function chooseStep(actor, other) {
    const c = Math.round(actor.x);
    const r = Math.round(actor.y);
    const options = DIRS.filter(function (d) {
      return walkable(c + d.c, r + d.r) && !blocks(c + d.c, r + d.r, other);
    });
    if (!options.length) return null;
    const ahead = options.find(function (d) { return d.f === actor.facing; });
    if (ahead && Math.random() < 0.62) return ahead;
    return options[Math.floor(Math.random() * options.length)];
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
    };
  }

  Earth2.mountGarden = function (canvas, people, hooks) {
    hooks = hooks || {};
    if (people.adam) people.adam.form = "adam";
    if (people.eve) people.eve.form = "eve";
    const stage = canvas.parentElement;
    const ground = buildGround();
    const props = collectTrees();
    const adam = makeActor(people.adam, 6, 8, 0.35);
    const eve = makeActor(people.eve, 13, 8, 0.7);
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
      people.adam.name + " and " + people.eve.name + " in the Garden of Eden. The Tree of Knowledge stands in the center."
    );

    function treeBounds() {
      if (!props.know) return null;
      const base = (props.know.maxR + 1) * TILE;
      const center = ((props.know.minC + props.know.maxC + 1) / 2) * TILE;
      return {
        left: Math.round(center - Earth2.TREE.w / 2),
        top: base - 64,
        width: Earth2.TREE.w,
        height: Earth2.TREE.h,
      };
    }

    function eventToWorld(event) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: (event.clientX - rect.left) * (canvas.width / rect.width),
        y: (event.clientY - rect.top) * (canvas.height / rect.height),
      };
    }

    function hitsTree(point) {
      const box = treeBounds();
      if (!box || !point) return false;
      return point.x >= box.left && point.x < box.left + box.width
        && point.y >= box.top && point.y < box.top + box.height;
    }

    function onMove(event) {
      canvas.style.cursor = hitsTree(eventToWorld(event)) ? "pointer" : "";
    }

    function onLeave() {
      canvas.style.cursor = "";
    }

    function onClick(event) {
      if (!hooks.onTree) return;
      if (hitsTree(eventToWorld(event))) hooks.onTree();
    }

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    let raf = 0;
    let last = performance.now();
    let running = true;
    let waterPhase = 0;
    let waterAcc = 0;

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

    function update(dt) {
      actors.forEach(function (actor, index) {
        const other = actors[1 - index];
        if (!actor.dest) {
          actor.wait -= dt;
          if (actor.wait > 0) return;
          const step = chooseStep(actor, other);
          if (!step) {
            actor.wait = 0.5;
            return;
          }
          actor.dest = {
            c: Math.round(actor.x) + step.c,
            r: Math.round(actor.y) + step.r,
          };
          actor.facing = step.f;
          return;
        }
        const dx = actor.dest.c - actor.x;
        const dy = actor.dest.r - actor.y;
        const dist = Math.hypot(dx, dy);
        const step = 0.62 * dt;
        if (dist <= step) {
          actor.x = actor.dest.c;
          actor.y = actor.dest.r;
          actor.dest = null;
          actor.wait = 0.75 + Math.random() * 1.7;
        } else {
          actor.x += (dx / dist) * step;
          actor.y += (dy / dist) * step;
          actor.anim += dt;
        }
      });
    }

    function drawActor(actor) {
      const frame = actor.dest && !calm ? Math.floor(actor.anim * 4) % 2 : 0;
      const spr = Earth2.actorSprite(actor.person, actor.facing, frame);
      const foot = Earth2.ACTOR.pad + Earth2.ACTOR.foot;
      const dx = Math.round(actor.x * TILE + TILE / 2 - spr.width / 2);
      const dy = Math.round((actor.y + 1) * TILE - 1 - foot);
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.fillRect(Math.round(actor.x * TILE + 3), Math.round((actor.y + 1) * TILE - 3), 10, 2);
      ctx.drawImage(spr, dx, dy);
      return { dx: dx, dy: dy, sw: spr.width };
    }

    function render(scale) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(ground, 0, 0);
      drawWater(ctx, calm ? 0 : waterPhase);

      const queue = [];
      props.trees.forEach(function (tree) {
        queue.push({
          y: (tree.r + 1) * TILE,
          order: 0,
          draw: function () {
            const spr = Earth2.oakSprite(tree.variant);
            const dx = tree.c * TILE + TILE / 2 - Earth2.OAK.anchorX;
            const dy = (tree.r + 1) * TILE - Earth2.OAK.anchorY;
            ctx.drawImage(spr, dx, dy);
          },
        });
      });

      if (props.know) {
        const base = (props.know.maxR + 1) * TILE;
        const center = ((props.know.minC + props.know.maxC + 1) / 2) * TILE;
        queue.push({
          y: base,
          order: 0,
          draw: function () {
            const spr = Earth2.knowledgeSprite(calm ? 0 : waterPhase);
            ctx.drawImage(spr, Math.round(center - spr.width / 2), base - 64);
          },
        });
      }

      const placed = actors.map(function (actor) {
        return { actor: actor, y: (actor.y + 1) * TILE };
      });
      placed.forEach(function (item) {
        queue.push({
          y: item.y,
          order: 1,
          draw: function () {
            item.place = drawActor(item.actor);
          },
        });
      });

      queue.sort(function (a, b) {
        return a.y - b.y || a.order - b.order;
      });
      queue.forEach(function (item) { item.draw(); });

      const font = Math.max(11, Math.min(15, 7 * scale));
      actors.forEach(function (actor, i) {
        const place = placed[i].place;
        if (!place) return;
        const label = labels[i];
        label.style.fontSize = font + "px";
        label.style.left = (place.dx + place.sw / 2) * scale + "px";
        label.style.top = place.dy * scale - 2 + "px";
      });
    }

    function frame(now) {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!calm) {
        waterAcc += dt;
        if (waterAcc > 0.28) {
          waterAcc = 0;
          waterPhase = (waterPhase + 1) % 10;
        }
      }
      update(dt);
      const scale = resize();
      render(scale);
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);

    return {
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerleave", onLeave);
        canvas.removeEventListener("click", onClick);
        canvas.style.cursor = "";
        labels.forEach(function (el) { el.remove(); });
      },
    };
  };

  let edenGround = null;
  let edenProps = null;

  Earth2.paintEdenStill = function (canvas, phase) {
    if (!edenGround) edenGround = buildGround();
    if (!edenProps) edenProps = collectTrees();
    if (canvas.width !== WORLD_W) canvas.width = WORLD_W;
    if (canvas.height !== WORLD_H) canvas.height = WORLD_H;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(edenGround, 0, 0);
    drawWater(ctx, phase || 0);
    const queue = [];
    edenProps.trees.forEach(function (tree) {
      queue.push({
        y: (tree.r + 1) * TILE,
        draw: function () {
          const spr = Earth2.oakSprite(tree.variant);
          ctx.drawImage(
            spr,
            tree.c * TILE + TILE / 2 - Earth2.OAK.anchorX,
            (tree.r + 1) * TILE - Earth2.OAK.anchorY
          );
        },
      });
    });
    if (edenProps.know) {
      const base = (edenProps.know.maxR + 1) * TILE;
      const center = ((edenProps.know.minC + edenProps.know.maxC + 1) / 2) * TILE;
      queue.push({
        y: base,
        draw: function () {
          const spr = Earth2.knowledgeSprite(phase || 0);
          ctx.drawImage(spr, Math.round(center - spr.width / 2), base - 64);
        },
      });
    }
    queue.sort(function (a, b) { return a.y - b.y; });
    queue.forEach(function (item) { item.draw(); });
  };
})();
