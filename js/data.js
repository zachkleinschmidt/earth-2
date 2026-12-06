(function () {
  "use strict";

  const Earth2 = (window.Earth2 = window.Earth2 || {});

  Earth2.OPTIONS = {
    skin: [
      { id: "porcelain", label: "Porcelain", color: "#f6d7c3" },
      { id: "fair", label: "Fair", color: "#f0c7a8" },
      { id: "light", label: "Light", color: "#e4b08a" },
      { id: "tan", label: "Tan", color: "#c68642" },
      { id: "olive", label: "Olive", color: "#a56b3c" },
      { id: "brown", label: "Brown", color: "#8d5524" },
      { id: "deep", label: "Deep", color: "#6b3a22" },
      { id: "rich", label: "Rich", color: "#4a2918" },
    ],
    hairStyle: [
      { id: "short", label: "Short" },
      { id: "bob", label: "Bob" },
      { id: "long", label: "Long" },
      { id: "bun", label: "Bun" },
      { id: "waves", label: "Waves" },
      { id: "braids", label: "Braids" },
    ],
    hairColor: [
      { id: "black", label: "Black", color: "#1b1918" },
      { id: "dark-brown", label: "Dark brown", color: "#3a291f" },
      { id: "brown", label: "Brown", color: "#6b4423" },
      { id: "auburn", label: "Auburn", color: "#8f3d24" },
      { id: "blonde", label: "Blonde", color: "#e0b15a" },
      { id: "platinum", label: "Platinum", color: "#f3e6c4" },
      { id: "red", label: "Red", color: "#b4332a" },
      { id: "silver", label: "Silver", color: "#c9cdd2" },
    ],
    eye: [
      { id: "brown", label: "Brown", color: "#3d2918" },
      { id: "amber", label: "Amber", color: "#c4842a" },
      { id: "green", label: "Green", color: "#3f8f4a" },
      { id: "blue", label: "Blue", color: "#3a78b4" },
      { id: "gray", label: "Gray", color: "#7f97a6" },
      { id: "hazel", label: "Hazel", color: "#7a8f3a" },
      { id: "violet", label: "Violet", color: "#7a5ea8" },
    ],
    clothing: [
      { id: "fig", label: "Fig leaf" },
      { id: "robe", label: "Robe" },
      { id: "tunic", label: "Tunic" },
      { id: "wrap", label: "Wrap" },
    ],
    clothColor: [
      { id: "leaf", label: "Leaf", color: "#2f6b34" },
      { id: "sage", label: "Sage", color: "#7d9a72" },
      { id: "linen", label: "Linen", color: "#e6d7b8" },
      { id: "clay", label: "Clay", color: "#a5533a" },
      { id: "white", label: "White", color: "#f4f1ea" },
      { id: "dusk", label: "Dusk", color: "#3d4d73" },
      { id: "wine", label: "Wine", color: "#7a3454" },
      { id: "gold", label: "Gold", color: "#d7a441" },
    ],
  };

  Earth2.DEFAULTS = {
    adam: {
      name: "Adam",
      skin: "tan",
      hairStyle: "short",
      hairColor: "dark-brown",
      eye: "brown",
      clothing: "fig",
      clothColor: "leaf",
    },
    eve: {
      name: "Eve",
      skin: "fair",
      hairStyle: "long",
      hairColor: "auburn",
      eye: "green",
      clothing: "fig",
      clothColor: "sage",
    },
  };

  Earth2.PORTRAIT = { w: 48, h: 64 };
  Earth2.TREE = { w: 48, h: 68 };

  Earth2.option = function (group, id) {
    const list = Earth2.OPTIONS[group];
    for (let i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return list[0];
  };

  Earth2.colorOf = function (group, id) {
    return Earth2.option(group, id).color || "#888888";
  };

  Earth2.sanitizePerson = function (raw, fallback) {
    const source = raw && typeof raw === "object" ? raw : {};
    const pick = function (group, key) {
      const id = source[key];
      const list = Earth2.OPTIONS[group];
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === id) return id;
      }
      return fallback[key];
    };
    let name = typeof source.name === "string" ? source.name.trim().slice(0, 16) : "";
    if (!name) name = fallback.name;
    return {
      name: name,
      skin: pick("skin", "skin"),
      hairStyle: pick("hairStyle", "hairStyle"),
      hairColor: pick("hairColor", "hairColor"),
      eye: pick("eye", "eye"),
      clothing: pick("clothing", "clothing"),
      clothColor: pick("clothColor", "clothColor"),
    };
  };

  Earth2.hash = function (x, y) {
    let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
})();
