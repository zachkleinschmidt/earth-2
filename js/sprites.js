(function () {
  "use strict";

  const Earth2 = (window.Earth2 = window.Earth2 || {});
  const cache = new Map();

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255;
    let g = (n >> 8) & 255;
    let b = n & 255;
    const target = amt < 0 ? 0 : 255;
    const p = Math.min(1, Math.abs(amt));
    r = Math.round(r + (target - r) * p);
    g = Math.round(g + (target - g) * p);
    b = Math.round(b + (target - b) * p);
    return "#" + [r, g, b].map(function (v) {
      return v.toString(16).padStart(2, "0");
    }).join("");
  }

  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = function (shift) {
      const ca = (pa >> shift) & 255;
      const cb = (pb >> shift) & 255;
      return Math.round(ca + (cb - ca) * t);
    };
    return "#" + [ch(16), ch(8), ch(0)].map(function (v) {
      return v.toString(16).padStart(2, "0");
    }).join("");
  }

  function R(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
  }

  function fillEllipse(ctx, cx, cy, rx, ry, color) {
    ctx.fillStyle = color;
    const rxi = Math.ceil(rx);
    const ryi = Math.ceil(ry);
    for (let y = -ryi; y <= ryi; y++) {
      for (let x = -rxi; x <= rxi; x++) {
        if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) {
          ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
        }
      }
    }
  }

  function outlined(w, h, draw) {
    const src = document.createElement("canvas");
    src.width = w;
    src.height = h;
    const g = src.getContext("2d");
    g.imageSmoothingEnabled = false;
    draw(g);
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const out = g.createImageData(w, h);
    const o = out.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 20) {
          o[i] = d[i];
          o[i + 1] = d[i + 1];
          o[i + 2] = d[i + 2];
          o[i + 3] = 255;
        } else {
          let edge = false;
          if (x + 1 < w && d[i + 4 + 3] > 20) edge = true;
          else if (x - 1 >= 0 && d[i - 4 + 3] > 20) edge = true;
          else if (y + 1 < h && d[i + w * 4 + 3] > 20) edge = true;
          else if (y - 1 >= 0 && d[i - w * 4 + 3] > 20) edge = true;
          if (edge) {
            o[i] = 12;
            o[i + 1] = 22;
            o[i + 2] = 16;
            o[i + 3] = 255;
          }
        }
      }
    }
    g.putImageData(out, 0, 0);
    return src;
  }

  function cached(key, w, h, draw) {
    if (cache.has(key)) return cache.get(key);
    const canvas = outlined(w, h, draw);
    cache.set(key, canvas);
    return canvas;
  }

  function palette(person) {
    const skin = Earth2.colorOf("skin", person.skin);
    const hair = Earth2.colorOf("hairColor", person.hairColor);
    const cloth = Earth2.colorOf("clothColor", person.clothColor);
    return {
      skin: skin,
      skinD: shade(skin, -0.24),
      skinL: shade(skin, 0.16),
      blush: mix(skin, "#e07080", 0.38),
      hair: hair,
      hairD: shade(hair, -0.28),
      hairL: shade(hair, 0.24),
      eye: Earth2.colorOf("eye", person.eye),
      cloth: cloth,
      clothD: shade(cloth, -0.3),
      clothL: shade(cloth, 0.18),
      belt: shade(cloth, -0.18),
    };
  }

  function drawGrassPatch(ctx, w, h, seed) {
    R(ctx, 0, 0, w, h, "#5ea844");
    R(ctx, 0, h - 8, w, 8, "#54963c");
    for (let i = 0; i < 48; i++) {
      const x = Math.floor(Earth2.hash(i, seed) * w);
      const y = Math.floor(Earth2.hash(seed + 2, i) * h);
      ctx.fillStyle = Earth2.hash(i, seed + 5) > 0.55 ? "#4c9336" : "#8ed060";
      ctx.fillRect(x, y, Earth2.hash(i, 9) > 0.75 ? 2 : 1, 2);
    }
    const fx = 4 + Math.floor(Earth2.hash(seed, 3) * 8);
    const fy = h - 16;
    R(ctx, fx, fy, 2, 2, "#f2d35c");
    R(ctx, fx, fy + 2, 1, 3, "#2f6a28");
    R(ctx, w - 10, 8, 2, 2, "#ee88b0");
    R(ctx, w - 10, 10, 1, 3, "#2f6a28");
  }

  function drawLeaf(ctx, x, y, color, dark, light) {
    R(ctx, x + 2, y, 5, 2, color);
    R(ctx, x, y + 2, 9, 4, color);
    R(ctx, x + 1, y + 6, 7, 2, color);
    R(ctx, x + 4, y + 1, 1, 6, dark);
    R(ctx, x + 1, y + 3, 2, 2, light);
  }

  function drawEveHairVeil(ctx, person, p) {
    const style = person.hairStyle;
    if (style !== "long" && style !== "waves" && style !== "braids") return;
    R(ctx, 13, 34, 3, 14, p.hair);
    R(ctx, 32, 34, 3, 14, p.hairD);
    R(ctx, 15, 42, 2, 8, p.hairD);
    R(ctx, 31, 42, 2, 8, p.hair);
    if (style === "long") {
      R(ctx, 14, 46, 3, 6, p.hair);
      R(ctx, 31, 46, 3, 6, p.hairD);
    }
  }

  function drawEvePortraitBody(ctx, person, p) {
    if (person.clothing !== "robe") {
      R(ctx, 18, 51, 5, 9, p.skin);
      R(ctx, 25, 51, 5, 9, p.skin);
      R(ctx, 18, 51, 2, 9, p.skinD);
      R(ctx, 28, 51, 2, 9, p.skinD);
      R(ctx, 17, 59, 6, 3, p.skinD);
      R(ctx, 25, 59, 6, 3, p.skinD);
    }

    R(ctx, 16, 32, 16, 4, p.skin);
    R(ctx, 18, 32, 6, 3, p.skinL);
    R(ctx, 18, 43, 12, 4, p.skin);
    R(ctx, 15, 47, 18, 6, p.skin);
    R(ctx, 16, 48, 5, 3, p.skinL);
    R(ctx, 14, 42, 3, 9, p.skin);
    R(ctx, 31, 42, 3, 9, p.skinD);
    R(ctx, 14, 42, 1, 9, p.skinD);
    R(ctx, 33, 42, 1, 9, shade(p.skin, -0.32));
    R(ctx, 14, 50, 3, 2, p.skinD);
    R(ctx, 31, 50, 3, 2, p.skinD);

    if (person.clothing === "fig") {
      R(ctx, 12, 34, 10, 8, p.cloth);
      R(ctx, 26, 34, 10, 8, p.cloth);
      R(ctx, 18, 35, 12, 7, p.cloth);
      R(ctx, 11, 37, 3, 4, p.cloth);
      R(ctx, 34, 37, 3, 4, p.clothD);
      drawLeaf(ctx, 11, 34, p.cloth, p.clothD, p.clothL);
      drawLeaf(ctx, 19, 35, p.cloth, p.clothD, p.clothL);
      drawLeaf(ctx, 27, 34, p.cloth, p.clothD, p.clothL);
      R(ctx, 14, 36, 4, 2, p.clothL);
      R(ctx, 30, 36, 3, 2, p.clothL);
      R(ctx, 22, 38, 4, 3, p.clothD);
      drawLeaf(ctx, 13, 46, p.cloth, p.clothD, p.clothL);
      drawLeaf(ctx, 20, 47, p.cloth, p.clothD, p.clothL);
      drawLeaf(ctx, 26, 46, p.cloth, p.clothD, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 12, 33, 24, 11, p.cloth);
      R(ctx, 14, 34, 8, 6, p.clothL);
      R(ctx, 17, 43, 14, 4, p.cloth);
      R(ctx, 12, 47, 24, 13, p.cloth);
      R(ctx, 14, 49, 14, 8, p.clothL);
      R(ctx, 23, 34, 2, 22, p.clothD);
      R(ctx, 16, 44, 16, 2, p.belt);
      R(ctx, 22, 44, 4, 2, "#e6c36a");
      R(ctx, 12, 35, 4, 8, p.cloth);
      R(ctx, 32, 35, 4, 8, p.clothD);
      R(ctx, 12, 42, 3, 3, p.skin);
      R(ctx, 33, 42, 3, 3, p.skinD);
      R(ctx, 20, 33, 8, 3, p.skin);
      R(ctx, 21, 33, 4, 2, p.skinL);
    } else if (person.clothing === "tunic") {
      R(ctx, 12, 33, 24, 10, p.cloth);
      R(ctx, 14, 34, 8, 5, p.clothL);
      R(ctx, 17, 42, 14, 4, p.cloth);
      R(ctx, 14, 45, 20, 7, p.clothD);
      R(ctx, 16, 43, 16, 2, p.belt);
      R(ctx, 22, 43, 4, 2, "#e6c36a");
      R(ctx, 10, 35, 4, 7, p.cloth);
      R(ctx, 34, 35, 4, 7, p.clothD);
      R(ctx, 20, 33, 8, 2, p.skin);
      R(ctx, 23, 36, 2, 6, p.clothD);
    } else {
      R(ctx, 12, 34, 24, 8, p.cloth);
      R(ctx, 14, 35, 8, 4, p.clothL);
      R(ctx, 28, 35, 6, 6, p.clothD);
      R(ctx, 17, 42, 14, 3, p.cloth);
      R(ctx, 14, 45, 20, 10, p.cloth);
      R(ctx, 16, 46, 8, 6, p.clothL);
      R(ctx, 26, 46, 6, 6, p.clothD);
      R(ctx, 18, 43, 12, 2, p.belt);
    }
  }

  function drawPortraitBody(ctx, person, p) {
    if (person.form === "eve") {
      drawEvePortraitBody(ctx, person, p);
      return;
    }
    if (person.clothing !== "robe") {
      R(ctx, 18, 48, 5, 12, p.skin);
      R(ctx, 25, 48, 5, 12, p.skin);
      R(ctx, 18, 48, 2, 12, p.skinD);
      R(ctx, 28, 48, 2, 12, p.skinD);
      R(ctx, 17, 59, 6, 3, p.skinD);
      R(ctx, 25, 59, 6, 3, p.skinD);
    }

    R(ctx, 14, 32, 20, 16, p.skin);
    R(ctx, 16, 33, 8, 10, p.skinL);
    R(ctx, 10, 36, 5, 13, p.skin);
    R(ctx, 33, 36, 5, 13, p.skin);
    R(ctx, 10, 36, 2, 13, p.skinD);
    R(ctx, 36, 36, 2, 13, p.skinD);
    R(ctx, 10, 48, 5, 4, p.skinD);
    R(ctx, 33, 48, 5, 4, p.skinD);

    if (person.clothing === "fig") {
      drawLeaf(ctx, 14, 48, p.cloth, p.clothD, p.clothL);
      drawLeaf(ctx, 25, 48, p.cloth, p.clothD, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 10, 35, 28, 26, p.cloth);
      R(ctx, 12, 37, 24, 20, p.clothL);
      R(ctx, 23, 36, 2, 22, p.clothD);
      R(ctx, 12, 57, 24, 4, p.clothD);
      R(ctx, 8, 36, 5, 12, p.cloth);
      R(ctx, 35, 36, 5, 12, p.clothD);
      R(ctx, 8, 46, 5, 3, p.clothD);
      R(ctx, 35, 46, 5, 3, p.clothD);
      R(ctx, 14, 44, 20, 2, p.belt);
      R(ctx, 22, 44, 4, 2, "#e6c36a");
      R(ctx, 20, 35, 8, 4, p.skin);
      R(ctx, 21, 35, 4, 3, p.skinL);
      R(ctx, 9, 47, 4, 3, p.skin);
      R(ctx, 35, 47, 4, 3, p.skinD);
    } else if (person.clothing === "tunic") {
      R(ctx, 13, 35, 22, 15, p.cloth);
      R(ctx, 14, 36, 18, 10, p.clothL);
      R(ctx, 10, 36, 5, 8, p.cloth);
      R(ctx, 33, 36, 5, 8, p.clothD);
      R(ctx, 14, 48, 20, 2, p.clothD);
      R(ctx, 15, 43, 18, 2, p.belt);
      R(ctx, 22, 43, 4, 2, "#e6c36a");
      R(ctx, 20, 35, 8, 3, p.skin);
      R(ctx, 23, 37, 2, 10, p.clothD);
    } else {
      for (let y = 35; y <= 56; y++) {
        const inset = Math.floor((y - 35) / 5);
        R(ctx, 18 + inset, y, 16 - inset, 1, y % 6 === 0 ? p.clothD : p.cloth);
      }
      R(ctx, 26, 34, 8, 6, p.cloth);
      R(ctx, 30, 35, 3, 10, p.clothD);
      R(ctx, 20, 44, 14, 2, p.belt);
      R(ctx, 22, 36, 4, 4, p.skinL);
    }
  }

  function drawPortraitFace(ctx, p) {
    R(ctx, 17, 16, 14, 16, p.skin);
    R(ctx, 16, 18, 16, 12, p.skin);
    R(ctx, 19, 30, 10, 3, p.skin);
    R(ctx, 19, 18, 4, 5, p.skinL);
    R(ctx, 28, 20, 3, 10, p.skinD);
    R(ctx, 14, 22, 3, 5, p.skin);
    R(ctx, 31, 22, 3, 5, p.skinD);
    R(ctx, 21, 32, 6, 3, p.skin);
    R(ctx, 25, 32, 2, 3, p.skinD);

    R(ctx, 19, 23, 4, 4, "#f7f4ee");
    R(ctx, 26, 23, 4, 4, "#f7f4ee");
    R(ctx, 20, 24, 3, 3, p.eye);
    R(ctx, 27, 24, 3, 3, p.eye);
    R(ctx, 21, 24, 2, 3, "#1a120e");
    R(ctx, 28, 24, 2, 3, "#1a120e");
    R(ctx, 20, 24, 1, 1, "#ffffff");
    R(ctx, 27, 24, 1, 1, "#ffffff");
    R(ctx, 19, 22, 4, 1, p.hairD);
    R(ctx, 26, 22, 4, 1, p.hairD);
    R(ctx, 23, 27, 2, 3, p.skinD);
    R(ctx, 21, 31, 6, 1, "#c46a6a");
    R(ctx, 22, 32, 4, 1, "#a85658");
    R(ctx, 18, 28, 2, 1, p.blush);
    R(ctx, 28, 28, 2, 1, p.blush);
  }

  function drawPortraitHair(ctx, person, p) {
    const style = person.hairStyle;
    if (style === "short") {
      R(ctx, 15, 13, 18, 6, p.hair);
      R(ctx, 17, 11, 14, 4, p.hair);
      R(ctx, 20, 10, 8, 3, p.hairL);
      R(ctx, 14, 17, 3, 6, p.hair);
      R(ctx, 31, 17, 3, 6, p.hairD);
      R(ctx, 18, 16, 12, 3, p.hair);
    } else if (style === "bob") {
      R(ctx, 14, 12, 20, 8, p.hair);
      R(ctx, 17, 9, 14, 6, p.hair);
      R(ctx, 20, 8, 8, 3, p.hairL);
      R(ctx, 12, 18, 5, 16, p.hair);
      R(ctx, 31, 18, 5, 16, p.hairD);
      R(ctx, 13, 32, 4, 3, p.hair);
      R(ctx, 31, 32, 4, 3, p.hairD);
      R(ctx, 18, 16, 13, 4, p.hair);
    } else if (style === "long") {
      R(ctx, 15, 12, 18, 8, p.hair);
      R(ctx, 18, 9, 12, 5, p.hair);
      R(ctx, 21, 8, 6, 3, p.hairL);
      R(ctx, 23, 12, 2, 6, p.hairD);
      R(ctx, 17, 17, 6, 3, p.hair);
      R(ctx, 26, 17, 6, 3, p.hair);
      R(ctx, 11, 20, 5, 28, p.hair);
      R(ctx, 32, 20, 5, 28, p.hairD);
      R(ctx, 12, 22, 2, 22, p.hairL);
      R(ctx, 12, 46, 4, 3, p.hairD);
      R(ctx, 32, 46, 4, 3, p.hair);
    } else if (style === "bun") {
      R(ctx, 18, 3, 12, 10, p.hair);
      R(ctx, 20, 4, 8, 6, p.hairL);
      R(ctx, 26, 5, 3, 6, p.hairD);
      R(ctx, 21, 2, 6, 3, p.hair);
      R(ctx, 16, 12, 16, 6, p.hair);
      R(ctx, 15, 16, 4, 5, p.hair);
      R(ctx, 30, 16, 4, 5, p.hairD);
      R(ctx, 19, 11, 6, 2, p.hairL);
    } else if (style === "waves") {
      R(ctx, 15, 11, 18, 8, p.hair);
      R(ctx, 19, 8, 10, 5, p.hairL);
      R(ctx, 18, 16, 12, 3, p.hair);
      for (let y = 20; y < 50; y++) {
        const s = Math.round(Math.sin(y * 0.55) * 1.2);
        R(ctx, 10 + s, y, 5, 1, y % 6 < 2 ? p.hairL : p.hair);
        R(ctx, 33 - s, y, 5, 1, y % 6 < 2 ? p.hair : p.hairD);
      }
    } else {
      R(ctx, 16, 12, 16, 7, p.hair);
      R(ctx, 23, 11, 2, 8, p.hairD);
      R(ctx, 18, 10, 5, 3, p.hairL);
      R(ctx, 26, 10, 5, 3, p.hairL);
      R(ctx, 17, 17, 5, 3, p.hair);
      R(ctx, 27, 17, 5, 3, p.hair);
      for (let y = 21; y < 50; y++) {
        const knot = Math.floor(y / 2) % 2;
        R(ctx, 12, y, 4, 1, knot ? p.hair : p.hairD);
        R(ctx, 13, y, 1, 1, knot ? p.hairL : p.hair);
        R(ctx, 32, y, 4, 1, knot ? p.hairD : p.hair);
        R(ctx, 34, y, 1, 1, knot ? p.hair : p.hairL);
      }
      R(ctx, 12, 50, 4, 2, p.cloth);
      R(ctx, 32, 50, 4, 2, p.cloth);
    }
  }

  function drawPerson(ctx, person) {
    const p = palette(person);
    drawPortraitBody(ctx, person, p);
    drawPortraitFace(ctx, p);
    drawPortraitHair(ctx, person, p);
    if (person.form === "eve") drawEveHairVeil(ctx, person, p);
  }

  function portraitKey(person) {
    return [
      person.form === "eve" ? "eve" : "adam",
      person.skin,
      person.hairStyle,
      person.hairColor,
      person.eye,
      person.clothing,
      person.clothColor,
    ].join(":");
  }

  Earth2.paintPortrait = function (canvas, person) {
    const w = Earth2.PORTRAIT.w;
    const h = Earth2.PORTRAIT.h;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    const seed = portraitKey(person).length + person.name.length;
    drawGrassPatch(ctx, w, h, seed);
    ctx.fillStyle = "rgba(8, 16, 10, 0.28)";
    ctx.fillRect(15, 60, 18, 3);
    const spr = cached("port:" + portraitKey(person), w, h, function (g) {
      drawPerson(g, person);
    });
    ctx.drawImage(spr, 0, 0);
  };

  function drawEveDownBody(ctx, person, p) {
    if (person.clothing !== "robe") {
      R(ctx, 4, 18, 3, 3, p.skin);
      R(ctx, 9, 18, 3, 3, p.skinD);
      R(ctx, 4, 21, 3, 2, p.skinD);
      R(ctx, 9, 21, 3, 2, shade(p.skin, -0.32));
    }
    R(ctx, 5, 15, 6, 2, p.skin);
    R(ctx, 4, 16, 8, 2, p.skin);
    R(ctx, 3, 15, 2, 3, p.skin);
    R(ctx, 11, 15, 2, 3, p.skinD);
  }

  function drawEveDownCover(ctx, person, p) {
    const style = person.hairStyle;
    const long = style === "long" || style === "waves" || style === "braids";
    if (person.clothing === "fig") {
      R(ctx, 0, 12, 4, 3, p.cloth);
      R(ctx, 12, 12, 4, 3, p.clothD);
      R(ctx, 4, 13, 8, 2, p.cloth);
      R(ctx, 1, 12, 2, 1, p.clothL);
      R(ctx, 13, 12, 2, 1, p.clothL);
      R(ctx, 7, 13, 2, 2, p.clothD);
      R(ctx, 2, 16, 5, 2, p.cloth);
      R(ctx, 9, 16, 5, 2, p.clothD);
      R(ctx, 3, 16, 2, 1, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 1, 12, 4, 4, p.cloth);
      R(ctx, 11, 12, 4, 4, p.clothD);
      R(ctx, 4, 13, 8, 3, p.cloth);
      R(ctx, 5, 13, 3, 2, p.clothL);
      R(ctx, 7, 13, 2, 4, p.clothD);
      R(ctx, 5, 16, 6, 1, p.belt);
      R(ctx, 2, 17, 12, 6, p.cloth);
      R(ctx, 4, 18, 5, 4, p.clothL);
      R(ctx, 3, 21, 10, 2, p.clothD);
    } else if (person.clothing === "tunic") {
      R(ctx, 1, 12, 4, 3, p.cloth);
      R(ctx, 11, 12, 4, 3, p.clothD);
      R(ctx, 4, 13, 8, 2, p.cloth);
      R(ctx, 5, 13, 3, 1, p.clothL);
      R(ctx, 5, 15, 6, 1, p.belt);
      R(ctx, 3, 16, 10, 2, p.clothD);
    } else {
      R(ctx, 1, 12, 4, 3, p.cloth);
      R(ctx, 11, 12, 4, 3, p.clothD);
      R(ctx, 4, 13, 8, 3, p.cloth);
      R(ctx, 10, 13, 3, 3, p.clothD);
      R(ctx, 5, 13, 3, 1, p.clothL);
      R(ctx, 3, 16, 10, 2, p.cloth);
      R(ctx, 5, 15, 6, 1, p.belt);
    }
    if (long) {
      R(ctx, 0, 11, 2, 6, p.hair);
      R(ctx, 14, 11, 2, 6, p.hairD);
      if (style === "long") {
        R(ctx, 0, 16, 2, 3, p.hairD);
        R(ctx, 14, 16, 2, 3, p.hair);
      }
    }
  }

  function drawDown(ctx, person, p) {
    if (person.form === "eve") drawEveDownBody(ctx, person, p);
    else if (person.clothing !== "robe") {
      R(ctx, 4, 18, 3, 3, p.skin);
      R(ctx, 9, 18, 3, 3, p.skinD);
      R(ctx, 4, 21, 3, 2, p.skinD);
      R(ctx, 9, 21, 3, 2, shade(p.skin, -0.32));
    }
    if (person.form !== "eve") {
    R(ctx, 4, 12, 8, 7, p.skin);
    R(ctx, 3, 13, 2, 5, p.skin);
    R(ctx, 11, 13, 2, 5, p.skinD);

    if (person.clothing === "fig") {
      R(ctx, 5, 16, 3, 3, p.cloth);
      R(ctx, 8, 16, 3, 3, p.clothD);
      R(ctx, 6, 16, 1, 3, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 3, 12, 10, 11, p.cloth);
      R(ctx, 4, 13, 8, 7, p.clothL);
      R(ctx, 7, 12, 2, 9, p.clothD);
      R(ctx, 4, 21, 8, 2, p.clothD);
      R(ctx, 5, 17, 6, 1, p.belt);
    } else if (person.clothing === "tunic") {
      R(ctx, 3, 12, 10, 6, p.cloth);
      R(ctx, 4, 13, 8, 4, p.clothL);
      R(ctx, 5, 16, 6, 1, p.belt);
      R(ctx, 7, 13, 2, 4, p.clothD);
    } else {
      R(ctx, 7, 12, 6, 8, p.cloth);
      R(ctx, 8, 13, 4, 6, p.clothL);
      R(ctx, 10, 13, 2, 6, p.clothD);
      R(ctx, 3, 13, 2, 5, p.skin);
    }
    }

    R(ctx, 4, 6, 8, 7, p.skin);
    R(ctx, 5, 11, 6, 2, p.skinD);
    R(ctx, 5, 8, 2, 2, "#f6f3ec");
    R(ctx, 9, 8, 2, 2, "#f6f3ec");
    R(ctx, 6, 8, 1, 2, p.eye);
    R(ctx, 10, 8, 1, 2, p.eye);
    R(ctx, 7, 12, 2, 1, shade(p.skin, -0.35));

    const style = person.hairStyle;
    if (style === "short") {
      R(ctx, 3, 3, 10, 4, p.hair);
      R(ctx, 5, 2, 6, 2, p.hairL);
      R(ctx, 3, 6, 2, 2, p.hair);
      R(ctx, 11, 6, 2, 2, p.hairD);
    } else if (style === "bob") {
      R(ctx, 2, 3, 12, 5, p.hair);
      R(ctx, 5, 2, 6, 2, p.hairL);
      R(ctx, 2, 7, 3, 6, p.hair);
      R(ctx, 11, 7, 3, 6, p.hairD);
    } else if (style === "long") {
      R(ctx, 3, 2, 10, 5, p.hair);
      R(ctx, 6, 2, 4, 2, p.hairL);
      R(ctx, 2, 6, 3, 12, p.hair);
      R(ctx, 11, 6, 3, 12, p.hairD);
      R(ctx, 2, 6, 1, 8, p.hairL);
    } else if (style === "bun") {
      R(ctx, 5, 0, 6, 4, p.hair);
      R(ctx, 6, 1, 3, 2, p.hairL);
      R(ctx, 3, 3, 10, 4, p.hair);
      R(ctx, 3, 6, 2, 2, p.hair);
      R(ctx, 11, 6, 2, 2, p.hairD);
    } else if (style === "waves") {
      R(ctx, 3, 2, 10, 5, p.hair);
      R(ctx, 6, 2, 4, 2, p.hairL);
      for (let y = 7; y < 18; y++) {
        const s = y % 4 < 2 ? 0 : 1;
        R(ctx, 1 + s, y, 3, 1, y % 3 === 0 ? p.hairL : p.hair);
        R(ctx, 12 - s, y, 3, 1, p.hairD);
      }
    } else {
      R(ctx, 3, 2, 10, 5, p.hair);
      R(ctx, 7, 3, 2, 4, p.hairD);
      for (let y = 7; y < 19; y++) {
        const knot = Math.floor(y / 2) % 2;
        R(ctx, 2, y, 2, 1, knot ? p.hair : p.hairD);
        R(ctx, 12, y, 2, 1, knot ? p.hairD : p.hair);
      }
      R(ctx, 2, 19, 2, 1, p.cloth);
      R(ctx, 12, 19, 2, 1, p.cloth);
    }
    if (person.form === "eve") drawEveDownCover(ctx, person, p);
  }

  function drawEveUpBody(ctx, person, p) {
    if (person.clothing !== "robe") {
      R(ctx, 4, 18, 3, 3, p.skinD);
      R(ctx, 9, 18, 3, 3, p.skin);
      R(ctx, 4, 21, 3, 2, shade(p.skin, -0.35));
      R(ctx, 9, 21, 3, 2, p.skinD);
    }
    R(ctx, 3, 16, 10, 3, p.skin);
    R(ctx, 5, 14, 6, 2, p.skin);
    R(ctx, 4, 12, 8, 2, p.skin);
    if (person.clothing === "fig") {
      R(ctx, 2, 12, 12, 3, p.cloth);
      R(ctx, 4, 12, 3, 1, p.clothL);
      R(ctx, 3, 16, 10, 2, p.cloth);
      R(ctx, 4, 16, 2, 1, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 2, 12, 12, 11, p.cloth);
      R(ctx, 5, 14, 6, 4, p.clothD);
      R(ctx, 3, 17, 10, 6, p.cloth);
      R(ctx, 4, 21, 8, 2, p.clothD);
      R(ctx, 5, 16, 6, 1, p.belt);
    } else if (person.clothing === "tunic") {
      R(ctx, 2, 12, 12, 4, p.cloth);
      R(ctx, 5, 13, 6, 2, p.clothD);
      R(ctx, 4, 16, 8, 2, p.cloth);
      R(ctx, 5, 15, 6, 1, p.belt);
    } else {
      R(ctx, 3, 12, 10, 6, p.cloth);
      R(ctx, 5, 14, 6, 3, p.clothD);
      R(ctx, 4, 16, 8, 2, p.cloth);
    }
  }

  function drawUp(ctx, person, p) {
    if (person.form === "eve") {
      drawEveUpBody(ctx, person, p);
    } else if (person.clothing !== "robe") {
      R(ctx, 4, 18, 3, 3, p.skinD);
      R(ctx, 9, 18, 3, 3, p.skin);
      R(ctx, 4, 21, 3, 2, shade(p.skin, -0.35));
      R(ctx, 9, 21, 3, 2, p.skinD);
    }
    if (person.form !== "eve" && person.clothing === "fig") {
      R(ctx, 4, 12, 8, 7, p.skin);
      R(ctx, 5, 16, 6, 2, p.cloth);
    } else if (person.form !== "eve" && person.clothing === "robe") {
      R(ctx, 3, 12, 10, 11, p.cloth);
      R(ctx, 5, 13, 6, 8, p.clothD);
      R(ctx, 4, 21, 8, 2, p.clothD);
    } else if (person.form !== "eve" && person.clothing === "tunic") {
      R(ctx, 3, 12, 10, 6, p.cloth);
      R(ctx, 5, 13, 6, 4, p.clothD);
    } else if (person.form !== "eve") {
      R(ctx, 4, 12, 8, 8, p.cloth);
      R(ctx, 6, 13, 4, 6, p.clothD);
    }

    const style = person.hairStyle;
    if (style === "long" || style === "waves") {
      R(ctx, 3, 4, 10, 14, p.hair);
      R(ctx, 5, 5, 4, 6, p.hairL);
      R(ctx, 4, 16, 8, 3, p.hairD);
    } else if (style === "braids") {
      R(ctx, 4, 4, 8, 6, p.hair);
      R(ctx, 7, 4, 2, 5, p.hairD);
      for (let y = 9; y < 20; y++) {
        const knot = Math.floor(y / 2) % 2;
        R(ctx, 3, y, 2, 1, knot ? p.hair : p.hairD);
        R(ctx, 11, y, 2, 1, knot ? p.hairD : p.hair);
      }
    } else if (style === "bob") {
      R(ctx, 3, 4, 10, 9, p.hair);
      R(ctx, 5, 5, 5, 3, p.hairL);
      R(ctx, 3, 11, 10, 2, p.hairD);
    } else if (style === "bun") {
      R(ctx, 5, 0, 6, 4, p.hair);
      R(ctx, 6, 1, 3, 2, p.hairL);
      R(ctx, 3, 4, 10, 7, p.hair);
      R(ctx, 7, 5, 2, 4, p.hairD);
    } else {
      R(ctx, 3, 4, 10, 7, p.hair);
      R(ctx, 5, 4, 5, 2, p.hairL);
      R(ctx, 4, 9, 8, 2, p.hairD);
    }
  }

  function drawEveRightBody(ctx, person, p) {
    if (person.clothing !== "robe") {
      R(ctx, 6, 18, 3, 3, p.skinD);
      R(ctx, 8, 19, 3, 2, p.skin);
      R(ctx, 6, 21, 3, 2, shade(p.skin, -0.34));
      R(ctx, 9, 21, 3, 2, p.skinD);
    }
    R(ctx, 4, 16, 7, 3, p.skin);
    R(ctx, 6, 15, 4, 1, p.skin);
    R(ctx, 4, 14, 2, 4, p.skinD);
    if (person.clothing === "fig") {
      R(ctx, 7, 13, 6, 3, p.cloth);
      R(ctx, 12, 13, 3, 2, p.clothL);
      R(ctx, 13, 14, 2, 2, p.clothD);
      R(ctx, 4, 16, 6, 2, p.cloth);
      R(ctx, 5, 16, 2, 1, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 5, 13, 8, 4, p.cloth);
      R(ctx, 11, 13, 3, 3, p.clothL);
      R(ctx, 6, 16, 6, 7, p.cloth);
      R(ctx, 7, 18, 4, 4, p.clothD);
      R(ctx, 6, 16, 5, 1, p.belt);
      R(ctx, 5, 21, 7, 2, p.clothD);
    } else if (person.clothing === "tunic") {
      R(ctx, 6, 13, 8, 3, p.cloth);
      R(ctx, 11, 13, 2, 2, p.clothL);
      R(ctx, 6, 16, 6, 1, p.belt);
      R(ctx, 5, 17, 6, 2, p.clothD);
    } else {
      R(ctx, 6, 13, 8, 4, p.cloth);
      R(ctx, 11, 13, 3, 3, p.clothD);
      R(ctx, 5, 16, 6, 2, p.cloth);
      R(ctx, 6, 15, 4, 1, p.belt);
    }
  }

  function drawRight(ctx, person, p) {
    if (person.form === "eve") drawEveRightBody(ctx, person, p);
    else if (person.clothing !== "robe") {
      R(ctx, 6, 18, 3, 3, p.skinD);
      R(ctx, 8, 19, 3, 2, p.skin);
      R(ctx, 6, 21, 3, 2, shade(p.skin, -0.34));
      R(ctx, 9, 21, 3, 2, p.skinD);
    }
    if (person.form !== "eve") {
    R(ctx, 5, 12, 7, 7, p.skin);
    R(ctx, 10, 13, 2, 5, p.skinD);

    if (person.clothing === "fig") {
      R(ctx, 6, 16, 5, 3, p.cloth);
      R(ctx, 7, 16, 1, 3, p.clothL);
    } else if (person.clothing === "robe") {
      R(ctx, 4, 12, 9, 11, p.cloth);
      R(ctx, 6, 13, 5, 7, p.clothL);
      R(ctx, 8, 13, 2, 8, p.clothD);
      R(ctx, 5, 21, 7, 2, p.clothD);
    } else if (person.clothing === "tunic") {
      R(ctx, 5, 12, 8, 6, p.cloth);
      R(ctx, 6, 13, 5, 4, p.clothL);
      R(ctx, 6, 16, 6, 1, p.belt);
    } else if (person.form !== "eve") {
      R(ctx, 6, 12, 6, 8, p.cloth);
      R(ctx, 8, 13, 3, 6, p.clothD);
    }
    }

    R(ctx, 5, 6, 7, 7, p.skin);
    R(ctx, 11, 8, 2, 3, p.skin);
    R(ctx, 12, 9, 1, 2, p.skinD);
    R(ctx, 8, 8, 2, 2, p.eye);
    R(ctx, 8, 11, 3, 1, shade(p.skin, -0.3));

    const style = person.hairStyle;
    if (style === "short") {
      R(ctx, 4, 3, 8, 4, p.hair);
      R(ctx, 6, 2, 4, 2, p.hairL);
      R(ctx, 4, 6, 2, 3, p.hairD);
    } else if (style === "bob") {
      R(ctx, 3, 3, 9, 5, p.hair);
      R(ctx, 3, 7, 3, 6, p.hair);
      R(ctx, 6, 3, 3, 2, p.hairL);
    } else if (style === "long") {
      R(ctx, 3, 3, 8, 5, p.hair);
      R(ctx, 2, 6, 4, 12, p.hair);
      R(ctx, 2, 8, 2, 8, p.hairL);
      R(ctx, 5, 16, 2, 3, p.hairD);
    } else if (style === "bun") {
      R(ctx, 6, 0, 5, 4, p.hair);
      R(ctx, 7, 1, 2, 2, p.hairL);
      R(ctx, 4, 4, 8, 4, p.hair);
      R(ctx, 4, 7, 2, 2, p.hairD);
    } else if (style === "waves") {
      R(ctx, 4, 3, 8, 4, p.hair);
      for (let y = 6; y < 18; y++) {
        const s = y % 4 < 2 ? 0 : 1;
        R(ctx, 2 + s, y, 3, 1, y % 3 === 0 ? p.hairL : p.hair);
      }
    } else {
      R(ctx, 4, 3, 8, 5, p.hair);
      for (let y = 8; y < 19; y++) {
        const knot = Math.floor(y / 2) % 2;
        R(ctx, 3, y, 2, 1, knot ? p.hair : p.hairD);
      }
      R(ctx, 3, 19, 2, 1, p.cloth);
    }
  }

  function drawFacing(ctx, person, facing, frame) {
    if (facing === "left") {
      const tmp = document.createElement("canvas");
      tmp.width = 16;
      tmp.height = 24;
      const tg = tmp.getContext("2d");
      tg.imageSmoothingEnabled = false;
      drawFacing(tg, person, "right", frame);
      ctx.save();
      ctx.translate(16, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(tmp, 0, 0);
      ctx.restore();
      return;
    }
    if (frame) ctx.translate(0, 1);
    const p = palette(person);
    if (facing === "up") drawUp(ctx, person, p);
    else if (facing === "right") drawRight(ctx, person, p);
    else drawDown(ctx, person, p);
  }

  Earth2.ACTOR = { w: 16, h: 24, pad: 1, foot: 22 };

  Earth2.actorSprite = function (person, facing, frame) {
    const key = "act:" + portraitKey(person) + ":" + facing + ":" + (frame ? 1 : 0);
    const pad = Earth2.ACTOR.pad;
    return cached(key, Earth2.ACTOR.w + pad * 2, Earth2.ACTOR.h + pad * 2, function (g) {
      g.translate(pad, pad);
      drawFacing(g, person, facing, frame ? 1 : 0);
    });
  };

  function drawOak(ctx, variant) {
    const cx = 15 + (variant === 1 ? -1 : variant === 2 ? 1 : 0);
    const base = 38;
    const greens = ["#2f7d38", "#277034", "#36843c"];
    const leaf = greens[variant] || greens[0];
    const leafD = shade(leaf, -0.32);
    const leafL = shade(leaf, 0.2);
    fillEllipse(ctx, cx, base - 16, 12, 10, leafD);
    fillEllipse(ctx, cx, base - 17, 11, 9, leaf);
    fillEllipse(ctx, cx - 2, base - 20, 6, 5, leafL);
    fillEllipse(ctx, cx + 2, base - 13, 7, 4, shade(leaf, -0.18));
    R(ctx, cx - 2, base - 12, 4, 12, "#6b4630");
    R(ctx, cx - 1, base - 12, 1, 12, "#8d6246");
    R(ctx, cx + 1, base - 9, 1, 9, "#3f2918");
    R(ctx, cx - 4, base - 2, 3, 2, "#5a3a24");
    R(ctx, cx + 2, base - 2, 3, 2, "#5a3a24");
  }

  Earth2.OAK = { w: 30, h: 40, anchorX: 15, anchorY: 38 };

  Earth2.oakSprite = function (variant) {
    const v = variant % 3;
    const key = "oak" + v;
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = Earth2.OAK.w;
    canvas.height = Earth2.OAK.h;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawOak(ctx, v);
    cache.set(key, canvas);
    return canvas;
  };

  function drawKnowledge(ctx, frame) {
    const cx = 24;
    const base = 64;
    const leaf = "#2f7a38";
    const leafD = "#1d4e28";
    const leafM = "#3e9444";
    const leafL = "#8ec85a";
    fillEllipse(ctx, cx, base - 34, 20, 16, leafD);
    fillEllipse(ctx, cx, base - 35, 18, 15, leaf);
    fillEllipse(ctx, cx, base - 40, 12, 10, leafM);
    fillEllipse(ctx, cx - 6, base - 36, 7, 5, leafL);
    fillEllipse(ctx, cx + 5, base - 30, 8, 5, shade(leaf, -0.16));
    fillEllipse(ctx, cx, base - 46, 7, 6, "#d7b85a");
    R(ctx, cx - 3, base - 52, 6, 2, "#e6c36a");
    R(ctx, cx - 10, base - 44, 3, 2, "#e6c36a");
    R(ctx, cx + 8, base - 42, 3, 2, "#f0d48a");

    const fruit = [
      [cx - 10, base - 36],
      [cx + 7, base - 38],
      [cx - 2, base - 28],
      [cx + 8, base - 28],
      [cx - 8, base - 24],
      [cx + 2, base - 44],
    ];
    fruit.forEach(function (spot, i) {
      const twinkle = (frame + i * 3) % 10 === 0;
      R(ctx, spot[0], spot[1], 3, 3, twinkle ? "#f2d56a" : "#d23b3b");
      R(ctx, spot[0], spot[1], 1, 1, twinkle ? "#fff4c8" : "#f0b0a8");
    });

    R(ctx, cx - 5, base - 18, 10, 18, "#6a4328");
    R(ctx, cx - 4, base - 18, 3, 16, "#8d6240");
    R(ctx, cx + 2, base - 14, 2, 12, "#3e2918");
    R(ctx, cx - 14, base - 4, 28, 4, "#5c3b24");
    R(ctx, cx - 12, base - 6, 6, 3, "#6a4328");
    R(ctx, cx + 7, base - 6, 6, 3, "#6a4328");
  }

  Earth2.knowledgeSprite = function (frame) {
    const f = ((frame % 10) + 10) % 10;
    const key = "know" + f;
    if (cache.has(key)) return cache.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = Earth2.TREE.w;
    canvas.height = Earth2.TREE.h;
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    drawKnowledge(ctx, f);
    cache.set(key, canvas);
    return canvas;
  };
})();
