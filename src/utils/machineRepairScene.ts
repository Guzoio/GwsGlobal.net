export const SCENE_W = 640;
export const SCENE_H = 360;

type ZoneId = 'caldeira' | 'monitor' | 'fusivel' | 'engrenagens' | 'escapamento' | 'mangueira_esq' | 'mangueira_dir';

type ToolType = 'wrench' | 'screwdriver' | 'hammer' | 'oil' | 'tape' | 'clipboard' | 'none';

type EmoteType = 'none' | 'shock' | 'sweat' | 'ok' | 'zap' | 'confused' | 'anger';

interface ZoneDef {
  id: ZoneId;
  // Onde o mecânico fica parado para consertar
  standX: number;
  facing: 1 | -1;
  crouch: boolean;
  tool: ToolType;
  fixDuration: number;
  // Coordenadas do defeito no frame 640x360
  fx: number;
  fy: number;
  // Mecânico preferido (para alternar bem pelos dois lados)
  preferred: 0 | 1;
}

const GROUND_Y = 320;

const ZONES: ZoneDef[] = [
  {
    id: 'caldeira',
    standX: 158,
    facing: 1,
    crouch: false,
    tool: 'wrench',
    fixDuration: 3.1,
    fx: 192,
    fy: 176,
    preferred: 0,
  },
  {
    id: 'monitor',
    standX: 256,
    facing: 1,
    crouch: false,
    tool: 'hammer',
    fixDuration: 2.7,
    fx: 316,
    fy: 145,
    preferred: 0,
  },
  {
    id: 'fusivel',
    standX: 274,
    facing: 1,
    crouch: true,
    tool: 'screwdriver',
    fixDuration: 3.4,
    fx: 326,
    fy: 252,
    preferred: 1,
  },
  {
    id: 'engrenagens',
    standX: 468,
    facing: -1,
    crouch: false,
    tool: 'oil',
    fixDuration: 3.0,
    fx: 406,
    fy: 186,
    preferred: 1,
  },
  {
    id: 'escapamento',
    standX: 484,
    facing: -1,
    crouch: false,
    tool: 'wrench',
    fixDuration: 3.2,
    fx: 435,
    fy: 92,
    preferred: 1,
  },
  {
    id: 'mangueira_esq',
    standX: 168,
    facing: 1,
    crouch: true,
    tool: 'tape',
    fixDuration: 2.8,
    fx: 214,
    fy: 286,
    preferred: 0,
  },
  {
    id: 'mangueira_dir',
    standX: 472,
    facing: -1,
    crouch: true,
    tool: 'tape',
    fixDuration: 2.8,
    fx: 426,
    fy: 286,
    preferred: 1,
  },
];

const ZONE_MAP = new Map<ZoneId, ZoneDef>(ZONES.map((z) => [z.id, z]));

interface ZoneState {
  broken: boolean;
  progress: number; // 0..1 enquanto é consertada
  breakTime: number;
  okFlash: number; // >0 flash verde recém-consertada
  assignedTo: number | null;
}

interface Mechanic {
  id: 0 | 1;
  name: 'beto' | 'leo';
  x: number;
  y: number;
  homeX: number;
  facing: 1 | -1;
  state: 'idle' | 'run' | 'fix' | 'celebrate' | 'zapped' | 'startled';
  targetZone: ZoneId | null;
  stateTimer: number;
  workPhase: number;
  emote: EmoteType;
  emoteTimer: number;
  crouch: number; // 0..1 interpolado
  tool: ToolType;
  hatBounce: number;
  blinkTimer: number;
  jumpVel: number;
  jumpOffset: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'spark' | 'smoke' | 'steam' | 'water' | 'bolt' | 'ember' | 'dust';
  gravity: number;
  bounce: number;
  rot?: number;
}

interface ArcBolt {
  points: Array<{ x: number; y: number }>;
  life: number;
  color: string;
}

export class MachineRepairSimulation {
  private t = 0;
  private zones = new Map<ZoneId, ZoneState>();
  private mechanics: [Mechanic, Mechanic];
  private particles: Particle[] = [];
  private arcs: ArcBolt[] = [];
  private shake = 0;
  private lightDip = 0;
  private nextBreakTimer = 0.8;
  private fixCount = 0;
  private celebratingMoment = false;
  private celebrateTimer = 0;
  private puddleLeft = 0;
  private puddleRight = 0;
  private gearAngle = 0;
  private crtErrorSeed = 0;
  private lastBrokenZone: ZoneId | null = null;
  private dust: Array<{ x: number; y: number; spd: number; phase: number; size: number; side: 0 | 1 }> = [];

  constructor() {
    for (const z of ZONES) {
      this.zones.set(z.id, {
        broken: false,
        progress: 0,
        breakTime: 0,
        okFlash: 0,
        assignedTo: null,
      });
    }

    this.mechanics = [
      {
        id: 0,
        name: 'beto',
        x: 132,
        y: GROUND_Y,
        homeX: 132,
        facing: 1,
        state: 'idle',
        targetZone: null,
        stateTimer: 0,
        workPhase: 0,
        emote: 'none',
        emoteTimer: 0,
        crouch: 0,
        tool: 'wrench',
        hatBounce: 0,
        blinkTimer: 2.1,
        jumpVel: 0,
        jumpOffset: 0,
      },
      {
        id: 1,
        name: 'leo',
        x: 504,
        y: GROUND_Y,
        homeX: 504,
        facing: -1,
        state: 'idle',
        targetZone: null,
        stateTimer: 0,
        workPhase: 0,
        emote: 'none',
        emoteTimer: 0,
        crouch: 0,
        tool: 'clipboard',
        hatBounce: 0,
        blinkTimer: 3.4,
        jumpVel: 0,
        jumpOffset: 0,
      },
    ];

    // Poeira flutuando nas duas luzes industriais
    for (let i = 0; i < 24; i++) {
      const side = (i % 2) as 0 | 1;
      const base = side === 0 ? 146 : 499;
      this.dust.push({
        x: base + (Math.random() - 0.5) * 140,
        y: 80 + Math.random() * 220,
        spd: 4 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        size: Math.random() > 0.7 ? 2 : 1,
        side,
      });
    }

    // Começa já em ação com a caldeira e o monitor piscando erro!
    this.breakZone('caldeira');
    this.nextBreakTimer = 2.6;
  }

  private getBrokenZones(): ZoneId[] {
    const out: ZoneId[] = [];
    this.zones.forEach((st, id) => {
      if (st.broken) out.push(id);
    });
    return out;
  }

  private pickNextZoneToBreak(exclude: ZoneId[] = []): ZoneId {
    const candidates = ZONES.map((z) => z.id).filter((id) => {
      const st = this.zones.get(id);
      return st && !st.broken && !exclude.includes(id) && id !== this.lastBrokenZone;
    });
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    const fallback = ZONES.map((z) => z.id).filter((id) => !this.zones.get(id)?.broken);
    if (fallback.length > 0) {
      return fallback[Math.floor(Math.random() * fallback.length)];
    }
    return ZONES[Math.floor(Math.random() * ZONES.length)].id;
  }

  private breakZone(id: ZoneId) {
    const st = this.zones.get(id);
    const def = ZONE_MAP.get(id);
    if (!st || !def || st.broken) return;

    st.broken = true;
    st.progress = 0;
    st.breakTime = 0;
    st.okFlash = 0;
    st.assignedTo = null;
    this.lastBrokenZone = id;
    this.shake = Math.max(this.shake, 5.5);

    if (id === 'fusivel') {
      this.lightDip = 0.65;
      this.spawnArc(def.fx, def.fy, 24, '#fef08a');
      this.spawnSparkBurst(def.fx, def.fy, 22, '#fef08a', '#38bdf8');
    } else if (id === 'engrenagens') {
      this.spawnSparkBurst(def.fx, def.fy, 20, '#fde047', '#f97316');
      this.spawnLooseBolt(def.fx, def.fy, 1);
    } else if (id === 'caldeira') {
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          x: def.fx,
          y: def.fy,
          vx: -65 - Math.random() * 55,
          vy: -30 + (Math.random() - 0.5) * 35,
          life: 0,
          maxLife: 0.7 + Math.random() * 0.5,
          size: 5 + Math.random() * 6,
          color: '#f1f5f9',
          kind: 'steam',
          gravity: -18,
          bounce: 0,
        });
      }
    } else if (id === 'escapamento') {
      this.spawnSparkBurst(def.fx, def.fy - 4, 14, '#fb923c', '#fde047');
      this.spawnSmoke(def.fx, def.fy - 8, 8, '#1e1b18');
    } else if (id === 'monitor') {
      this.crtErrorSeed = Math.random() * 100;
      this.spawnSparkBurst(def.fx + 32, def.fy - 16, 12, '#38bdf8', '#f8fafc');
    } else if (id === 'mangueira_esq' || id === 'mangueira_dir') {
      const dir = id === 'mangueira_esq' ? -1 : 1;
      for (let i = 0; i < 14; i++) {
        this.particles.push({
          x: def.fx,
          y: def.fy,
          vx: dir * (35 + Math.random() * 45),
          vy: -45 - Math.random() * 40,
          life: 0,
          maxLife: 0.5 + Math.random() * 0.35,
          size: 3,
          color: i % 2 === 0 ? '#38bdf8' : '#bae6fd',
          kind: 'water',
          gravity: 210,
          bounce: 0.2,
        });
      }
    }

    // Reação cômica imediata dos mecânicos livres
    for (const m of this.mechanics) {
      if (m.state === 'idle' || m.state === 'celebrate') {
        m.facing = def.fx >= m.x ? 1 : -1;
        m.emote = 'shock';
        m.emoteTimer = 1.0;
        m.jumpVel = -92;
        m.hatBounce = 1;
        m.state = 'startled';
        m.stateTimer = 0.42;
      }
    }
  }

  private spawnSparkBurst(x: number, y: number, count: number, c1: string, c2: string) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.95 + Math.random() * Math.PI * 1.45;
      const spd = 45 + Math.random() * 115;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 25,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.45,
        size: Math.random() > 0.4 ? 2 : 1,
        color: i % 2 === 0 ? c1 : c2,
        kind: 'spark',
        gravity: 260,
        bounce: 0.48,
      });
    }
  }

  private spawnLooseBolt(x: number, y: number, dirBias: number) {
    this.particles.push({
      x,
      y,
      vx: dirBias * (40 + Math.random() * 55),
      vy: -85 - Math.random() * 45,
      life: 0,
      maxLife: 2.2,
      size: 4,
      color: '#cbd5e1',
      kind: 'bolt',
      gravity: 280,
      bounce: 0.45,
      rot: Math.random() * Math.PI * 2,
    });
  }

  private spawnSmoke(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 20 - 8,
        vy: -28 - Math.random() * 28,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.9,
        size: 6 + Math.random() * 9,
        color,
        kind: 'smoke',
        gravity: -14,
        bounce: 0,
      });
    }
  }

  private spawnArc(x: number, y: number, spread: number, color: string) {
    const pts: Array<{ x: number; y: number }> = [{ x, y }];
    let cx = x;
    let cy = y;
    for (let i = 0; i < 4; i++) {
      cx += (Math.random() - 0.5) * spread;
      cy += (Math.random() - 0.5) * spread * 0.9;
      pts.push({ x: cx, y: cy });
    }
    this.arcs.push({ points: pts, life: 0.14 + Math.random() * 0.08, color });
  }

  private assignFreeMechanics() {
    if (this.celebratingMoment) return;

    const brokenUnassigned = this.getBrokenZones().filter((id) => {
      const st = this.zones.get(id);
      return st && st.assignedTo === null;
    });

    for (const zId of brokenUnassigned) {
      const def = ZONE_MAP.get(zId)!;
      const free = this.mechanics.filter((m) => m.state === 'idle');
      if (free.length === 0) break;

      // Prioriza quem está mais perto ou prefere aquele lado
      free.sort((a, b) => {
        const da = Math.abs(a.x - def.standX) + (a.id === def.preferred ? -30 : 0);
        const db = Math.abs(b.x - def.standX) + (b.id === def.preferred ? -30 : 0);
        return da - db;
      });
      const chosen = free[0];
      const st = this.zones.get(zId)!;
      st.assignedTo = chosen.id;
      chosen.targetZone = zId;
      chosen.state = 'run';
      chosen.tool = def.tool;
      chosen.emote = Math.random() > 0.4 ? 'sweat' : 'shock';
      chosen.emoteTimer = 1.2;
    }
  }

  public update(dt: number, reducedMotion = false) {
    if (reducedMotion) return;

    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 16);
    this.lightDip = Math.max(0, this.lightDip - dt * 2.1);

    // Rotação das engrenagens (suave se OK, travada/tremendo se quebrada)
    const gearBroken = this.zones.get('engrenagens')?.broken;
    if (gearBroken) {
      this.gearAngle += Math.sin(this.t * 38) * dt * 2.8;
    } else {
      this.gearAngle += dt * 1.45;
    }

    // Poças d'água das mangueiras
    if (this.zones.get('mangueira_esq')?.broken) {
      this.puddleLeft = Math.min(1, this.puddleLeft + dt * 0.25);
    } else {
      this.puddleLeft = Math.max(0, this.puddleLeft - dt * 0.14);
    }
    if (this.zones.get('mangueira_dir')?.broken) {
      this.puddleRight = Math.min(1, this.puddleRight + dt * 0.25);
    } else {
      this.puddleRight = Math.max(0, this.puddleRight - dt * 0.14);
    }

    // Emissão contínua dos defeitos ativos
    this.zones.forEach((st, id) => {
      if (st.okFlash > 0) st.okFlash = Math.max(0, st.okFlash - dt);
      if (!st.broken) return;
      st.breakTime += dt;
      const def = ZONE_MAP.get(id)!;

      if (id === 'caldeira' && Math.random() < dt * 18) {
        this.particles.push({
          x: def.fx,
          y: def.fy,
          vx: -52 - Math.random() * 48,
          vy: -20 + (Math.random() - 0.5) * 26,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.45,
          size: 4 + Math.random() * 5,
          color: Math.random() > 0.35 ? '#e2e8f0' : '#ffffff',
          kind: 'steam',
          gravity: -24,
          bounce: 0,
        });
      } else if (id === 'fusivel') {
        if (Math.random() < dt * 5.2) {
          this.spawnArc(def.fx + (Math.random() - 0.5) * 16, def.fy + (Math.random() - 0.5) * 22, 22, Math.random() > 0.4 ? '#fef08a' : '#38bdf8');
          this.lightDip = Math.max(this.lightDip, 0.22);
        }
        if (Math.random() < dt * 12) {
          this.spawnSparkBurst(def.fx, def.fy, 2, '#fde047', '#38bdf8');
        }
        if (Math.random() < dt * 4) {
          this.spawnSmoke(def.fx, def.fy - 14, 1, '#334155');
        }
      } else if (id === 'engrenagens') {
        if (Math.random() < dt * 14) {
          this.spawnSparkBurst(def.fx + (Math.random() - 0.5) * 14, def.fy + (Math.random() - 0.5) * 14, 2, '#fde047', '#f97316');
        }
        if (Math.random() < dt * 0.55) {
          this.spawnLooseBolt(def.fx, def.fy, 1);
        }
      } else if (id === 'escapamento') {
        if (Math.random() < dt * 9) {
          this.spawnSmoke(def.fx + 4, def.fy - 4, 1, Math.random() > 0.4 ? '#1c1917' : '#3f3f46');
        }
        if (Math.random() < dt * 8) {
          this.particles.push({
            x: def.fx + (Math.random() - 0.5) * 10,
            y: def.fy - 2,
            vx: (Math.random() - 0.5) * 28,
            vy: -55 - Math.random() * 45,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.35,
            size: 2,
            color: Math.random() > 0.5 ? '#f97316' : '#fef08a',
            kind: 'ember',
            gravity: 40,
            bounce: 0.2,
          });
        }
      } else if (id === 'monitor' && Math.random() < dt * 2.5) {
        this.spawnSparkBurst(def.fx + (Math.random() - 0.5) * 60, def.fy + 26, 2, '#38bdf8', '#facc15');
      } else if (id === 'mangueira_esq' || id === 'mangueira_dir') {
        const dir = id === 'mangueira_esq' ? -1 : 1;
        if (Math.random() < dt * 22) {
          this.particles.push({
            x: def.fx,
            y: def.fy,
            vx: dir * (28 + Math.random() * 44),
            vy: -32 - Math.random() * 34,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.25,
            size: 2,
            color: Math.random() > 0.3 ? '#38bdf8' : '#e0f2fe',
            kind: 'water',
            gravity: 220,
            bounce: 0.22,
          });
        }
      }
    });

    // Fumaça leve quando escapamento está normal
    if (!this.zones.get('escapamento')?.broken && Math.random() < dt * 2.1) {
      this.spawnSmoke(435, 86, 1, 'rgba(148,163,184,0.38)');
    }

    // Momento de alívio curto antes da próxima quebra inevitável!
    if (this.celebratingMoment) {
      this.celebrateTimer -= dt;
      if (this.celebrateTimer <= 0) {
        this.celebratingMoment = false;
        const first = this.pickNextZoneToBreak();
        this.breakZone(first);
        // De vez em quando quebram DUAS de uma vez para caos máximo!
        if (this.fixCount % 3 === 0) {
          const second = this.pickNextZoneToBreak([first]);
          this.breakZone(second);
        }
        this.nextBreakTimer = 2.1 + Math.random() * 1.8;
      }
    } else {
      const brokenCount = this.getBrokenZones().length;
      this.nextBreakTimer -= dt;
      if (this.nextBreakTimer <= 0 && brokenCount < 2) {
        this.breakZone(this.pickNextZoneToBreak());
        this.nextBreakTimer = 2.4 + Math.random() * 2.2;
      } else if (brokenCount === 0) {
        // Quando zeram todos os erros, comemoram por 1.1s e... BOOM de novo!
        this.celebratingMoment = true;
        this.celebrateTimer = 1.15;
        for (const m of this.mechanics) {
          m.state = 'celebrate';
          m.targetZone = null;
          m.tool = m.id === 1 ? 'clipboard' : 'none';
          m.emote = 'ok';
          m.emoteTimer = 1.05;
        }
      }
    }

    // Atribui mecânicos livres para os defeitos
    this.assignFreeMechanics();

    // Atualiza mecânicos
    for (const m of this.mechanics) {
      if (m.emoteTimer > 0) {
        m.emoteTimer -= dt;
        if (m.emoteTimer <= 0) m.emote = 'none';
      }
      m.hatBounce = Math.max(0, m.hatBounce - dt * 3.8);
      m.blinkTimer -= dt;
      if (m.blinkTimer <= -0.14) {
        m.blinkTimer = 2.2 + Math.random() * 2.8;
      }

      // Gravidade do pulinho de susto
      if (m.jumpOffset < 0 || m.jumpVel < 0) {
        m.jumpVel += 380 * dt;
        m.jumpOffset += m.jumpVel * dt;
        if (m.jumpOffset >= 0) {
          m.jumpOffset = 0;
          m.jumpVel = 0;
        }
      }

      const targetCrouch = m.state === 'fix' && m.targetZone && ZONE_MAP.get(m.targetZone)?.crouch ? 1 : 0;
      m.crouch += (targetCrouch - m.crouch) * Math.min(1, dt * 10);

      if (m.state === 'startled') {
        m.stateTimer -= dt;
        if (m.stateTimer <= 0) {
          m.state = 'idle';
        }
      } else if (m.state === 'zapped') {
        m.stateTimer -= dt;
        m.x += m.facing * -28 * dt;
        m.x = Math.max(66, Math.min(572, m.x));
        if (m.stateTimer <= 0) {
          m.state = 'run';
          m.emote = 'anger';
          m.emoteTimer = 0.8;
        }
      } else if (m.state === 'run' && m.targetZone) {
        const def = ZONE_MAP.get(m.targetZone)!;
        const dx = def.standX - m.x;
        const speed = 138;
        if (Math.abs(dx) <= 4) {
          m.x = def.standX;
          m.facing = def.facing;
          m.state = 'fix';
          m.workPhase = 0;
          m.tool = def.tool;
          m.emote = 'sweat';
          m.emoteTimer = 1.6;
        } else {
          m.facing = dx > 0 ? 1 : -1;
          m.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
        }
      } else if (m.state === 'fix' && m.targetZone) {
        const def = ZONE_MAP.get(m.targetZone)!;
        const st = this.zones.get(m.targetZone)!;
        m.workPhase += dt * 7.2;
        st.progress += dt / def.fixDuration;

        // Pequenas faíscas de conserto
        if (Math.random() < dt * 4.5 && def.id !== 'mangueira_esq' && def.id !== 'mangueira_dir') {
          this.spawnSparkBurst(def.fx, def.fy, 1, '#fef9c3', '#facc15');
        }

        // Momento hilário: choque elétrico no fusível!
        if (def.id === 'fusivel' && st.progress > 0.38 && st.progress < 0.44 && Math.random() < dt * 5.2) {
          m.state = 'zapped';
          m.stateTimer = 0.45;
          m.emote = 'zap';
          m.emoteTimer = 0.7;
          m.jumpVel = -82;
          m.hatBounce = 1.2;
          this.spawnArc(m.x + m.facing * 18, m.y - 26, 20, '#fef08a');
          this.lightDip = 0.45;
          continue;
        }

        if (st.progress >= 1) {
          st.broken = false;
          st.progress = 0;
          st.assignedTo = null;
          st.okFlash = 1.25;
          this.fixCount += 1;

          m.targetZone = null;
          m.state = 'idle';
          m.emote = 'ok';
          m.emoteTimer = 0.9;

          // A mágica cômica: se ainda há pouca coisa quebrada e não é momento de comemoração, outra peça estoura quase na hora!
          const remaining = this.getBrokenZones().length;
          if (remaining === 0 && this.fixCount % 4 !== 0) {
            this.nextBreakTimer = 0.45 + Math.random() * 0.4;
          }
        }
      } else if (m.state === 'idle' || m.state === 'celebrate') {
        const dx = m.homeX - m.x;
        if (Math.abs(dx) > 4) {
          m.facing = dx > 0 ? 1 : -1;
          m.x += Math.sign(dx) * Math.min(Math.abs(dx), 85 * dt);
        } else {
          m.facing = m.id === 0 ? 1 : -1;
        }
      }
    }

    // Atualiza partículas com gravidade e quique no chão
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += dt * 11;

      if (p.bounce > 0 && p.y >= GROUND_Y) {
        p.y = GROUND_Y;
        p.vy = -Math.abs(p.vy) * p.bounce;
        p.vx *= 0.72;
      }
      if (p.kind === 'smoke' || p.kind === 'steam') {
        p.size += dt * (p.kind === 'smoke' ? 10 : 7);
        p.vx *= 0.985;
      }
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    // Mantém limite saudável de partículas
    if (this.particles.length > 210) {
      this.particles.splice(0, this.particles.length - 210);
    }
  }

  public render(ctx: CanvasRenderingContext2D, bgImg: HTMLImageElement) {
    ctx.save();

    // Tremida sutil quando a máquina dá pane ou estoura
    const sx = this.shake > 0.2 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const sy = this.shake > 0.2 ? Math.round((Math.random() - 0.5) * this.shake * 0.7) : 0;
    ctx.translate(sx, sy);

    // Fundo ultra-realista da oficina + máquina
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bgImg, 0, 0, SCENE_W, SCENE_H);

    // Oscilação sutil de energia quando o fusível estoura
    if (this.lightDip > 0.01) {
      ctx.fillStyle = `rgba(6, 10, 20, ${(this.lightDip * 0.34).toFixed(3)})`;
      ctx.fillRect(-10, -10, SCENE_W + 20, SCENE_H + 20);
    }

    // Poças brilhantes de refrigerante azul vazando no concreto
    this.drawPuddle(ctx, 214, 318, this.puddleLeft);
    this.drawPuddle(ctx, 434, 318, this.puddleRight);

    // Engrenagens animadas sobrepostas no encaixe real da máquina
    this.drawAnimatedGear(ctx, 395, 166, 17, 11, this.gearAngle, '#b48a4e', '#e7c98a', '#3b2b18');
    this.drawAnimatedGear(ctx, 419, 208, 21, 13, -this.gearAngle * (11 / 13) + 0.14, '#8d9299', '#cbd2d9', '#25292e');

    // Ponteiro do manômetro da caldeira
    this.drawPressureGauge(ctx, 191, 156);

    // Tela CRT central com ondas OK ou glitch ERR!
    this.drawCrtScreen(ctx);

    // Luz do fusível aberto & flash de alerta no topo da máquina
    this.drawFuseBoxOverlay(ctx);

    // Raios elétricos
    for (const arc of this.arcs) {
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // Partículas atrás dos mecânicos (fumaça/vapor)
    this.drawParticlesByKind(ctx, ['smoke', 'steam']);

    // Mecânicos (Beto & Léo)
    for (const m of this.mechanics) {
      this.drawMechanic(ctx, m);
    }

    // Partículas da frente (faíscas, parafusos, água, brasas)
    this.drawParticlesByKind(ctx, ['spark', 'water', 'bolt', 'ember']);

    // Barrinhas discretas de progresso sobre a peça sendo consertada
    for (const m of this.mechanics) {
      if (m.state === 'fix' && m.targetZone) {
        const st = this.zones.get(m.targetZone);
        const def = ZONE_MAP.get(m.targetZone);
        if (st && def) {
          this.drawMiniFixBar(ctx, def.fx, def.fy - (def.id === 'escapamento' ? 24 : 32), st.progress);
        }
      }
    }

    // Emotes cômicos (!, ?, ✓, suor, raio)
    for (const m of this.mechanics) {
      if (m.emote !== 'none') {
        this.drawEmote(ctx, m.x, m.y - 76 + m.crouch * 16 + m.jumpOffset, m.emote);
      }
    }

    // Halos quentes das lâmpadas pendentes + poeira dourada no ar
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lampFlicker = 0.08 + Math.sin(this.t * 3.1) * 0.012 - this.lightDip * 0.06;
    this.drawGlow(ctx, 146, 59, 64, '255, 195, 100', Math.max(0.01, lampFlicker));
    this.drawGlow(ctx, 499, 59, 64, '255, 195, 100', Math.max(0.01, lampFlicker));

    // Luz extra vermelha/laranja/azul conforme defeitos ativos
    if (this.zones.get('fusivel')?.broken) {
      const fPulse = 0.14 + Math.sin(this.t * 28) * 0.06;
      this.drawGlow(ctx, 326, 252, 74, '125, 211, 252', Math.max(0.05, fPulse));
    }
    if (this.zones.get('escapamento')?.broken) {
      this.drawGlow(ctx, 435, 88, 56, '255, 125, 45', 0.18 + Math.sin(this.t * 14) * 0.05);
    }
    if (this.zones.get('monitor')?.broken) {
      this.drawGlow(ctx, 316, 145, 72, '248, 113, 113', 0.16 + Math.sin(this.t * 16) * 0.06);
    }
    ctx.restore();

    // Poeirinha industrial flutuando na luz
    for (const d of this.dust) {
      const dx = d.x + Math.sin(this.t * 0.55 + d.phase) * 8;
      const dy = ((d.y - this.t * d.spd) % 210 + 210) % 210 + 72;
      const a = 0.14 + Math.sin(this.t * 1.6 + d.phase) * 0.1;
      if (a > 0.08) {
        ctx.fillStyle = `rgba(255, 232, 178, ${a.toFixed(2)})`;
        ctx.fillRect(Math.round(dx), Math.round(dy), d.size, d.size);
      }
    }

    // Vinheta sutil para integrar perfeitamente no tema escuro e no claro
    const vig = ctx.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_W * 0.34, SCENE_W / 2, SCENE_H / 2, SCENE_W * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,9,15,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);

    ctx.restore();
  }

  private drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
    g.addColorStop(0.5, `rgba(${rgb}, ${alpha * 0.35})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  private drawPuddle(ctx: CanvasRenderingContext2D, x: number, y: number, amount: number) {
    if (amount <= 0.02) return;
    const rx = Math.round(14 + amount * 34);
    const ry = Math.round(3 + amount * 5);
    ctx.save();
    ctx.fillStyle = `rgba(14, 165, 233, ${(0.38 * amount).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(186, 230, 253, ${(0.45 * amount).toFixed(2)})`;
    ctx.fillRect(x - Math.round(rx * 0.45), y - 1, Math.round(rx * 0.5), 1);
    ctx.restore();
  }

  private drawAnimatedGear(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    teeth: number,
    angle: number,
    mid: string,
    hi: string,
    dark: string
  ) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.rotate(angle);

    // Dentes da engrenagem
    ctx.fillStyle = dark;
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-3, -r - 4, 6, 7);
      ctx.fillStyle = i % 2 === 0 ? mid : hi;
      ctx.fillRect(-2, -r - 3, 4, 5);
      ctx.fillStyle = dark;
      ctx.restore();
    }

    // Corpo circular
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.arc(0, 0, r - 2, 0, Math.PI * 2);
    ctx.fill();

    // Brilho metálico girando
    ctx.strokeStyle = hi;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 5, -0.8, 0.7);
    ctx.stroke();

    // Raios internos e furo do eixo
    ctx.fillStyle = dark;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (r * 0.48), Math.sin(a) * (r * 0.48), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#1b1815';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hi;
    ctx.fillRect(-1, -1, 2, 2);

    ctx.restore();
  }

  private drawPressureGauge(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    const st = this.zones.get('caldeira')!;
    ctx.save();

    if (st.broken) {
      // Halo vermelho pulsante no manômetro
      const pulse = 0.25 + Math.sin(this.t * 16) * 0.15;
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    const angle = st.broken
      ? Math.PI * 0.15 + Math.sin(this.t * 42) * 0.32
      : -Math.PI * 0.55 + Math.sin(this.t * 2.2) * 0.18;

    ctx.strokeStyle = st.broken ? '#dc2626' : '#1b1815';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * 7, cy + Math.sin(angle) * 7);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
    ctx.restore();
  }

  private drawCrtScreen(ctx: CanvasRenderingContext2D) {
    const st = this.zones.get('monitor')!;
    const sx = 278;
    const sy = 116;
    const sw = 77;
    const sh = 59;

    ctx.save();
    // LED do monitor abaixo à direita
    const ledColor = st.broken
      ? Math.floor(this.t * 10) % 2 === 0
        ? '#ef4444'
        : '#7f1d1d'
      : st.okFlash > 0
      ? '#4ade80'
      : '#22c55e';
    ctx.fillStyle = ledColor;
    ctx.fillRect(348, 185, 9, 4);

    // Fundo da tela CRT com brilho sutil
    if (st.broken) {
      ctx.fillStyle = '#2a0b0e';
      ctx.fillRect(sx, sy, sw, sh);

      // Faixas de glitch vermelho/ciano
      for (let i = 0; i < 6; i++) {
        const gy = sy + Math.floor(((this.t * 95 + i * 17 + this.crtErrorSeed) % sh));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(239,68,68,0.45)' : 'rgba(56,189,248,0.28)';
        ctx.fillRect(sx, gy, sw, 2 + (i % 3));
      }

      // Ícone de triângulo de alerta + ERR piscando
      if (Math.sin(this.t * 14) > -0.35) {
        ctx.fillStyle = '#f87171';
        ctx.fillRect(sx + 36, sy + 10, 5, 16);
        ctx.fillRect(sx + 36, sy + 30, 5, 5);
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fecaca';
        ctx.fillText('ERR!', sx + sw / 2, sy + 50);
      }

      // Rachadura diagonal de vidro
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy + 8);
      ctx.lineTo(sx + 24, sy + 20);
      ctx.lineTo(sx + 20, sy + 32);
      ctx.stroke();
    } else if (st.okFlash > 0) {
      ctx.fillStyle = '#0a2b1c';
      ctx.fillRect(sx, sy, sw, sh);
      // Checkmark verde gigante!
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx + 24, sy + 30);
      ctx.lineTo(sx + 35, sy + 41);
      ctx.lineTo(sx + 54, sy + 19);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#0e2420';
      ctx.fillRect(sx, sy, sw, sh);
      // Onda verde calma funcionando normal
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x < sw - 8; x += 2) {
        const y = sy + sh / 2 + Math.sin(x * 0.16 + this.t * 4.5) * (5 + Math.sin(this.t * 1.4) * 3);
        if (x === 0) ctx.moveTo(sx + 4 + x, y);
        else ctx.lineTo(sx + 4 + x, y);
      }
      ctx.stroke();
    }

    // Scanlines CRT finíssimas
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = sy; y < sy + sh; y += 3) {
      ctx.fillRect(sx, y, sw, 1);
    }
    ctx.restore();
  }

  private drawFuseBoxOverlay(ctx: CanvasRenderingContext2D) {
    const st = this.zones.get('fusivel')!;
    if (!st.broken) return;
    if (Math.sin(this.t * 28) > 0.15) {
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.fillRect(327, 232, 13, 38);
      ctx.restore();
    }
  }

  private drawMiniFixBar(ctx: CanvasRenderingContext2D, x: number, y: number, progress: number) {
    const w = 34;
    const h = 5;
    const bx = Math.round(x - w / 2);
    const by = Math.round(Math.max(12, y));
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    ctx.fillStyle = '#334155';
    ctx.fillRect(bx, by, w, h);
    ctx.fillStyle = progress > 0.72 ? '#4ade80' : '#fbbf24';
    ctx.fillRect(bx, by, Math.round(w * Math.min(1, progress)), h);
  }

  private drawEmote(ctx: CanvasRenderingContext2D, x: number, y: number, emote: EmoteType) {
    ctx.save();
    const bob = Math.round(Math.sin(this.t * 10) * 2);
    const bx = Math.round(x);
    const by = Math.round(y + bob);

    // Balãozinho compacto em pixel art
    ctx.fillStyle = '#1b1815';
    ctx.fillRect(bx - 9, by - 16, 18, 16);
    ctx.fillRect(bx - 2, by, 4, 3);
    ctx.fillStyle = emote === 'ok' ? '#dcfce7' : emote === 'zap' ? '#fef9c3' : '#f8fafc';
    ctx.fillRect(bx - 7, by - 14, 14, 12);

    if (emote === 'shock') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx - 1, by - 13, 3, 6);
      ctx.fillRect(bx - 1, by - 5, 3, 2);
    } else if (emote === 'ok') {
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 8);
      ctx.lineTo(bx - 1, by - 5);
      ctx.lineTo(bx + 5, by - 11);
      ctx.stroke();
    } else if (emote === 'sweat') {
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(bx - 1, by - 12, 2, 4);
      ctx.fillRect(bx - 2, by - 9, 4, 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(bx - 1, by - 9, 1, 2);
    } else if (emote === 'zap') {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(bx, by - 13, 3, 4);
      ctx.fillRect(bx - 2, by - 9, 5, 2);
      ctx.fillRect(bx - 2, by - 7, 3, 4);
    } else if (emote === 'anger') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(bx - 4, by - 11, 8, 2);
      ctx.fillRect(bx - 1, by - 13, 2, 7);
    }
    ctx.restore();
  }

  private drawParticlesByKind(ctx: CanvasRenderingContext2D, kinds: Particle['kind'][]) {
    for (const p of this.particles) {
      if (!kinds.includes(p.kind)) continue;
      const ratio = 1 - p.life / p.maxLife;
      ctx.save();
      if (p.kind === 'smoke' || p.kind === 'steam') {
        ctx.globalAlpha = Math.max(0, ratio * (p.kind === 'steam' ? 0.55 : 0.62));
        ctx.fillStyle = p.color;
        const s = Math.round(p.size);
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, Math.round(s * 0.85));
      } else if (p.kind === 'bolt') {
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = '#1b1815';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-2, -2, 4, 4);
        ctx.fillStyle = '#475569';
        ctx.fillRect(-1, -1, 2, 2);
      } else {
        ctx.globalAlpha = Math.max(0, ratio);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.restore();
    }
  }

  private drawMechanic(ctx: CanvasRenderingContext2D, m: Mechanic) {
    const isBeto = m.name === 'beto';
    const isRunning = m.state === 'run';
    const isFixing = m.state === 'fix';
    const isZapped = m.state === 'zapped';
    const isCelebrating = m.state === 'celebrate';
    const crouchPx = Math.round(m.crouch * 14);
    const breath = Math.round(Math.sin(this.t * 3.4 + m.id * 2) * 1);

    const walkCycle = isRunning ? Math.sin(this.t * 15) : 0;
    const legSwing = Math.round(walkCycle * 6);
    const armSwing = isFixing
      ? Math.sin(m.workPhase) * 9
      : isRunning
      ? -walkCycle * 6
      : isCelebrating
      ? -12
      : 0;

    // Paleta harmonizada com as cores da oficina realista (quentes + sombras frias)
    const outline = '#1b1815';
    const skin = isBeto ? '#d9a47e' : '#ecc19f';
    const skinShade = isBeto ? '#b67d57' : '#cc9974';
    const shirt = isBeto ? '#dcd5c6' : '#c6cfbe';
    const suitMain = isBeto ? '#2d5885' : '#6c7c4f';
    const suitDark = isBeto ? '#1d3b5c' : '#4a5736';
    const suitHi = isBeto ? '#4b7cb0' : '#8ea16d';
    const boot = '#4a301e';
    const bootDark = '#2d1c11';
    const hatColor = isBeto ? '#b83227' : '#e0aa2b';
    const hatShade = isBeto ? '#802019' : '#ad7d16';

    ctx.save();

    // Sombra de contato realista no concreto
    const shadowW = 16 + Math.round(m.crouch * 4);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.42)';
    ctx.beginPath();
    ctx.ellipse(Math.round(m.x), GROUND_Y + 2, shadowW, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flash elétrico cômico de choque!
    const zapFlash = isZapped && Math.floor(this.t * 28) % 2 === 0;
    const jitterX = isZapped ? Math.round((Math.random() - 0.5) * 4) : 0;

    ctx.translate(Math.round(m.x + jitterX), Math.round(m.y + m.jumpOffset));
    ctx.scale(m.facing, 1);

    // ===== PERNAS E BOTAS =====
    const legH = 22 - Math.round(crouchPx * 0.55);
    // Perna traseira
    ctx.fillStyle = outline;
    ctx.fillRect(-7 - legSwing, -legH - 2, 9, legH + 2);
    ctx.fillStyle = suitDark;
    ctx.fillRect(-6 - legSwing, -legH - 1, 7, legH - 4);
    ctx.fillStyle = bootDark;
    ctx.fillRect(-6 - legSwing, -6, 10, 6);
    ctx.fillStyle = outline;
    ctx.fillRect(-6 - legSwing, -1, 11, 1);

    // Perna dianteira
    ctx.fillStyle = outline;
    ctx.fillRect(-1 + legSwing, -legH - 2, 10, legH + 2);
    ctx.fillStyle = suitMain;
    ctx.fillRect(0 + legSwing, -legH - 1, 8, legH - 4);
    ctx.fillStyle = suitHi;
    ctx.fillRect(1 + legSwing, -legH - 1, 2, legH - 6);
    ctx.fillStyle = boot;
    ctx.fillRect(0 + legSwing, -6, 11, 6);
    ctx.fillStyle = '#6c4931';
    ctx.fillRect(1 + legSwing, -5, 5, 2);

    // ===== TRONCO E MACACÃO =====
    const torsoY = -44 + crouchPx + breath;
    ctx.fillStyle = outline;
    ctx.fillRect(-10, torsoY - 1, 21, 26);
    // Camisa por baixo
    ctx.fillStyle = shirt;
    ctx.fillRect(-9, torsoY, 19, 10);
    // Macacão/jardineira
    ctx.fillStyle = suitMain;
    ctx.fillRect(-9, torsoY + 6, 19, 18);
    ctx.fillStyle = suitHi;
    ctx.fillRect(-7, torsoY + 6, 4, 16);
    // Alças e botões metálicos
    ctx.fillStyle = suitMain;
    ctx.fillRect(-6, torsoY, 4, 8);
    ctx.fillRect(3, torsoY, 4, 8);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-5, torsoY + 7, 2, 2);
    ctx.fillRect(4, torsoY + 7, 2, 2);
    // Cinto de ferramentas
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(-9, torsoY + 19, 19, 4);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(1, torsoY + 19, 4, 4);

    // ===== CABEÇA, ROSTO E CHAPÉU/CAPACETE =====
    const headY = torsoY - 19;
    ctx.fillStyle = outline;
    ctx.fillRect(-8, headY - 1, 17, 19);
    ctx.fillStyle = skin;
    ctx.fillRect(-7, headY, 15, 17);
    ctx.fillStyle = skinShade;
    ctx.fillRect(-7, headY + 12, 15, 5);
    ctx.fillRect(-7, headY, 3, 17);

    // Cabelo lateral / nuca
    ctx.fillStyle = isBeto ? '#3b2517' : '#57412b';
    ctx.fillRect(-7, headY, 4, 10);

    // Nariz e orelha
    ctx.fillStyle = skinShade;
    ctx.fillRect(8, headY + 6, 2, 4);
    ctx.fillStyle = skin;
    ctx.fillRect(7, headY + 6, 2, 3);

    // Bigodão do Beto ou óculos do Léo
    if (isBeto) {
      ctx.fillStyle = '#3b2517';
      ctx.fillRect(1, headY + 11, 8, 3);
      ctx.fillRect(2, headY + 10, 6, 2);
    } else {
      // Óculos de grau com brilho leve
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, headY + 5, 9, 5);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(1, headY + 6, 3, 3);
      ctx.fillRect(5, headY + 6, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, headY + 6, 1, 1);
      ctx.fillRect(5, headY + 6, 1, 1);
    }

    // Olho piscando
    if (isBeto) {
      if (m.blinkTimer <= 0) {
        ctx.fillStyle = outline;
        ctx.fillRect(3, headY + 7, 3, 1);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(3, headY + 5, 3, 4);
        ctx.fillStyle = outline;
        ctx.fillRect(4, headY + 6, 2, 3);
      }
    }

    // Chapéu / Capacete com pulinho cômico ao levar susto
    const hatY = headY - 5 - Math.round(m.hatBounce * 7);
    ctx.fillStyle = outline;
    if (isBeto) {
      // Boné vermelho de mecânico
      ctx.fillRect(-9, hatY, 19, 8);
      ctx.fillRect(4, hatY + 4, 11, 4);
      ctx.fillStyle = hatColor;
      ctx.fillRect(-8, hatY + 1, 17, 6);
      ctx.fillRect(4, hatY + 5, 10, 2);
      ctx.fillStyle = hatShade;
      ctx.fillRect(-8, hatY + 5, 17, 2);
      ctx.fillStyle = '#e8766c';
      ctx.fillRect(-5, hatY + 2, 9, 2);
    } else {
      // Capacete amarelo de engenheiro/técnico
      ctx.fillRect(-9, hatY - 2, 19, 9);
      ctx.fillRect(-10, hatY + 5, 22, 3);
      ctx.fillStyle = hatColor;
      ctx.fillRect(-8, hatY - 1, 17, 7);
      ctx.fillRect(-9, hatY + 6, 20, 2);
      ctx.fillStyle = hatShade;
      ctx.fillRect(-8, hatY + 4, 17, 2);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-4, hatY, 7, 2);
      ctx.fillRect(0, hatY - 2, 3, 7);
    }

    // ===== BRAÇO E FERRAMENTA ANIMADA =====
    const shoulderX = 3;
    const shoulderY = torsoY + 5;
    const handX = shoulderX + 12 + Math.round(isFixing ? 3 : 0);
    const handY = shoulderY + 4 + Math.round(armSwing);

    ctx.strokeStyle = outline;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    ctx.strokeStyle = shirt;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    // Mão
    ctx.fillStyle = outline;
    ctx.fillRect(handX - 3, handY - 3, 6, 6);
    ctx.fillStyle = skin;
    ctx.fillRect(handX - 2, handY - 2, 4, 4);

    // Desenho da ferramenta atual
    ctx.save();
    ctx.translate(handX + 2, handY);
    if (isFixing) {
      ctx.rotate(Math.sin(m.workPhase) * 0.55);
    }
    if (m.tool === 'wrench') {
      ctx.fillStyle = outline;
      ctx.fillRect(-1, -13, 5, 16);
      ctx.fillRect(-4, -17, 10, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, -12, 3, 14);
      ctx.fillRect(-3, -16, 8, 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, -16, 3, 2);
    } else if (m.tool === 'screwdriver') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2, -2, 7, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(5, -1, 10, 2);
    } else if (m.tool === 'hammer') {
      ctx.fillStyle = '#7c4a21';
      ctx.fillRect(0, -13, 3, 15);
      ctx.fillStyle = outline;
      ctx.fillRect(-4, -17, 12, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-3, -16, 10, 4);
    } else if (m.tool === 'oil') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2, -6, 9, 8);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(6, -11, 6, 3);
      ctx.fillRect(4, -8, 3, 3);
    } else if (m.tool === 'tape') {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(3, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(3, 0, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.tool === 'clipboard') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-1, -8, 10, 13);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, -6, 8, 9);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(2, -4, 4, 1);
      ctx.fillRect(2, -1, 5, 1);
    }
    ctx.restore();

    // Silhueta clara de choque elétrico estilo cartoon
    if (zapFlash) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(254, 249, 195, 0.88)';
      ctx.fillRect(-30, -90, 65, 95);
    }

    ctx.restore();
  }
}
