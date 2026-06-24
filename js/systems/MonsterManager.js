/**
 * MonsterManager 怪物管理器
 * - 精英：60秒后出现
 * - 远程小怪：60秒后出现
 * - BOSS：4分钟时生成，击杀即胜利
 */
class MonsterManager {
    constructor(scene) {
        this.scene = scene;
        this.monsters = [];
        this._aliveCache = [];
        this._aliveCacheFrame = -1;
        this.chest = null;
        this.chestSpawnCount = 0;
        this.chestSpawnTimes = [60000, 120000, 180000]; // 每分钟一个宝箱
        this.spawnTimer = 0;
        this.bossSpawned = false;
        this.bossAlive = false;
        this.gameTime = 0;
    }

    update(time, delta) {
        this.gameTime += delta;
        this._aliveCacheFrame = -1; // 每帧重置缓存

        for (const monster of this.monsters) {
            if (monster.alive) monster.update(time, delta);
        }

        const difficulty = this.getDifficultyMultiplier();

        // 常规怪物生成（BOSS出现后大幅降低频率）
        this.spawnTimer -= delta;
        if (this.spawnTimer <= 0) {
            this.spawnWave(difficulty);
            this.spawnTimer = this.bossAlive
                ? this.getSpawnInterval() * 4   // BOSS战时频率降至1/4
                : this.getSpawnInterval();
        }

        // 宝箱生成：1分钟和3分钟各一个
        if (this.chestSpawnCount < this.chestSpawnTimes.length) {
            const nextTime = this.chestSpawnTimes[this.chestSpawnCount];
            if (this.gameTime >= nextTime) {
                this.spawnChest();
                this.chestSpawnCount++;
            }
        }

        // 更新宝箱
        if (this.chest && this.chest.alive) {
            this.chest.update(time, delta);
        }

        // BOSS 生成：4分钟时，且未生成过
        if (!this.bossSpawned && this.gameTime >= GAME_CONFIG.bossSpawnTime) {
            this.spawnBoss(difficulty);
            this.bossSpawned = true;
            this.bossAlive = true;
        }

        // 检测 BOSS 是否被击杀 → 胜利
        if (this.bossAlive) {
            const boss = this.monsters.find(m => m.type === 'boss' && m.alive);
            if (!boss) {
                this.bossAlive = false;
                this.scene.gameOver(true);
            }
        }

        this.monsters = this.monsters.filter(m => m.alive);
    }

    getDifficultyMultiplier() {
        const levelFactor = 1 + (this.scene.player.level - 1) * GAME_CONFIG.difficulty.levelFactor;
        const timeFactor = 1 + this.gameTime * GAME_CONFIG.difficulty.timeFactor;
        return levelFactor * timeFactor;
    }

    getSpawnInterval() {
        const base = GAME_CONFIG.spawn.baseInterval;
        const min = GAME_CONFIG.spawn.minInterval;
        const level = this.scene.player.level;
        const time = this.gameTime;

        let interval = base * Math.pow(0.96, level - 1);
        interval *= Math.pow(0.97, time / 60000);
        return Math.max(min, interval);
    }

    getSpawnCount() {
        const base = GAME_CONFIG.spawn.baseCount;
        const max = GAME_CONFIG.spawn.maxCount;
        const level = this.scene.player.level;

        const count = base + Math.floor(level / 3);
        return Math.min(max, count);
    }

    spawnWave(difficulty) {
        const count = this.getSpawnCount();
        const player = this.scene.player.getPosition();

        for (let i = 0; i < count; i++) {
            const pos = this.getSpawnPosition(player);

            let type = 'normal';

            // 精英：60秒后出现
            if (this.gameTime >= GAME_CONFIG.spawn.eliteMinTime) {
                if (Math.random() < GAME_CONFIG.spawn.eliteChance) {
                    type = 'elite';
                }
            }

            // 远程小怪：60秒后出现（与精英互斥，优先精英）
            if (type === 'normal' && this.gameTime >= GAME_CONFIG.spawn.rangedMinTime) {
                if (Math.random() < GAME_CONFIG.spawn.rangedChance) {
                    type = 'ranged';
                }
            }

            const monster = new Monster(this.scene, pos.x, pos.y, type, difficulty);
            monster.state = 'chase';
            this.monsters.push(monster);
        }
    }

    spawnChest() {
        if (this.chest) this.chest.destroy();
        const pos = this.getRandomMapPosition();
        this.chest = new Chest(this.scene, pos.x, pos.y);

        // 宝箱出现提示
        const msg = this.scene.add.text(
            GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 50,
            '🎁 宝箱出现了！快去寻找它！',
            {
                fontSize: '24px', fontFamily: 'Arial', color: '#ffd700',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 3,
            }
        );
        msg.setOrigin(0.5).setScrollFactor(0).setDepth(50);
        this.scene.tweens.add({
            targets: msg, alpha: 0, y: msg.y - 30, duration: 2500,
            onComplete: () => msg.destroy(),
        });
    }

    spawnBoss(difficulty) {
        const player = this.scene.player.getPosition();
        const pos = this.getSpawnPosition(player);

        const boss = new Monster(this.scene, pos.x, pos.y, 'boss', difficulty);
        boss.state = 'chase';
        this.monsters.push(boss);

        // BOSS 警告
        const warning = this.scene.add.text(
            GAME_CONFIG.width / 2, GAME_CONFIG.height / 2 - 50,
            '⚠️ BOSS 出现了！击杀它即可获胜！',
            {
                fontSize: '28px', fontFamily: 'Arial', color: '#ff0040',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 4,
            }
        );
        warning.setOrigin(0.5).setScrollFactor(0).setDepth(50);

        this.scene.tweens.add({
            targets: warning,
            alpha: 0, y: warning.y - 40, duration: 3000,
            onComplete: () => warning.destroy(),
        });
    }

    /**
     * 生成位置：玩家视野内，且与玩家保持一定距离
     */
    getSpawnPosition(playerPos) {
        const halfW = GAME_CONFIG.width / 2 - 60;
        const halfH = GAME_CONFIG.height / 2 - 60;
        const margin = 50;
        const minDist = 180;

        for (let i = 0; i < 20; i++) {
            let x = playerPos.x + Phaser.Math.Between(-halfW, halfW);
            let y = playerPos.y + Phaser.Math.Between(-halfH, halfH);

            x = Phaser.Math.Clamp(x, margin, GAME_CONFIG.mapWidth - margin);
            y = Phaser.Math.Clamp(y, margin, GAME_CONFIG.mapHeight - margin);

            const dist = Phaser.Math.Distance.Between(playerPos.x, playerPos.y, x, y);
            if (dist >= minDist) {
                return { x, y };
            }
        }

        const angle = Math.random() * Math.PI * 2;
        return {
            x: Phaser.Math.Clamp(playerPos.x + Math.cos(angle) * minDist, margin, GAME_CONFIG.mapWidth - margin),
            y: Phaser.Math.Clamp(playerPos.y + Math.sin(angle) * minDist, margin, GAME_CONFIG.mapHeight - margin),
        };
    }

    /**
     * 地图上任意位置
     */
    getRandomMapPosition() {
        const margin = 80;
        return {
            x: Phaser.Math.Between(margin, GAME_CONFIG.mapWidth - margin),
            y: Phaser.Math.Between(margin, GAME_CONFIG.mapHeight - margin),
        };
    }

    getAliveMonsters() {
        if (this._aliveCacheFrame !== this.gameTime) {
            this._aliveCache = this.monsters.filter(m => m.alive);
            this._aliveCacheFrame = this.gameTime;
        }
        return this._aliveCache;
    }

    destroy() {
        for (const monster of this.monsters) {
            monster.destroy();
        }
        this.monsters = [];
        if (this.chest) this.chest.destroy();
    }
}
