/**
 * Chest 宝箱
 * - 与精英怪相同血量
 * - 被摧毁后提供特殊奖励选择
 */
class Chest {
    constructor(scene, x, y) {
        this.scene = scene;
        this.alive = true;

        // 血量与精英怪一致
        const eliteCfg = GAME_CONFIG.monsters.elite;
        this.maxHp = eliteCfg.hp;
        this.hp = this.maxHp;

        // 创建精灵
        this.sprite = scene.physics.add.sprite(x, y, 'chest');
        this.sprite.setCircle(18);
        this.sprite.setCollideWorldBounds(true);
        this.sprite.setDepth(7);
        this.sprite.owner = this;

        // 光晕
        this.glow = scene.add.graphics();
        this.glow.setDepth(6);

        // 生命条
        this.hpBar = scene.add.graphics();
        this.hpBar.setDepth(9);

        // 浮动动画
        scene.tweens.add({
            targets: this.sprite,
            y: y - 5,
            duration: 1500,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
        });
    }

    update(time, delta) {
        if (!this.alive) return;

        // 绘制光晕
        this.glow.clear();
        this.glow.fillStyle(0xffd700, 0.1 + Math.sin(time * 0.003) * 0.05);
        this.glow.fillCircle(this.sprite.x, this.sprite.y, 28);

        // 生命条
        this.hpBar.clear();
        const barWidth = 36;
        const x = this.sprite.x - barWidth / 2;
        const y = this.sprite.y - 28;

        this.hpBar.fillStyle(0x333333, 0.8);
        this.hpBar.fillRect(x, y, barWidth, 5);

        const ratio = this.hp / this.maxHp;
        this.hpBar.fillStyle(0xffd700, 1);
        this.hpBar.fillRect(x, y, barWidth * ratio, 5);
    }

    takeDamage(damage) {
        if (!this.alive) return;

        this.hp -= damage;

        // 受击特效
        const text = this.scene.add.text(
            this.sprite.x, this.sprite.y - 20,
            `-${damage}`,
            {
                fontSize: '14px', fontFamily: 'Arial', color: '#ffd700',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 2,
            }
        );
        text.setOrigin(0.5).setDepth(20);
        this.scene.tweens.add({
            targets: text, y: text.y - 25, alpha: 0, duration: 500,
            onComplete: () => text.destroy(),
        });

        this.sprite.setTint(0xffffff);
        this.scene.time.delayedCall(100, () => {
            if (this.alive) this.sprite.clearTint();
        });

        if (this.hp <= 0) this.open();
    }

    open() {
        this.alive = false;

        // 打开特效
        for (let i = 0; i < 10; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Phaser.Math.Between(10, 40);
            const sparkle = this.scene.add.graphics();
            sparkle.setDepth(20);
            sparkle.fillStyle(0xffd700, 0.8);
            sparkle.fillCircle(
                this.sprite.x + Math.cos(angle) * dist,
                this.sprite.y + Math.sin(angle) * dist,
                Phaser.Math.Between(2, 5)
            );
            this.scene.tweens.add({
                targets: sparkle, alpha: 0, y: sparkle.y - 20,
                duration: Phaser.Math.Between(300, 800),
                onComplete: () => sparkle.destroy(),
            });
        }

        // 弹出奖励选择
        this.scene.showChestReward();

        // 清理
        this.sprite.destroy();
        this.glow.destroy();
        this.hpBar.destroy();
    }

    destroy() {
        if (this.alive) {
            this.sprite.destroy();
            this.glow.destroy();
            this.hpBar.destroy();
            this.alive = false;
        }
    }
}
