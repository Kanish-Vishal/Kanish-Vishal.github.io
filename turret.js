const UNIT_CONFIG = {
    combat: {
        label: 'Combat Turret',
        shortLabel: 'Combat',
        baseCost: 60,
        costStep: 5,
        maxCost: 110,
        baseHp: 120,
        hpStep: 50,
        baseDamage: 25,
        damageStep: 12,
        baseRange: 125,
        rangeStep: 10,
        baseFireRate: 20,
        minFireRate: 8,
        fireRateStep: 2,
        upgradeBaseCost: 45,
        upgradeCostStep: 25
    },
    bank: {
        label: 'Bank',
        shortLabel: 'Bank',
        baseCost: 90,
        costStep: 15,
        maxCost: 180,
        baseHp: 180,
        hpStep: 80,
        baseIncome: 45,
        incomeStep: 30,
        baseInterval: 300,
        intervalStep: 15,
        minInterval: 180,
        upgradeBaseCost: 60,
        upgradeCostStep: 35
    },
    mortar: {
        label: 'Ranged Mortar',
        shortLabel: 'Mortar',
        baseCost: 110,
        costStep: 10,
        maxCost: 190,
        baseHp: 140,
        hpStep: 55,
        baseDamage: 45,
        damageStep: 22,
        baseRange: 280,
        rangeStep: 20,
        baseSplash: 52,
        splashStep: 6,
        baseFireRate: 90,
        minFireRate: 45,
        fireRateStep: 6,
        upgradeBaseCost: 75,
        upgradeCostStep: 35
    },
    tank: {
        label: 'Roving Tank',
        shortLabel: 'Tank',
        baseCost: 120,
        costStep: 15,
        maxCost: 210,
        baseHp: 220,
        hpStep: 90,
        baseDamage: 32,
        damageStep: 16,
        baseRange: 135,
        rangeStep: 12,
        baseFireRate: 30,
        minFireRate: 16,
        fireRateStep: 2,
        baseSpeed: 1.6,
        speedStep: 0.12,
        maxSpeed: 2.8,
        upgradeBaseCost: 70,
        upgradeCostStep: 35
    }
};

function createStructure(type, x, y) {
    let cfg = UNIT_CONFIG[type];
    let structure = {
        x: x,
        y: y,
        type: type,
        level: 1,
        hp: cfg.baseHp,
        maxHp: cfg.baseHp,
        damageFlash: 0,
        lastFireFrame: 0
    };

    if (type === 'combat') {
        structure.range = cfg.baseRange;
        structure.damage = cfg.baseDamage;
        structure.fireRate = cfg.baseFireRate;
        structure.aimAngle = 0;
    } else if (type === 'mortar') {
        structure.range = cfg.baseRange;
        structure.damage = cfg.baseDamage;
        structure.splashRadius = cfg.baseSplash;
        structure.fireRate = cfg.baseFireRate;
        structure.aimAngle = 0;
    } else if (type === 'bank') {
        structure.moneyGeneration = cfg.baseIncome;
        structure.moneyInterval = cfg.baseInterval;
        structure.lastMoneyTime = frameCount;
    }

    // Claim immediate 3x3 territory around newly built structure
    let gx = floor(x / cellSize);
    let gy = floor(y / cellSize);
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            let cx = gx + dx;
            let cy = gy + dy;
            if (cx >= 0 && cx < mapCols && cy >= 0 && cy < mapRows &&
                window.terrainGrid && window.terrainGrid[cx][cy] !== 'rock') {
                territory[cx][cy] = 'player';
            }
        }
    }

    return structure;
}

function getUpgradeCost(entity) {
    if (!entity || !UNIT_CONFIG[entity.type]) return Infinity;
    let cfg = UNIT_CONFIG[entity.type];
    return cfg.upgradeBaseCost + (entity.level - 1) * cfg.upgradeCostStep;
}

function getUpgradePreview(entity) {
    if (!entity || !UNIT_CONFIG[entity.type]) return '';
    let cfg = UNIT_CONFIG[entity.type];
    if (entity.type === 'bank') {
        return `+${cfg.hpStep} HP, +$${cfg.incomeStep} Income`;
    } else if (entity.type === 'mortar') {
        return `+${cfg.hpStep} HP, +${cfg.damageStep} DMG, +${cfg.splashStep} Splash`;
    } else if (entity.type === 'tank') {
        return `+${cfg.hpStep} HP, +${cfg.damageStep} DMG, +Speed`;
    }
    return `+${cfg.hpStep} HP, +${cfg.damageStep} DMG, +${cfg.rangeStep} RNG`;
}

function upgradeEntity(entity) {
    if (!entity || !UNIT_CONFIG[entity.type]) return false;
    let cost = getUpgradeCost(entity);
    if (gameState.money < cost) return false;

    let cfg = UNIT_CONFIG[entity.type];
    gameState.money -= cost;
    entity.level++;

    entity.maxHp += cfg.hpStep;
    entity.hp = min(entity.maxHp, entity.hp + cfg.hpStep + round(entity.maxHp * 0.15));

    if (entity.type === 'combat') {
        entity.damage += cfg.damageStep;
        entity.range += cfg.rangeStep;
        entity.fireRate = max(cfg.minFireRate, entity.fireRate - cfg.fireRateStep);
    } else if (entity.type === 'mortar') {
        entity.damage += cfg.damageStep;
        entity.range += cfg.rangeStep;
        entity.splashRadius += cfg.splashStep;
        entity.fireRate = max(cfg.minFireRate, entity.fireRate - cfg.fireRateStep);
    } else if (entity.type === 'bank') {
        entity.moneyGeneration += cfg.incomeStep;
        entity.moneyInterval = max(cfg.minInterval, entity.moneyInterval - cfg.intervalStep);
    } else if (entity.type === 'tank') {
        entity.damage += cfg.damageStep;
        entity.range += cfg.rangeStep;
        entity.speed = min(cfg.maxSpeed, entity.speed + cfg.speedStep);
        entity.fireRate = max(cfg.minFireRate, entity.fireRate - cfg.fireRateStep);
    }

    if (typeof floatingTexts !== 'undefined') {
        floatingTexts.push({
            x: entity.x,
            y: entity.y - 20,
            text: `Lv.${entity.level}!`,
            color: [120, 220, 255],
            life: 40,
            maxLife: 40
        });
    }

    return true;
}

function destroyStructure(turret) {
    let index = turrets.indexOf(turret);
    if (index > -1) {
        explosions.push({
            x: turret.x,
            y: turret.y,
            radius: 0,
            maxRadius: 60,
            life: 45,
            maxLife: 45
        });
        turrets.splice(index, 1);
    }
    if (typeof selectedEntity !== 'undefined' && selectedEntity === turret) {
        selectedEntity = null;
    }
}

function updateTurret(turret) {
    if (turret.damageFlash > 0) turret.damageFlash--;

    // Territory corrosion damage when >= 30% of surrounding 3x3 tiles are alien
    let gridX = floor(turret.x / cellSize);
    let gridY = floor(turret.y / cellSize);

    if (gridX >= 0 && gridX < mapCols && gridY >= 0 && gridY < mapRows) {
        let alienTileCount = 0;
        let totalTilesChecked = 0;

        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                let checkX = gridX + dx;
                let checkY = gridY + dy;

                if (checkX >= 0 && checkX < mapCols && checkY >= 0 && checkY < mapRows) {
                    totalTilesChecked++;
                    if (territory[checkX][checkY] === 'alien') {
                        alienTileCount++;
                    }
                }
            }
        }

        let alienPercentage = totalTilesChecked > 0 ? (alienTileCount / totalTilesChecked) : 0;
        if (alienPercentage >= 0.3) {
            // Corrosion drains HP over time instead of instant destruction
            turret.hp -= (0.2 + alienPercentage * 0.35);
        }
    }

    if (turret.hp <= 0) {
        destroyStructure(turret);
        return;
    }

    if (turret.type === 'combat') {
        let nearest = null;
        let minDist = turret.range;

        for (let alien of aliens) {
            let d = sqrt((alien.x - turret.x) ** 2 + (alien.y - turret.y) ** 2);
            if (d < minDist && hasLineOfSight(turret.x, turret.y, alien.x, alien.y)) {
                nearest = alien;
                minDist = d;
            }
        }

        if (nearest) {
            turret.aimAngle = atan2(nearest.y - turret.y, nearest.x - turret.x);
            if (frameCount - turret.lastFireFrame >= turret.fireRate) {
                turret.lastFireFrame = frameCount;
                projectiles.push({
                    type: 'bullet',
                    x: turret.x,
                    y: turret.y,
                    target: nearest,
                    speed: 7,
                    damage: turret.damage,
                    life: 100
                });
            }
        }
    } else if (turret.type === 'mortar') {
        // Ranged mortar fires over walls and prioritizes alien clusters within range
        let bestTarget = null;
        let bestScore = -1;

        for (let alien of aliens) {
            let d = sqrt((alien.x - turret.x) ** 2 + (alien.y - turret.y) ** 2);
            if (d <= turret.range) {
                let clusterCount = 0;
                for (let other of aliens) {
                    let od = sqrt((other.x - alien.x) ** 2 + (other.y - alien.y) ** 2);
                    if (od <= turret.splashRadius) clusterCount++;
                }
                let score = clusterCount * 100 - d * 0.1;
                if (score > bestScore) {
                    bestScore = score;
                    bestTarget = alien;
                }
            }
        }

        if (bestTarget) {
            turret.aimAngle = atan2(bestTarget.y - turret.y, bestTarget.x - turret.x);
            if (frameCount - turret.lastFireFrame >= turret.fireRate) {
                turret.lastFireFrame = frameCount;
                let distToTarget = sqrt((bestTarget.x - turret.x) ** 2 + (bestTarget.y - turret.y) ** 2);
                let flightFrames = constrain(round(distToTarget / 4.2), 22, 65);
                projectiles.push({
                    type: 'mortar',
                    startX: turret.x,
                    startY: turret.y,
                    x: turret.x,
                    y: turret.y,
                    targetX: bestTarget.x,
                    targetY: bestTarget.y,
                    progress: 0,
                    duration: flightFrames,
                    arcHeight: constrain(distToTarget * 0.35, 30, 95),
                    splashRadius: turret.splashRadius,
                    damage: turret.damage,
                    life: flightFrames + 5
                });
            }
        }
    } else if (turret.type === 'bank') {
        if (gameState.waveActive && frameCount - turret.lastMoneyTime >= turret.moneyInterval) {
            gameState.money += turret.moneyGeneration;
            turret.lastMoneyTime = frameCount;
            if (typeof floatingTexts !== 'undefined') {
                floatingTexts.push({
                    x: turret.x,
                    y: turret.y - 16,
                    text: `+$${turret.moneyGeneration}`,
                    color: [255, 225, 70],
                    life: 45,
                    maxLife: 45
                });
            }
        }
    }
}

function updateProjectile(projectile) {
    if (projectile.type === 'mortar') {
        projectile.progress += 1 / projectile.duration;
        let t = min(1, projectile.progress);
        projectile.x = lerp(projectile.startX, projectile.targetX, t);
        projectile.y = lerp(projectile.startY, projectile.targetY, t);

        if (t >= 1) {
            // Mortar impact: AoE splash damage regardless of walls
            for (let alien of aliens) {
                let d = sqrt((alien.x - projectile.targetX) ** 2 + (alien.y - projectile.targetY) ** 2);
                if (d <= projectile.splashRadius) {
                    let falloff = map(d, 0, projectile.splashRadius, 1.0, 0.65);
                    alien.health -= projectile.damage * falloff;
                }
            }

            explosions.push({
                x: projectile.targetX,
                y: projectile.targetY,
                radius: 0,
                maxRadius: projectile.splashRadius,
                life: 28,
                maxLife: 28
            });
            projectile.life = 0;
            return;
        }

        projectile.life--;
        return;
    }

    // Direct projectile ('bullet' or 'tankShell')
    if (projectile.target && projectile.target.health > 0) {
        let dx = projectile.target.x - projectile.x;
        let dy = projectile.target.y - projectile.y;
        let d = sqrt(dx * dx + dy * dy);

        if (d < 10) {
            projectile.target.health -= projectile.damage;
            projectile.life = 0;
        } else {
            let nextX = projectile.x + (dx / d) * projectile.speed;
            let nextY = projectile.y + (dy / d) * projectile.speed;

            if (checkObstacleCollision(nextX, nextY)) {
                projectile.life = 0;
                explosions.push({
                    x: projectile.x,
                    y: projectile.y,
                    radius: 0,
                    maxRadius: 16,
                    life: 20,
                    maxLife: 20
                });
            } else {
                projectile.x = nextX;
                projectile.y = nextY;
            }
        }
    } else {
        projectile.life = 0;
    }

    projectile.life--;
}

function hasLineOfSight(startX, startY, endX, endY) {
    let steps = max(abs(endX - startX), abs(endY - startY));
    if (steps === 0) return true;
    let stepX = (endX - startX) / steps;
    let stepY = (endY - startY) / steps;

    for (let i = 0; i <= steps; i++) {
        let checkX = startX + stepX * i;
        let checkY = startY + stepY * i;

        if (checkObstacleCollision(checkX, checkY)) {
            return false;
        }
    }

    return true;
}
