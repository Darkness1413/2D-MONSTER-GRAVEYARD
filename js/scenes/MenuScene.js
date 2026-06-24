/**
 * MenuScene 主菜单场景
 */
class MenuScene extends Phaser.Scene {
    constructor() {
        super({ key: 'MenuScene' });
    }

    create() {
        const cx = GAME_CONFIG.width / 2;
        const cy = GAME_CONFIG.height / 2;

        // 背景粒子
        this.createBackgroundParticles();

        // 标题
        const title = this.add.text(cx, cy - 120, '⚔️ 怪物猎场 ⚔️', {
            fontSize: '48px',
            fontFamily: 'Arial',
            color: '#ffd700',
            fontStyle: 'bold',
            stroke: '#000',
            strokeThickness: 4,
        });
        title.setOrigin(0.5);

        // 副标题
        const subtitle = this.add.text(cx, cy - 60, '2D 俯视角打怪休闲游戏', {
            fontSize: '18px',
            fontFamily: 'Arial',
            color: '#aaa',
        });
        subtitle.setOrigin(0.5);

        // 开始按钮
        const btnBg = this.add.rectangle(cx, cy + 20, 200, 50, 0xe94560);
        btnBg.setInteractive({ useHandCursor: true });

        const btnText = this.add.text(cx, cy + 20, '🎮 开始游戏', {
            fontSize: '22px',
            fontFamily: 'Arial',
            color: '#ffffff',
            fontStyle: 'bold',
        });
        btnText.setOrigin(0.5);

        // 按钮交互
        btnBg.on('pointerover', () => {
            btnBg.setFillStyle(0xff6b81);
            btnBg.setScale(1.05);
            btnText.setScale(1.05);
        });

        btnBg.on('pointerout', () => {
            btnBg.setFillStyle(0xe94560);
            btnBg.setScale(1);
            btnText.setScale(1);
        });

        btnBg.on('pointerdown', () => {
            this.scene.start('GameScene');
        });

        // 操作说明
        const helpTexts = [
            'WASD / 方向键 - 移动',
            '自动发射能量球攻击怪物',
            '击杀怪物掉落生命球，靠近自动拾取',
            '升级选择属性 / 解锁新攻击 / 提升幸运值',
            '🍀 幸运越高，越容易出现高级技能！',
            '🐉 击杀 BOSS 即可获胜！',
        ];

        helpTexts.forEach((text, i) => {
            this.add.text(cx, cy + 90 + i * 24, text, {
                fontSize: '14px',
                fontFamily: 'Arial',
                color: '#888',
            }).setOrigin(0.5);
        });
    }

    /**
     * 背景装饰粒子
     */
    createBackgroundParticles() {
        for (let i = 0; i < 50; i++) {
            const x = Phaser.Math.Between(0, GAME_CONFIG.width);
            const y = Phaser.Math.Between(0, GAME_CONFIG.height);
            const size = Phaser.Math.Between(1, 3);
            const dot = this.add.circle(x, y, size, 0x4ecca3, 0.3);

            this.tweens.add({
                targets: dot,
                alpha: 0,
                duration: Phaser.Math.Between(1000, 3000),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 2000),
            });
        }
    }
}
