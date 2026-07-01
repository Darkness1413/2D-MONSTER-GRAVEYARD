/**
 * GameScene 主游戏场景
 * 负责：游戏主循环、投射物碰撞、生命球管理、UI 显示
 */
class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
    }

    create() {
        this.isGameOver = false;
        this.elapsedTime = 0;
        this.chestRewardShowing = false;

        // 投射物列表
        this.projectiles = [];
        this.enemyProjectiles = [];

        // 生命恢复球列表
        this.healthOrbs = [];

        // 创建地图
        this.createMap();

        // 创建玩家
        this.player = new Player(this, GAME_CONFIG.mapWidth / 2, GAME_CONFIG.mapHeight / 2);

        // 创建怪物管理器
        this.monsterManager = new MonsterManager(this);

        // 创建升级系统
        this.upgradeSystem = new UpgradeSystem(this);

        // 输入
        this.cursors = this.input.keyboard.createCursorKeys();
        this.wasd = {
            W: this.input.keyboard.addKey('W'),
            A: this.input.keyboard.addKey('A'),
            S: this.input.keyboard.addKey('S'),
            D: this.input.keyboard.addKey('D'),
        };

        // 移动端虚拟摇杆
        this.isMobile = /Android|iPhone|iPad|iPod|webOS/i.test(navigator.userAgent);
        this.joystick = { active: false, vx: 0, vy: 0 };
        if (this.isMobile) this.createJoystick();

        // 摄像机
        this.cameras.main.startFollow(this.player.sprite, true, 0.1, 0.1);
        this.cameras.main.setBounds(0, 0, GAME_CONFIG.mapWidth, GAME_CONFIG.mapHeight);
        this.physics.world.setBounds(0, 0, GAME_CONFIG.mapWidth, GAME_CONFIG.mapHeight);

        // HUD
        this.createHUD();

        // 开局提示：BOSS 出现时间
        this.showOpeningMessage();
    }

    createMap() {
        const mapW = GAME_CONFIG.mapWidth;
        const mapH = GAME_CONFIG.mapHeight;

        const bg = this.add.graphics();
        bg.fillStyle(0x16213e, 1);
        bg.fillRect(0, 0, mapW, mapH);

        const gridSize = 100;
        bg.lineStyle(1, 0x1a2a4e, 0.5);
        for (let x = 0; x <= mapW; x += gridSize) {
            bg.lineBetween(x, 0, x, mapH);
        }
        for (let y = 0; y <= mapH; y += gridSize) {
            bg.lineBetween(0, y, mapW, y);
        }

        bg.lineStyle(3, 0xe94560, 0.8);
        bg.strokeRect(0, 0, mapW, mapH);
        bg.setDepth(0);
    }

    createHUD() {
        // HUD 背景
        this.hudBg = this.add.graphics();
        this.hudBg.setScrollFactor(0);
        this.hudBg.setDepth(100);
        this.hudBg.fillStyle(0x000000, 0.6);
        this.hudBg.fillRect(0, 0, GAME_CONFIG.width, 55);

        // 第一行：HP + 经验
        this.hudHp = this.add.text(15, 6, '', {
            fontSize: '13px', fontFamily: 'Arial', color: '#4ecca3', fontStyle: 'bold',
        });
        this.hudHp.setScrollFactor(0).setDepth(101);

        this.hudExpBar = this.add.graphics();
        this.hudExpBar.setScrollFactor(0).setDepth(101);

        this.hudLevel = this.add.text(15, 24, '', {
            fontSize: '13px', fontFamily: 'Arial', color: '#ffd700', fontStyle: 'bold',
        });
        this.hudLevel.setScrollFactor(0).setDepth(101);

        // 第二行：属性
        this.hudStats = this.add.text(15, 40, '', {
            fontSize: '11px', fontFamily: 'Arial', color: '#888',
        });
        this.hudStats.setScrollFactor(0).setDepth(101);

        // 右侧：击杀 + 倒计时
        this.hudKills = this.add.text(GAME_CONFIG.width - 15, 6, '', {
            fontSize: '13px', fontFamily: 'Arial', color: '#e94560', fontStyle: 'bold',
        });
        this.hudKills.setOrigin(1, 0).setScrollFactor(0).setDepth(101);

        this.hudTimer = this.add.text(GAME_CONFIG.width - 15, 24, '', {
            fontSize: '13px', fontFamily: 'Arial', color: '#ff6b81', fontStyle: 'bold',
        });
        this.hudTimer.setOrigin(1, 0).setScrollFactor(0).setDepth(101);

        // 攻击信息
        this.hudAttacks = this.add.text(GAME_CONFIG.width - 15, 40, '', {
            fontSize: '11px', fontFamily: 'Arial', color: '#4fc3f7',
        });
        this.hudAttacks.setOrigin(1, 0).setScrollFactor(0).setDepth(101);
    }

    updateHUD() {
        const p = this.player;

        this.hudHp.setText(`❤️ ${p.hp}/${p.maxHp}  💚 回血:${p.regen}/5s  🛡️ 护甲:${p.armor}  ⚡攻速:${p.attackSpeedBonus}%`);

        // 经验条
        this.hudExpBar.clear();
        const expX = 110, expY = 12, expW = 200, expH = 7;
        this.hudExpBar.fillStyle(0x333333, 0.8);
        this.hudExpBar.fillRect(expX, expY, expW, expH);
        this.hudExpBar.fillStyle(0xffd700, 1);
        this.hudExpBar.fillRect(expX, expY, expW * (p.exp / p.expToNext), expH);

        this.hudLevel.setText(`⭐ Lv.${p.level}  EXP:${p.exp}/${p.expToNext}  🍀 幸运:${p.luck}`);

        // 属性行
        this.hudStats.setText(
            `🏃速度:${p.speed}  ⚔️攻击种类:${p.attacks.length}`
        );

        this.hudKills.setText(`💀 击杀: ${p.killCount}`);

        // BOSS 倒计时
        const bossTime = GAME_CONFIG.bossSpawnTime;
        if (this.elapsedTime < bossTime) {
            const remaining = Math.max(0, bossTime - this.elapsedTime);
            const min = Math.floor(remaining / 60000);
            const sec = Math.floor((remaining % 60000) / 1000);
            this.hudTimer.setText(`🐉 BOSS: ${min}:${sec.toString().padStart(2, '0')}`);
        } else {
            const boss = this.monsterManager.monsters.find(m => m.type === 'boss' && m.alive);
            if (boss) {
                const hpPercent = Math.round((boss.hp / boss.maxHp) * 100);
                this.hudTimer.setText(`🐉 BOSS HP: ${hpPercent}%`);
            } else if (this.monsterManager.bossSpawned) {
                this.hudTimer.setText(`🐉 BOSS 已击杀！`);
            }
        }

        // 攻击信息
        const attackStr = p.attacks.map(a => {
            const entry = ATTACK_REGISTRY[a.id];
            return `${entry.icon}Lv.${a.level}`;
        }).join(' ');
        this.hudAttacks.setText(attackStr);
    }

    /**
     * 开局提示
     */
    showOpeningMessage() {
        const bossMin = Math.floor(GAME_CONFIG.bossSpawnTime / 60000);

        const msg = this.add.text(
            GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 60,
            `🐉 击杀 BOSS 即可获胜！\nBOSS 将在 ${bossMin} 分钟后出现`,
            {
                fontSize: '22px', fontFamily: 'Arial', color: '#ffd700',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 3,
                align: 'center',
            }
        );
        msg.setOrigin(0.5).setScrollFactor(0).setDepth(50);

        this.tweens.add({
            targets: msg,
            alpha: 0, y: msg.y - 40,
            duration: 3000, delay: 2000,
            onComplete: () => msg.destroy(),
        });
    }

    /**
     * 创建移动端虚拟摇杆
     */
    createJoystick() {
        const zone = document.createElement('div');
        zone.id = 'joystick-zone';
        zone.innerHTML = '<div id="joystick-base"><div id="joystick-thumb"></div></div>';
        document.body.appendChild(zone);

        const base = zone.querySelector('#joystick-base');
        const thumb = zone.querySelector('#joystick-thumb');
        const baseRect = base.getBoundingClientRect();
        const centerX = baseRect.left + baseRect.width / 2;
        const centerY = baseRect.top + baseRect.height / 2;
        const maxDist = 35;

        const onMove = (clientX, clientY) => {
            let dx = clientX - centerX;
            let dy = clientY - centerY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > maxDist) {
                dx = dx / dist * maxDist;
                dy = dy / dist * maxDist;
            }
            thumb.style.left = (45 + dx) + 'px';
            thumb.style.top = (45 + dy) + 'px';
            this.joystick.vx = dx / maxDist;
            this.joystick.vy = dy / maxDist;
        };

        const onEnd = () => {
            thumb.style.left = '45px';
            thumb.style.top = '45px';
            this.joystick.vx = 0;
            this.joystick.vy = 0;
            this.joystick.active = false;
        };

        base.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.joystick.active = true;
            onMove(e.touches[0].clientX, e.touches[0].clientY);
        });
        base.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (this.joystick.active) onMove(e.touches[0].clientX, e.touches[0].clientY);
        });
        base.addEventListener('touchend', onEnd);
        base.addEventListener('touchcancel', onEnd);
    }

    /**
     * 生成生命恢复球
     */
    spawnHealthOrb(x, y) {
        const orb = {
            x: x,
            y: y,
            sprite: null,
            glow: null,
            alive: true,
        };

        // 球体
        orb.sprite = this.add.graphics();
        orb.sprite.setDepth(6);

        // 光晕
        orb.glow = this.add.graphics();
        orb.glow.setDepth(5);

        // 上下浮动动画
        this.tweens.add({
            targets: { val: 0 },
            val: 1,
            duration: 1500,
            yoyo: true,
            repeat: -1,
            onUpdate: (tween) => {
                if (orb.alive) {
                    orb.offsetY = Math.sin(tween.getValue() * Math.PI) * 5;
                }
            },
        });

        this.healthOrbs.push(orb);
    }

    /**
     * 更新生命恢复球
     */
    updateHealthOrbs() {
        const px = this.player.sprite.x;
        const py = this.player.sprite.y;
        const collectRange = 40;

        for (const orb of this.healthOrbs) {
            if (!orb.alive) continue;

            const drawY = orb.y + (orb.offsetY || 0);

            // 绘制
            orb.sprite.clear();
            orb.sprite.fillStyle(0x00ff88, 0.9);
            orb.sprite.fillCircle(orb.x, drawY, 6);
            orb.sprite.fillStyle(0xffffff, 0.4);
            orb.sprite.fillCircle(orb.x - 1, drawY - 1, 2);

            orb.glow.clear();
            orb.glow.fillStyle(0x00ff88, 0.15);
            orb.glow.fillCircle(orb.x, drawY, 16);

            // 收集检测
            const dist = Phaser.Math.Distance.Between(px, py, orb.x, drawY);
            if (dist < collectRange) {
                orb.alive = false;
                this.player.heal(GAME_CONFIG.healthOrb.healAmount);

                // 收集特效
                this.tweens.add({
                    targets: { val: 1 },
                    val: 0,
                    duration: 200,
                    onUpdate: () => {},
                    onComplete: () => {
                        orb.sprite.destroy();
                        orb.glow.destroy();
                    },
                });

                // 闪光
                const flash = this.add.graphics();
                flash.setDepth(15);
                flash.fillStyle(0x00ff88, 0.4);
                flash.fillCircle(orb.x, drawY, 20);
                this.tweens.add({
                    targets: flash,
                    alpha: 0,
                    duration: 300,
                    onComplete: () => flash.destroy(),
                });
            }
        }

        // 清理已收集的球
        this.healthOrbs = this.healthOrbs.filter(o => o.alive);

        // 限制数量（清理最旧的）
        while (this.healthOrbs.length > GAME_CONFIG.healthOrb.maxOnMap) {
            const oldest = this.healthOrbs.shift();
            oldest.alive = false;
            if (oldest.sprite) oldest.sprite.destroy();
            if (oldest.glow) oldest.glow.destroy();
        }
    }

    /**
     * 更新投射物 & 碰撞检测
     */
    updateProjectiles(time, delta) {
        // 玩家投射物 → 打怪物 + 宝箱
        for (const proj of this.projectiles) {
            if (!proj.alive) continue;
            proj.update(time, delta);

            // 打怪物
            const monsters = this.monsterManager.getAliveMonsters();
            for (const m of monsters) {
                if (!m.alive) continue;
                const dist = Phaser.Math.Distance.Between(
                    proj.sprite.x, proj.sprite.y,
                    m.sprite.x, m.sprite.y
                );
                if (dist < 20) {
                    proj.onHitMonster(m);
                    if (!proj.alive) break;
                }
            }

            // 打宝箱
            if (proj.alive && this.monsterManager.chest && this.monsterManager.chest.alive) {
                const chest = this.monsterManager.chest;
                const dist = Phaser.Math.Distance.Between(
                    proj.sprite.x, proj.sprite.y,
                    chest.sprite.x, chest.sprite.y
                );
                if (dist < 22) {
                    chest.takeDamage(proj.damage);
                    proj.destroy();
                }
            }
        }
        this.projectiles = this.projectiles.filter(p => p.alive);
    }

    /**
     * 更新敌方投射物 → 打玩家
     */
    updateEnemyProjectiles(time, delta) {
        for (const proj of this.enemyProjectiles) {
            if (!proj.alive) continue;
            proj.update(time, delta);

            const px = this.player.sprite.x;
            const py = this.player.sprite.y;
            const dist = Phaser.Math.Distance.Between(
                proj.sprite.x, proj.sprite.y, px, py
            );
            if (dist < 20) {
                this.player.takeDamage(proj.damage);
                proj.destroy();
            }
        }
        this.enemyProjectiles = this.enemyProjectiles.filter(p => p.alive);
    }

    showUpgradeOptions() {
        this.upgradeSystem.show();
    }

    /**
     * 宝箱奖励选择
     */
    showChestReward() {
        this.physics.pause();
        this.chestRewardShowing = true;

        const overlay = document.getElementById('upgrade-overlay');
        const container = document.getElementById('upgrade-options');
        const panel = document.getElementById('upgrade-panel');

        panel.querySelector('h2').textContent = '🎁 宝箱打开了！选择一项奖励';
        container.innerHTML = '';

        const options = this.getChestRewardOptions();

        for (const opt of options) {
            const card = document.createElement('div');
            card.className = 'upgrade-card';
            card.style.borderColor = '#ffd700';
            card.innerHTML = `
                <div class="rarity-tag" style="color:#ffd700">[宝箱]</div>
                <div class="icon">${opt.icon}</div>
                <div class="name" style="color:#ffd700">${opt.name}</div>
                <div class="desc">${opt.desc}</div>
                <div class="value">${opt.valueText}</div>
            `;
            card.addEventListener('click', () => {
                opt.apply(this.player);
                overlay.classList.add('hidden');
                panel.querySelector('h2').textContent = '⬆️ 升级了！选择一项强化';
                this.chestRewardShowing = false;
                this.physics.resume();
                this.cameras.main.flash(300, 255, 215, 0, true);
            });
            container.appendChild(card);
        }

        overlay.classList.remove('hidden');
    }

    getChestRewardOptions() {
        const player = this.player;
        const finalOptions = [];

        // ── 选项1：升级现有攻击（随机选一个可升级的）──
        const upgradeable = player.attacks.filter(a => a.level < a.maxLevel);
        if (upgradeable.length > 0) {
            const attack = Phaser.Utils.Array.GetRandom(upgradeable);
            const entry = ATTACK_REGISTRY[attack.id];
            finalOptions.push({
                icon: entry.icon,
                name: `${entry.name} 大幅强化`,
                desc: `${entry.name} 直接提升3级`,
                valueText: `Lv.${attack.level} → Lv.${Math.min(attack.level + 3, attack.maxLevel)}`,
                apply: (p) => {
                    for (let i = 0; i < 3; i++) p.upgradeAttack(attack.id);
                },
            });
        }

        // ── 选项2&3：宝箱专属技能（从所有专属中随机选2个未拥有的）──
        const ownedIds = player.attacks.map(a => a.id);
        const chestAttacks = Object.entries(ATTACK_REGISTRY)
            .filter(([id, entry]) => entry.rarity === 'chest_only' && !ownedIds.includes(id));

        const shuffled = Phaser.Utils.Array.Shuffle(chestAttacks);
        for (let i = 0; i < Math.min(2, shuffled.length); i++) {
            const [id, entry] = shuffled[i];
            finalOptions.push({
                icon: entry.icon,
                name: entry.name,
                desc: entry.desc + '（宝箱专属）',
                valueText: '解锁专属技能！',
                apply: (p) => { p.addAttack(id); },
            });
        }

        // 如果专属技能不够2个，补一个全属性强化
        while (finalOptions.length < 3) {
            finalOptions.push({
                icon: '🌟',
                name: '全面觉醒',
                desc: '大幅提升所有基础属性',
                valueText: 'HP+40 攻速+10% 护甲+12 速度+25',
                apply: (p) => { p.maxHp += 40; p.attackSpeedBonus += 10; p.armor += 12; p.speed += 25; },
            });
        }

        return finalOptions;
    }

    update(time, delta) {
        if (this.isGameOver) return;
        if (this.upgradeSystem.isShowing) return;
        if (this.chestRewardShowing) return;

        this.elapsedTime += delta;

        this.player.update(time, delta);
        this.monsterManager.update(time, delta);
        this.updateProjectiles(time, delta);
        this.updateEnemyProjectiles(time, delta);
        this.updateHealthOrbs();
        this.updateHUD();
    }

    gameOver(isVictory) {
        if (this.isGameOver) return;
        this.isGameOver = true;

        this.physics.pause();

        this.time.delayedCall(1000, () => {
            this.scene.start('GameOverScene', {
                isVictory: isVictory,
                level: this.player.level,
                kills: this.player.killCount,
                time: this.elapsedTime,
            });
        });
    }

    shutdown() {
        if (this.player) this.player.destroy();
        if (this.monsterManager) this.monsterManager.destroy();
        if (this.upgradeSystem) this.upgradeSystem.destroy();
        for (const p of this.projectiles) p.destroy();
        for (const p of this.enemyProjectiles) p.destroy();
        for (const o of this.healthOrbs) {
            if (o.sprite) o.sprite.destroy();
            if (o.glow) o.glow.destroy();
        }
    }
}
