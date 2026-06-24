// 游戏全局配置
const GAME_CONFIG = {
    width: 800,
    height: 600,

    mapWidth: 2000,
    mapHeight: 2000,

    bossSpawnTime: 4 * 60 * 1000,  // BOSS在4分钟时生成

    // 玩家初始属性
    player: {
        hp: 100,
        speed: 180,
        armor: 0,
        radius: 16,
        color: 0x4ecca3,
    },

    // 经验值曲线
    exp: {
        base: 30,
        growth: 1.35,
    },

    // 生命恢复球
    healthOrb: {
        healAmount: 15,        // 每个球恢复量
        maxOnMap: 30,          // 地图上最多数量
    },

    // 怪物配置
    monsters: {
        normal: {
            hp: 30,
            damage: 10,
            speed: 80,
            expReward: 10,
            radius: 12,
            color: 0xe94560,
            chaseRange: 200,
        },
        ranged: {
            hp: 40,
            damage: 8,
            speed: 55,
            expReward: 15,
            radius: 14,
            color: 0xe040fb,       // 紫色
            chaseRange: 250,
            rangedAttackRange: 220,
            rangedCooldown: 2500,
            rangedDamage: 12,
        },
        elite: {
            hp: 120,
            damage: 25,
            speed: 60,
            expReward: 40,
            radius: 20,
            color: 0xffa502,
            chaseRange: 250,
        },
        boss: {
            hp: 650,
            damage: 55,
            speed: 65,
            expReward: 200,
            radius: 32,
            color: 0xff0040,
            chaseRange: 300,
            rangedAttackRange: 280,  // 扇形弹幕范围
            rangedCooldown: 1500,    // 扇形弹幕冷却
            rangedDamage: 20,        // 扇形弹幕伤害
            ringAttackRange: 200,    // 环形弹幕范围
            ringCooldown: 4000,      // 环形弹幕冷却
            ringDamage: 12,          // 环形弹幕伤害
            ringCount: 12,           // 环形弹幕数量
        }
    },

    // 怪物生成规则
    spawn: {
        baseInterval: 4000,
        minInterval: 1200,
        baseCount: 1,
        maxCount: 2,
        eliteChance: 0.08,
        eliteMinTime: 60000,    // 精英怪60秒后出现
        rangedChance: 0.20,     // 远程小怪概率
        rangedMinTime: 60000,   // 远程小怪60秒后出现
    },

    // 难度系数
    difficulty: {
        timeFactor: 0.00002,
        levelFactor: 0.06,
    }
};

// Phaser 游戏实例
const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: GAME_CONFIG.width,
    height: GAME_CONFIG.height,
    parent: 'game-container',
    backgroundColor: '#1a1a2e',
    physics: {
        default: 'arcade',
        arcade: {
            debug: false,
        }
    },
    scene: [BootScene, MenuScene, GameScene, GameOverScene],
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
    }
});
