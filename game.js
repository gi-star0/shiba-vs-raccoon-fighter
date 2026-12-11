(() => {
  'use strict';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const W = 960;
  const H = 540;
  const GROUND_Y = 496;
  const STAGE_LEFT = 54;
  const STAGE_RIGHT = W - 54;
  const GRAVITY = 0.88;
  const SPRITE_SCALE = 0.77;

  // Pose indices in 2x4 sprite sheets:
  // 0: Idle, 1: Walk, 2: Punch, 3: High Kick, 4: Throw/Cast, 5: Crouch/Block, 6: Jump Kick, 7: Hit Recoil
  const POSE = {
    IDLE: 0,
    WALK: 1,
    PUNCH: 2,
    KICK: 3,
    THROW: 4,
    BLOCK: 5,
    JUMPKICK: 6,
    HIT: 7,
  };

  const FIGHTER_SPECS = {
    shiba: {
      id: 'shiba',
      name: 'SHIBA',
      zhName: '柴犬',
      src: 'assets/shiba_sheet.png',
      accentColor: '#ffbe3d',
      trailColor: '#ffe999',
      skillUName: '骨頭飛鏢',
      skillIName: '狂犬爆衝',
      skillOName: '肉球流星群',
      frames: [
        { sx: 55, sy: 59, sw: 222, sh: 295, ax: 107, ay: 294 },
        { sx: 395, sy: 53, sw: 205, sh: 300, ax: 95, ay: 299 },
        { sx: 705, sy: 57, sw: 273, sh: 295, ax: 86, ay: 294 },
        { sx: 1018, sy: 57, sw: 286, sh: 296, ax: 108, ay: 295 },
        { sx: 53, sy: 429, sw: 256, sh: 286, ax: 109, ay: 285 },
        { sx: 385, sy: 473, sw: 221, sh: 242, ax: 110, ay: 241 },
        { sx: 703, sy: 395, sw: 285, sh: 255, ax: 123, ay: 254 },
        { sx: 1037, sy: 407, sw: 247, sh: 308, ax: 130, ay: 307 },
      ],
    },
    raccoon: {
      id: 'raccoon',
      name: 'RACCOON',
      zhName: '浣熊',
      src: 'assets/raccoon_sheet.png',
      accentColor: '#9fb4d6',
      trailColor: '#ff6e42',
      skillUName: '鐵蓋飛盤',
      skillIName: '旋風尾擊',
      skillOName: '垃圾桶轟炸',
      frames: [
        { sx: 37, sy: 73, sw: 240, sh: 281, ax: 125, ay: 280 },
        { sx: 377, sy: 66, sw: 223, sh: 287, ax: 113, ay: 286 },
        { sx: 683, sy: 71, sw: 295, sh: 281, ax: 108, ay: 280 },
        { sx: 1041, sy: 72, sw: 263, sh: 281, ax: 85, ay: 280 },
        { sx: 37, sy: 442, sw: 272, sh: 273, ax: 125, ay: 272 },
        { sx: 377, sy: 489, sw: 229, sh: 226, ax: 118, ay: 225 },
        { sx: 691, sy: 409, sw: 297, sh: 241, ax: 135, ay: 240 },
        { sx: 1055, sy: 422, sw: 229, sh: 293, ax: 112, ay: 292 },
      ],
    },
  };

  // Load Assets
  const assets = {
    stage: new Image(),
    shiba: new Image(),
    raccoon: new Image(),
  };
  assets.stage.src = 'assets/stage_harbor.jpg';
  assets.shiba.src = FIGHTER_SPECS.shiba.src;
  assets.raccoon.src = FIGHTER_SPECS.raccoon.src;

  // Game State
  const state = {
    mode: '1p',
    difficulty: 'normal',
    p1Char: 'shiba',
    p2Char: 'raccoon',
    phase: 'title', // title, intro, fight, ko, matchOver
    phaseTimer: 0,
    round: 1,
    timer: 99,
    timerTicks: 0,
    hitstop: 0,
    shake: 0,
    superFlash: 0,
    bannerText: '',
    bannerSub: '',
    highScore: 177500,
    p1Score: 0,
    p2Score: 0,
    p1Wins: 0,
    p2Wins: 0,
    frame: 0,
    projectiles: [],
    particles: [],
    popups: [],
  };

  // Keyboard tracking
  const keysDown = new Set();
  const keysJustPressed = new Set();

  const P1_KEYS = {
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyW'],
    down: ['KeyS'],
    punch: ['KeyJ'],
    kick: ['KeyK'],
    special: ['KeyU'],
    rush: ['KeyI'],
    super: ['KeyO'],
  };

  const P2_KEYS = {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    punch: ['Numpad1', 'Digit1', 'KeyN'],
    kick: ['Numpad2', 'Digit2', 'KeyM'],
    special: ['Numpad4', 'Digit4', 'Comma'],
    rush: ['Numpad5', 'Digit5', 'Period'],
    super: ['Numpad6', 'Digit6', 'Slash'],
  };

  function isAnyDown(codes) {
    for (const c of codes) if (keysDown.has(c)) return true;
    return false;
  }

  function isAnyJustPressed(codes) {
    for (const c of codes) if (keysJustPressed.has(c)) return true;
    return false;
  }

  window.addEventListener('keydown', (e) => {
    const prevent = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Slash'];
    if (prevent.includes(e.code)) e.preventDefault();
    if (!e.repeat) keysJustPressed.add(e.code);
    keysDown.add(e.code);

    if ((state.phase === 'title' || state.phase === 'matchOver') && (e.code === 'Enter' || e.code === 'Space')) {
      startMatch(state.mode, state.p1Char);
    }
  });

  window.addEventListener('keyup', (e) => keysDown.delete(e.code));
  window.addEventListener('blur', () => keysDown.clear());

  class Fighter {
    constructor(slot, spec, x, facing) {
      this.slot = slot;
      this.spec = spec;
      this.x = x;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.hp = 100;
      this.trailHp = 100;
      this.superMeter = 0;
      this.state = 'idle';
      this.stateTimer = 0;
      this.attackType = null; // punch, kick, jumpkick, throw, zoomies_dash, tail_spin, super
      this.attackHit = false;
      this.multiHitCount = 0;
      this.pose = POSE.IDLE;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.maxCombo = 0;
      this.totalDamageDealt = 0;
      this.invuln = 0;
      this.qcfStep = 0;
      this.qcfTimer = 0;
      this.aiCooldown = 18;
      this.aiAction = 'idle';
      this.afterimages = [];
    }

    get isGrounded() {
      return this.y >= GROUND_Y - 0.5;
    }

    get Hurtbox() {
      const crouch = this.state === 'crouch' || (this.state === 'blockstun' && this.pose === POSE.BLOCK);
      const w = 68;
      const h = crouch ? 124 : 176;
      return { x: this.x - w / 2, y: this.y - h, w, h };
    }

    get Hitbox() {
      if (this.state !== 'attack') return null;
      const t = this.stateTimer;
      if (this.attackType === 'punch' && t >= 4 && t <= 11) {
        return {
          x: this.facing === 1 ? this.x + 12 : this.x - 108,
          y: this.y - 148,
          w: 96,
          h: 44,
          dmg: 7,
          chip: 1,
          knockX: 5.5,
          knockY: 0,
          stun: 14,
          heavy: false,
        };
      }
      if (this.attackType === 'kick' && t >= 6 && t <= 15) {
        return {
          x: this.facing === 1 ? this.x + 16 : this.x - 122,
          y: this.y - 155,
          w: 106,
          h: 64,
          dmg: 12,
          chip: 2,
          knockX: 8.5,
          knockY: -2,
          stun: 20,
          heavy: true,
        };
      }
      if (this.attackType === 'jumpkick' && t >= 3 && t <= 22 && !this.isGrounded) {
        return {
          x: this.facing === 1 ? this.x + 8 : this.x - 114,
          y: this.y - 108,
          w: 106,
          h: 58,
          dmg: 11,
          chip: 2,
          knockX: 7,
          knockY: 0,
          stun: 18,
          heavy: true,
        };
      }
      // Shiba Zoomies Dash Rush (multi-hit horizontal dash)
      if (this.attackType === 'zoomies_dash' && t >= 4 && t <= 20) {
        return {
          x: this.facing === 1 ? this.x - 10 : this.x - 102,
          y: this.y - 148,
          w: 112,
          h: 90,
          dmg: this.multiHitCount === 0 ? 7 : 9,
          chip: 2,
          knockX: this.multiHitCount === 0 ? 3.5 : 10,
          knockY: this.multiHitCount === 0 ? 0 : -4.5,
          stun: 18,
          heavy: this.multiHitCount > 0,
        };
      }
      // Raccoon Bandit Tail Spin (rising spinning vortex!)
      if (this.attackType === 'tail_spin' && t >= 4 && t <= 22) {
        return {
          x: this.x - 62,
          y: this.y - 178,
          w: 124,
          h: 132,
          dmg: 15,
          chip: 3,
          knockX: 8.5,
          knockY: -9.5,
          stun: 24,
          heavy: true,
        };
      }
      return null;
    }

    resetForRound(x, facing) {
      this.x = x;
      this.y = GROUND_Y;
      this.vx = 0;
      this.vy = 0;
      this.facing = facing;
      this.hp = 100;
      this.trailHp = 100;
      this.state = 'idle';
      this.stateTimer = 0;
      this.attackType = null;
      this.attackHit = false;
      this.multiHitCount = 0;
      this.pose = POSE.IDLE;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.invuln = 0;
      this.aiCooldown = 16;
      this.afterimages = [];
    }
  }

  let p1 = new Fighter(1, FIGHTER_SPECS.shiba, 260, 1);
  let p2 = new Fighter(2, FIGHTER_SPECS.raccoon, 700, -1);

  const readHumanInputCached = {
    p1: { moveX: 0 },
    p2: { moveX: 0 },
    ai: { moveX: 0 },
  };

  function readHumanInput(fighter, map) {
    const left = isAnyDown(map.left);
    const right = isAnyDown(map.right);
    const up = isAnyDown(map.up);
    const down = isAnyDown(map.down);
    const punch = isAnyJustPressed(map.punch);
    const kick = isAnyJustPressed(map.kick);
    const special = isAnyJustPressed(map.special);
    const rush = isAnyJustPressed(map.rush);
    const sup = isAnyJustPressed(map.super);

    // Classic Quarter-Circle Forward motion (Down -> Down+Forward -> Forward + Punch) triggers signature throw!
    const forward = fighter.facing === 1 ? right : left;
    if (fighter.qcfTimer > 0) fighter.qcfTimer--;
    else fighter.qcfStep = 0;

    if (down && !forward) {
      fighter.qcfStep = 1;
      fighter.qcfTimer = 18;
    } else if (down && forward && fighter.qcfStep >= 1) {
      fighter.qcfStep = 2;
      fighter.qcfTimer = 18;
    } else if (!down && forward && fighter.qcfStep === 2) {
      fighter.qcfStep = 3;
      fighter.qcfTimer = 14;
    }

    let triggerThrow = special;
    if (punch && fighter.qcfStep >= 2) {
      triggerThrow = true;
      fighter.qcfStep = 0;
    }

    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      up,
      down,
      punch: triggerThrow ? false : punch,
      kick,
      special: triggerThrow,
      rush,
      super: sup,
    };
  }

  function readAIInput(ai, foe) {
    const diff = state.difficulty;
    const dist = Math.abs(foe.x - ai.x);
    const toward = foe.x > ai.x ? 1 : -1;
    const away = -toward;

    const out = {
      moveX: 0,
      up: false,
      down: false,
      punch: false,
      kick: false,
      special: false,
      rush: false,
      super: false,
    };

    const incomingProj = state.projectiles.find(
      (pr) => pr.owner !== ai.slot && Math.abs(pr.x - ai.x) < 210 && Math.sign(pr.vx) === Math.sign(ai.x - pr.x)
    );
    if (incomingProj && ai.isGrounded) {
      const reactChance = diff === 'hard' ? 0.85 : diff === 'normal' ? 0.52 : 0.25;
      if (Math.random() < reactChance) {
        if (Math.random() < 0.48 && Math.abs(incomingProj.x - ai.x) > 105) {
          out.up = true;
          out.moveX = toward;
        } else {
          out.down = true;
          out.moveX = away;
        }
        return out;
      }
    }

    if (foe.state === 'attack' && dist < 145 && ai.isGrounded) {
      const guardChance = diff === 'hard' ? 0.7 : diff === 'normal' ? 0.42 : 0.18;
      if (Math.random() < guardChance) {
        out.moveX = away;
        if (Math.random() < 0.5) out.down = true;
        return out;
      }
    }

    if (!foe.isGrounded && dist < 150 && ai.isGrounded && ai.aiCooldown <= 0) {
      const antiAir = diff === 'hard' ? 0.62 : diff === 'normal' ? 0.26 : 0.08;
      if (Math.random() < antiAir) {
        out.rush = true;
        ai.aiCooldown = 38;
        return out;
      }
    }

    if (ai.aiCooldown > 0) {
      ai.aiCooldown--;
      if (ai.aiAction === 'approach') out.moveX = toward;
      else if (ai.aiAction === 'retreat') out.moveX = away;
      else if (ai.aiAction === 'crouch') out.down = true;
      return out;
    }

    const aggr = diff === 'hard' ? 0.88 : diff === 'normal' ? 0.64 : 0.42;

    if (ai.superMeter >= 100 && dist > 90 && Math.random() < (diff === 'hard' ? 0.72 : 0.44)) {
      out.super = true;
      ai.aiCooldown = 48;
      return out;
    }

    if (dist > 295) {
      if (Math.random() < aggr * 0.52) {
        out.special = true;
        ai.aiCooldown = diff === 'hard' ? 30 : 46;
      } else if (Math.random() < 0.28) {
        out.rush = true;
        ai.aiCooldown = 36;
      } else {
        ai.aiAction = 'approach';
        ai.aiCooldown = 20 + Math.floor(Math.random() * 16);
      }
    } else if (dist > 135) {
      const r = Math.random();
      if (r < 0.25 * aggr) {
        out.special = true;
        ai.aiCooldown = 38;
      } else if (r < 0.45 * aggr) {
        out.rush = true;
        ai.aiCooldown = 34;
      } else if (r < 0.6) {
        out.up = true;
        out.moveX = toward;
        ai.aiCooldown = 24;
      } else if (r < 0.85) {
        ai.aiAction = 'approach';
        ai.aiCooldown = 14;
      } else {
        ai.aiAction = 'retreat';
        ai.aiCooldown = 14;
      }
    } else {
      const r = Math.random();
      if (r < 0.34 * aggr) {
        out.punch = true;
        ai.aiCooldown = diff === 'hard' ? 14 : 24;
      } else if (r < 0.64 * aggr) {
        out.kick = true;
        ai.aiCooldown = diff === 'hard' ? 18 : 28;
      } else if (r < 0.8 * aggr) {
        out.rush = true;
        ai.aiCooldown = 34;
      } else if (r < 0.9) {
        ai.aiAction = 'retreat';
        ai.aiCooldown = 14;
      } else {
        ai.aiAction = 'crouch';
        ai.aiCooldown = 16;
      }
    }
    return out;
  }

  // Particles & Popups
  function spawnHitSparks(x, y, blocked, heavy) {
    const count = blocked ? 10 : heavy ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * (heavy ? 8.5 : 5.5);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 12 + Math.floor(Math.random() * 10),
        maxLife: 22,
        size: blocked ? 4 : heavy ? 6 : 4,
        color: blocked
          ? (i % 2 === 0 ? '#5ce1ff' : '#ffffff')
          : (i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffe14d' : '#ff6a1a'),
      });
    }
    if (!blocked) {
      state.particles.push({
        ring: true,
        x,
        y,
        r: 8,
        vr: heavy ? 5.2 : 3.8,
        life: 10,
        maxLife: 10,
        color: heavy ? '#fff288' : '#ffffff',
      });
    }
  }

  function spawnDust(x, y, dir = 0) {
    for (let i = 0; i < 6; i++) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y - 4,
        vx: dir * -1.4 + (Math.random() - 0.5) * 2.2,
        vy: -0.6 - Math.random() * 1.4,
        life: 14 + Math.floor(Math.random() * 8),
        maxLife: 22,
        size: 5 + Math.random() * 4,
        color: 'rgba(218, 200, 172, 0.72)',
      });
    }
  }

  function spawnPopup(x, y, text, color = '#ffe04b') {
    const clampedX = Math.max(115, Math.min(W - 115, x));
    state.popups.push({
      x: clampedX,
      y,
      text,
      color,
      life: 44,
      maxLife: 44,
    });
  }

  // Spawn character-themed projectiles!
  function spawnCharacterProjectile(fighter) {
    const dir = fighter.facing;
    if (fighter.spec.id === 'shiba') {
      // Shiba: Spinning Dog Bone Boomerang-Arc Throw
      state.projectiles.push({
        owner: fighter.slot,
        kind: 'bone',
        x: fighter.x + dir * 72,
        y: fighter.y - 126,
        vx: dir * 9.2,
        vy: -1.6,
        gravity: 0.08,
        bounceGround: true,
        bouncesLeft: 1,
        dir,
        rot: 0,
        vRot: dir * 0.34,
        radius: 23,
        dmg: 11,
        chip: 2,
        hitsLeft: 1,
        hitCooldown: 0,
        color: '#ffe9b8',
        age: 0,
      });
      window.arcadeAudio.playBoneToss();
    } else {
      // Raccoon: Bouncing Metal Trash-Can Lid Discus!
      state.projectiles.push({
        owner: fighter.slot,
        kind: 'lid',
        x: fighter.x + dir * 74,
        y: fighter.y - 122,
        vx: dir * 8.6,
        vy: 1.5,
        gravity: 0.16,
        bounceGround: true,
        bouncesLeft: 2,
        dir,
        rot: 0,
        vRot: dir * 0.28,
        radius: 25,
        dmg: 12,
        chip: 2,
        hitsLeft: 1,
        hitCooldown: 0,
        color: '#b7c7e2',
        age: 0,
      });
      window.arcadeAudio.playLidToss();
    }
  }

  function spawnSuperBarrage(fighter) {
    const dir = fighter.facing;
    const isShiba = fighter.spec.id === 'shiba';
    window.arcadeAudio.playSuperUnleash(isShiba);

    if (isShiba) {
      // Shiba Super: 5 Golden Paw Meteors & Giant Golden Bones raining down across the arena!
      for (let i = 0; i < 5; i++) {
        const spawnX = Math.max(80, Math.min(W - 80, fighter.x + dir * (130 + i * 95)));
        state.projectiles.push({
          owner: fighter.slot,
          kind: i % 2 === 0 ? 'paw_meteor' : 'golden_bone',
          x: spawnX - dir * 130,
          y: -45 - i * 48,
          vx: dir * 4.4,
          vy: 9.2 + i * 0.4,
          gravity: 0.18,
          bounceGround: false,
          bouncesLeft: 0,
          dir,
          rot: 0,
          vRot: i % 2 === 0 ? 0 : dir * 0.3,
          radius: 30,
          dmg: 8,
          chip: 2,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
          color: '#ffd64d',
          age: 0,
        });
      }
      // Plus a huge rushing Golden Shiba Paw wave horizontally!
      state.projectiles.push({
        owner: fighter.slot,
        kind: 'paw_meteor',
        x: fighter.x + dir * 78,
        y: fighter.y - 118,
        vx: dir * 10.6,
        vy: 0,
        gravity: 0,
        bounceGround: false,
        bouncesLeft: 0,
        dir,
        rot: 0,
        vRot: 0,
        radius: 38,
        dmg: 14,
        chip: 3,
        hitsLeft: 2,
        hitCooldown: 8,
        isSuper: true,
        color: '#ffaa22',
        age: 0,
      });
    } else {
      // Raccoon Super: Trash Panda Avalanche — flying Metal Trash Cans, Fishbones & Apple Cores!
      const kinds = ['trash_can', 'fishbone', 'apple_core', 'trash_can', 'lid'];
      for (let i = 0; i < kinds.length; i++) {
        state.projectiles.push({
          owner: fighter.slot,
          kind: kinds[i],
          x: fighter.x + dir * 65,
          y: fighter.y - 115 - (i % 2) * 26,
          vx: dir * (7.2 + i * 1.15),
          vy: -6.8 - i * 1.1,
          gravity: 0.34,
          bounceGround: true,
          bouncesLeft: 1,
          dir,
          rot: 0,
          vRot: dir * (0.22 + i * 0.05),
          radius: kinds[i] === 'trash_can' ? 32 : 22,
          dmg: kinds[i] === 'trash_can' ? 11 : 7,
          chip: 2,
          hitsLeft: 1,
          hitCooldown: 0,
          isSuper: true,
          color: '#b7c7e2',
          age: 0,
        });
      }
    }
  }

  // Fighter Update
  function startAttack(f, type) {
    f.state = 'attack';
    f.stateTimer = 0;
    f.attackType = type;
    f.attackHit = false;
    f.multiHitCount = 0;

    if (type === 'punch') {
      f.pose = POSE.PUNCH;
      f.vx = f.facing * 1.5;
      window.arcadeAudio.playWhoosh(460);
    } else if (type === 'kick') {
      f.pose = POSE.KICK;
      f.vx = f.facing * 2.4;
      window.arcadeAudio.playWhoosh(310);
    } else if (type === 'jumpkick') {
      f.pose = POSE.JUMPKICK;
      window.arcadeAudio.playWhoosh(340);
    } else if (type === 'throw') {
      f.pose = POSE.THROW;
      f.vx = 0;
      spawnPopup(f.x, f.y - 210, f.spec.skillUName + '!', f.spec.accentColor);
    } else if (type === 'zoomies_dash') {
      // Shiba: Zoomies Dash Rush!
      f.pose = POSE.PUNCH;
      f.vx = f.facing * 13.5;
      f.invuln = 6;
      spawnDust(f.x, GROUND_Y, f.facing);
      spawnPopup(f.x, f.y - 210, f.spec.skillIName + '!', '#ffbe3d');
      window.arcadeAudio.playZoomiesDash();
    } else if (type === 'tail_spin') {
      // Raccoon: Bandit Tail Tornado!
      f.pose = POSE.JUMPKICK;
      f.vx = f.facing * 5.2;
      f.vy = -16.0;
      f.invuln = 10;
      spawnDust(f.x, GROUND_Y, f.facing);
      spawnPopup(f.x, f.y - 210, f.spec.skillIName + '!', '#b8cff5');
      window.arcadeAudio.playTailSpin();
    } else if (type === 'super') {
      f.pose = POSE.THROW;
      f.vx = 0;
      f.superMeter = 0;
      f.invuln = 30;
      state.superFlash = 24;
      state.hitstop = 10;
      spawnPopup(f.x, f.y - 220, '超・' + f.spec.skillOName + '!!', '#ffe659');
    }
  }

  function updateFighter(f, foe, input) {
    if (f.trailHp > f.hp) {
      f.trailHp = Math.max(f.hp, f.trailHp - 0.35);
    }
    if (f.invuln > 0) f.invuln--;
    if (f.comboTimer > 0) {
      f.comboTimer--;
      if (f.comboTimer === 0) f.comboCount = 0;
    }

    // Decay afterimages
    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].life--;
      if (f.afterimages[i].life <= 0) f.afterimages.splice(i, 1);
    }

    if (state.phase === 'intro' || state.phase === 'roundEnd' || state.phase === 'matchOver') {
      f.pose = f.state === 'ko' ? POSE.HIT : POSE.IDLE;
      if (!f.isGrounded) {
        f.vy += GRAVITY;
        f.y += f.vy;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx = 0;
        }
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx));
      f.vx *= 0.85;
      return;
    }

    if (f.isGrounded && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch')) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }

    if (f.state === 'hitstun' || f.state === 'blockstun') {
      f.stateTimer--;
      f.vx *= 0.84;
      if (!f.isGrounded) {
        f.vy += GRAVITY;
        f.y += f.vy;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          spawnDust(f.x, GROUND_Y);
        }
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx));
      if (f.stateTimer <= 0 && f.isGrounded) {
        f.state = 'idle';
        f.pose = POSE.IDLE;
      }
      return;
    }

    if (f.state === 'attack') {
      f.stateTimer++;
      if (f.attackType === 'punch') {
        f.vx *= 0.8;
        f.pose = POSE.PUNCH;
        if (f.stateTimer >= 16) {
          f.state = 'idle';
          f.pose = POSE.IDLE;
        }
      } else if (f.attackType === 'kick') {
        f.vx *= 0.84;
        f.pose = POSE.KICK;
        if (f.stateTimer >= 22) {
          f.state = 'idle';
          f.pose = POSE.IDLE;
        }
      } else if (f.attackType === 'throw') {
        f.pose = POSE.THROW;
        if (f.stateTimer === 10) {
          spawnCharacterProjectile(f);
        }
        if (f.stateTimer >= 28) {
          f.state = 'idle';
          f.pose = POSE.IDLE;
        }
      } else if (f.attackType === 'super') {
        f.pose = POSE.THROW;
        if (f.stateTimer === 12) {
          spawnSuperBarrage(f);
        }
        if (f.stateTimer >= 36) {
          f.state = 'idle';
          f.pose = POSE.IDLE;
        }
      } else if (f.attackType === 'zoomies_dash') {
        // Rapid horizontal Shiba rush with afterimages & dust
        f.pose = f.stateTimer % 6 < 3 ? POSE.PUNCH : POSE.KICK;
        if (f.stateTimer <= 15) {
          f.vx = f.facing * 12.2;
          if (f.stateTimer % 3 === 0) {
            f.afterimages.push({ x: f.x, y: f.y, pose: f.pose, facing: f.facing, life: 10, maxLife: 10 });
            spawnDust(f.x, GROUND_Y, f.facing);
          }
        } else {
          f.vx *= 0.72;
        }
        // Reset attackHit once halfway so Zoomies Dash lands up to 2 hits!
        if (f.stateTimer === 11 && f.multiHitCount === 1) {
          f.attackHit = false;
        }
        if (f.stateTimer >= 24) {
          f.state = 'idle';
          f.pose = POSE.IDLE;
          f.vx = 0;
        }
      } else if (f.attackType === 'tail_spin') {
        // Raccoon spinning vortex kick in mid-air!
        f.pose = POSE.JUMPKICK;
        f.vy += GRAVITY * 0.88;
        f.vx *= 0.94;
        f.y += f.vy;
        if (f.stateTimer % 2 === 0) {
          state.particles.push({
            x: f.x + Math.cos(f.stateTimer * 0.9) * 48,
            y: f.y - 95 + Math.sin(f.stateTimer * 0.9) * 20,
            vx: -f.facing * 1.5,
            vy: 1.2,
            life: 10,
            maxLife: 10,
            size: 6,
            color: f.stateTimer % 4 === 0 ? '#2b2d38' : '#d8dfeb',
          });
        }
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx = 0;
          f.state = 'idle';
          f.pose = POSE.IDLE;
          spawnDust(f.x, GROUND_Y);
        }
      } else if (f.attackType === 'jumpkick') {
        f.pose = POSE.JUMPKICK;
        f.vy += GRAVITY;
        f.y += f.vy;
        if (f.y >= GROUND_Y) {
          f.y = GROUND_Y;
          f.vy = 0;
          f.vx = 0;
          f.state = 'idle';
          f.pose = POSE.IDLE;
          spawnDust(f.x, GROUND_Y);
        }
      }
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx));
      return;
    }

    if (!f.isGrounded) {
      f.pose = POSE.WALK;
      f.vy += GRAVITY;
      f.y += f.vy;
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx));
      if (input.kick || input.punch) {
        startAttack(f, 'jumpkick');
        return;
      }
      if (f.y >= GROUND_Y) {
        f.y = GROUND_Y;
        f.vy = 0;
        f.vx = 0;
        f.state = 'idle';
        f.pose = POSE.IDLE;
        spawnDust(f.x, GROUND_Y);
      }
      return;
    }

    // Grounded neutral controls
    if (input.super && f.superMeter >= 100) {
      startAttack(f, 'super');
      return;
    }
    if (input.rush) {
      startAttack(f, f.spec.id === 'shiba' ? 'zoomies_dash' : 'tail_spin');
      return;
    }
    if (input.special) {
      startAttack(f, 'throw');
      return;
    }
    if (input.punch) {
      startAttack(f, 'punch');
      return;
    }
    if (input.kick) {
      startAttack(f, 'kick');
      return;
    }

    if (input.up) {
      f.vy = -18.5;
      f.vx = input.moveX * 5.6;
      f.y -= 2;
      f.state = 'jump';
      f.pose = POSE.WALK;
      spawnDust(f.x, GROUND_Y, input.moveX);
      window.arcadeAudio.playJump();
      return;
    }

    if (input.down) {
      f.state = 'crouch';
      f.pose = POSE.BLOCK;
      f.vx = 0;
      return;
    }

    if (input.moveX !== 0) {
      const forward = input.moveX === f.facing;
      f.state = 'walk';
      f.pose = POSE.WALK;
      f.vx = input.moveX * (forward ? 5.1 : 4.0);
      f.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, f.x + f.vx));
    } else {
      f.state = 'idle';
      f.pose = POSE.IDLE;
      f.vx = 0;
    }
  }

  function resolvePushbox() {
    const minSep = 74;
    const dx = p2.x - p1.x;
    const dist = Math.abs(dx);
    if (dist < minSep && Math.abs(p1.y - p2.y) < 130) {
      const push = (minSep - dist) * 0.5;
      const dir = dx >= 0 ? 1 : -1;
      p1.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, p1.x - dir * push));
      p2.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, p2.x + dir * push));
    }
  }

  function getActiveInputFor(f) {
    if (f.slot === 1) return readHumanInputCached.p1;
    if (state.mode === '2p') return readHumanInputCached.p2;
    return readHumanInputCached.ai;
  }

  function isBlocking(defender, attackerX) {
    if (defender.state === 'hitstun' || defender.state === 'attack' || defender.state === 'ko') return false;
    if (!defender.isGrounded) return false;
    const input = getActiveInputFor(defender);
    const holdingAway = input.moveX !== 0 && Math.sign(input.moveX) === Math.sign(defender.x - attackerX);
    return defender.state === 'crouch' || holdingAway;
  }

  function rectOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function applyHit(attacker, defender, dmg, chip, knockX, knockY, stun, heavy, hitX, hitY) {
    if (defender.invuln > 0 || defender.hp <= 0) return;

    const blocked = isBlocking(defender, attacker.x);
    const dir = defender.x >= attacker.x ? 1 : -1;

    if (blocked) {
      defender.hp = Math.max(1, defender.hp - chip);
      defender.state = 'blockstun';
      defender.pose = POSE.BLOCK;
      defender.stateTimer = Math.max(8, Math.floor(stun * 0.65));
      defender.vx = dir * knockX * 0.65;
      attacker.superMeter = Math.min(100, attacker.superMeter + 5);
      defender.superMeter = Math.min(100, defender.superMeter + 6);
      state.hitstop = 4;
      spawnHitSparks(hitX, hitY, true, false);
      spawnPopup(defender.x, defender.y - 165, 'GUARD!', '#5ce1ff');
      window.arcadeAudio.playBlock();
    } else {
      defender.hp = Math.max(0, defender.hp - dmg);
      defender.state = 'hitstun';
      defender.pose = POSE.HIT;
      defender.stateTimer = stun;
      defender.vx = dir * knockX;
      if (knockY < 0) defender.vy = knockY;
      attacker.comboCount++;
      attacker.comboTimer = 55;
      attacker.maxCombo = Math.max(attacker.maxCombo, attacker.comboCount);
      attacker.totalDamageDealt += dmg;
      attacker.superMeter = Math.min(100, attacker.superMeter + (heavy ? 16 : 11));
      defender.superMeter = Math.min(100, defender.superMeter + 8);

      const pts = dmg * 120 * Math.max(1, attacker.comboCount);
      if (attacker.slot === 1) state.p1Score += pts;
      else state.p2Score += pts;
      state.highScore = Math.max(state.highScore, state.p1Score, state.p2Score);

      state.hitstop = heavy ? 7 : 4;
      state.shake = heavy ? 11 : 5;
      spawnHitSparks(hitX, hitY, false, heavy);
      if (attacker.comboCount >= 2) {
        spawnPopup(attacker.x, attacker.y - 200, `${attacker.comboCount} HIT COMBO!`, '#ffde4a');
      }
      window.arcadeAudio.playHit(heavy);

      if (defender.hp <= 0) {
        triggerKO(attacker, defender);
      }
    }
  }

  function checkMeleeHits() {
    [
      [p1, p2],
      [p2, p1],
    ].forEach(([atk, def]) => {
      if (atk.attackHit) return;
      const hb = atk.Hitbox;
      if (!hb) return;
      const hurt = def.Hurtbox;
      if (rectOverlap(hb, hurt)) {
        atk.attackHit = true;
        atk.multiHitCount++;
        const hx = (Math.max(hb.x, hurt.x) + Math.min(hb.x + hb.w, hurt.x + hurt.w)) * 0.5;
        const hy = (Math.max(hb.y, hurt.y) + Math.min(hb.y + hb.h, hurt.y + hurt.h)) * 0.5;
        applyHit(atk, def, hb.dmg, hb.chip, hb.knockX, hb.knockY, hb.stun, hb.heavy, hx, hy);
      }
    });
  }

  function updateProjectiles() {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.x += pr.vx;
      pr.y += pr.vy || 0;
      pr.vy = (pr.vy || 0) + (pr.gravity || 0);
      pr.rot += pr.vRot || 0;
      pr.age++;
      if (pr.hitCooldown > 0) pr.hitCooldown--;

      // Ground bounce for Trash Lid / Bone / Trash Can!
      if (pr.y >= GROUND_Y - pr.radius * 0.5) {
        if (pr.bounceGround && pr.bouncesLeft > 0) {
          pr.y = GROUND_Y - pr.radius * 0.5;
          pr.vy = -Math.abs(pr.vy) * 0.72 - 3.2;
          pr.bouncesLeft--;
          spawnDust(pr.x, GROUND_Y, pr.dir);
        } else if (pr.kind === 'paw_meteor' || pr.kind === 'golden_bone' || pr.isSuper) {
          spawnHitSparks(pr.x, GROUND_Y - 10, false, true);
          state.projectiles.splice(i, 1);
          continue;
        }
      }

      // Spin trail particles
      if (pr.age % 2 === 0) {
        state.particles.push({
          x: pr.x - pr.dir * pr.radius * 0.4 + (Math.random() - 0.5) * 10,
          y: pr.y + (Math.random() - 0.5) * 10,
          vx: -pr.dir * 1.4,
          vy: (Math.random() - 0.5) * 1.2,
          life: 9,
          maxLife: 9,
          size: pr.isSuper ? 6 : 4,
          color: pr.color,
        });
      }

      if (pr.x < -80 || pr.x > W + 80 || pr.y > H + 60) {
        state.projectiles.splice(i, 1);
        continue;
      }

      // Projectile vs Projectile Clash
      let clashed = false;
      for (let j = i - 1; j >= 0; j--) {
        const other = state.projectiles[j];
        if (other.owner !== pr.owner) {
          const d = Math.hypot(pr.x - other.x, pr.y - other.y);
          if (d < pr.radius + other.radius) {
            const cx = (pr.x + other.x) * 0.5;
            const cy = (pr.y + other.y) * 0.5;
            spawnHitSparks(cx, cy, false, true);
            spawnPopup(cx, cy - 35, 'CLASH!', '#ffffff');
            window.arcadeAudio.playClash();
            pr.hitsLeft--;
            other.hitsLeft--;
            if (other.hitsLeft <= 0) state.projectiles.splice(j, 1);
            if (pr.hitsLeft <= 0) {
              state.projectiles.splice(state.projectiles.indexOf(pr), 1);
              clashed = true;
            }
            break;
          }
        }
      }
      if (clashed) continue;

      // Projectile vs Defender
      const target = pr.owner === 1 ? p2 : p1;
      const owner = pr.owner === 1 ? p1 : p2;
      const hurt = target.Hurtbox;
      const pRect = {
        x: pr.x - pr.radius * 0.8,
        y: pr.y - pr.radius * 0.8,
        w: pr.radius * 1.6,
        h: pr.radius * 1.6,
      };
      if (pr.hitCooldown === 0 && rectOverlap(pRect, hurt)) {
        applyHit(
          owner,
          target,
          pr.dmg,
          pr.chip,
          pr.isSuper ? 7.5 : 6,
          pr.isSuper ? -4.5 : 0,
          pr.isSuper ? 20 : 16,
          true,
          pr.x,
          pr.y
        );
        pr.hitsLeft--;
        pr.hitCooldown = 6;
        if (pr.hitsLeft <= 0) state.projectiles.splice(i, 1);
      }
    }
  }

  function triggerKO(winner, loser) {
    state.phase = 'ko';
    state.phaseTimer = 110;
    state.hitstop = 14;
    state.shake = 16;
    loser.state = 'ko';
    loser.pose = POSE.HIT;
    loser.vy = -8;
    loser.vx = (loser.x >= winner.x ? 1 : -1) * 7;
    winner.state = 'win';
    state.bannerText = 'K.O.!';
    state.bannerSub = winner.hp === 100 ? 'PERFECT!' : `${winner.spec.name} WINS`;
    window.arcadeAudio.playKO();
  }

  function triggerTimeOver() {
    state.phase = 'ko';
    state.phaseTimer = 100;
    state.bannerText = 'TIME OVER';
    if (p1.hp > p2.hp) {
      p1.state = 'win';
      p2.state = 'ko';
      state.bannerSub = `${p1.spec.name} WINS`;
    } else if (p2.hp > p1.hp) {
      p2.state = 'win';
      p1.state = 'ko';
      state.bannerSub = `${p2.spec.name} WINS`;
    } else {
      state.bannerSub = 'DRAW GAME';
    }
    window.arcadeAudio.playKO();
  }

  function finishRound() {
    if (p1.hp > p2.hp) {
      state.p1Wins++;
      state.p1Score += p1.hp * 200;
    } else if (p2.hp > p1.hp) {
      state.p2Wins++;
      state.p2Score += p2.hp * 200;
    }
    state.highScore = Math.max(state.highScore, state.p1Score, state.p2Score);

    if (state.p1Wins >= 2 || state.p2Wins >= 2) {
      state.phase = 'matchOver';
      const champ = state.p1Wins >= 2 ? p1 : p2;
      window.arcadeAudio.playVictory();
      showGameOver(champ);
    } else {
      state.round++;
      startRound();
    }
  }

  function startRound() {
    state.phase = 'intro';
    state.phaseTimer = 86;
    state.timer = 99;
    state.timerTicks = 0;
    state.projectiles = [];
    state.bannerText = `ROUND ${state.round}`;
    state.bannerSub = 'READY...';
    p1.resetForRound(255, 1);
    p2.resetForRound(705, -1);
    window.arcadeAudio.playRoundChime(false);
  }

  function startMatch(mode, p1Choice) {
    state.mode = mode;
    state.p1Char = p1Choice;
    state.p2Char = p1Choice === 'shiba' ? 'raccoon' : 'shiba';
    p1 = new Fighter(1, FIGHTER_SPECS[state.p1Char], 255, 1);
    p2 = new Fighter(2, FIGHTER_SPECS[state.p2Char], 705, -1);

    state.round = 1;
    state.p1Score = 0;
    state.p2Score = 0;
    state.p1Wins = 0;
    state.p2Wins = 0;
    state.particles = [];
    state.popups = [];

    document.getElementById('title-overlay').classList.remove('visible');
    document.getElementById('gameover-overlay').classList.remove('visible');
    syncUI();

    window.arcadeAudio.init();
    if (window.arcadeAudio.enabled) window.arcadeAudio.startBGM();
    startRound();
  }

  function showGameOver(champ) {
    const ov = document.getElementById('gameover-overlay');
    const banner = document.getElementById('winner-banner');
    const sub = document.getElementById('winner-sub');
    const stats = document.getElementById('match-stats');
    const playerTag = champ.slot === 1 ? '1P' : state.mode === '2p' ? '2P' : 'CPU';
    banner.textContent = `${champ.spec.name} WINS!`;
    sub.textContent = `${playerTag} ${champ.spec.zhName}稱霸港口碼頭！`;
    stats.innerHTML = `
      <span>比分 ${state.p1Wins} : ${state.p2Wins}</span>
      <span>1P 總傷 ${p1.totalDamageDealt}% (最大 ${p1.maxCombo} 連擊)</span>
      <span>分數 ${state.p1Score.toLocaleString()}</span>
    `;
    ov.classList.add('visible');
  }

  function update() {
    state.frame++;

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life--;
      if (pt.ring) pt.r += pt.vr;
      else {
        pt.x += pt.vx;
        pt.y += pt.vy;
      }
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pp = state.popups[i];
      pp.life--;
      pp.y -= 0.7;
      if (pp.life <= 0) state.popups.splice(i, 1);
    }

    if (state.shake > 0) state.shake *= 0.82;
    if (state.shake < 0.4) state.shake = 0;
    if (state.superFlash > 0) state.superFlash--;

    if (state.hitstop > 0) {
      state.hitstop--;
      keysJustPressed.clear();
      return;
    }

    if (state.phase === 'title') {
      keysJustPressed.clear();
      return;
    }

    if (state.phase === 'intro') {
      state.phaseTimer--;
      if (state.phaseTimer === 34) {
        state.bannerText = 'FIGHT!';
        state.bannerSub = '';
        window.arcadeAudio.playRoundChime(true);
      }
      if (state.phaseTimer <= 0) {
        state.phase = 'fight';
        state.bannerText = '';
        state.bannerSub = '';
      }
      keysJustPressed.clear();
      return;
    }

    if (state.phase === 'ko') {
      state.phaseTimer--;
      if (state.phaseTimer > 65 && state.frame % 2 === 1) {
        keysJustPressed.clear();
        return;
      }
      updateFighter(p1, p2, { moveX: 0 });
      updateFighter(p2, p1, { moveX: 0 });
      if (state.phaseTimer <= 0) finishRound();
      keysJustPressed.clear();
      return;
    }

    if (state.phase === 'fight') {
      state.timerTicks++;
      if (state.timerTicks >= 52) {
        state.timerTicks = 0;
        if (state.timer > 0) state.timer--;
        if (state.timer <= 0) {
          triggerTimeOver();
          keysJustPressed.clear();
          return;
        }
      }

      readHumanInputCached.p1 = readHumanInput(p1, P1_KEYS);
      if (state.mode === '2p') readHumanInputCached.p2 = readHumanInput(p2, P2_KEYS);
      else readHumanInputCached.ai = readAIInput(p2, p1);

      updateFighter(p1, p2, readHumanInputCached.p1);
      updateFighter(p2, p1, state.mode === '2p' ? readHumanInputCached.p2 : readHumanInputCached.ai);
      resolvePushbox();
      checkMeleeHits();
      updateProjectiles();
    }

    keysJustPressed.clear();
  }

  // =========================================================
  // 16-Bit Pixel-Art Custom Skill Renderers
  // =========================================================
  function drawPixelBone(x, y, rot, scale = 1, golden = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    const fill = golden ? '#ffe04b' : '#fff5dc';
    const shade = golden ? '#d98a12' : '#d6c39c';

    // Dark 16-bit outline
    ctx.fillStyle = '#1b1414';
    ctx.beginPath();
    ctx.roundRect(-18, -7, 36, 14, 4);
    ctx.arc(-16, -6, 7.5, 0, Math.PI * 2);
    ctx.arc(-16, 6, 7.5, 0, Math.PI * 2);
    ctx.arc(16, -6, 7.5, 0, Math.PI * 2);
    ctx.arc(16, 6, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Bone body
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-16, -4.5, 32, 9, 3);
    ctx.arc(-16, -6, 5, 0, Math.PI * 2);
    ctx.arc(-16, 6, 5, 0, Math.PI * 2);
    ctx.arc(16, -6, 5, 0, Math.PI * 2);
    ctx.arc(16, 6, 5, 0, Math.PI * 2);
    ctx.fill();

    // Shading highlight
    ctx.fillStyle = shade;
    ctx.fillRect(-13, 1.5, 26, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-12, -3.5, 24, 2.5);

    ctx.restore();
  }

  function drawPixelTrashLid(x, y, rot, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Outer metallic circle + dark outline
    ctx.fillStyle = '#141822';
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8b99b2';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    // Inner ribbed ring
    ctx.strokeStyle = '#535f78';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();

    // Bright specular arc
    ctx.strokeStyle = '#eef5ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, -2.5, -0.7);
    ctx.stroke();

    // Center handle bar
    ctx.fillStyle = '#262c3a';
    ctx.fillRect(-8, -3.5, 16, 7);
    ctx.fillStyle = '#cdd9ed';
    ctx.fillRect(-6, -1.5, 12, 3);

    ctx.restore();
  }

  function drawPixelShibaPaw(x, y, age, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Golden aura
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 38);
    grad.addColorStop(0, '#fff4a8');
    grad.addColorStop(0.55, 'rgba(255, 184, 42, 0.85)');
    grad.addColorStop(1, 'rgba(255, 130, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Shiba paw print (main pad + 4 toe beans)
    ctx.fillStyle = '#2b1408';
    ctx.beginPath();
    ctx.ellipse(0, 7, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const toes = [[-13, -6], [-5, -13], [5, -13], [13, -6]];
    toes.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 5.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#ff7b3b';
    ctx.beginPath();
    ctx.ellipse(0, 7, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    toes.forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 3.6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function drawPixelTrashCan(x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.fillStyle = '#151922';
    ctx.fillRect(-19, -23, 38, 46);
    ctx.fillStyle = '#7e8da6';
    ctx.fillRect(-16, -20, 32, 40);
    // Vertical corrugation stripes
    ctx.fillStyle = '#536078';
    ctx.fillRect(-11, -18, 4, 36);
    ctx.fillRect(-2, -18, 4, 36);
    ctx.fillRect(7, -18, 4, 36);
    ctx.fillStyle = '#dce6f7';
    ctx.fillRect(-16, -22, 32, 5);

    ctx.restore();
  }

  function drawPixelFishbone(x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#181414';
    ctx.fillRect(-18, -3, 36, 6);
    ctx.fillStyle = '#f2f6ff';
    ctx.fillRect(-16, -1.5, 32, 3);
    // Ribs + tail + skull
    for (let rx = -8; rx <= 6; rx += 6) {
      ctx.fillRect(rx, -8, 3, 16);
    }
    ctx.beginPath();
    ctx.arc(14, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#181414';
    ctx.fillRect(14, -2, 3, 3);
    ctx.restore();
  }

  function drawPixelAppleCore(x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#2b120e';
    ctx.fillRect(-4, -12, 8, 24);
    ctx.fillStyle = '#e83828';
    ctx.fillRect(-10, -14, 20, 7);
    ctx.fillRect(-10, 7, 20, 7);
    ctx.fillStyle = '#fff1b8';
    ctx.fillRect(-3, -7, 6, 14);
    ctx.restore();
  }

  // Rendering
  function drawBackground() {
    if (assets.stage.complete && assets.stage.naturalWidth > 0) {
      ctx.drawImage(assets.stage, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#3c8be8';
      ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (let i = 0; i < 10; i++) {
      const sx = 720 + ((i * 37 + Math.floor(state.frame * 0.4)) % 220);
      const sy = 315 + ((i * 19) % 70);
      const w = 4 + ((state.frame + i * 7) % 10 < 5 ? 6 : 2);
      ctx.fillRect(sx, sy, w, 2);
    }

    if (state.superFlash > 0) {
      ctx.fillStyle = `rgba(8, 12, 28, ${(state.superFlash / 24) * 0.72})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawFighterSprite(img, spec, pose, x, y, facing, alpha = 1) {
    const frameSpec = spec.frames[pose] || spec.frames[0];
    const dw = Math.round(frameSpec.sw * SPRITE_SCALE);
    const dh = Math.round(frameSpec.sh * SPRITE_SCALE);
    const dx = Math.round(-frameSpec.ax * SPRITE_SCALE);
    const dy = Math.round(-frameSpec.ay * SPRITE_SCALE);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    ctx.drawImage(img, frameSpec.sx, frameSpec.sy, frameSpec.sw, frameSpec.sh, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawFighter(f) {
    const img = f.spec.id === 'shiba' ? assets.shiba : assets.raccoon;
    if (!img.complete || img.naturalWidth === 0) return;

    let bobY = 0;
    let bobX = 0;
    if (f.state === 'idle' || f.state === 'win') {
      bobY = Math.sin(state.frame * 0.14 + f.slot) * 2.5;
    } else if (f.state === 'walk') {
      bobY = -Math.abs(Math.sin(state.frame * 0.28)) * 5;
      bobX = Math.sin(state.frame * 0.28) * 2;
    }

    const heightRatio = Math.max(0.35, 1 - (GROUND_Y - f.y) / 260);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 4, 56 * heightRatio, 13 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw Zoomies Dash afterimages
    for (const ghost of f.afterimages) {
      drawFighterSprite(img, f.spec, ghost.pose, ghost.x, ghost.y, ghost.facing, (ghost.life / ghost.maxLife) * 0.35);
    }

    // Super Ready aura
    if (f.superMeter >= 100 && state.frame % 6 < 3 && state.phase === 'fight') {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = f.spec.accentColor;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y - 95, 58, 95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Raccoon Tail Spin cyclone rings
    if (f.state === 'attack' && f.attackType === 'tail_spin') {
      ctx.save();
      ctx.strokeStyle = 'rgba(220, 232, 255, 0.8)';
      ctx.lineWidth = 4;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.ellipse(f.x, f.y - 60 - r * 38, 56 - r * 8, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Raccoon tail spin visual flip while whirling
    const effectiveFacing =
      f.state === 'attack' && f.attackType === 'tail_spin'
        ? (Math.floor(f.stateTimer / 3) % 2 === 0 ? f.facing : -f.facing)
        : f.facing;

    const alpha = f.state === 'ko' && state.frame % 6 < 2 ? 0.65 : 1;
    drawFighterSprite(img, f.spec, f.pose, f.x + bobX, f.y + bobY, effectiveFacing, alpha);
  }

  function drawProjectiles() {
    for (const pr of state.projectiles) {
      if (pr.kind === 'bone') {
        drawPixelBone(pr.x, pr.y, pr.rot, 1.05, false);
      } else if (pr.kind === 'golden_bone') {
        drawPixelBone(pr.x, pr.y, pr.rot, 1.3, true);
      } else if (pr.kind === 'lid') {
        drawPixelTrashLid(pr.x, pr.y, pr.rot, 1.05);
      } else if (pr.kind === 'paw_meteor') {
        drawPixelShibaPaw(pr.x, pr.y, pr.age, pr.radius > 34 ? 1.3 : 1.05);
      } else if (pr.kind === 'trash_can') {
        drawPixelTrashCan(pr.x, pr.y, pr.rot);
      } else if (pr.kind === 'fishbone') {
        drawPixelFishbone(pr.x, pr.y, pr.rot);
      } else if (pr.kind === 'apple_core') {
        drawPixelAppleCore(pr.x, pr.y, pr.rot);
      }
    }
  }

  function drawParticlesAndPopups() {
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x - pt.size / 2), Math.round(pt.y - pt.size / 2), pt.size, pt.size);
      }
      ctx.restore();
    }

    for (const pp of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pp.life / pp.maxLife) * 1.5);
      ctx.font = '900 17px "Segoe UI", "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#11131c';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }
  }

  function drawArcadeText(text, x, y, size, fill, align = 'left', stroke = '#161018') {
    ctx.save();
    ctx.font = `900 ${size}px "Consolas", "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.lineWidth = Math.max(3, Math.round(size * 0.2));
    ctx.strokeStyle = stroke;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawHUD() {
    drawArcadeText('1P', 44, 14, 20, '#ff8e36', 'left');
    drawArcadeText(String(state.p1Score).padStart(6, '0'), 102, 14, 20, '#ffe866', 'left');

    drawArcadeText('HI', 392, 14, 20, '#ff6a2b', 'right');
    drawArcadeText(String(state.highScore).padStart(6, '0'), 410, 14, 20, '#ffe866', 'left');

    const p2Tag = state.mode === '2p' ? '2P' : 'CPU';
    drawArcadeText(p2Tag, 742, 14, 20, '#ff8e36', 'right');
    drawArcadeText(String(state.p2Score).padStart(6, '0'), 916, 14, 20, '#ffe866', 'right');

    const barY = 40;
    const barW = 382;
    const barH = 24;
    const leftBarX = 68;
    const rightBarX = W - 68 - barW;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(leftBarX - 3, barY - 3, barW + 6, barH + 6);
    ctx.fillRect(rightBarX - 3, barY - 3, barW + 6, barH + 6);

    ctx.fillStyle = '#d92814';
    ctx.fillRect(leftBarX, barY, barW, barH);
    ctx.fillRect(rightBarX, barY, barW, barH);

    const p1TrailW = Math.round((p1.trailHp / 100) * barW);
    const p2TrailW = Math.round((p2.trailHp / 100) * barW);
    ctx.fillStyle = '#ff9138';
    ctx.fillRect(leftBarX + (barW - p1TrailW), barY, p1TrailW, barH);
    ctx.fillRect(rightBarX, barY, p2TrailW, barH);

    const p1HpW = Math.round((p1.hp / 100) * barW);
    const p2HpW = Math.round((p2.hp / 100) * barW);
    const p1Low = p1.hp <= 25 && state.frame % 10 < 5;
    const p2Low = p2.hp <= 25 && state.frame % 10 < 5;

    ctx.fillStyle = p1Low ? '#fff3a1' : '#ffe226';
    ctx.fillRect(leftBarX + (barW - p1HpW), barY, p1HpW, barH);
    ctx.fillStyle = p2Low ? '#fff3a1' : '#ffe226';
    ctx.fillRect(rightBarX, barY, p2HpW, barH);

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(leftBarX + (barW - p1HpW), barY, p1HpW, 5);
    ctx.fillRect(rightBarX, barY, p2HpW, 5);

    ctx.fillStyle = '#18338f';
    ctx.fillRect(W / 2 - 28, barY - 5, 56, 34);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 28, barY - 5, 56, 34);
    drawArcadeText('KO', W / 2, barY + 1, 24, '#ffffff', 'center', '#0c1642');

    drawArcadeText(String(state.timer).padStart(2, '0'), W / 2, 74, 30, '#ff8024', 'center');
    drawArcadeText(p1.spec.name, leftBarX, 71, 20, '#ffba3b', 'left');
    drawArcadeText(p2.spec.name, rightBarX + barW, 71, 20, '#ffba3b', 'right');

    for (let i = 0; i < 2; i++) {
      drawWinBadge(38 - i * 24, 52, i < state.p1Wins);
      drawWinBadge(W - 38 + i * 24, 52, i < state.p2Wins);
    }

    drawSuperBar(36, H - 24, 210, p1.superMeter, p1.spec.accentColor, false);
    drawSuperBar(W - 36 - 210, H - 24, 210, p2.superMeter, p2.spec.accentColor, true);

    if (state.bannerText) {
      drawArcadeText(state.bannerText, W / 2, 195, 58, '#ffe44d', 'center', '#3b1106');
      if (state.bannerSub) {
        drawArcadeText(state.bannerSub, W / 2, 265, 28, '#ffffff', 'center', '#161b2e');
      }
    }
  }

  function drawWinBadge(x, y, won) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = won ? '#ffcf24' : 'rgba(20, 26, 44, 0.7)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = won ? '#fff7b2' : '#536087';
    ctx.stroke();
    if (won) {
      ctx.fillStyle = '#c42412';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('V', x, y + 0.5);
    }
    ctx.restore();
  }

  function drawSuperBar(x, y, w, val, color, alignRight) {
    const h = 11;
    ctx.fillStyle = 'rgba(10, 14, 26, 0.85)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.strokeStyle = val >= 100 && state.frame % 8 < 4 ? '#ffffff' : '#6f7eab';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 2, w + 4, h + 4);

    const fillW = Math.round((val / 100) * w);
    ctx.fillStyle = val >= 100 ? '#ffe44d' : color;
    if (alignRight) ctx.fillRect(x + (w - fillW), y, fillW, h);
    else ctx.fillRect(x, y, fillW, h);

    const label = val >= 100 ? 'SUPER MAX!' : `SUPER ${Math.floor(val)}%`;
    drawArcadeText(label, alignRight ? x + w : x, y - 16, 12, val >= 100 ? '#ffe44d' : '#d6e2ff', alignRight ? 'right' : 'left');
  }

  function render() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake * 2;
      const sy = (Math.random() - 0.5) * state.shake * 2;
      ctx.translate(sx, sy);
    }

    drawBackground();

    if (p1.state === 'attack' && p2.state !== 'attack') {
      drawFighter(p2);
      drawFighter(p1);
    } else {
      drawFighter(p1);
      drawFighter(p2);
    }

    drawProjectiles();
    drawParticlesAndPopups();
    ctx.restore();

    drawHUD();
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  function syncUI() {
    const b1p = document.getElementById('btn-mode-1p');
    const b2p = document.getElementById('btn-mode-2p');
    b1p.classList.toggle('active', state.mode === '1p');
    b2p.classList.toggle('active', state.mode === '2p');

    const p1Spec = FIGHTER_SPECS[state.p1Char];
    const p2Spec = FIGHTER_SPECS[state.p2Char];
    document.getElementById('p1-ctrl-label').textContent = `1P ${p1Spec.zhName} ${p1Spec.name}`;
    document.getElementById('p2-ctrl-label').textContent =
      state.mode === '2p'
        ? `2P ${p2Spec.zhName} ${p2Spec.name} (雙人模式)`
        : `CPU ${p2Spec.zhName} ${p2Spec.name} (電腦控制)`;

    document.getElementById('p1-skill-u').innerHTML = `${p1Spec.skillUName} (或 <kbd>S</kbd>→<kbd>D</kbd>+<kbd>J</kbd>)`;
    document.getElementById('p1-skill-i').textContent = p1Spec.skillIName;
    document.getElementById('p1-skill-o').textContent = p1Spec.skillOName;

    document.getElementById('p2-skill-u').textContent = p2Spec.skillUName;
    document.getElementById('p2-skill-i').textContent = p2Spec.skillIName;
    document.getElementById('p2-skill-o').textContent = p2Spec.skillOName;
  }

  document.getElementById('start-1p-shiba').addEventListener('click', () => startMatch('1p', 'shiba'));
  document.getElementById('start-1p-raccoon').addEventListener('click', () => startMatch('1p', 'raccoon'));
  document.getElementById('start-2p').addEventListener('click', () => startMatch('2p', state.p1Char));

  document.getElementById('btn-mode-1p').addEventListener('click', () => startMatch('1p', state.p1Char));
  document.getElementById('btn-mode-2p').addEventListener('click', () => startMatch('2p', state.p1Char));
  document.getElementById('btn-swap').addEventListener('click', () => {
    const next = state.p1Char === 'shiba' ? 'raccoon' : 'shiba';
    startMatch(state.mode, next);
  });
  document.getElementById('select-diff').addEventListener('change', (e) => {
    state.difficulty = e.target.value;
  });
  document.getElementById('btn-bgm').addEventListener('click', (e) => {
    const on = window.arcadeAudio.toggle();
    e.currentTarget.classList.toggle('active', on);
    e.currentTarget.textContent = on ? '🔊 音效開' : '🔇 靜音';
  });
  document.getElementById('btn-crt').addEventListener('click', (e) => {
    const sc = document.getElementById('screen-container');
    const on = sc.classList.toggle('crt-on');
    e.currentTarget.classList.toggle('active', on);
  });
  document.getElementById('btn-restart').addEventListener('click', () => startMatch(state.mode, state.p1Char));
  document.getElementById('btn-rematch').addEventListener('click', () => startMatch(state.mode, state.p1Char));
  document.getElementById('btn-back-title').addEventListener('click', () => {
    state.phase = 'title';
    document.getElementById('gameover-overlay').classList.remove('visible');
    document.getElementById('title-overlay').classList.add('visible');
    syncUI();
  });

  syncUI();
  requestAnimationFrame(loop);
})();
