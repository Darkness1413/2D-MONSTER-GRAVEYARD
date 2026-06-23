// 游戏配置
const CONFIG = {
    GRAVITY: 0.6,
    JUMP_FORCE: -12,
    MOVE_SPEED: 5,
    MAX_SPEED: 8,
    FRICTION: 0.85,
    TILE_SIZE: 40,
    PLAYER_WIDTH: 30,
    PLAYER_HEIGHT: 40,
    ENEMY_SIZE: 35,
    COIN_SIZE: 20,
    FPS: 60
};

// 游戏状态
let game = {
    canvas: null,
    ctx: null,
    running: false,
    score: 0,
    lives: 3,
    level: 1,
    camera: { x: 0, y: 0 },
    keys: {},
    player: null,
    enemies: [],
    coins: [],
    platforms: [],
    goal: null,
    particles: [],
    levelData: null,
    animFrame: 0
};

// 玩家类
class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = CONFIG.PLAYER_WIDTH;
        this.height = CONFIG.PLAYER_HEIGHT;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.facing = 1; // 1=右, -1=左
        this.animTimer = 0;
        this.animFrame = 0;
        this.jumping = false;
        this.ducking = false;
        this.invincible = 0;
        this.dead = false;
    }

    update() {
        if (this.dead) return;

        // 无敌时间
        if (this.invincible > 0) this.invincible--;

        // 水平移动
        if (game.keys['KeyA'] || game.keys['ArrowLeft']) {
            this.vx -= CONFIG.MOVE_SPEED * 0.3;
            this.facing = -1;
        }
        if (game.keys['KeyD'] || game.keys['ArrowRight']) {
            this.vx += CONFIG.MOVE_SPEED * 0.3;
            this.facing = 1;
        }

        // 下蹲
        if ((game.keys['KeyS'] || game.keys['ArrowDown']) && this.onGround) {
            this.ducking = true;
            this.height = CONFIG.PLAYER_HEIGHT * 0.6;
        } else {
            this.ducking = false;
            this.height = CONFIG.PLAYER_HEIGHT;
        }

        // 跳跃
        if ((game.keys['KeyW'] || game.keys['ArrowUp'] || game.keys['Space']) && this.onGround) {
            this.vy = CONFIG.JUMP_FORCE;
            this.onGround = false;
            this.jumping = true;
        }

        // 应用物理
        this.vx *= CONFIG.FRICTION;
        this.vx = Math.max(-CONFIG.MAX_SPEED, Math.min(CONFIG.MAX_SPEED, this.vx));
        this.vy += CONFIG.GRAVITY;

        // 移动和碰撞
        this.x += this.vx;
        this.checkHorizontalCollisions();
        this.y += this.vy;
        this.checkVerticalCollisions();

        // 世界边界
        if (this.x < 0) this.x = 0;

        // 动画
        if (Math.abs(this.vx) > 0.5) {
            this.animTimer++;
            if (this.animTimer > 6) {
                this.animTimer = 0;
                this.animFrame = (this.animFrame + 1) % 4;
            }
        } else {
            this.animFrame = 0;
        }

        // 掉落死亡
        if (this.y > game.canvas.height + 50) {
            this.die();
        }
    }

    checkHorizontalCollisions() {
        for (let platform of game.platforms) {
            if (this.collidesWith(platform)) {
                if (this.vx > 0) {
                    this.x = platform.x - this.width;
                } else if (this.vx < 0) {
                    this.x = platform.x + platform.width;
                }
                this.vx = 0;
            }
        }
    }

    checkVerticalCollisions() {
        this.onGround = false;
        for (let platform of game.platforms) {
            if (this.collidesWith(platform)) {
                if (this.vy > 0) {
                    this.y = platform.y - this.height;
                    this.vy = 0;
                    this.onGround = true;
                    this.jumping = false;
                } else if (this.vy < 0) {
                    this.y = platform.y + platform.height;
                    this.vy = 0;
                }
            }
        }
    }

    collidesWith(obj) {
        return this.x < obj.x + obj.width &&
               this.x + this.width > obj.x &&
               this.y < obj.y + obj.height &&
               this.y + this.height > obj.y;
    }

    die() {
        if (this.invincible > 0 || this.dead) return;
        this.dead = true;
        game.lives--;

        // 死亡动画
        this.vy = CONFIG.JUMP_FORCE;

        if (game.lives <= 0) {
            setTimeout(() => gameOver(), 1500);
        } else {
            setTimeout(() => respawn(), 1500);
        }
    }

    draw(ctx) {
        if (this.dead) {
            this.drawDead(ctx);
            return;
        }

        // 无敌闪烁
        if (this.invincible > 0 && Math.floor(this.invincible / 3) % 2 === 0) return;

        const x = this.x - game.camera.x;
        const y = this.y;
        const w = this.width;
        const h = this.height;

        ctx.save();

        if (this.facing === -1) {
            ctx.translate(x + w/2, y);
            ctx.scale(-1, 1);
            ctx.translate(-w/2, 0);
        } else {
            ctx.translate(x, y);
        }

        // 身体（红色衣服）
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(4, h * 0.3, w - 8, h * 0.4);

        // 头部
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(6, 0, w - 12, h * 0.35);

        // 帽子
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(4, 0, w - 4, h * 0.15);
        ctx.fillRect(0, h * 0.1, w, h * 0.1);

        // 眼睛
        ctx.fillStyle = '#000';
        ctx.fillRect(w * 0.55, h * 0.15, 4, 5);

        // 胡子
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(w * 0.45, h * 0.28, 12, 3);

        // 裤子
        ctx.fillStyle = '#0000ff';
        ctx.fillRect(4, h * 0.65, w - 8, h * 0.2);

        // 腿部动画
        ctx.fillStyle = '#0000ff';
        if (this.onGround && Math.abs(this.vx) > 0.5) {
            const legOffset = this.animFrame % 2 === 0 ? 3 : -3;
            ctx.fillRect(6, h * 0.8, 8, h * 0.2);
            ctx.fillRect(w - 14 + legOffset, h * 0.8, 8, h * 0.2);
        } else if (this.jumping) {
            ctx.fillRect(4, h * 0.8, 8, h * 0.15);
            ctx.fillRect(w - 12, h * 0.8, 8, h * 0.15);
        } else {
            ctx.fillRect(6, h * 0.8, 8, h * 0.2);
            ctx.fillRect(w - 14, h * 0.8, 8, h * 0.2);
        }

        // 鞋子
        ctx.fillStyle = '#8B4513';
        ctx.fillRect(4, h * 0.9, 10, h * 0.1);
        ctx.fillRect(w - 14, h * 0.9, 10, h * 0.1);

        ctx.restore();
    }

    drawDead(ctx) {
        const x = this.x - game.camera.x;
        const y = this.y;

        ctx.save();
        ctx.translate(x + this.width/2, y + this.height/2);
        ctx.rotate(Math.PI);
        ctx.translate(-this.width/2, -this.height/2);

        // 简单的死亡姿势
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(4, this.height * 0.3, this.width - 8, this.height * 0.4);
        ctx.fillStyle = '#ffcc99';
        ctx.fillRect(6, 0, this.width - 12, this.height * 0.35);

        ctx.restore();
    }
}

// 敌人类
class Enemy {
    constructor(x, y, type = 'goomba') {
        this.x = x;
        this.y = y;
        this.width = CONFIG.ENEMY_SIZE;
        this.height = CONFIG.ENEMY_SIZE;
        this.vx = type === 'koopa' ? 2 : 1.5;
        this.type = type;
        this.alive = true;
        this.squished = false;
        this.squishTimer = 0;
        this.animFrame = 0;
        this.animTimer = 0;
    }

    update() {
        if (!this.alive) {
            if (this.squished) {
                this.squishTimer++;
                if (this.squishTimer > 30) {
                    this.squished = false;
                }
            }
            return;
        }

        // 移动
        this.x += this.vx;

        // 边界和碰撞检测
        let onEdge = true;
        for (let platform of game.platforms) {
            // 检查前方是否有地面
            const checkX = this.vx > 0 ? this.x + this.width : this.x;
            if (checkX > platform.x && checkX < platform.x + platform.width &&
                this.y + this.height + 5 > platform.y && this.y + this.height < platform.y + platform.height) {
                onEdge = false;
            }

            // 撞墙反弹
            if (this.collidesWith(platform)) {
                this.vx *= -1;
                if (this.vx > 0) this.x = platform.x + platform.width;
                else this.x = platform.x - this.width;
            }
        }

        // 掉落边缘反弹
        if (onEdge && this.onGround()) {
            this.vx *= -1;
        }

        // 动画
        this.animTimer++;
        if (this.animTimer > 10) {
            this.animTimer = 0;
            this.animFrame = (this.animFrame + 1) % 2;
        }

        // 掉出世界
        if (this.y > game.canvas.height + 100) {
            this.alive = false;
        }
    }

    onGround() {
        for (let platform of game.platforms) {
            if (this.x + this.width > platform.x && this.x < platform.x + platform.width &&
                this.y + this.height >= platform.y && this.y + this.height <= platform.y + 5) {
                return true;
            }
        }
        return false;
    }

    collidesWith(obj) {
        return this.x < obj.x + obj.width &&
               this.x + this.width > obj.x &&
               this.y < obj.y + obj.height &&
               this.y + this.height > obj.y;
    }

    stomp() {
        this.alive = false;
        this.squished = true;
        this.squishTimer = 0;
        createParticles(this.x + this.width/2, this.y + this.height, '#ffcc00', 8);
    }

    draw(ctx) {
        if (!this.alive && !this.squished) return;

        const x = this.x - game.camera.x;
        const y = this.y;

        if (this.squished) {
            // 被踩扁
            ctx.fillStyle = this.type === 'goomba' ? '#8B4513' : '#00aa00';
            ctx.fillRect(x, y + this.height - 10, this.width, 10);
            return;
        }

        ctx.save();

        if (this.vx < 0) {
            ctx.translate(x + this.width, y);
            ctx.scale(-1, 1);
        } else {
            ctx.translate(x, y);
        }

        if (this.type === 'goomba') {
            // 蘑菇怪
            ctx.fillStyle = '#8B4513';
            ctx.fillRect(2, this.height * 0.4, this.width - 4, this.height * 0.6);

            // 头部
            ctx.fillStyle = '#A0522D';
            ctx.beginPath();
            ctx.arc(this.width/2, this.height * 0.35, this.width * 0.45, Math.PI, 0);
            ctx.fill();

            // 眼睛
            ctx.fillStyle = '#fff';
            ctx.fillRect(this.width * 0.2, this.height * 0.25, 8, 8);
            ctx.fillRect(this.width * 0.6, this.height * 0.25, 8, 8);
            ctx.fillStyle = '#000';
            ctx.fillRect(this.width * 0.25, this.height * 0.28, 4, 4);
            ctx.fillRect(this.width * 0.65, this.height * 0.28, 4, 4);

            // 脚部动画
            ctx.fillStyle = '#000';
            const footOffset = this.animFrame === 0 ? 0 : 4;
            ctx.fillRect(4, this.height - 6, 10, 6);
            ctx.fillRect(this.width - 14 + footOffset, this.height - 6, 10, 6);
        } else {
            // 乌龟
            ctx.fillStyle = '#00aa00';
            ctx.fillRect(4, this.height * 0.2, this.width - 8, this.height * 0.5);

            // 龟壳
            ctx.fillStyle = '#008800';
            ctx.fillRect(2, this.height * 0.3, this.width - 4, this.height * 0.4);
            ctx.fillStyle = '#006600';
            ctx.fillRect(6, this.height * 0.35, this.width - 12, this.height * 0.3);

            // 头部
            ctx.fillStyle = '#ffcc99';
            ctx.fillRect(this.width - 10, this.height * 0.1, 12, 15);

            // 眼睛
            ctx.fillStyle = '#000';
            ctx.fillRect(this.width - 6, this.height * 0.15, 3, 3);

            // 脚
            ctx.fillStyle = '#ffcc99';
            const koopaFoot = this.animFrame === 0 ? 0 : 3;
            ctx.fillRect(6, this.height - 8, 8, 8);
            ctx.fillRect(this.width - 14 + koopaFoot, this.height - 8, 8, 8);
        }

        ctx.restore();
    }
}

// 金币类
class Coin {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = CONFIG.COIN_SIZE;
        this.collected = false;
        this.animFrame = 0;
        this.animTimer = 0;
        this.floatOffset = Math.random() * Math.PI * 2;
    }

    update() {
        if (this.collected) return;

        this.animTimer++;
        if (this.animTimer > 8) {
            this.animTimer = 0;
            this.animFrame = (this.animFrame + 1) % 4;
        }
    }

    draw(ctx) {
        if (this.collected) return;

        const floatY = Math.sin(Date.now() * 0.003 + this.floatOffset) * 3;
        const x = this.x - game.camera.x + this.size/2;
        const y = this.y + this.size/2 + floatY;

        // 金币旋转效果
        const scaleX = Math.abs(Math.cos(this.animFrame * Math.PI / 2));

        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scaleX, 1);

        // 外圈
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size/2, 0, Math.PI * 2);
        ctx.fill();

        // 内圈
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        ctx.arc(0, 0, this.size/3, 0, Math.PI * 2);
        ctx.fill();

        // 星星标记
        ctx.fillStyle = '#ffcc00';
        ctx.font = `${this.size * 0.6}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);

        ctx.restore();
    }

    collect() {
        if (this.collected) return;
        this.collected = true;
        game.score += 100;
        createParticles(this.x + this.size/2, this.y + this.size/2, '#ffcc00', 12);
    }
}

// 平台类
class Platform {
    constructor(x, y, width, height, type = 'ground') {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.type = type;
    }

    draw(ctx) {
        const x = this.x - game.camera.x;
        const y = this.y;

        if (this.type === 'ground') {
            // 地面
            ctx.fillStyle = '#8B4513';
            ctx.fillRect(x, y, this.width, this.height);

            // 草地顶部
            ctx.fillStyle = '#228B22';
            ctx.fillRect(x, y, this.width, 8);

            // 砖块纹理
            ctx.strokeStyle = '#6B3410';
            ctx.lineWidth = 1;
            for (let bx = 0; bx < this.width; bx += 40) {
                for (let by = 8; by < this.height; by += 20) {
                    const offset = (Math.floor(by / 20) % 2) * 20;
                    ctx.strokeRect(x + bx + offset, y + by, 40, 20);
                }
            }
        } else if (this.type === 'brick') {
            // 砖块
            ctx.fillStyle = '#cc6600';
            ctx.fillRect(x, y, this.width, this.height);

            // 砖块纹理
            ctx.strokeStyle = '#994400';
            ctx.lineWidth = 1;
            for (let bx = 0; bx < this.width; bx += 20) {
                for (let by = 0; by < this.height; by += 20) {
                    const offset = (Math.floor(by / 20) % 2) * 10;
                    ctx.strokeRect(x + bx + offset, y + by, 20, 20);
                }
            }

            // 高光
            ctx.fillStyle = 'rgba(255,255,255,0.15)';
            ctx.fillRect(x, y, this.width, 4);
        } else if (this.type === 'question') {
            // 问号方块
            ctx.fillStyle = '#ffcc00';
            ctx.fillRect(x, y, this.width, this.height);

            ctx.strokeStyle = '#cc9900';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, this.width - 4, this.height - 4);

            ctx.fillStyle = '#ff8800';
            ctx.font = 'bold 24px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', x + this.width/2, y + this.height/2 + 2);
        } else if (this.type === 'pipe') {
            // 管道
            ctx.fillStyle = '#00aa00';
            ctx.fillRect(x, y, this.width, this.height);

            // 管道顶部
            ctx.fillStyle = '#00cc00';
            ctx.fillRect(x - 5, y, this.width + 10, 20);

            // 高光
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.fillRect(x + 4, y, 8, this.height);
        } else {
            // 普通平台
            ctx.fillStyle = '#888';
            ctx.fillRect(x, y, this.width, this.height);
            ctx.fillStyle = '#aaa';
            ctx.fillRect(x, y, this.width, 6);
        }
    }
}

// 目标旗杆
class Goal {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 200;
        this.reached = false;
        this.flagY = y + 10;
    }

    update() {
        if (this.reached && this.flagY < this.y + this.height - 40) {
            this.flagY += 3;
        }
    }

    draw(ctx) {
        const x = this.x - game.camera.x;

        // 旗杆
        ctx.fillStyle = '#888';
        ctx.fillRect(x + 8, this.y, 4, this.height);

        // 球顶
        ctx.fillStyle = '#ffcc00';
        ctx.beginPath();
        ctx.arc(x + 10, this.y, 8, 0, Math.PI * 2);
        ctx.fill();

        // 旗子
        ctx.fillStyle = '#ff0000';
        ctx.beginPath();
        ctx.moveTo(x + 12, this.flagY);
        ctx.lineTo(x + 52, this.flagY + 20);
        ctx.lineTo(x + 12, this.flagY + 40);
        ctx.closePath();
        ctx.fill();

        // 旗子边框
        ctx.strokeStyle = '#cc0000';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

// 粒子效果
function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        game.particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 8,
            vy: (Math.random() - 0.5) * 8 - 3,
            size: Math.random() * 5 + 2,
            color: color,
            life: 30 + Math.random() * 20
        });
    }
}

function updateParticles() {
    for (let i = game.particles.length - 1; i >= 0; i--) {
        const p = game.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2;
        p.life--;
        p.size *= 0.97;

        if (p.life <= 0 || p.size < 0.5) {
            game.particles.splice(i, 1);
        }
    }
}

function drawParticles(ctx) {
    for (let p of game.particles) {
        ctx.globalAlpha = p.life / 50;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - game.camera.x - p.size/2, p.y - p.size/2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
}

// 关卡数据
const LEVELS = [
    // 关卡 1 - 简单入门
    {
        playerStart: { x: 50, y: 300 },
        platforms: [
            // 地面
            { x: 0, y: 420, w: 3000, h: 80, type: 'ground' },

            // 平台
            { x: 300, y: 320, w: 120, h: 25, type: 'brick' },
            { x: 500, y: 260, w: 120, h: 25, type: 'question' },
            { x: 700, y: 300, w: 160, h: 25, type: 'brick' },
            { x: 1000, y: 280, w: 120, h: 25, type: 'question' },
            { x: 1200, y: 320, w: 200, h: 25, type: 'brick' },
            { x: 1500, y: 260, w: 160, h: 25, type: 'brick' },
            { x: 1800, y: 300, w: 120, h: 25, type: 'question' },

            // 管道
            { x: 850, y: 340, w: 40, h: 80, type: 'pipe' },
            { x: 1400, y: 310, w: 40, h: 110, type: 'pipe' },
            { x: 2100, y: 340, w: 40, h: 80, type: 'pipe' },
        ],
        enemies: [
            { x: 400, y: 385, type: 'goomba' },
            { x: 650, y: 385, type: 'goomba' },
            { x: 1100, y: 385, type: 'goomba' },
            { x: 1300, y: 385, type: 'goomba' },
            { x: 1600, y: 385, type: 'koopa' },
            { x: 1900, y: 385, type: 'goomba' },
        ],
        coins: [
            { x: 320, y: 280 },
            { x: 350, y: 280 },
            { x: 520, y: 220 },
            { x: 550, y: 220 },
            { x: 740, y: 260 },
            { x: 770, y: 260 },
            { x: 1240, y: 280 },
            { x: 1270, y: 280 },
            { x: 1300, y: 280 },
            { x: 1540, y: 220 },
            { x: 1570, y: 220 },
        ],
        goal: { x: 2400, y: 220 }
    },
    // 关卡 2 - 中等难度
    {
        playerStart: { x: 50, y: 300 },
        platforms: [
            { x: 0, y: 420, w: 800, h: 80, type: 'ground' },
            { x: 900, y: 420, w: 600, h: 80, type: 'ground' },
            { x: 1600, y: 420, w: 800, h: 80, type: 'ground' },
            { x: 2500, y: 420, w: 600, h: 80, type: 'ground' },

            // 浮空平台
            { x: 200, y: 300, w: 100, h: 25, type: 'brick' },
            { x: 400, y: 250, w: 100, h: 25, type: 'question' },
            { x: 600, y: 200, w: 100, h: 25, type: 'brick' },
            { x: 800, y: 300, w: 60, h: 120, type: 'pipe' },

            { x: 1000, y: 280, w: 120, h: 25, type: 'brick' },
            { x: 1200, y: 220, w: 120, h: 25, type: 'question' },
            { x: 1400, y: 280, w: 100, h: 25, type: 'brick' },

            { x: 1700, y: 300, w: 100, h: 25, type: 'brick' },
            { x: 1900, y: 250, w: 120, h: 25, type: 'question' },
            { x: 2100, y: 200, w: 100, h: 25, type: 'brick' },
            { x: 2200, y: 340, w: 60, h: 80, type: 'pipe' },

            { x: 2600, y: 300, w: 120, h: 25, type: 'brick' },
            { x: 2800, y: 250, w: 120, h: 25, type: 'question' },
        ],
        enemies: [
            { x: 300, y: 385, type: 'goomba' },
            { x: 500, y: 385, type: 'goomba' },
            { x: 950, y: 385, type: 'koopa' },
            { x: 1100, y: 385, type: 'goomba' },
            { x: 1300, y: 385, type: 'goomba' },
            { x: 1700, y: 385, type: 'koopa' },
            { x: 1850, y: 385, type: 'goomba' },
            { x: 2000, y: 385, type: 'goomba' },
            { x: 2600, y: 385, type: 'koopa' },
        ],
        coins: [
            { x: 220, y: 260 },
            { x: 250, y: 260 },
            { x: 420, y: 210 },
            { x: 450, y: 210 },
            { x: 620, y: 160 },
            { x: 650, y: 160 },
            { x: 1040, y: 240 },
            { x: 1070, y: 240 },
            { x: 1240, y: 180 },
            { x: 1270, y: 180 },
            { x: 1740, y: 260 },
            { x: 1770, y: 260 },
            { x: 1940, y: 210 },
            { x: 1970, y: 210 },
            { x: 2640, y: 260 },
            { x: 2670, y: 260 },
        ],
        goal: { x: 3000, y: 220 }
    },
    // 关卡 3 - 高难度
    {
        playerStart: { x: 50, y: 300 },
        platforms: [
            { x: 0, y: 420, w: 500, h: 80, type: 'ground' },
            { x: 600, y: 420, w: 400, h: 80, type: 'ground' },
            { x: 1100, y: 420, w: 500, h: 80, type: 'ground' },
            { x: 1700, y: 420, w: 400, h: 80, type: 'ground' },
            { x: 2200, y: 420, w: 500, h: 80, type: 'ground' },
            { x: 2800, y: 420, w: 400, h: 80, type: 'ground' },

            // 复杂平台布局
            { x: 150, y: 300, w: 80, h: 25, type: 'brick' },
            { x: 300, y: 240, w: 80, h: 25, type: 'question' },
            { x: 450, y: 180, w: 80, h: 25, type: 'brick' },

            { x: 700, y: 280, w: 100, h: 25, type: 'brick' },
            { x: 850, y: 220, w: 100, h: 25, type: 'question' },
            { x: 950, y: 340, w: 50, h: 80, type: 'pipe' },

            { x: 1200, y: 300, w: 80, h: 25, type: 'brick' },
            { x: 1350, y: 240, w: 100, h: 25, type: 'question' },
            { x: 1500, y: 180, w: 80, h: 25, type: 'brick' },

            { x: 1800, y: 280, w: 100, h: 25, type: 'brick' },
            { x: 1950, y: 220, w: 80, h: 25, type: 'question' },
            { x: 2050, y: 340, w: 50, h: 80, type: 'pipe' },

            { x: 2300, y: 300, w: 100, h: 25, type: 'brick' },
            { x: 2500, y: 240, w: 100, h: 25, type: 'question' },
            { x: 2700, y: 180, w: 80, h: 25, type: 'brick' },

            { x: 2900, y: 280, w: 100, h: 25, type: 'brick' },
            { x: 3050, y: 220, w: 100, h: 25, type: 'question' },
        ],
        enemies: [
            { x: 200, y: 385, type: 'goomba' },
            { x: 350, y: 385, type: 'goomba' },
            { x: 650, y: 385, type: 'koopa' },
            { x: 800, y: 385, type: 'goomba' },
            { x: 1150, y: 385, type: 'goomba' },
            { x: 1300, y: 385, type: 'koopa' },
            { x: 1450, y: 385, type: 'goomba' },
            { x: 1750, y: 385, type: 'koopa' },
            { x: 1900, y: 385, type: 'goomba' },
            { x: 2250, y: 385, type: 'goomba' },
            { x: 2400, y: 385, type: 'koopa' },
            { x: 2550, y: 385, type: 'goomba' },
            { x: 2850, y: 385, type: 'koopa' },
        ],
        coins: [
            { x: 170, y: 260 },
            { x: 320, y: 200 },
            { x: 470, y: 140 },
            { x: 720, y: 240 },
            { x: 870, y: 180 },
            { x: 1220, y: 260 },
            { x: 1380, y: 200 },
            { x: 1520, y: 140 },
            { x: 1820, y: 240 },
            { x: 1970, y: 180 },
            { x: 2320, y: 260 },
            { x: 2520, y: 200 },
            { x: 2720, y: 140 },
            { x: 2920, y: 240 },
            { x: 3070, y: 180 },
        ],
        goal: { x: 3200, y: 220 }
    }
];

// 初始化关卡
function loadLevel(levelNum) {
    const levelIndex = (levelNum - 1) % LEVELS.length;
    const levelData = LEVELS[levelIndex];

    game.platforms = [];
    game.enemies = [];
    game.coins = [];
    game.particles = [];
    game.goal = null;

    // 创建玩家
    game.player = new Player(levelData.playerStart.x, levelData.playerStart.y);

    // 创建平台
    for (let p of levelData.platforms) {
        game.platforms.push(new Platform(p.x, p.y, p.w, p.h, p.type));
    }

    // 创建敌人
    for (let e of levelData.enemies) {
        game.enemies.push(new Enemy(e.x, e.y, e.type));
    }

    // 创建金币
    for (let c of levelData.coins) {
        game.coins.push(new Coin(c.x, c.y));
    }

    // 创建目标
    game.goal = new Goal(levelData.goal.x, levelData.goal.y);

    game.camera.x = 0;
    game.levelData = levelData;
}

// 重生
function respawn() {
    game.player.x = game.levelData.playerStart.x;
    game.player.y = game.levelData.playerStart.y;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.dead = false;
    game.player.invincible = 120;
    game.camera.x = 0;
}

// 游戏结束
function gameOver() {
    game.running = false;
    document.getElementById('finalScore').textContent = game.score;
    document.getElementById('gameOverScreen').style.display = 'flex';
}

// 过关
function levelComplete() {
    game.running = false;
    document.getElementById('winScore').textContent = game.score;
    document.getElementById('winScreen').style.display = 'flex';
}

// 碰撞检测
function checkCollisions() {
    const player = game.player;
    if (player.dead) return;

    // 检查敌人
    for (let enemy of game.enemies) {
        if (!enemy.alive) continue;

        if (player.collidesWith(enemy)) {
            // 从上方踩踏
            if (player.vy > 0 && player.y + player.height - 10 < enemy.y + enemy.height/2) {
                enemy.stomp();
                player.vy = CONFIG.JUMP_FORCE * 0.6;
                game.score += 200;
            } else if (player.invincible <= 0) {
                player.die();
            }
        }
    }

    // 检查金币
    for (let coin of game.coins) {
        if (coin.collected) continue;

        if (player.x < coin.x + coin.size &&
            player.x + player.width > coin.x &&
            player.y < coin.y + coin.size &&
            player.y + player.height > coin.y) {
            coin.collect();
        }
    }

    // 检查目标
    if (game.goal && !game.goal.reached) {
        if (player.x + player.width > game.goal.x &&
            player.x < game.goal.x + game.goal.width) {
            game.goal.reached = true;
            game.score += 1000;
            createParticles(game.goal.x + 10, game.goal.flagY, '#ffcc00', 20);
            setTimeout(() => {
                game.level++;
                if (game.level > 3) {
                    levelComplete();
                } else {
                    document.getElementById('level').textContent = game.level;
                    loadLevel(game.level);
                    game.running = true;
                    requestAnimationFrame(gameLoop);
                }
            }, 2000);
        }
    }
}

// 更新相机
function updateCamera() {
    const targetX = game.player.x - game.canvas.width * 0.3;
    game.camera.x += (targetX - game.camera.x) * 0.1;
    game.camera.x = Math.max(0, game.camera.x);
}

// 绘制背景
function drawBackground(ctx) {
    // 天空渐变
    const gradient = ctx.createLinearGradient(0, 0, 0, game.canvas.height);
    gradient.addColorStop(0, '#5c94fc');
    gradient.addColorStop(0.7, '#87CEEB');
    gradient.addColorStop(1, '#b0d4f1');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, game.canvas.width, game.canvas.height);

    // 云朵
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    const cloudOffset = game.camera.x * 0.2;
    drawCloud(ctx, 100 - cloudOffset % 900, 60);
    drawCloud(ctx, 350 - cloudOffset % 900, 90);
    drawCloud(ctx, 600 - cloudOffset % 900, 50);
    drawCloud(ctx, 850 - cloudOffset % 900, 80);

    // 远山
    ctx.fillStyle = '#4a7c4f';
    ctx.beginPath();
    ctx.moveTo(0, 380);
    for (let x = 0; x <= game.canvas.width; x += 50) {
        const hillX = x - (game.camera.x * 0.1) % 200;
        ctx.lineTo(x, 350 + Math.sin(hillX * 0.02) * 40);
    }
    ctx.lineTo(game.canvas.width, game.canvas.height);
    ctx.lineTo(0, game.canvas.height);
    ctx.closePath();
    ctx.fill();

    // 近山
    ctx.fillStyle = '#2d5a2e';
    ctx.beginPath();
    ctx.moveTo(0, 400);
    for (let x = 0; x <= game.canvas.width; x += 40) {
        const hillX = x - (game.camera.x * 0.3) % 160;
        ctx.lineTo(x, 380 + Math.sin(hillX * 0.025) * 30);
    }
    ctx.lineTo(game.canvas.width, game.canvas.height);
    ctx.lineTo(0, game.canvas.height);
    ctx.closePath();
    ctx.fill();
}

function drawCloud(ctx, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 25, 0, Math.PI * 2);
    ctx.arc(x + 25, y - 10, 30, 0, Math.PI * 2);
    ctx.arc(x + 55, y, 25, 0, Math.PI * 2);
    ctx.arc(x + 25, y + 5, 20, 0, Math.PI * 2);
    ctx.fill();
}

// 游戏循环
function gameLoop() {
    if (!game.running) return;

    const ctx = game.ctx;
    ctx.clearRect(0, 0, game.canvas.width, game.canvas.height);

    // 绘制背景
    drawBackground(ctx);

    // 更新
    game.player.update();
    game.enemies.forEach(e => e.update());
    game.coins.forEach(c => c.update());
    if (game.goal) game.goal.update();
    updateParticles();
    checkCollisions();
    updateCamera();

    // 绘制
    game.platforms.forEach(p => p.draw(ctx));
    game.coins.forEach(c => c.draw(ctx));
    game.enemies.forEach(e => e.draw(ctx));
    if (game.goal) game.goal.draw(ctx);
    game.player.draw(ctx);
    drawParticles(ctx);

    // 更新UI
    document.getElementById('score').textContent = game.score;
    document.getElementById('lives').textContent = '❤'.repeat(Math.max(0, game.lives));

    requestAnimationFrame(gameLoop);
}

// 开始游戏
function startGame() {
    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';
    document.getElementById('winScreen').style.display = 'none';

    game.canvas = document.getElementById('gameCanvas');
    game.ctx = game.canvas.getContext('2d');
    game.score = 0;
    game.lives = 3;
    game.level = 1;
    game.running = true;

    document.getElementById('level').textContent = game.level;
    loadLevel(game.level);

    requestAnimationFrame(gameLoop);
}

// 键盘事件
document.addEventListener('keydown', (e) => {
    game.keys[e.code] = true;
    // 防止默认滚动
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    game.keys[e.code] = false;
});

// 窗口失去焦点时暂停
window.addEventListener('blur', () => {
    game.keys = {};
});
