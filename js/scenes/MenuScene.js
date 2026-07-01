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
        this.add.text(cx, cy - 120, '💀 怪物墓场 💀', {
            fontSize: '48px', fontFamily: 'Arial', color: '#ffd700',
            fontStyle: 'bold', stroke: '#000', strokeThickness: 4,
        }).setOrigin(0.5);

        // 副标题
        this.add.text(cx, cy - 55, '2D 俯视角打怪休闲游戏', {
            fontSize: '16px', fontFamily: 'Arial', color: '#aaa',
        }).setOrigin(0.5);

        // 开始按钮
        this.createButton(cx, cy + 10, '🎮 开始游戏', 0xe94560, () => {
            this.scene.start('GameScene');
        });

        // 操作说明按钮
        this.createButton(cx, cy + 75, '🎮 操作说明', 0x4fc3f7, () => {
            document.getElementById('controls-overlay').classList.remove('hidden');
        });

        // 简短的提示
        this.add.text(cx, cy + 135, '🐉 击杀 BOSS 即可获胜！', {
            fontSize: '13px', fontFamily: 'Arial', color: '#666',
        }).setOrigin(0.5);
    }

    createButton(x, y, text, color, callback) {
        const btn = this.add.rectangle(x, y, 200, 48, color);
        btn.setInteractive({ useHandCursor: true });

        const label = this.add.text(x, y, text, {
            fontSize: '20px', fontFamily: 'Arial', color: '#ffffff', fontStyle: 'bold',
        }).setOrigin(0.5);

        btn.on('pointerover', () => {
            btn.setFillStyle(Phaser.Display.Color.IntegerToColor(color).brighten(30).color);
            btn.setScale(1.05); label.setScale(1.05);
        });
        btn.on('pointerout', () => {
            btn.setFillStyle(color);
            btn.setScale(1); label.setScale(1);
        });
        btn.on('pointerdown', callback);
    }

    createBackgroundParticles() {
        for (let i = 0; i < 50; i++) {
            const dot = this.add.circle(
                Phaser.Math.Between(0, GAME_CONFIG.width),
                Phaser.Math.Between(0, GAME_CONFIG.height),
                Phaser.Math.Between(1, 3), 0x4ecca3, 0.3
            );
            this.tweens.add({
                targets: dot, alpha: 0,
                duration: Phaser.Math.Between(1000, 3000),
                yoyo: true, repeat: -1,
                delay: Phaser.Math.Between(0, 2000),
            });
        }
    }
}
