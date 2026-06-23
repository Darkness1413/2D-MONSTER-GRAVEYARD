/**
 * EnemyProjectile 敌方投射物
 * BOSS 远程攻击使用
 */
class EnemyProjectile {
    constructor(scene, x, y, angle, config) {
        this.scene = scene;
        this.alive = true;

        this.speed = config.speed || 200;
        this.damage = config.damage || 15;
        this.maxDistance = config.maxDistance || 350;

        this.startX = x;
        this.startY = y;

        // 创建精灵
        this.sprite = scene.physics.add.sprite(x, y, 'enemy_projectile');
        this.sprite.setCircle(7);
        this.sprite.setDepth(12);
        this.sprite.setVelocity(
            Math.cos(angle) * this.speed,
            Math.sin(angle) * this.speed
        );

        // 光晕
        this.glow = scene.add.graphics();
        this.glow.setDepth(11);
    }

    update(time, delta) {
        if (!this.alive) return;

        const traveled = Phaser.Math.Distance.Between(
            this.startX, this.startY,
            this.sprite.x, this.sprite.y
        );
        if (traveled >= this.maxDistance) {
            this.destroy();
            return;
        }

        // 红色光晕
        this.glow.clear();
        this.glow.fillStyle(0xff0040, 0.2);
        this.glow.fillCircle(this.sprite.x, this.sprite.y, 14);
    }

    destroy() {
        if (!this.alive) return;
        this.alive = false;

        // 消失粒子
        const particles = this.scene.add.graphics();
        particles.setDepth(15);
        for (let i = 0; i < 4; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Phaser.Math.Between(5, 15);
            particles.fillStyle(0xff0040, 0.5);
            particles.fillCircle(
                this.sprite.x + Math.cos(angle) * dist,
                this.sprite.y + Math.sin(angle) * dist,
                Phaser.Math.Between(2, 3)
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
    }
}
