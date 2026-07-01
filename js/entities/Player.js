/**
 * Player 玩家角色
 * 负责：移动、多攻击系统、生命恢复、属性管理
 */
class Player {
    constructor(scene, x, y) {
        this.scene = scene;

        // ── 基础属性 ──
        this.maxHp = GAME_CONFIG.player.hp;
        this.hp = this.maxHp;
        this.speed = GAME_CONFIG.player.speed;
        this.armor = GAME_CONFIG.player.armor;
        this.luck = 0;               // 幸运值
        this.regen = 0;              // 每5秒回血
        this.attackSpeedBonus = 0;   // 攻击速度加成（百分比）

        // ── 等级 & 经验 ──
        this.level = 1;
        this.exp = 0;
        this.expToNext = GAME_CONFIG.exp.base;

        // ── 攻击系统 ──
        this.attacks = [];
        // 默认装备能量球
        this.addAttack('energy_ball');

        // ── 受击 ──
        this.isInvincible = false;
        this._shieldInvincible = false;

        // ── 回血计时 ──
        this.regenAccumulator = 0;

        // ── 统计 ──
        this.killCount = 0;

        // ── 创建精灵 ──
        this.sprite = scene.physics.add.sprite(x, y, 'player');
        this.sprite.setCircle(GAME_CONFIG.player.radius);
        this.sprite.setCollideWorldBounds(true);
        this.sprite.setDepth(10);
        this.sprite.owner = this;

        // ── 生命条 ──
        this.hpBar = scene.add.graphics();
        this.hpBar.setDepth(11);
    }

    /**
     * 添加攻击
     */
    addAttack(attackId) {
        // 检查是否已有
        const existing = this.attacks.find(a => a.id === attackId);
        if (existing) {
            existing.levelUp();
            return existing;
        }

        const entry = ATTACK_REGISTRY[attackId];
        if (!entry) return null;

        const attack = new entry.cls(this);
        this.attacks.push(attack);
        return attack;
    }

    /**
     * 升级已有攻击
     */
    upgradeAttack(attackId) {
        const attack = this.attacks.find(a => a.id === attackId);
        if (attack) {
            return attack.levelUp();
        }
        return false;
    }

    /**
     * 获取攻击信息
     */
    getAttack(attackId) {
        return this.attacks.find(a => a.id === attackId);
    }

    /**
     * 每帧更新
     */
    update(time, delta) {
        this.handleMovement();

        // 更新所有攻击
        for (const attack of this.attacks) {
            attack.update(time, delta);
        }

        // 生命恢复
        this.updateRegen(delta);

        // 生命条
        this.updateHpBar();
    }

    /**
     * WASD + 摇杆移动
     */
    handleMovement() {
        const cursors = this.scene.cursors;
        const wasd = this.scene.wasd;
        const js = this.scene.joystick;

        let vx = 0;
        let vy = 0;

        if (wasd.A.isDown || cursors.left.isDown) vx = -1;
        if (wasd.D.isDown || cursors.right.isDown) vx = 1;
        if (wasd.W.isDown || cursors.up.isDown) vy = -1;
        if (wasd.S.isDown || cursors.down.isDown) vy = 1;

        // 移动端摇杆覆盖键盘输入
        if (js && js.active) {
            vx = js.vx;
            vy = js.vy;
        }

        // 归一化对角线速度
        if (vx !== 0 && vy !== 0) {
            vx *= 0.707;
            vy *= 0.707;
        }

        this.sprite.setVelocity(vx * this.speed, vy * this.speed);
    }

    /**
     * 生命恢复（每5秒恢复一次）
     */
    updateRegen(delta) {
        if (this.regen <= 0 || this.hp >= this.maxHp) return;

        this.regenAccumulator += delta / 1000; // 累计秒数
        if (this.regenAccumulator >= 5) {
            this.regenAccumulator -= 5;
            const heal = this.regen;
            this.hp = Math.min(this.maxHp, this.hp + heal);

            // 回血特效
            const text = this.scene.add.text(
                this.sprite.x + Phaser.Math.Between(-10, 10),
                this.sprite.y - 25,
                `+${heal}`,
                {
                    fontSize: '14px',
                    fontFamily: 'Arial',
                    color: '#4ecca3',
                    fontStyle: 'bold',
                    stroke: '#000',
                    strokeThickness: 2,
                }
            );
            text.setOrigin(0.5);
            text.setDepth(20);
            this.scene.tweens.add({
                targets: text,
                y: text.y - 20,
                alpha: 0,
                duration: 600,
                onComplete: () => text.destroy(),
            });
        }
    }

    /**
     * 受到伤害
     */
    takeDamage(damage) {
        if (this.isInvincible || this._shieldInvincible) return;

        // 护甲减伤（最多80%）
        const reduction = Math.min(this.armor / 100, 0.8);
        const actualDamage = Math.max(1, Math.round(damage * (1 - reduction)));

        this.hp -= actualDamage;
        this.showDamageNumber(actualDamage);

        // 受击特效
        this.isInvincible = true;
        this.sprite.setTint(0xff0000);
        this.scene.time.delayedCall(200, () => {
            this.sprite.clearTint();
            this.isInvincible = false;
        });

        if (this.hp <= 0) {
            this.hp = 0;
            this.die();
        }
    }

    /**
     * 恢复生命（拾取）
     */
    heal(amount) {
        const before = this.hp;
        this.hp = Math.min(this.maxHp, this.hp + amount);
        const healed = this.hp - before;

        if (healed > 0) {
            const text = this.scene.add.text(
                this.sprite.x,
                this.sprite.y - 25,
                `+${healed} HP`,
                {
                    fontSize: '14px',
                    fontFamily: 'Arial',
                    color: '#00ff88',
                    fontStyle: 'bold',
                    stroke: '#000',
                    strokeThickness: 2,
                }
            );
            text.setOrigin(0.5);
            text.setDepth(20);
            this.scene.tweens.add({
                targets: text,
                y: text.y - 30,
                alpha: 0,
                duration: 800,
                onComplete: () => text.destroy(),
            });
        }
    }

    /**
     * 显示伤害数字
     */
    showDamageNumber(damage) {
        const text = this.scene.add.text(
            this.sprite.x,
            this.sprite.y - 30,
            `-${damage}`,
            {
                fontSize: '16px',
                fontFamily: 'Arial',
                color: '#ff4444',
                fontStyle: 'bold',
                stroke: '#000',
                strokeThickness: 2,
            }
        );
        text.setOrigin(0.5);
        text.setDepth(20);

        this.scene.tweens.add({
            targets: text,
            y: text.y - 40,
            alpha: 0,
            duration: 800,
            onComplete: () => text.destroy(),
        });
    }

    /**
     * 获得经验
     */
    gainExp(amount) {
        this.exp += amount;

        // 经验数字
        const text = this.scene.add.text(
            this.sprite.x + Phaser.Math.Between(-20, 20),
            this.sprite.y - 20,
            `+${amount} EXP`,
            {
                fontSize: '14px',
                fontFamily: 'Arial',
                color: '#ffd700',
                fontStyle: 'bold',
                stroke: '#000',
                strokeThickness: 2,
            }
        );
        text.setOrigin(0.5);
        text.setDepth(20);

        this.scene.tweens.add({
            targets: text,
            y: text.y - 30,
            alpha: 0,
            duration: 600,
            onComplete: () => text.destroy(),
        });

        // 检查升级
        while (this.exp >= this.expToNext) {
            this.exp -= this.expToNext;
            this.levelUp();
        }
    }

    /**
     * 升级
     */
    levelUp() {
        this.level++;
        this.expToNext = Math.floor(GAME_CONFIG.exp.base * Math.pow(GAME_CONFIG.exp.growth, this.level - 1));

        // 升级特效
        this.scene.tweens.add({
            targets: this.sprite,
            scaleX: 1.5,
            scaleY: 1.5,
            duration: 300,
            yoyo: true,
        });

        // 升级文字
        const lvlText = this.scene.add.text(
            this.sprite.x,
            this.sprite.y - 50,
            `LEVEL UP! Lv.${this.level}`,
            {
                fontSize: '22px',
                fontFamily: 'Arial',
                color: '#ffd700',
                fontStyle: 'bold',
                stroke: '#000',
                strokeThickness: 3,
            }
        );
        lvlText.setOrigin(0.5);
        lvlText.setDepth(25);

        this.scene.tweens.add({
            targets: lvlText,
            y: lvlText.y - 60,
            alpha: 0,
            duration: 1500,
            onComplete: () => lvlText.destroy(),
        });

        // 弹出升级选项
        this.scene.showUpgradeOptions();
    }

    /**
     * 更新生命条
     */
    updateHpBar() {
        this.hpBar.clear();

        const x = this.sprite.x - 20;
        const y = this.sprite.y - 28;
        const width = 40;
        const height = 5;

        // 背景
        this.hpBar.fillStyle(0x333333, 0.8);
        this.hpBar.fillRect(x, y, width, height);

        // 血量
        const ratio = this.hp / this.maxHp;
        const color = ratio > 0.5 ? 0x4ecca3 : (ratio > 0.25 ? 0xffa502 : 0xe94560);
        this.hpBar.fillStyle(color, 1);
        this.hpBar.fillRect(x, y, width * ratio, height);
    }

    /**
     * 玩家死亡
     */
    die() {
        this.sprite.setTint(0x666666);
        this.sprite.body.enable = false;
        this.scene.gameOver(false);
    }

    getPosition() {
        return { x: this.sprite.x, y: this.sprite.y };
    }

    destroy() {
        this.sprite.destroy();
        this.hpBar.destroy();
        for (const attack of this.attacks) {
            if (attack.destroy) attack.destroy();
        }
    }
}
