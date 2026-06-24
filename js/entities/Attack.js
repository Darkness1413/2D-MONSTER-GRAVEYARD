/**
 * Attack 攻击系统
 * 管理多种攻击类型：远程能量球、近战劈砍、环绕飞镖
 */

// 攻击注册表（供升级系统查询）
const ATTACK_REGISTRY = {};

// ─── 攻击基类 ───────────────────────────────────
class Attack {
    constructor(player, config) {
        this.player = player;
        this.scene = player.scene;
        this.id = config.id;
        this.name = config.name;
        this.icon = config.icon;
        this.level = 1;
        this.maxLevel = config.maxLevel || 10;

        this.damage = config.damage;
        this.cooldown = config.cooldown;
        this.range = config.range || 999;
        this.lastFireTime = 0;

        this.levelBonuses = config.levelBonuses || {};
    }

    canFire(time) {
        return time - this.lastFireTime >= this.getEffectiveCooldown();
    }

    getEffectiveCooldown() {
        const levelReduction = (this.levelBonuses.cooldownReduction || 0) * (this.level - 1);
        const base = this.cooldown - levelReduction;
        // 攻速加成：减少冷却百分比，最多减少60%
        const speedMultiplier = 1 - Math.min(0.6, this.player.attackSpeedBonus / 100);
        return Math.max(100, Math.round(base * speedMultiplier));
    }

    getEffectiveDamage() {
        const bonus = (this.levelBonuses.damagePerLevel || 0) * (this.level - 1);
        return this.damage + bonus;
    }

    levelUp() {
        if (this.level < this.maxLevel) {
            this.level++;
            return true;
        }
        return false;
    }

    update(time, delta) {
        // 子类实现
    }

    fire(time) {
        // 子类实现
    }
}


// ─── 远程能量球 ───────────────────────────────────
class EnergyBallAttack extends Attack {
    constructor(player) {
        super(player, {
            id: 'energy_ball',
            name: '能量球',
            icon: '🔮',
            damage: 25,
            cooldown: 800,
            range: 350,
            maxLevel: 10,
            levelBonuses: {
                damagePerLevel: 5,
                cooldownReduction: 40,
            },
        });
    }

    update(time, delta) {
        if (this.canFire(time)) {
            this.fire(time);
        }
    }

    fire(time) {
        const monsters = this.scene.monsterManager.getAliveMonsters();
        if (monsters.length === 0) return;

        // 找最近的怪物
        let closest = null;
        let closestDist = Infinity;
        for (const m of monsters) {
            const dist = Phaser.Math.Distance.Between(
                this.player.sprite.x, this.player.sprite.y,
                m.sprite.x, m.sprite.y
            );
            if (dist < closestDist && dist <= this.range) {
                closestDist = dist;
                closest = m;
            }
        }

        if (!closest) return;

        this.lastFireTime = time;

        // 发射方向
        const angle = Phaser.Math.Angle.Between(
            this.player.sprite.x, this.player.sprite.y,
            closest.sprite.x, closest.sprite.y
        );

        // 创建投射物
        const proj = new Projectile(this.scene, {
            x: this.player.sprite.x,
            y: this.player.sprite.y,
            angle: angle,
            speed: 400,
            damage: this.getEffectiveDamage(),
            radius: 8,
            color: 0x4fc3f7,
            maxDistance: this.range,
            pierce: Math.floor(this.level / 4), // 每4级穿透+1
        });

        this.scene.projectiles.push(proj);

        // 发射音效视觉反馈
        this.scene.tweens.add({
            targets: this.player.sprite,
            scaleX: 1.1,
            scaleY: 1.1,
            duration: 60,
            yoyo: true,
        });
    }
}


// ─── 近战劈砍 ────────────────────────────────────
class MeleeSlash extends Attack {
    constructor(player) {
        super(player, {
            id: 'melee_slash',
            name: '旋风斩',
            icon: '⚔️',
            damage: 40,
            cooldown: 1000,
            range: 80,
            maxLevel: 10,
            levelBonuses: {
                damagePerLevel: 10,
                cooldownReduction: 50,
            },
        });
        this.slashAngle = 0;
    }

    update(time, delta) {
        this.slashAngle = (this.slashAngle + delta * 0.003) % (Math.PI * 2);
        if (this.canFire(time)) {
            this.fire(time);
        }
    }

    fire(time) {
        const monsters = this.scene.monsterManager.getAliveMonsters();
        if (monsters.length === 0) return;

        // 检查范围内是否有怪物
        const inRange = monsters.filter(m =>
            Phaser.Math.Distance.Between(
                this.player.sprite.x, this.player.sprite.y,
                m.sprite.x, m.sprite.y
            ) <= this.range
        );

        if (inRange.length === 0) return;

        this.lastFireTime = time;

        // 伤害所有范围内怪物
        for (const m of inRange) {
            m.takeDamage(this.getEffectiveDamage());
        }

        // 视觉特效：扇形挥砍
        const slashGfx = this.scene.add.graphics();
        slashGfx.setDepth(15);

        const radius = this.range;
        const px = this.player.sprite.x;
        const py = this.player.sprite.y;
        const sweepAngle = Math.PI * (0.8 + this.level * 0.05); // 扇形角度随等级增大

        // 绘制扇形
        slashGfx.fillStyle(0xffffff, 0.3);
        slashGfx.beginPath();
        slashGfx.moveTo(px, py);
        slashGfx.arc(px, py, radius, this.slashAngle, this.slashAngle + sweepAngle, false);
        slashGfx.closePath();
        slashGfx.fill();

        // 边缘描边
        slashGfx.lineStyle(3, 0xffffff, 0.7);
        slashGfx.beginPath();
        slashGfx.arc(px, py, radius, this.slashAngle, this.slashAngle + sweepAngle, false);
        slashGfx.strokePath();

        // 动画消失
        this.scene.tweens.add({
            targets: slashGfx,
            alpha: 0,
            duration: 300,
            onComplete: () => slashGfx.destroy(),
        });

        // 角色旋转特效
        this.scene.tweens.add({
            targets: this.player.sprite,
            angle: this.player.sprite.angle + 360,
            duration: 400,
        });
    }
}


// ─── 环绕飞镖 ────────────────────────────────────
class OrbitingDarts extends Attack {
    constructor(player) {
        super(player, {
            id: 'orbiting_darts',
            name: '环绕飞镖',
            icon: '🌀',
            damage: 15,
            cooldown: 0, // 持续存在，无需冷却
            range: 100,
            maxLevel: 10,
            levelBonuses: {
                damagePerLevel: 4,
            },
        });

        this.darts = [];
        this.orbitRadius = 80;
        this.orbitSpeed = 2.5; // 弧度/秒
        this.dartHitCooldowns = new Map(); // 防止同一飞镖重复伤害
        this.createDarts();
    }

    createDarts() {
        // 清理旧飞镖
        for (const d of this.darts) {
            if (d.sprite) d.sprite.destroy();
        }
        this.darts = [];

        const count = this.getDartCount();
        for (let i = 0; i < count; i++) {
            const sprite = this.scene.add.graphics();
            sprite.setDepth(12);
            this.darts.push({
                sprite: sprite,
                angleOffset: (Math.PI * 2 / count) * i,
            });
        }
    }

    getDartCount() {
        // 1级3个，每2级+1，最多8个
        return Math.min(8, 3 + Math.floor((this.level - 1) / 2));
    }

    levelUp() {
        const result = super.levelUp();
        if (result) {
            this.createDarts(); // 重建飞镖
            this.orbitSpeed += 0.15;
            this.orbitRadius = Math.min(130, this.orbitRadius + 3);
        }
        return result;
    }

    update(time, delta) {
        const count = this.darts.length;
        if (count === 0) return;

        const px = this.player.sprite.x;
        const py = this.player.sprite.y;

        for (let i = 0; i < count; i++) {
            const dart = this.darts[i];
            const angle = time * 0.001 * this.orbitSpeed + dart.angleOffset;
            const x = px + Math.cos(angle) * this.orbitRadius;
            const y = py + Math.sin(angle) * this.orbitRadius;

            // 绘制飞镖
            dart.sprite.clear();
            dart.sprite.fillStyle(0x00e5ff, 0.9);
            dart.sprite.fillCircle(x, y, 6);

            // 光晕
            dart.sprite.fillStyle(0x00e5ff, 0.2);
            dart.sprite.fillCircle(x, y, 12);

            // 碰撞检测
            const monsters = this.scene.monsterManager.getAliveMonsters();
            for (let mi = 0; mi < monsters.length; mi++) {
                const m = monsters[mi];
                const dist = Phaser.Math.Distance.Between(x, y, m.sprite.x, m.sprite.y);
                if (dist < 18) {
                    // 冷却检查（同一飞镖对同一怪200ms内不重复伤害）
                    const key = `${i}_${mi}`;
                    const lastHit = this.dartHitCooldowns.get(key) || 0;
                    if (time - lastHit > 200) {
                        this.dartHitCooldowns.set(key, time);
                        m.takeDamage(this.getEffectiveDamage());
                    }
                }
            }
        }

        // 清理过期的冷却记录
        if (this.dartHitCooldowns.size > 200) {
            for (const [key, t] of this.dartHitCooldowns) {
                if (time - t > 1000) this.dartHitCooldowns.delete(key);
            }
        }
    }

    destroy() {
        for (const d of this.darts) {
            if (d.sprite) d.sprite.destroy();
        }
        this.darts = [];
    }
}


// ─── 连锁闪电 ────────────────────────────────────
class ChainLightning extends Attack {
    constructor(player) {
        super(player, {
            id: 'chain_lightning',
            name: '连锁闪电',
            icon: '⛓️',
            damage: 20,
            cooldown: 1200,
            range: 250,
            maxLevel: 10,
            levelBonuses: {
                damagePerLevel: 5,
                cooldownReduction: 50,
            },
        });
    }

    getChainCount() {
        return Math.min(5, 2 + Math.floor((this.level - 1) / 2));
    }

    update(time, delta) {
        if (this.canFire(time)) this.fire(time);
    }

    fire(time) {
        const monsters = this.scene.monsterManager.getAliveMonsters();
        if (monsters.length === 0) return;

        let closest = null;
        let closestDist = Infinity;
        for (const m of monsters) {
            const dist = Phaser.Math.Distance.Between(
                this.player.sprite.x, this.player.sprite.y,
                m.sprite.x, m.sprite.y
            );
            if (dist < closestDist && dist <= this.range) {
                closestDist = dist;
                closest = m;
            }
        }
        if (!closest) return;

        this.lastFireTime = time;

        // 弹跳逻辑
        const hit = new Set();
        let current = closest;
        const chainCount = this.getChainCount();
        let prevX = this.player.sprite.x;
        let prevY = this.player.sprite.y;

        for (let i = 0; i < chainCount && current; i++) {
            hit.add(current);
            const dmg = Math.round(this.getEffectiveDamage() * (1 - i * 0.15));
            current.takeDamage(dmg);

            // 画闪电线
            this.drawLightning(prevX, prevY, current.sprite.x, current.sprite.y);
            prevX = current.sprite.x;
            prevY = current.sprite.y;

            // 找下一个目标
            let next = null;
            let nextDist = Infinity;
            for (const m of monsters) {
                if (hit.has(m) || !m.alive) continue;
                const dist = Phaser.Math.Distance.Between(
                    current.sprite.x, current.sprite.y,
                    m.sprite.x, m.sprite.y
                );
                if (dist < 150 && dist < nextDist) {
                    nextDist = dist;
                    next = m;
                }
            }
            current = next;
        }
    }

    drawLightning(x1, y1, x2, y2) {
        const gfx = this.scene.add.graphics();
        gfx.setDepth(15);
        gfx.lineStyle(2, 0x00e5ff, 0.8);

        // 锯齿形闪电
        const segments = 5;
        let px = x1, py = y1;
        gfx.beginPath();
        gfx.moveTo(px, py);
        for (let i = 1; i <= segments; i++) {
            const t = i / segments;
            const nx = x1 + (x2 - x1) * t + (i < segments ? Phaser.Math.Between(-12, 12) : 0);
            const ny = y1 + (y2 - y1) * t + (i < segments ? Phaser.Math.Between(-12, 12) : 0);
            gfx.lineTo(nx, ny);
            px = nx; py = ny;
        }
        gfx.strokePath();

        // 端点闪光
        gfx.fillStyle(0x00e5ff, 0.4);
        gfx.fillCircle(x2, y2, 10);

        this.scene.tweens.add({
            targets: gfx, alpha: 0, duration: 200,
            onComplete: () => gfx.destroy(),
        });
    }
}


// ─── 霜冻新星（冰面领域） ─────────────────────────
class FrostNova extends Attack {
    constructor(player) {
        super(player, {
            id: 'frost_nova',
            name: '霜冻新星',
            icon: '❄️',
            damage: 0,
            cooldown: 5000,
            range: 100,
            maxLevel: 10,
            levelBonuses: {},
        });
        this.iceFields = [];  // 活跃冰面列表
    }

    getRadius() {
        // 奇数级增大面积 +15
        return 100 + Math.floor(this.level / 2) * 15;
    }

    getEffectiveCooldown() {
        // 偶数级减少冷却 -300ms，最低3秒
        const base = 5000 - Math.floor((this.level - 1) / 2) * 300;
        const speedMultiplier = 1 - Math.min(0.6, this.player.attackSpeedBonus / 100);
        return Math.max(3000, Math.round(base * speedMultiplier));
    }

    levelUp() {
        if (this.level < this.maxLevel) {
            this.level++;
            return true;
        }
        return false;
    }

    update(time, delta) {
        // 更新所有冰面
        for (const field of this.iceFields) {
            if (!field.alive) continue;
            field.elapsed += delta;

            // 检测冰面上的怪物并减速
            const monsters = this.scene.monsterManager.getAliveMonsters();
            for (const m of monsters) {
                if (!m.alive) continue;
                const dist = Phaser.Math.Distance.Between(
                    field.x, field.y, m.sprite.x, m.sprite.y
                );
                if (dist <= field.radius) {
                    // 在冰面上：减速
                    if (!m._onIce) {
                        m._onIce = true;
                        const baseSpeed = GAME_CONFIG.monsters[m.type].speed;
                        m.speed = Math.max(20, baseSpeed * 0.5);
                    }
                } else if (m._onIce) {
                    // 离开冰面：恢复速度
                    m._onIce = false;
                    if (!m._frostTimer) {
                        m.speed = GAME_CONFIG.monsters[m.type].speed;
                    }
                }
            }

            // 冰面消失
            if (field.elapsed >= 8000) {
                field.alive = false;
                field.gfx.destroy();

                // 恢复冰面上怪物的速度
                const monsters = this.scene.monsterManager.getAliveMonsters();
                for (const m of monsters) {
                    if (m._onIce) {
                        m._onIce = false;
                        m.speed = GAME_CONFIG.monsters[m.type].speed;
                    }
                }
            }
        }

        // 清理已消失的冰面
        this.iceFields = this.iceFields.filter(f => f.alive);

        // 施放新冰面
        if (this.canFire(time)) this.fire(time);
    }

    fire(time) {
        this.lastFireTime = time;

        const px = this.player.sprite.x;
        const py = this.player.sprite.y;
        const radius = this.getRadius();

        // 创建冰面图形
        const gfx = this.scene.add.graphics();
        gfx.setDepth(3);

        // 冰面主体
        gfx.fillStyle(0x88ccff, 0.2);
        gfx.fillCircle(px, py, radius);

        // 边缘
        gfx.lineStyle(2, 0x88ccff, 0.5);
        gfx.strokeCircle(px, py, radius);

        // 冰晶装饰
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI * 2 / 6) * i;
            const d = radius * 0.6;
            gfx.fillStyle(0xffffff, 0.3);
            gfx.fillCircle(px + Math.cos(angle) * d, py + Math.sin(angle) * d, 3);
        }

        const field = {
            x: px, y: py,
            radius: radius,
            gfx: gfx,
            alive: true,
            elapsed: 0,
        };
        this.iceFields.push(field);

        // 生成特效
        this.scene.tweens.add({
            targets: gfx,
            alpha: { from: 0, to: 1 },
            duration: 300,
        });

        this.scene.tweens.add({
            targets: this.player.sprite,
            scaleX: 1.1, scaleY: 1.1,
            duration: 100, yoyo: true,
        });
    }

    destroy() {
        for (const field of this.iceFields) {
            if (field.gfx) field.gfx.destroy();
        }
        this.iceFields = [];
    }
}


// ─── 飞刀乱舞 ────────────────────────────────────
class ThrowingKnives extends Attack {
    constructor(player) {
        super(player, {
            id: 'throwing_knives',
            name: '飞刀乱舞',
            icon: '🗡️',
            damage: 15,
            cooldown: 1000,
            range: 280,
            maxLevel: 10,
            levelBonuses: {
                damagePerLevel: 3,
                cooldownReduction: 40,
            },
        });
    }

    getKnifeCount() {
        return Math.min(7, 3 + Math.floor((this.level - 1) / 2));
    }

    update(time, delta) {
        if (this.canFire(time)) this.fire(time);
    }

    fire(time) {
        const monsters = this.scene.monsterManager.getAliveMonsters();
        if (monsters.length === 0) return;

        // 找最近怪物确定方向
        let closest = null;
        let closestDist = Infinity;
        for (const m of monsters) {
            const dist = Phaser.Math.Distance.Between(
                this.player.sprite.x, this.player.sprite.y,
                m.sprite.x, m.sprite.y
            );
            if (dist < closestDist) { closestDist = dist; closest = m; }
        }
        if (!closest) return;

        this.lastFireTime = time;

        const baseAngle = Phaser.Math.Angle.Between(
            this.player.sprite.x, this.player.sprite.y,
            closest.sprite.x, closest.sprite.y
        );

        const count = this.getKnifeCount();
        const totalSpread = 0.4 + count * 0.08;

        for (let i = 0; i < count; i++) {
            const offset = count === 1 ? 0 : -totalSpread / 2 + (totalSpread / (count - 1)) * i;
            const proj = new Projectile(this.scene, {
                x: this.player.sprite.x,
                y: this.player.sprite.y,
                angle: baseAngle + offset,
                speed: 450,
                damage: this.getEffectiveDamage(),
                radius: 5,
                color: 0xffe082,
                maxDistance: this.range,
                pierce: 0,
            });
            this.scene.projectiles.push(proj);
        }

        this.scene.tweens.add({
            targets: this.player.sprite,
            scaleX: 1.05, scaleY: 1.05,
            duration: 50, yoyo: true,
        });
    }
}


// ─── 毁灭一击（宝箱专属，不可升级） ──────────────
class DevastatingStrike extends Attack {
    constructor(player) {
        super(player, {
            id: 'devastating_strike',
            name: '毁灭一击',
            icon: '💥',
            damage: 200,
            cooldown: 15000,
            range: 999,
            maxLevel: 5,
            levelBonuses: {
                damagePerLevel: 80,
                cooldownReduction: 1000,
            },
        });
    }

    update(time, delta) {
        if (this.canFire(time)) this.fire(time);
    }

    fire(time) {
        const monsters = this.scene.monsterManager.getAliveMonsters();
        if (monsters.length === 0) return;

        this.lastFireTime = time;

        const radius = 200 + this.level * 20;
        const px = this.player.sprite.x;
        const py = this.player.sprite.y;

        // 伤害范围内所有怪物
        for (const m of monsters) {
            const dist = Phaser.Math.Distance.Between(px, py, m.sprite.x, m.sprite.y);
            if (dist <= radius) {
                m.takeDamage(this.getEffectiveDamage());
            }
        }

        // 全屏闪光
        this.scene.cameras.main.flash(200, 255, 100, 0, true);

        // 毁灭波特效
        const wave = this.scene.add.graphics();
        wave.setDepth(20);
        wave.fillStyle(0xff4400, 0.3);
        wave.fillCircle(px, py, radius);
        wave.lineStyle(4, 0xff8800, 0.8);
        wave.strokeCircle(px, py, radius);

        // 内部火焰
        for (let i = 0; i < 12; i++) {
            const angle = (Math.PI * 2 / 12) * i;
            const dist = radius * 0.6;
            wave.fillStyle(0xff6600, 0.5);
            wave.fillCircle(px + Math.cos(angle) * dist, py + Math.sin(angle) * dist, 8);
        }

        this.scene.tweens.add({
            targets: wave, alpha: 0, scaleX: 1.5, scaleY: 1.5,
            duration: 600, onComplete: () => wave.destroy(),
        });

        // 角色特效
        this.scene.tweens.add({
            targets: this.player.sprite,
            scaleX: 1.5, scaleY: 1.5,
            duration: 200, yoyo: true,
        });
    }
}


// ─── 注册所有攻击类型 ─────────────────────────────
ATTACK_REGISTRY['energy_ball'] = {
    cls: EnergyBallAttack,
    name: '能量球',
    icon: '🔮',
    desc: '发射能量球攻击远处敌人',
    rarity: 'common',
};

ATTACK_REGISTRY['melee_slash'] = {
    cls: MeleeSlash,
    name: '旋风斩',
    icon: '⚔️',
    desc: '对周围敌人造成范围伤害',
    rarity: 'rare',
};

ATTACK_REGISTRY['orbiting_darts'] = {
    cls: OrbitingDarts,
    name: '环绕飞镖',
    icon: '🌀',
    desc: '环绕角色旋转的飞镖',
    rarity: 'rare',
};

ATTACK_REGISTRY['chain_lightning'] = {
    cls: ChainLightning,
    name: '连锁闪电',
    icon: '⛓️',
    desc: '闪电在敌人之间弹跳',
    rarity: 'common',
};

ATTACK_REGISTRY['frost_nova'] = {
    cls: FrostNova,
    name: '霜冻新星',
    icon: '❄️',
    desc: '每5秒在脚下生成冰面，怪物踩上会减速',
    rarity: 'rare',
};

ATTACK_REGISTRY['throwing_knives'] = {
    cls: ThrowingKnives,
    name: '飞刀乱舞',
    icon: '🗡️',
    desc: '向敌人发射多把飞刀',
    rarity: 'common',
};

ATTACK_REGISTRY['devastating_strike'] = {
    cls: DevastatingStrike,
    name: '毁灭一击',
    icon: '💥',
    desc: '对大范围敌人造成巨额伤害',
    rarity: 'chest_only',
};
