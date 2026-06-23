/**
 * Projectile 投射物
 * 用于远程攻击（能量球等）
 */
class Projectile {
    constructor(scene, config) {
        this.scene = scene;
        this.alive = true;

        this.speed = config.speed || 400;
        this.damage = config.damage || 20;
        this.maxDistance = config.maxDistance || 400;
        this.pierce = config.pierce || 0;       // 穿透次数
        this.hitMonsters = new Set();            // 已命中的怪物（防重复）

        this.distanceTraveled = 0;
        this.startX = config.x;
        this.startY = config.y;

        // 移动方向
        this.velocityX = Math.cos(config.angle) * this.speed;
        this.velocityY = Math.sin(config.angle) * this.speed;

        // 创建精灵
        this.sprite = scene.physics.add.sprite(config.x, config.y, 'projectile');
        this.sprite.setCircle(config.radius || 6);
        this.sprite.setDepth(12);
        this.sprite.setVelocity(this.velocityX, this.velocityY);
        this.sprite.owner = this;

        // 光晕效果
        this.glow = scene.add.graphics();
        this.glow.setDepth(11);

        // 轨迹粒子
        this.trail = scene.add.graphics();
        this.trail.setDepth(10);
        this.trailPoints = [];
    }

    update(time, delta) {
        if (!this.alive) return;

        // 计算已飞距离
        this.distanceTraveled = Phaser.Math.Distance.Between(
            this.startX, this.startY,
            this.sprite.x, this.sprite.y
        );

        // 超过最大距离则销毁
        if (this.distanceTraveled >= this.maxDistance) {
            this.destroy();
            return;
        }

        // 更新光晕
        this.glow.clear();
        this.glow.fillStyle(0x4fc3f7, 0.15);
        this.glow.fillCircle(this.sprite.x, this.sprite.y, 18);

        // 更新轨迹
        this.trailPoints.push({ x: this.sprite.x, y: this.sprite.y, alpha: 1 });
        if (this.trailPoints.length > 8) {
            this.trailPoints.shift();
        }

        this.trail.clear();
        for (let i = 0; i < this.trailPoints.length; i++) {
            const p = this.trailPoints[i];
            p.alpha -= 0.12;
            if (p.alpha > 0) {
                this.trail.fillStyle(0x4fc3f7, p.alpha * 0.5);
                this.trail.fillCircle(p.x, p.y, 4 * p.alpha);
            }
        }
    }

    /**
     * 命中怪物
     */
    onHitMonster(monster) {
        if (!this.alive) return;
        if (this.hitMonsters.has(monster)) return;

        this.hitMonsters.add(monster);
        monster.takeDamage(this.damage);

        if (this.pierce > 0) {
            this.pierce--;
        } else {
            this.destroy();
        }
    }

    destroy() {
        if (!this.alive) return;
        this.alive = false;

        // 消失特效
        const particles = this.scene.add.graphics();
        particles.setDepth(15);
        for (let i = 0; i < 6; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Phaser.Math.Between(5, 20);
            particles.fillStyle(0x4fc3f7, 0.6);
            particles.fillCircle(
                this.sprite.x + Math.cos(angle) * dist,
                this.sprite.y + Math.sin(angle) * dist,
                Phaser.Math.Between(2, 4)
            );
        }
        this.scene.tweens.add({
            targets: particles,
            alpha: 0,
            duration: 200,
            onComplete: () => particles.destroy(),
        });

        this.sprite.destroy();
        this.glow.destroy();
        this.trail.destroy();
    }
}
