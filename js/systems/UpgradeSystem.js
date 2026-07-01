/**
 * UpgradeSystem 升级系统
 * 基于幸运值的稀有度系统
 * 稀有度越高，出现更强力的升级选项
 */

// ─── 稀有度定义 ─────────────────────────────────
const RARITY = {
    common:    { name: '普通', color: '#aaaaaa', border: '#666666', luckWeight: 65 },
    rare:      { name: '稀有', color: '#4fc3f7', border: '#2196f3', luckWeight: 25 },
    epic:      { name: '史诗', color: '#ab47bc', border: '#9c27b0', luckWeight: 6 },
    legendary: { name: '传说', color: '#ffd700', border: '#ff9800', luckWeight: 1 },
};

// ─── 升级选项池 ─────────────────────────────────
function getUpgradePool(player) {
    const pool = [];

    // ── 普通选项 ──
    pool.push({
        id: 'hp_up', rarity: 'common', icon: '❤️', name: '生命强化',
        desc: '永久提升最大生命值', valueText: `HP +25`,
        apply: (p) => { p.maxHp += 25; },
    });
    pool.push({
        id: 'speed_up', rarity: 'common', icon: '🏃', name: '疾风之靴',
        desc: '永久提升移动速度', valueText: `速度 +20`,
        apply: (p) => { p.speed += 20; },
    });
    pool.push({
        id: 'armor_up', rarity: 'common', icon: '🛡️', name: '铁壁护甲',
        desc: '永久提升护甲减伤', valueText: `护甲 +8`,
        apply: (p) => { p.armor += 8; },
    });
    pool.push({
        id: 'regen_up', rarity: 'rare', icon: '💚', name: '生命恢复',
        desc: '每5秒恢复生命值', valueText: `回血 +3/5秒`,
        apply: (p) => { p.regen += 3; },
    });
    pool.push({
        id: 'luck_up', rarity: 'common', icon: '🍀', name: '幸运草',
        desc: '提升幸运值，增加高级选项概率', valueText: `幸运 +5`,
        apply: (p) => { p.luck += 5; },
    });
    pool.push({
        id: 'atkspd_up', rarity: 'common', icon: '⚡', name: '疾风之力',
        desc: '提升所有攻击速度', valueText: `攻速 +8%`,
        apply: (p) => { p.attackSpeedBonus += 8; },
    });

    // ── 稀有选项 ──
    pool.push({
        id: 'rare_hp', rarity: 'rare', icon: '💖', name: '生命涌泉',
        desc: '大幅提升最大生命值', valueText: `HP +50`,
        apply: (p) => { p.maxHp += 50; },
    });
    pool.push({
        id: 'rare_regen', rarity: 'epic', icon: '🌿', name: '自然愈合',
        desc: '大幅提升生命恢复', valueText: `回血 +8/5秒`,
        apply: (p) => { p.regen += 8; },
    });
    pool.push({
        id: 'rare_luck', rarity: 'rare', icon: '✨', name: '幸运之星',
        desc: '大幅提升幸运值', valueText: `幸运 +12`,
        apply: (p) => { p.luck += 12; },
    });
    pool.push({
        id: 'rare_atkspd', rarity: 'rare', icon: '⚡', name: '闪电之速',
        desc: '大幅提升攻击速度', valueText: `攻速 +15%`,
        apply: (p) => { p.attackSpeedBonus += 15; },
    });

    // ── 攻击升级选项（动态生成）──
    for (const attack of player.attacks) {
        if (attack.level < attack.maxLevel) {
            const entry = ATTACK_REGISTRY[attack.id];
            pool.push({
                id: `upgrade_attack_${attack.id}`,
                rarity: attack.level >= 7 ? 'epic' : attack.level >= 4 ? 'rare' : 'common',
                icon: entry.icon,
                name: `${entry.name} 强化`,
                desc: `${entry.name} 升至 Lv.${attack.level + 1}`,
                valueText: `等级 ${attack.level} → ${attack.level + 1}`,
                apply: (p) => { p.upgradeAttack(attack.id); },
            });
        }
    }

    // ── 新攻击解锁选项 ──
    const ownedIds = player.attacks.map(a => a.id);
    for (const [id, entry] of Object.entries(ATTACK_REGISTRY)) {
        if (!ownedIds.includes(id)) {
            pool.push({
                id: `unlock_attack_${id}`,
                rarity: entry.rarity,
                icon: entry.icon,
                name: `解锁 ${entry.name}`,
                desc: entry.desc,
                valueText: '新攻击！',
                apply: (p) => { p.addAttack(id); },
            });
        }
    }

    // ── 史诗选项 ──
    pool.push({
        id: 'epic_power', rarity: 'epic', icon: '⚡', name: '全能之力',
        desc: '大幅提升所有基础属性', valueText: `全属性 +15`,
        apply: (p) => { p.maxHp += 15; p.speed += 15; p.armor += 15; },
    });
    pool.push({
        id: 'epic_regen_armor', rarity: 'epic', icon: '🔰', name: '不灭之躯',
        desc: '大幅提升护甲和恢复', valueText: `护甲 +15 & 回血 +6/5秒`,
        apply: (p) => { p.armor += 15; p.regen += 6; },
    });

    // ── 传说选项 ──
    pool.push({
        id: 'legend_luck', rarity: 'legendary', icon: '🌈', name: '命运之轮',
        desc: '巨额幸运值提升', valueText: `幸运 +25`,
        apply: (p) => { p.luck += 25; },
    });
    pool.push({
        id: 'legend_power', rarity: 'legendary', icon: '🔥', name: '天神下凡',
        desc: '巨额提升所有属性', valueText: `全属性 +30`,
        apply: (p) => { p.maxHp += 30; p.speed += 30; p.armor += 20; p.luck += 5; },
    });
    pool.push({
        id: 'legend_regen', rarity: 'legendary', icon: '💎', name: '永恒之血',
        desc: '获得强大的生命恢复', valueText: `回血 +20/5秒`,
        apply: (p) => { p.regen += 20; },
    });

    return pool;
}


// ─── 升级系统主类 ────────────────────────────────
class UpgradeSystem {
    constructor(scene) {
        this.scene = scene;
        this.isShowing = false;

        this.overlay = document.getElementById('upgrade-overlay');
        this.optionsContainer = document.getElementById('upgrade-options');
    }

    show() {
        if (this.isShowing) return;
        this.isShowing = true;

        this.scene.physics.pause();

        const player = this.scene.player;
        const options = this.selectOptions(player);

        this.optionsContainer.innerHTML = '';

        for (const option of options) {
            const rarityInfo = RARITY[option.rarity];
            const card = document.createElement('div');
            card.className = 'upgrade-card';
            card.style.borderColor = rarityInfo.border;
            card.innerHTML = `
                <div class="rarity-tag" style="color:${rarityInfo.color}">[${rarityInfo.name}]</div>
                <div class="icon">${option.icon}</div>
                <div class="name" style="color:${rarityInfo.color}">${option.name}</div>
                <div class="desc">${option.desc}</div>
                <div class="value">${option.valueText}</div>
            `;
            card.addEventListener('click', () => this.selectOption(option));
            this.optionsContainer.appendChild(card);
        }

        this.overlay.classList.remove('hidden');
    }

    /**
     * 根据幸运值选择稀有度
     */
    rollRarity(luck) {
        // 计算权重（幸运值影响高级稀有度概率）
        const weights = {};
        let totalWeight = 0;

        for (const [key, rarity] of Object.entries(RARITY)) {
            // 幸运值对高级稀有度加成更大
            const luckMultiplier = key === 'legendary' ? 1 + luck * 0.04 :
                                   key === 'epic' ? 1 + luck * 0.025 :
                                   key === 'rare' ? 1 + luck * 0.01 :
                                   1; // 普通不受幸运影响
            weights[key] = rarity.luckWeight * luckMultiplier;
            totalWeight += weights[key];
        }

        // 随机抽取
        let roll = Math.random() * totalWeight;
        for (const [key, weight] of Object.entries(weights)) {
            roll -= weight;
            if (roll <= 0) return key;
        }
        return 'common';
    }

    /**
     * 选择升级选项（3个，基于稀有度 + 权重）
     */
    selectOptions(player) {
        const pool = getUpgradePool(player);

        // 给每个选项加权重：攻击升级 x2，解锁新攻击 x0.25，属性增强 x0.6
        for (const opt of pool) {
            if (opt.id.startsWith('upgrade_attack_')) {
                opt._weight = 2.0;
            } else if (opt.id.startsWith('unlock_attack_')) {
                opt._weight = 0.25;
            } else {
                opt._weight = 0.6;
            }
        }

        const selected = [];
        const usedIds = new Set();

        for (let i = 0; i < 3; i++) {
            const targetRarity = this.rollRarity(player.luck);

            // 先找匹配稀有度的
            let candidates = pool.filter(o =>
                o.rarity === targetRarity && !usedIds.has(o.id)
            );

            // 如果没有匹配的，降级找
            if (candidates.length === 0) {
                candidates = pool.filter(o =>
                    !usedIds.has(o.id) &&
                    (targetRarity === 'legendary' || o.rarity !== 'legendary')
                );
            }

            // 还是没有就随便选
            if (candidates.length === 0) {
                candidates = pool.filter(o => !usedIds.has(o.id));
            }

            if (candidates.length > 0) {
                const pick = this.weightedPick(candidates);
                selected.push(pick);
                usedIds.add(pick.id);
            }
        }

        // 按稀有度排序（高稀有度在前）
        const rarityOrder = { legendary: 0, epic: 1, rare: 2, common: 3 };
        selected.sort((a, b) => rarityOrder[a.rarity] - rarityOrder[b.rarity]);

        return selected;
    }

    /**
     * 加权随机选取
     */
    weightedPick(items) {
        let total = 0;
        for (const item of items) total += (item._weight || 1);
        let roll = Math.random() * total;
        for (const item of items) {
            roll -= (item._weight || 1);
            if (roll <= 0) return item;
        }
        return items[items.length - 1];
    }

    selectOption(option) {
        option.apply(this.scene.player);

        this.overlay.classList.add('hidden');
        this.isShowing = false;

        this.scene.physics.resume();
        this.scene.cameras.main.flash(300, 255, 215, 0, true);
    }

    destroy() {
        this.overlay.classList.add('hidden');
        this.isShowing = false;
    }
}
