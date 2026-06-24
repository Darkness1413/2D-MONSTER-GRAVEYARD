/**
 * GameOverScene 游戏结束场景
 */
class GameOverScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameOverScene' });
    }

    create(data) {
        const cx = GAME_CONFIG.width / 2;
        const cy = GAME_CONFIG.height / 2;

        // 背景遮罩
        const bg = this.add.rectangle(cx, cy, GAME_CONFIG.width, GAME_CONFIG.height, 0x000000, 0.8);

        // 结果标题
        const titleText = data.isVictory ? '🎉 BOSS 已击杀！胜利！' : '💀 游戏结束';
        const titleColor = data.isVictory ? '#ffd700' : '#e94560';

        const title = this.add.text(cx, cy - 130, titleText, {
            fontSize: '48px',
            fontFamily: 'Arial',
            color: titleColor,
            fontStyle: 'bold',
            stroke: '#000',
            strokeThickness: 4,
        });
        title.setOrigin(0.5);

        // 战绩统计
        const minutes = Math.floor(data.time / 60000);
        const seconds = Math.floor((data.time % 60000) / 1000);
        const timeStr = `${minutes}分${seconds}秒`;

        const stats = [
            `⭐ 达到等级: Lv.${data.level}`,
            `💀 击杀怪物: ${data.kills}`,
            `⏱️ 存活时间: ${timeStr}`,
        ];

        stats.forEach((text, i) => {
            const stat = this.add.text(cx, cy - 40 + i * 36, text, {
                fontSize: '20px',
                fontFamily: 'Arial',
                color: '#ffffff',
            });
            stat.setOrigin(0.5);
        });

        // 分数计算
        const score = data.level * 100 + data.kills * 10 + Math.floor(data.time / 1000);
        const scoreText = this.add.text(cx, cy + 80, `🏆 总分: ${score}`, {
            fontSize: '28px',
            fontFamily: 'Arial',
            color: '#ffd700',
            fontStyle: 'bold',
        });
        scoreText.setOrigin(0.5);

        // 重新开始按钮
        const btnBg = this.add.rectangle(cx, cy + 150, 200, 50, 0x4ecca3);
        btnBg.setInteractive({ useHandCursor: true });

        const btnText = this.add.text(cx, cy + 150, '🔄 再来一局', {
            fontSize: '22px',
            fontFamily: 'Arial',
            color: '#ffffff',
            fontStyle: 'bold',
        });
        btnText.setOrigin(0.5);

        btnBg.on('pointerover', () => {
            btnBg.setFillStyle(0x6eddd1);
            btnBg.setScale(1.05);
            btnText.setScale(1.05);
        });

        btnBg.on('pointerout', () => {
            btnBg.setFillStyle(0x4ecca3);
            btnBg.setScale(1);
            btnText.setScale(1);
        });

        btnBg.on('pointerdown', () => {
            this.scene.start('GameScene');
        });

        // 返回主菜单按钮
        const menuBg = this.add.rectangle(cx, cy + 215, 160, 40, 0x333366);
        menuBg.setInteractive({ useHandCursor: true });

        const menuText = this.add.text(cx, cy + 215, '🏠 主菜单', {
            fontSize: '16px',
            fontFamily: 'Arial',
            color: '#aaa',
        });
        menuText.setOrigin(0.5);

        menuBg.on('pointerover', () => menuBg.setFillStyle(0x444488));
        menuBg.on('pointerout', () => menuBg.setFillStyle(0x333366));
        menuBg.on('pointerdown', () => this.scene.start('MenuScene'));
    }
}
