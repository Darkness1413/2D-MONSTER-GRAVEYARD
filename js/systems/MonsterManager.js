/**
 * MonsterManager 怪物管理器
 * 负责：怪物生成、生命周期管理、难度计算
 */
class MonsterManager {
    constructor(scene) {
        this.scene = scene;
        this.monsters = [];
        this.spawnTimer = 0;
        this.bossTimer = 0;
        this.gameTime = 0;
    }

    /**
     * 每帧更新
     */
    update(time, delta) {
        this.gameTime += delta;

        // 更新所有存活怪物
        for (const monster of this.monsters) {
            if (monster.alive) {
                monster.update(time, delta);
            }
        }

        // 计算当前难度系数
        const difficulty = this.getDifficultyMultiplier();

        // 常规怪物生成
        this.spawnTimer -= delta;
        if (this.spawnTimer <= 0) {
            this.spawnWave(difficulty);
            this.spawnTimer = this.getSpawnInterval();
        }

        // BOSS 生成
        this.bossTimer -= delta;
        if (this.bossTimer <= 0) {
            this.spawnBoss(difficulty);
            this.bossTimer = GAME_CONFIG.spawn.bossInterval;
        }

        // 清理已死亡怪物引用
        this.monsters = this.monsters.filter(m => m.alive);
    }

    /**
     * 计算难度系数
     * 基于玩家等级 + 游戏时间
     */
    getDifficultyMultiplier() {
        const levelFactor = 1 + (this.scene.player.level - 1) * GAME_CONFIG.difficulty.levelFactor;
        const timeFactor = 1 + this.gameTime * GAME_CONFIG.difficulty.timeFactor;
        return levelFactor * timeFactor;
    }

    /**
     * 计算生成间隔（越来越短）
     */
    getSpawnInterval() {
        const base = GAME_CONFIG.spawn.baseInterval;
        const min = GAME_CONFIG.spawn.minInterval;
        const level = this.scene.player.level;
        const time = this.gameTime;

        // 每级减少 8%，时间每分钟减少 5%
        let interval = base * Math.pow(0.92, level - 1);
        interval *= Math.pow(0.95, time / 60000);
        return Math.max(min, interval);
    }

    /**
     * 计算每波生成数量
     */
    getSpawnCount() {
        const base = GAME_CONFIG.spawn.baseCount;
        const max = GAME_CONFIG.spawn.maxCount;
        const level = this.scene.player.level;

        // 每 2 级增加 1 个
        const count = base + Math.floor(level / 2);
        return Math.min(max, count);
    }

    /**
     * 生成一波怪物
     */
    spawnWave(difficulty) {
        const count = this.getSpawnCount();
        const player = this.scene.player.getPosition();

        for (let i = 0; i < count; i++) {
            // 在玩家视野外生成
            const pos = this.getSpawnPosition(player);

            // 随机决定类型
            const rand = Math.random();
            let type = 'normal';
            if (rand < GAME_CONFIG.spawn.eliteChance) {
                type = 'elite';
            }

            const monster = new Monster(this.scene, pos.x, pos.y, type, difficulty);
            this.monsters.push(monster);
        }
    }

    /**
     * 生成 BOSS
     */
    spawnBoss(difficulty) {
        const player = this.scene.player.getPosition();
        const pos = this.getSpawnPosition(player);

        const boss = new Monster(this.scene, pos.x, pos.y, 'boss', difficulty);
        this.monsters.push(boss);

        // BOSS 出现警告
        const warning = this.scene.add.text(
            GAME_CONFIG.width / 2,
            GAME_CONFIG.height / 2 - 50,
            '⚠️ BOSS 出现了！',
            {
                fontSize: '32px',
                fontFamily: 'Arial',
                color: '#ff0040',
                fontStyle: 'bold',
                stroke: '#000',
                strokeThickness: 4,
            }
        );
        warning.setOrigin(0.5);
        warning.setScrollFactor(0);
        warning.setDepth(50);

        this.scene.tweens.add({
            targets: warning,
            alpha: 0,
            y: warning.y - 40,
            duration: 2000,
            onComplete: () => warning.destroy(),
        });
    }

    /**
     * 获取生成位置（在地图边缘，避开玩家）
     */
    getSpawnPosition(playerPos) {
        const margin = 100;
        const mapW = GAME_CONFIG.mapWidth;
        const mapH = GAME_CONFIG.mapHeight;

        // 随机选择地图四边之一
        const side = Phaser.Math.Between(0, 3);
        let x, y;

        switch (side) {
            case 0: // 上
                x = Phaser.Math.Between(margin, mapW - margin);
                y = margin;
                break;
            case 1: // 下
                x = Phaser.Math.Between(margin, mapW - margin);
                y = mapH - margin;
                break;
            case 2: // 左
                x = margin;
                y = Phaser.Math.Between(margin, mapH - margin);
                break;
            case 3: // 右
                x = mapW - margin;
                y = Phaser.Math.Between(margin, mapH - margin);
                break;
        }

        return { x, y };
    }

    /**
     * 获取所有存活怪物
     */
    getAliveMonsters() {
        return this.monsters.filter(m => m.alive);
    }

    /**
     * 销毁所有怪物
     */
    destroy() {
        for (const monster of this.monsters) {
            monster.destroy();
        }
        this.monsters = [];
    }
}
