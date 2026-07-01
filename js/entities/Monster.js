/**
 * Monster 怪物基类
 * - 进入视野后永久追踪玩家
 * - BOSS 拥有远程攻击
 * - 死亡时概率掉落生命恢复球
 */
class Monster {
    constructor(scene, x, y, type, difficultyMultiplier) {
        this.scene = scene;
        this.type = type;
        this.alive = true;

        const config = GAME_CONFIG.monsters[type];

        // 属性（应用难度系数）
        this.maxHp = Math.round(config.hp * difficultyMultiplier);
        this.hp = this.maxHp;
        this.damage = Math.round(config.damage * difficultyMultiplier);
        this.speed = config.speed;
        this.expReward = Math.round(config.expReward * difficultyMultiplier);
        this.chaseRange = config.chaseRange;

        // 精灵
        this.sprite = scene.physics.add.sprite(x, y, `monster_${type}`);
        this.sprite.setCircle(config.radius);
        this.sprite.setCollideWorldBounds(true);
        this.sprite.setDepth(8);
        this.sprite.owner = this;

        // 行为
        this.state = 'wander';
        this.hasBeenSeen = false;       // 是否被玩家看到过
        this.wanderTimer = 0;
        this.wanderDirection = Phaser.Math.Between(0, 360);

        // 近战冷却（普通/精英/远程：2秒，BOSS：0.8秒）
        this.attackCooldown = type === 'boss' ? 800 : 2000;
        this.lastAttackTime = 0;

        // 远程攻击（BOSS + 远程小怪）
        this.lastRangedAttackTime = 0;
        this.lastRingAttackTime = 0;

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

        // 检测是否进入玩家视野
        this.checkSeenByPlayer();

        // 状态决定
        if (this.hasBeenSeen || dist <= this.chaseRange) {
            this.state = 'chase';
        } else {
            this.state = 'wander';
        }

        // 执行行为
        if (this.state === 'chase') {
            this.chasePlayer(player);
        } else {
            this.wander(time, delta);
        }

        // 近战碰撞伤害
        if (dist <= 30 && time - this.lastAttackTime >= this.attackCooldown) {
            this.lastAttackTime = time;
            player.takeDamage(this.damage);
        }

        // 远程攻击（BOSS + 远程小怪）
        if (this.type === 'boss' || this.type === 'ranged') {
            this.tryRangedAttack(time, dist);
        }

        this.updateHpBar();
    }

    /**
     * 检测是否在玩家视野内
     */
    checkSeenByPlayer() {
        if (this.hasBeenSeen) return;

        const cam = this.scene.cameras.main;
        const sx = this.sprite.x - cam.scrollX;
        const sy = this.sprite.y - cam.scrollY;

        if (sx >= -50 && sx <= GAME_CONFIG.width + 50 &&
            sy >= -50 && sy <= GAME_CONFIG.height + 50) {
            this.hasBeenSeen = true;
        }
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

    /**
     * 远程攻击（BOSS：扇形+环形，远程小怪：单发）
     */
    tryRangedAttack(time, distToPlayer) {
        const config = GAME_CONFIG.monsters[this.type];

        // 远程小怪攻击
        if (this.type === 'ranged') {
            if (distToPlayer > config.rangedAttackRange) return;
            if (time - this.lastRangedAttackTime < config.rangedCooldown) return;
            this.lastRangedAttackTime = time;

            const player = this.scene.player;
            const angle = Phaser.Math.Angle.Between(
                this.sprite.x, this.sprite.y,
                player.sprite.x, player.sprite.y
            );

            // 3分钟后强化：3发扇形弹幕，伤害提升
            const gameTime = this.scene.monsterManager.gameTime;
            const enhanced = gameTime >= 180000;

            if (enhanced) {
                const spread = 0.25;
                for (let i = -1; i <= 1; i++) {
                    const proj = new EnemyProjectile(this.scene, this.sprite.x, this.sprite.y, angle + i * spread, {
                        speed: 180,
                        damage: Math.round(config.rangedDamage * 1.8),
                        maxDistance: config.rangedAttackRange + 100,
                    });
                    this.scene.enemyProjectiles.push(proj);
                }
            } else {
                const proj = new EnemyProjectile(this.scene, this.sprite.x, this.sprite.y, angle, {
                    speed: 160,
                    damage: config.rangedDamage,
                    maxDistance: config.rangedAttackRange + 80,
                });
                this.scene.enemyProjectiles.push(proj);
            }

            this.scene.tweens.add({
                targets: this.sprite,
                scaleX: 1.15, scaleY: 1.15,
                duration: 80, yoyo: true,
            });
            return;
        }

        // ── BOSS 攻击 ──
        const bossConfig = config;

        // 扇形弹幕：向玩家方向发射3发
        if (distToPlayer <= bossConfig.rangedAttackRange &&
            time - this.lastRangedAttackTime >= bossConfig.rangedCooldown) {
            this.lastRangedAttackTime = time;

            const player = this.scene.player;
            const angle = Phaser.Math.Angle.Between(
                this.sprite.x, this.sprite.y,
                player.sprite.x, player.sprite.y
            );

            const spread = 0.25;
            for (let i = -1; i <= 1; i++) {
                const proj = new EnemyProjectile(
                    this.scene,
                    this.sprite.x, this.sprite.y,
                    angle + i * spread,
                    {
                        speed: 200,
                        damage: bossConfig.rangedDamage,
                        maxDistance: bossConfig.rangedAttackRange + 100,
                    }
                );
                this.scene.enemyProjectiles.push(proj);
            }

            this.scene.tweens.add({
                targets: this.sprite,
                scaleX: 1.2, scaleY: 1.2,
                duration: 100, yoyo: true,
            });
        }

        // 环形弹幕：向四周发射一圈
        if (distToPlayer <= bossConfig.ringAttackRange &&
            time - this.lastRingAttackTime >= bossConfig.ringCooldown) {
            this.lastRingAttackTime = time;

            const count = bossConfig.ringCount;
            for (let i = 0; i < count; i++) {
                const angle = (Math.PI * 2 / count) * i;
                const proj = new EnemyProjectile(
                    this.scene,
                    this.sprite.x, this.sprite.y,
                    angle,
                    {
                        speed: 140,
                        damage: bossConfig.ringDamage,
                        maxDistance: 300,
                    }
                );
                this.scene.enemyProjectiles.push(proj);
            }

            // 环形特效
            const ring = this.scene.add.graphics();
            ring.setDepth(15);
            ring.lineStyle(3, 0xff0040, 0.6);
            ring.strokeCircle(this.sprite.x, this.sprite.y, 40);
            this.scene.tweens.add({
                targets: ring,
                alpha: 0, scaleX: 2, scaleY: 2,
                duration: 400,
                onComplete: () => ring.destroy(),
            });
        }
    }

    takeDamage(damage) {
        if (!this.alive) return;

        this.hp -= damage;

        const text = this.scene.add.text(
            this.sprite.x, this.sprite.y - 20,
            `-${damage}`,
            {
                fontSize: '14px', fontFamily: 'Arial', color: '#ffffff',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 2,
            }
        );
        text.setOrigin(0.5);
        text.setDepth(20);
        this.scene.tweens.add({
            targets: text,
            y: text.y - 25, alpha: 0, duration: 500,
            onComplete: () => text.destroy(),
        });

        this.sprite.setTint(0xffffff);
        this.scene.time.delayedCall(100, () => {
            if (this.alive) this.sprite.clearTint();
        });

        if (this.hp <= 0) this.die();
    }

    die() {
        this.alive = false;

        this.scene.player.gainExp(this.expReward);
        this.scene.player.killCount++;
        this.dropHealthOrbs();

        this.scene.tweens.add({
            targets: this.sprite,
            scaleX: 0, scaleY: 0, alpha: 0, duration: 200,
            onComplete: () => this.sprite.destroy(),
        });
        this.hpBar.destroy();
    }

    dropHealthOrbs() {
        const dropChance = this.type === 'boss' ? 0.15 :
                          this.type === 'elite' ? 0.03 : 0.01;
        const count = this.type === 'boss' ? 5 :
                     this.type === 'elite' ? 2 : 1;
        const luckBonus = this.scene.player.luck * 0.005;
        const finalChance = Math.min(1, dropChance + luckBonus);

        if (Math.random() < finalChance) {
            for (let i = 0; i < count; i++) {
                this.scene.spawnHealthOrb(
                    this.sprite.x + Phaser.Math.Between(-20, 20),
                    this.sprite.y + Phaser.Math.Between(-20, 20)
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
