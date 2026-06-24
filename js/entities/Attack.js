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
        this.slashAngle += delta * 0.003;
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
            for (const m of monsters) {
                const dist = Phaser.Math.Distance.Between(x, y, m.sprite.x, m.sprite.y);
                if (dist < 18) {
                    // 冷却检查（同一飞镖对同一怪200ms内不重复伤害）
                    const key = `${i}_${m.sprite.x}_${m.sprite.y}`;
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


// 注册所有攻击类型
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
