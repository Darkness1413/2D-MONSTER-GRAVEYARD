/**
 * BootScene 启动场景
 * 负责：生成纹理资源
 */
class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: 'BootScene' });
    }

    preload() {
        const loadingText = this.add.text(
            GAME_CONFIG.width / 2, GAME_CONFIG.height / 2,
            '加载中...', { fontSize: '24px', fontFamily: 'Arial', color: '#4ecca3' }
        );
        loadingText.setOrigin(0.5);
    }

    create() {
        // 玩家纹理
        this.createCircleTexture('player', GAME_CONFIG.player.radius * 2, GAME_CONFIG.player.color);

        // 怪物纹理
        for (const [type, config] of Object.entries(GAME_CONFIG.monsters)) {
            this.createCircleTexture(`monster_${type}`, config.radius * 2, config.color);
        }

        // 投射物纹理
        this.createCircleTexture('projectile', 16, 0x4fc3f7);
        this.createCircleTexture('enemy_projectile', 16, 0xff0040);
        this.createCircleTexture('monster_ranged', 30, 0xe040fb);

        // 宝箱纹理（金色菱形）
        this.createChestTexture();

        this.scene.start('MenuScene');
    }

    createCircleTexture(key, size, color) {
        const graphics = this.make.graphics({ x: 0, y: 0, add: false });
        graphics.fillStyle(color, 1);
        graphics.fillCircle(size / 2, size / 2, size / 2);

        // 高光
        graphics.fillStyle(0xffffff, 0.3);
        graphics.fillCircle(size / 2 - size * 0.15, size / 2 - size * 0.15, size * 0.2);

        graphics.generateTexture(key, size, size);
        graphics.destroy();
    }

    createChestTexture() {
        const s = 40;
        const graphics = this.make.graphics({ x: 0, y: 0, add: false });

        // 宝箱主体（金色）
        graphics.fillStyle(0xffd700, 1);
        graphics.fillRect(6, 12, 28, 22);

        // 宝箱盖（深金色）
        graphics.fillStyle(0xdaa520, 1);
        graphics.fillRect(4, 8, 32, 8);

        // 锁扣
        graphics.fillStyle(0xffffff, 0.8);
        graphics.fillRect(17, 14, 6, 6);

        // 高光
        graphics.fillStyle(0xffffff, 0.3);
        graphics.fillRect(8, 10, 10, 4);

        graphics.generateTexture('chest', s, s);
        graphics.destroy();
    }
}
