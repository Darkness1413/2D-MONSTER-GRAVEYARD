/**
 * MonsterManager 怪物管理器
 * - 精英：60秒后出现
 * - BOSS：最后一分钟出现，一局最多1只
 * - 怪物在玩家视野内生成，生成后立即追踪
 */
class MonsterManager {
    constructor(scene) {
        this.scene = scene;
        this.monsters = [];
        this.spawnTimer = 0;
        this.bossSpawned = false;   // 一局只生成1只BOSS
        this.gameTime = 0;
    }

    update(time, delta) {
        this.gameTime += delta;

        for (const monster of this.monsters) {
            if (monster.alive) monster.update(time, delta);
        }

        const difficulty = this.getDifficultyMultiplier();

        // 常规怪物生成
        this.spawnTimer -= delta;
        if (this.spawnTimer <= 0) {
            this.spawnWave(difficulty);
            this.spawnTimer = this.getSpawnInterval();
        }

        // BOSS 生成：最后一分钟，且未生成过
        if (!this.bossSpawned) {
            const remaining = GAME_CONFIG.gameDuration - this.gameTime;
            if (remaining <= 120000 && remaining > 0) {
                this.spawnBoss(difficulty);
                this.bossSpawned = true;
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

        // 每3级+1
        const count = base + Math.floor(level / 3);
        return Math.min(max, count);
    }

    spawnWave(difficulty) {
        const count = this.getSpawnCount();
        const player = this.scene.player.getPosition();

        for (let i = 0; i < count; i++) {
            const pos = this.getSpawnPosition(player);

            // 判断类型：精英需要60秒后才出现
            let type = 'normal';
            if (this.gameTime >= GAME_CONFIG.spawn.eliteMinTime) {
                if (Math.random() < GAME_CONFIG.spawn.eliteChance) {
                    type = 'elite';
                }
            }

            const monster = new Monster(this.scene, pos.x, pos.y, type, difficulty);
            monster.state = 'chase';
            this.monsters.push(monster);
        }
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
            '⚠️ BOSS 出现了！',
            {
                fontSize: '32px', fontFamily: 'Arial', color: '#ff0040',
                fontStyle: 'bold', stroke: '#000', strokeThickness: 4,
            }
        );
        warning.setOrigin(0.5).setScrollFactor(0).setDepth(50);

        this.scene.tweens.add({
            targets: warning,
            alpha: 0, y: warning.y - 40, duration: 2000,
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
        const minDist = 180;  // 离玩家最少距离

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

        // 兜底：视野边缘随机位置
        const angle = Math.random() * Math.PI * 2;
        return {
            x: Phaser.Math.Clamp(playerPos.x + Math.cos(angle) * minDist, margin, GAME_CONFIG.mapWidth - margin),
            y: Phaser.Math.Clamp(playerPos.y + Math.sin(angle) * minDist, margin, GAME_CONFIG.mapHeight - margin),
        };
    }

    getAliveMonsters() {
        return this.monsters.filter(m => m.alive);
    }

    destroy() {
        for (const monster of this.monsters) {
            monster.destroy();
        }
        this.monsters = [];
    }
}
