// Game variables
let gameState = {
    state: 'intro',
    wave: 1,
    waveActive: false,
    money: 250,
    aliensKilled: 0
};

let territory = [];
let aliens = [];
let turrets = [];
let tanks = [];
let projectiles = [];
let alienGenes = [];
let capturedPercent = 0;
let explosions = [];
let floatingTexts = [];

let mapWidth = 800;
let mapHeight = 600;
let cellSize = 20;
let mapCols, mapRows;
let obstacles = [];
const GRID_SIZE = 25;

let selectedTurretType = 'combat';
let selectedEntity = null;

let unitCosts = {
    combat: 60,
    bank: 90,
    mortar: 110,
    tank: 120
};

const BUILD_TYPES = ['combat', 'bank', 'mortar', 'tank'];
let lastTouchHandledMs = -1000;

function isCompactScreen() {
    return width < 480;
}

function getHUDRect() {
    let w = min(444, width - 16);
    let h = isCompactScreen() ? 174 : 162;
    return { x: 8, y: 8, w: w, h: h };
}

function getBuildButtonRect(index) {
    let hud = getHUDRect();
    let pad = 8;
    let gap = 6;
    let btnW = (hud.w - pad * 2 - gap * 3) / 4;
    let btnH = isCompactScreen() ? 40 : 34;
    let y = isCompactScreen() ? hud.y + 62 : hud.y + 56;
    return {
        x: hud.x + pad + index * (btnW + gap),
        y: y,
        w: btnW,
        h: btnH
    };
}

function getStartWaveButtonRect() {
    let hud = getHUDRect();
    let restartBtn = getRestartButtonRect();
    let w = min(215, restartBtn.x - hud.x - 16);
    let h = isCompactScreen() ? 32 : 28;
    return { x: hud.x + 8, y: hud.y + hud.h - h - 8, w: w, h: h };
}

function getRestartButtonRect() {
    let hud = getHUDRect();
    let w = isCompactScreen() ? 86 : 92;
    let h = isCompactScreen() ? 32 : 28;
    return { x: hud.x + hud.w - w - 8, y: hud.y + hud.h - h - 8, w: w, h: h };
}

function getInspectorRect() {
    let w = min(340, width - 16);
    let h = isCompactScreen() ? 154 : 146;
    return { x: 8, y: height - h - 8, w: w, h: h };
}

function getUpgradeButtonRect() {
    let panel = getInspectorRect();
    let closeW = isCompactScreen() ? 92 : 100;
    let btnH = isCompactScreen() ? 34 : 30;
    return {
        x: panel.x + 10,
        y: panel.y + panel.h - btnH - 10,
        w: panel.w - closeW - 28,
        h: btnH
    };
}

function getDeselectButtonRect() {
    let panel = getInspectorRect();
    let closeW = isCompactScreen() ? 92 : 100;
    let btnH = isCompactScreen() ? 34 : 30;
    return {
        x: panel.x + panel.w - closeW - 10,
        y: panel.y + panel.h - btnH - 10,
        w: closeW,
        h: btnH
    };
}

function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function isPointInHUD(px, py) {
    if (pointInRect(px, py, getHUDRect())) return true;
    if (selectedEntity && pointInRect(px, py, getInspectorRect())) return true;
    return false;
}

function windowResized() {
    resizeCanvas(windowWidth, windowHeight);

    mapWidth = width;
    mapHeight = height;
    let oldCols = mapCols || 0;
    let oldRows = mapRows || 0;
    mapCols = Math.ceil(mapWidth / cellSize);
    mapRows = Math.ceil(mapHeight / cellSize);

    gameState.basePosition = { x: width - 100, y: height / 2 };
    gameState.spawnPosition = { x: 100, y: height / 2 };

    if (gameState.state === 'intro') {
        initializeTerritory();
        generateMap();
    } else if (window.terrainGrid && territory) {
        // Safely expand grid arrays when rotating a mobile screen mid-game
        for (let i = 0; i < mapCols; i++) {
            if (i >= oldCols) {
                window.terrainGrid[i] = [];
                territory[i] = [];
            }
            for (let j = 0; j < mapRows; j++) {
                if (i >= oldCols || j >= oldRows || !window.terrainGrid[i][j]) {
                    window.terrainGrid[i][j] = 'ground';
                }
                if (i >= oldCols || j >= oldRows || !territory[i][j]) {
                    territory[i][j] = 'neutral';
                }
            }
        }
        rebuildObstaclesAndWalkable();
    }
}

function setup() {
    createCanvas(windowWidth, windowHeight);
    mapWidth = width;
    mapHeight = height;
    mapCols = Math.ceil(mapWidth / cellSize);
    mapRows = Math.ceil(mapHeight / cellSize);
    gameState.basePosition = { x: width - 100, y: height / 2 };
    gameState.spawnPosition = { x: 100, y: height / 2 };

    resetGameState('intro');
}

function resetGameState(targetState) {
    gameState.state = targetState;
    gameState.wave = 1;
    gameState.waveActive = false;
    gameState.money = 250;
    gameState.aliensKilled = 0;

    aliens = [];
    turrets = [];
    tanks = [];
    projectiles = [];
    explosions = [];
    floatingTexts = [];
    capturedPercent = 0;
    aliensToSpawn = 0;
    spawnTimer = 0;
    spawnDelay = 85;
    selectedTurretType = 'combat';
    selectedEntity = null;

    unitCosts = {
        combat: UNIT_CONFIG.combat.baseCost,
        bank: UNIT_CONFIG.bank.baseCost,
        mortar: UNIT_CONFIG.mortar.baseCost,
        tank: UNIT_CONFIG.tank.baseCost
    };

    initializeTerritory();
    generateMap();
    initializeAlienGenes();
}

function draw() {
    background(50);
    if (gameState.state === 'intro') {
        drawIntro();
    } else if (gameState.state === 'playing') {
        updateGame();
        drawGame();
        checkGameOver();
    } else if (gameState.state === 'gameWin') {
        drawGameWin();
    } else {
        drawGameOver();
    }
}

function drawGame() {
    // Draw terrain grid
    if (window.terrainGrid) {
        let tileColors = {
            ground: [34, 139, 34],
            rock: [95, 95, 100]
        };

        for (let i = 0; i < mapCols; i++) {
            for (let j = 0; j < mapRows; j++) {
                let tileType = window.terrainGrid[i][j];
                let col = tileColors[tileType] || [34, 139, 34];
                fill(col[0], col[1], col[2]);
                noStroke();
                rect(i * cellSize, j * cellSize, cellSize, cellSize);
            }
        }
    }

    // Draw territory overlay
    for (let i = 0; i < mapCols; i++) {
        for (let j = 0; j < mapRows; j++) {
            if (territory[i][j] === 'alien') {
                fill(255, 0, 0, 95);
                rect(i * cellSize, j * cellSize, cellSize, cellSize);
            } else if (territory[i][j] === 'player') {
                fill(0, 255, 100, 65);
                rect(i * cellSize, j * cellSize, cellSize, cellSize);
            }
        }
    }

    // Draw aliens
    for (let alien of aliens) {
        fill(235, 35, 35);
        stroke(120, 0, 0);
        strokeWeight(1);
        ellipse(alien.x, alien.y, 14, 14);
        noStroke();

        // Alien HP bar
        fill(40, 40, 40, 200);
        rect(alien.x - 10, alien.y - 16, 20, 3);
        fill(0, 255, 80);
        let hpRatio = constrain(alien.health / alien.maxHealth, 0, 1);
        rect(alien.x - 10, alien.y - 16, 20 * hpRatio, 3);
    }

    // Draw stationary structures
    for (let turret of turrets) {
        drawStructure(turret);
    }

    // Draw roving tanks
    for (let tank of tanks) {
        drawTank(tank);
    }

    // Draw explosions
    for (let explosion of explosions) {
        let alpha = (explosion.life / explosion.maxLife) * 255;

        fill(255, 145, 0, alpha * 0.55);
        noStroke();
        ellipse(explosion.x, explosion.y, explosion.radius * 2);

        fill(255, 240, 100, alpha * 0.9);
        ellipse(explosion.x, explosion.y, explosion.radius * 1.2);

        fill(255, 255, 255, alpha * 0.75);
        ellipse(explosion.x, explosion.y, explosion.radius * 0.55);
    }

    // Draw projectiles
    for (let projectile of projectiles) {
        if (projectile.type === 'mortar') {
            let t = constrain(projectile.progress, 0, 1);
            let heightOffset = sin(t * PI) * projectile.arcHeight;

            // Ground shadow & target ring
            fill(0, 0, 0, 90);
            noStroke();
            ellipse(projectile.x, projectile.y, 8, 5);

            stroke(255, 120, 50, 90);
            strokeWeight(1);
            noFill();
            ellipse(projectile.targetX, projectile.targetY, projectile.splashRadius * 0.6);

            // Airborne mortar shell
            fill(255, 130, 30);
            stroke(255, 230, 120);
            strokeWeight(1.5);
            ellipse(projectile.x, projectile.y - heightOffset, 9, 9);
            noStroke();
        } else {
            let isTankShell = projectile.type === 'tankShell';
            stroke(isTankShell ? color(100, 255, 220, 140) : color(255, 255, 0, 120));
            strokeWeight(isTankShell ? 2.5 : 2);

            if (projectile.target) {
                let trailLength = isTankShell ? 14 : 18;
                let dx = projectile.target.x - projectile.x;
                let dy = projectile.target.y - projectile.y;
                let d = sqrt(dx * dx + dy * dy);
                if (d > 0) {
                    line(
                        projectile.x - (dx / d) * trailLength,
                        projectile.y - (dy / d) * trailLength,
                        projectile.x,
                        projectile.y
                    );
                }
            }

            noStroke();
            fill(isTankShell ? color(120, 255, 230) : color(255, 255, 0));
            ellipse(projectile.x, projectile.y, isTankShell ? 7 : 6);
        }
    }

    // Draw floating texts
    textAlign(CENTER);
    textSize(12);
    for (let ft of floatingTexts) {
        let alpha = (ft.life / ft.maxLife) * 255;
        fill(ft.color[0], ft.color[1], ft.color[2], alpha);
        text(ft.text, ft.x, ft.y);
    }
    textAlign(LEFT);

    drawHUD();
    if (selectedEntity) {
        drawInspectorPanel(selectedEntity);
    }
}

function drawStructure(turret) {
    let isSelected = (selectedEntity === turret);

    // Show range ring if selected, or if building same combat/mortar type
    if (turret.range && (isSelected || (!selectedEntity && selectedTurretType === turret.type))) {
        stroke(turret.type === 'mortar' ? color(255, 140, 40, 100) : color(80, 140, 255, 100));
        strokeWeight(1);
        noFill();
        ellipse(turret.x, turret.y, turret.range * 2);
        noStroke();
    }

    if (isSelected) {
        stroke(0, 255, 255, 220);
        strokeWeight(2);
        noFill();
        ellipse(turret.x, turret.y, 28, 28);
        noStroke();
    }

    if (turret.type === 'combat') {
        fill(turret.damageFlash > 0 ? color(255, 110, 110) : color(35, 95, 230));
        stroke(15, 45, 120);
        strokeWeight(1.5);
        rect(turret.x - 10, turret.y - 10, 20, 20, 3);
        noStroke();

        // Turret barrel
        push();
        translate(turret.x, turret.y);
        rotate(turret.aimAngle || 0);
        fill(140, 195, 255);
        rect(0, -2, 13, 4, 1);
        pop();
    } else if (turret.type === 'mortar') {
        fill(turret.damageFlash > 0 ? color(255, 110, 110) : color(145, 70, 205));
        stroke(70, 25, 110);
        strokeWeight(1.5);
        rect(turret.x - 11, turret.y - 11, 22, 22, 4);
        noStroke();

        // Heavy mortar ring & barrel
        fill(255, 155, 50);
        ellipse(turret.x, turret.y, 12, 12);
        push();
        translate(turret.x, turret.y);
        rotate(turret.aimAngle || 0);
        fill(70, 70, 80);
        rect(0, -3.5, 13, 7, 2);
        pop();
    } else if (turret.type === 'bank') {
        fill(turret.damageFlash > 0 ? color(255, 130, 110) : color(235, 190, 30));
        stroke(130, 95, 10);
        strokeWeight(1.5);
        rect(turret.x - 11, turret.y - 11, 22, 22, 4);
        noStroke();

        fill(20, 60, 20);
        textAlign(CENTER);
        textSize(13);
        text('$', turret.x, turret.y + 4);
        textAlign(LEFT);

        let progress = constrain((frameCount - turret.lastMoneyTime) / turret.moneyInterval, 0, 1);
        fill(30, 30, 30, 180);
        rect(turret.x - 10, turret.y + 13, 20, 3);
        fill(0, 235, 120);
        rect(turret.x - 10, turret.y + 13, 20 * progress, 3);
    }

    // HP bar above structure
    let barW = 24;
    fill(35, 35, 35, 200);
    rect(turret.x - barW / 2, turret.y - 17, barW, 3);
    let hpRatio = constrain(turret.hp / turret.maxHp, 0, 1);
    fill(hpRatio > 0.5 ? color(0, 235, 100) : hpRatio > 0.25 ? color(255, 200, 0) : color(255, 60, 60));
    rect(turret.x - barW / 2, turret.y - 17, barW * hpRatio, 3);

    // Level badge
    fill(255);
    textAlign(CENTER);
    textSize(10);
    let badgeY = turret.type === 'bank' ? turret.y + 24 : turret.y + 21;
    text(`L${turret.level}`, turret.x, badgeY);
    textAlign(LEFT);
}

function drawHUD() {
    let hud = getHUDRect();
    let compact = isCompactScreen();

    fill(15, 20, 30, 205);
    stroke(90, 110, 140, 180);
    strokeWeight(1);
    rect(hud.x, hud.y, hud.w, hud.h, 8);
    noStroke();

    fill(255);
    textSize(compact ? 12 : 14);
    text(`Territory: ${capturedPercent.toFixed(1)}%/50%`, hud.x + 10, hud.y + 20);
    text(`Wave: ${gameState.wave}/25`, hud.x + (compact ? hud.w * 0.48 : 225), hud.y + 20);
    text(`$${gameState.money}`, hud.x + (compact ? hud.w * 0.78 : 335), hud.y + 20);

    textSize(compact ? 11 : 13);
    fill(210, 220, 235);
    text(`Aliens: ${aliens.length}`, hud.x + 10, hud.y + (compact ? 39 : 40));
    text(`Structs: ${turrets.length}`, hud.x + (compact ? hud.w * 0.27 : 112), hud.y + (compact ? 39 : 40));
    text(`Tanks: ${tanks.length}`, hud.x + (compact ? hud.w * 0.54 : 225), hud.y + (compact ? 39 : 40));
    text(`Kills: ${gameState.aliensKilled}`, hud.x + (compact ? hud.w * 0.78 : 335), hud.y + (compact ? 39 : 40));

    // Build buttons
    let buttonColors = {
        combat: [35, 95, 230],
        bank: [210, 165, 20],
        mortar: [145, 70, 205],
        tank: [45, 165, 145]
    };

    for (let i = 0; i < BUILD_TYPES.length; i++) {
        let type = BUILD_TYPES[i];
        let btn = getBuildButtonRect(i);
        let isActive = (!selectedEntity && selectedTurretType === type);
        let col = buttonColors[type];
        let canAfford = gameState.money >= unitCosts[type];

        fill(isActive ? color(col[0], col[1], col[2], 230) : color(55, 60, 72, 200));
        if (isActive) {
            stroke(255, 255, 255, 220);
            strokeWeight(1.5);
        } else {
            noStroke();
        }
        rect(btn.x, btn.y, btn.w, btn.h, 5);
        noStroke();

        fill(canAfford ? 255 : color(255, 130, 130));
        textSize(compact ? 11 : 12);
        textAlign(CENTER);
        let label = compact ? UNIT_CONFIG[type].shortLabel : `[${i + 1}] ${UNIT_CONFIG[type].shortLabel}`;
        text(label, btn.x + btn.w / 2, btn.y + (compact ? 15 : 14));
        text(`$${unitCosts[type]}`, btn.x + btn.w / 2, btn.y + (compact ? 31 : 28));
        textAlign(LEFT);
    }

    // Active tool description
    textSize(compact ? 10.5 : 12);
    fill(200, 220, 255);
    let desc = '';
    if (selectedTurretType === 'combat') {
        desc = 'Combat: Fast direct fire (RNG 125, DMG 25). Tap placed units to upgrade!';
    } else if (selectedTurretType === 'bank') {
        desc = 'Bank: Earns $45 every 5s in waves (HP 180). Upgrade for HP & income!';
    } else if (selectedTurretType === 'mortar') {
        desc = 'Mortar: Long-range AoE shells over walls (RNG 280, DMG 45, Splash 52).';
    } else if (selectedTurretType === 'tank') {
        desc = 'Tank: Roving hunter that chases aliens, clears red tiles & upgrades!';
    }
    let descY = compact ? hud.y + 109 : hud.y + 98;
    text(desc, hud.x + 10, descY, hud.w - 20);

    // Wave status / Start Wave button + Restart button
    if (!gameState.waveActive) {
        let sBtn = getStartWaveButtonRect();
        fill(30, 155, 70, 225);
        stroke(110, 255, 150);
        strokeWeight(1);
        rect(sBtn.x, sBtn.y, sBtn.w, sBtn.h, 5);
        noStroke();
        fill(255);
        textSize(compact ? 12 : 13);
        textAlign(CENTER);
        text(compact ? `Start Wave ${gameState.wave}` : `Start Wave ${gameState.wave} [SPACE]`, sBtn.x + sBtn.w / 2, sBtn.y + sBtn.h / 2 + 4);
        textAlign(LEFT);
    } else {
        fill(255, 210, 120);
        textSize(compact ? 11.5 : 13);
        text(`Wave ${gameState.wave} active — Spawns left: ${aliensToSpawn}`, hud.x + 10, hud.y + hud.h - 15);
    }

    let rBtn = getRestartButtonRect();
    fill(145, 50, 55, 210);
    stroke(255, 140, 140, 160);
    strokeWeight(1);
    rect(rBtn.x, rBtn.y, rBtn.w, rBtn.h, 5);
    noStroke();
    fill(255);
    textSize(compact ? 11.5 : 12);
    textAlign(CENTER);
    text(compact ? 'Restart' : 'Restart [R]', rBtn.x + rBtn.w / 2, rBtn.y + rBtn.h / 2 + 4);
    textAlign(LEFT);
}

function drawInspectorPanel(entity) {
    let panel = getInspectorRect();
    let cfg = UNIT_CONFIG[entity.type];
    let upgradeCost = getUpgradeCost(entity);
    let canAfford = gameState.money >= upgradeCost;
    let compact = isCompactScreen();

    fill(15, 22, 34, 230);
    stroke(0, 210, 230, 200);
    strokeWeight(1.5);
    rect(panel.x, panel.y, panel.w, panel.h, 8);
    noStroke();

    fill(120, 235, 255);
    textSize(compact ? 14 : 15);
    text(`${cfg.label} — Lv. ${entity.level}`, panel.x + 12, panel.y + 23);

    // HP bar inside inspector
    let hpRatio = constrain(entity.hp / entity.maxHp, 0, 1);
    fill(45, 50, 60);
    rect(panel.x + 12, panel.y + 33, panel.w - 24, 14, 3);
    fill(hpRatio > 0.5 ? color(0, 210, 100) : hpRatio > 0.25 ? color(245, 185, 0) : color(235, 60, 60));
    rect(panel.x + 12, panel.y + 33, (panel.w - 24) * hpRatio, 14, 3);

    fill(255);
    textSize(11);
    textAlign(CENTER);
    text(`HP: ${ceil(entity.hp)} / ${entity.maxHp}`, panel.x + panel.w / 2, panel.y + 44);
    textAlign(LEFT);

    // Current stats
    textSize(compact ? 11 : 12);
    fill(225, 230, 240);
    let statLine = '';
    if (entity.type === 'bank') {
        statLine = `Income: $${entity.moneyGeneration} every ${(entity.moneyInterval / 60).toFixed(1)}s`;
    } else if (entity.type === 'mortar') {
        statLine = `DMG: ${entity.damage} | RNG: ${entity.range} | Splash: ${entity.splashRadius}`;
    } else if (entity.type === 'tank') {
        statLine = `DMG: ${entity.damage} | RNG: ${entity.range} | Speed: ${entity.speed.toFixed(1)}`;
    } else {
        statLine = `DMG: ${entity.damage} | RNG: ${entity.range} | Rate: ${(60 / entity.fireRate).toFixed(1)}/s`;
    }
    text(statLine, panel.x + 12, panel.y + 66);

    fill(160, 235, 180);
    text(`Next: ${getUpgradePreview(entity)}`, panel.x + 12, panel.y + 86);

    // Upgrade button
    let uBtn = getUpgradeButtonRect();
    fill(canAfford ? color(30, 145, 220) : color(80, 80, 90));
    rect(uBtn.x, uBtn.y, uBtn.w, uBtn.h, 6);
    fill(canAfford ? 255 : color(255, 140, 140));
    textAlign(CENTER);
    textSize(compact ? 12.5 : 13);
    text(compact ? `Upgrade ($${upgradeCost})` : `Upgrade ($${upgradeCost}) [U]`, uBtn.x + uBtn.w / 2, uBtn.y + uBtn.h / 2 + 4);

    // Close button
    let dBtn = getDeselectButtonRect();
    fill(90, 95, 110);
    rect(dBtn.x, dBtn.y, dBtn.w, dBtn.h, 6);
    fill(255);
    text(compact ? 'Close' : 'Close [Esc]', dBtn.x + dBtn.w / 2, dBtn.y + dBtn.h / 2 + 4);
    textAlign(LEFT);
}

function updateGame() {
    handleSpawning();

    for (let i = aliens.length - 1; i >= 0; i--) {
        updateAlien(aliens[i]);
        trackAlienPerformance(aliens[i]);
        if (aliens[i].health <= 0) {
            aliens.splice(i, 1);
        }
    }

    for (let i = turrets.length - 1; i >= 0; i--) {
        updateTurret(turrets[i]);
    }

    for (let i = tanks.length - 1; i >= 0; i--) {
        updateTank(tanks[i]);
    }

    for (let i = explosions.length - 1; i >= 0; i--) {
        let explosion = explosions[i];
        explosion.radius = (explosion.maxRadius * (explosion.maxLife - explosion.life)) / explosion.maxLife;
        explosion.life--;
        if (explosion.life <= 0) {
            explosions.splice(i, 1);
        }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
        updateProjectile(projectiles[i]);
        if (projectiles[i].life <= 0) {
            projectiles.splice(i, 1);
        }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        floatingTexts[i].y -= 0.6;
        floatingTexts[i].life--;
        if (floatingTexts[i].life <= 0) {
            floatingTexts.splice(i, 1);
        }
    }

    updateTerritory();
    calculateCapturedPercent();

    if (gameState.waveActive && aliens.length === 0 && aliensToSpawn === 0) {
        endWave();
    }
}

function startWave() {
    if (gameState.waveActive) return;

    gameState.waveActive = true;
    aliensToSpawn = 4 + 5 * gameState.wave;
    spawnTimer = 0;

    // Reset bank timers so income ticks fairly during wave
    for (let turret of turrets) {
        if (turret.type === 'bank') {
            turret.lastMoneyTime = frameCount;
        }
    }
}

function endWave() {
    gameState.waveActive = false;

    let waveBonus = 40 + gameState.wave * 8;
    gameState.money += waveBonus;
    floatingTexts.push({
        x: width / 2,
        y: 80,
        text: `Wave ${gameState.wave} Cleared! +$${waveBonus}`,
        color: [255, 230, 90],
        life: 90,
        maxLife: 90
    });

    gameState.wave++;
    aliensToSpawn = 0;
    spawnTimer = 0;
    spawnDelay = max(18, 85 - gameState.wave * 3);

    // Light repair between waves for surviving structures & tanks
    for (let turret of turrets) {
        turret.hp = min(turret.maxHp, turret.hp + turret.maxHp * 0.15);
    }
    for (let tank of tanks) {
        tank.hp = min(tank.maxHp, tank.hp + tank.maxHp * 0.2);
    }

    evolveAliens();
}

function checkGameOver() {
    if (capturedPercent >= 50) {
        gameState.state = 'gameOver';
        evolveAliens();
        return;
    }

    let cheapestCost = min(unitCosts.combat, unitCosts.bank, unitCosts.mortar, unitCosts.tank);
    if (!gameState.waveActive && gameState.money < cheapestCost && turrets.length === 0 && tanks.length === 0) {
        gameState.state = 'gameOver2';
        evolveAliens();
        return;
    }

    if (gameState.wave === 26 && aliens.length === 0) {
        gameState.state = 'gameWin';
    }
}

function findEntityAt(px, py) {
    let hitRadius = 22;
    for (let tank of tanks) {
        if (sqrt((px - tank.x) ** 2 + (py - tank.y) ** 2) <= hitRadius) {
            return tank;
        }
    }
    for (let turret of turrets) {
        if (sqrt((px - turret.x) ** 2 + (py - turret.y) ** 2) <= hitRadius) {
            return turret;
        }
    }
    return null;
}

function canPlaceAt(px, py) {
    if (px < 12 || px > width - 12 || py < 12 || py > height - 12) return false;
    if (isPointInHUD(px, py)) return false;

    // Check rock obstacles around footprint
    for (let dx = -8; dx <= 8; dx += 8) {
        for (let dy = -8; dy <= 8; dy += 8) {
            if (checkObstacleCollision(px + dx, py + dy)) {
                return false;
            }
        }
    }

    // Check overlap with existing structures
    for (let turret of turrets) {
        if (sqrt((px - turret.x) ** 2 + (py - turret.y) ** 2) < 28) {
            return false;
        }
    }

    // Check overlap with tanks
    for (let tank of tanks) {
        if (sqrt((px - tank.x) ** 2 + (py - tank.y) ** 2) < 24) {
            return false;
        }
    }

    return true;
}

function handlePointerPress(px, py) {
    if (gameState.state === 'intro') {
        if (pointInRect(px, py, getIntroStartButtonRect())) {
            gameState.state = 'playing';
        }
        return;
    }

    if (gameState.state === 'gameOver' || gameState.state === 'gameOver2' || gameState.state === 'gameWin') {
        if (pointInRect(px, py, getEndPlayAgainRect())) {
            restartGame();
        } else if (pointInRect(px, py, getEndMenuRect())) {
            resetGameState('intro');
        }
        return;
    }

    if (gameState.state !== 'playing') return;

    // 1. Check build toolbar buttons
    for (let i = 0; i < BUILD_TYPES.length; i++) {
        if (pointInRect(px, py, getBuildButtonRect(i))) {
            selectedTurretType = BUILD_TYPES[i];
            selectedEntity = null;
            return;
        }
    }

    // 2. Check Start Wave & Restart buttons
    if (!gameState.waveActive && pointInRect(px, py, getStartWaveButtonRect())) {
        startWave();
        return;
    }
    if (pointInRect(px, py, getRestartButtonRect())) {
        restartGame();
        return;
    }

    // 3. Check inspector buttons if an entity is selected
    if (selectedEntity) {
        if (pointInRect(px, py, getUpgradeButtonRect())) {
            upgradeEntity(selectedEntity);
            return;
        }
        if (pointInRect(px, py, getDeselectButtonRect())) {
            selectedEntity = null;
            return;
        }
    }

    // Ignore clicks anywhere else inside HUD panels
    if (isPointInHUD(px, py)) return;

    // 4. Select an existing structure or tank if clicked/tapped
    let clickedEntity = findEntityAt(px, py);
    if (clickedEntity) {
        selectedEntity = clickedEntity;
        return;
    }

    // If inspector was open and player tapped empty map, close inspector first
    if (selectedEntity) {
        selectedEntity = null;
        return;
    }

    // 5. Place selected structure or roving tank
    let cost = unitCosts[selectedTurretType];
    if (gameState.money >= cost && canPlaceAt(px, py)) {
        gameState.money -= cost;

        if (selectedTurretType === 'tank') {
            tanks.push(createTank(px, py));
        } else {
            turrets.push(createStructure(selectedTurretType, px, py));
        }

        let cfg = UNIT_CONFIG[selectedTurretType];
        unitCosts[selectedTurretType] = min(cfg.maxCost, unitCosts[selectedTurretType] + cfg.costStep);
    }
}

function mousePressed() {
    if (typeof millis === 'function' && millis() - lastTouchHandledMs < 350) {
        return;
    }
    handlePointerPress(mouseX, mouseY);
}

function touchStarted() {
    if (typeof millis === 'function') {
        lastTouchHandledMs = millis();
    }
    let tx = (typeof touches !== 'undefined' && touches.length > 0) ? touches[0].x : mouseX;
    let ty = (typeof touches !== 'undefined' && touches.length > 0) ? touches[0].y : mouseY;
    handlePointerPress(tx, ty);
    return false;
}

function touchMoved() {
    return false;
}

function keyPressed() {
    if (gameState.state === 'intro') {
        if (keyCode === ENTER) {
            gameState.state = 'playing';
        }
    } else if (gameState.state === 'playing') {
        if (key === ' ') {
            startWave();
        } else if (key === 'r' || key === 'R') {
            restartGame();
        } else if (key === '1') {
            selectedTurretType = 'combat';
            selectedEntity = null;
        } else if (key === '2') {
            selectedTurretType = 'bank';
            selectedEntity = null;
        } else if (key === '3') {
            selectedTurretType = 'mortar';
            selectedEntity = null;
        } else if (key === '4') {
            selectedTurretType = 'tank';
            selectedEntity = null;
        } else if (key === 'u' || key === 'U') {
            if (selectedEntity) {
                upgradeEntity(selectedEntity);
            }
        } else if (keyCode === ESCAPE) {
            selectedEntity = null;
        }
    } else if (gameState.state === 'gameOver' || gameState.state === 'gameOver2' || gameState.state === 'gameWin') {
        if (key === 'r' || key === 'R') {
            restartGame();
        } else if (keyCode === ENTER) {
            resetGameState('intro');
        }
    }
}

function restartGame() {
    resetGameState('playing');
}
