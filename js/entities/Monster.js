/**
 * Monster 怪物基类
 * 支持类型：normal / elite / boss
 * 死亡时概率掉落生命恢复球
 */
class Monster {
    constructor(scene, x, y, type, difficultyMultiplier) {
        this.scene = scene;
        this.type = type;
        this.alive = true;

        // 读取基础配置
        const config = GAME_CONFIG.monsters[type];

        // 应用难度系数
        this.maxHp = Math.round(config.hp * difficultyMultiplier);
        this.hp = this.maxHp;
        this.damage = Math.round(config.damage * difficultyMultiplier);
        this.speed = config.speed;
        this.expReward = Math.round(config.expReward * difficultyMultiplier);
        this.chaseRange = config.chaseRange;

        // 创建精灵
        this.sprite = scene.physics.add.sprite(x, y, `monster_${type}`);
        this.sprite.setCircle(config.radius);
        this.sprite.setCollideWorldBounds(true);
        this.sprite.setDepth(8);
        this.sprite.owner = this;

        // 行为状态
        this.state = 'wander';
        this.wanderTimer = 0;
        this.wanderDirection = Phaser.Math.Between(0, 360);

        // 攻击冷却
        this.attackCooldown = type === 'boss' ? 800 : 1000;
        this.lastAttackTime = 0;

        // 生命条
        this.hpBar = scene.add.graphics();
        this.hpBar.setDepth(9);
    }

    update(time, delta) {
        if (!this.alive) return;

        const player = this.scene.player;
        const dist = Phaser.Math.Distance.Between(
            this.sprite.x, this.sprite.y,
            player.sprite.x, player.sprite.y
        );

        if (dist <= this.chaseRange) {
            this.state = 'chase';
        } else {
            this.state = 'wander';
        }

        if (this.state === 'chase') {
            this.chasePlayer(player);
        } else {
            this.wander(time, delta);
        }

        // 碰撞伤害
        if (dist <= 30 && time - this.lastAttackTime >= this.attackCooldown) {
            this.lastAttackTime = time;
            player.takeDamage(this.damage);
        }

        this.updateHpBar();
    }

    chasePlayer(player) {
        const angle = Phaser.Math.Angle.Between(
            this.sprite.x, this.sprite.y,
            player.sprite.x, player.sprite.y
        );
        this.sprite.setVelocity(
            Math.cos(angle) * this.speed,
            Math.sin(angle) * this.speed
        );
    }

    wander(time, delta) {
        this.wanderTimer -= delta;
        if (this.wanderTimer <= 0) {
            this.wanderDirection = Phaser.Math.Between(0, 360);
            this.wanderTimer = Phaser.Math.Between(1000, 3000);
        }

        const rad = Phaser.Math.DegToRad(this.wanderDirection);
        this.sprite.setVelocity(
            Math.cos(rad) * this.speed * 0.3,
            Math.sin(rad) * this.speed * 0.3
        );
    }

    takeDamage(damage) {
        if (!this.alive) return;

        this.hp -= damage;

        // 伤害数字
        const text = this.scene.add.text(
            this.sprite.x,
            this.sprite.y - 20,
            `-${damage}`,
            {
                fontSize: '14px',
                fontFamily: 'Arial',
                color: '#ffffff',
                fontStyle: 'bold',
                stroke: '#000',
                strokeThickness: 2,
            }
        );
        text.setOrigin(0.5);
        text.setDepth(20);

        this.scene.tweens.add({
            targets: text,
            y: text.y - 25,
            alpha: 0,
            duration: 500,
            onComplete: () => text.destroy(),
        });

        // 受击闪白
        this.sprite.setTint(0xffffff);
        this.scene.time.delayedCall(100, () => {
            if (this.alive) this.sprite.clearTint();
        });

        if (this.hp <= 0) {
            this.die();
        }
    }

    die() {
        this.alive = false;

        // 给玩家经验
        this.scene.player.gainExp(this.expReward);
        this.scene.player.killCount++;

        // 掉落生命恢复球（根据怪物类型决定概率和数量）
        this.dropHealthOrbs();

        // 死亡特效
        this.scene.tweens.add({
            targets: this.sprite,
            scaleX: 0,
            scaleY: 0,
            alpha: 0,
            duration: 200,
            onComplete: () => {
                this.sprite.destroy();
            }
        });

        this.hpBar.destroy();
    }

    /**
     * 掉落生命恢复球
     */
    dropHealthOrbs() {
        const dropChance = this.type === 'boss' ? 1.0 :
                          this.type === 'elite' ? 0.6 : 0.2;

        const count = this.type === 'boss' ? 5 :
                     this.type === 'elite' ? 2 : 1;

        // 幸运加成：增加掉落概率
        const luckBonus = this.scene.player.luck * 0.01;
        const finalChance = Math.min(1, dropChance + luckBonus);

        if (Math.random() < finalChance) {
            for (let i = 0; i < count; i++) {
                const offsetX = Phaser.Math.Between(-20, 20);
                const offsetY = Phaser.Math.Between(-20, 20);
                this.scene.spawnHealthOrb(
                    this.sprite.x + offsetX,
                    this.sprite.y + offsetY
                );
            }
        }
    }

    updateHpBar() {
        this.hpBar.clear();

        const config = GAME_CONFIG.monsters[this.type];
        const barWidth = config.radius * 2;
        const x = this.sprite.x - barWidth / 2;
        const y = this.sprite.y - config.radius - 8;

        this.hpBar.fillStyle(0x333333, 0.8);
        this.hpBar.fillRect(x, y, barWidth, 4);

        const ratio = this.hp / this.maxHp;
        const color = this.type === 'boss' ? 0xff0040 :
                      this.type === 'elite' ? 0xffa502 : 0xe94560;
        this.hpBar.fillStyle(color, 1);
        this.hpBar.fillRect(x, y, barWidth * ratio, 4);
    }

    destroy() {
        if (this.alive) {
            this.sprite.destroy();
            this.hpBar.destroy();
            this.alive = false;
        }
    }
}
