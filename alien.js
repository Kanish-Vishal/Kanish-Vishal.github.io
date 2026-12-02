// Genetic algorithm settings
let populationSize = 50;
let mutationRate = 0.1;

// Wave spawning variables
let spawnTimer = 0;
let aliensToSpawn = 0;
let spawnDelay = 85; // frames between spawns

function initializeAlienGenes() {
    alienGenes = [];
    for (let i = 0; i < populationSize; i++) {
        alienGenes.push({
            health: random(45, 160),
            speed: random(0.7, 2.2),
            spawnSide: floor(random(4)) // 0=top, 1=right, 2=bottom, 3=left
        });
    }
}

function handleSpawning() {
    if (gameState.waveActive && aliensToSpawn > 0) {
        spawnTimer++;

        if (spawnTimer >= spawnDelay) {
            spawnAlien();
            aliensToSpawn--;
            spawnTimer = 0;
        }
    }
}

function checkObstacleCollision(x, y) {
    if (x < 0 || x >= width || y < 0 || y >= height) {
        return true;
    }

    if (window.terrainGrid) {
        let gridX = floor(x / cellSize);
        let gridY = floor(y / cellSize);

        if (gridX >= 0 && gridX < mapCols && gridY >= 0 && gridY < mapRows) {
            return window.terrainGrid[gridX][gridY] === 'rock';
        }
    }

    return false;
}

function canMoveTo(x, y, radius) {
    let checkPoints = [
        { x: x, y: y },
        { x: x - radius, y: y - radius },
        { x: x + radius, y: y - radius },
        { x: x - radius, y: y + radius },
        { x: x + radius, y: y + radius },
        { x: x - radius, y: y },
        { x: x + radius, y: y },
        { x: x, y: y - radius },
        { x: x, y: y + radius }
    ];

    for (let point of checkPoints) {
        if (checkObstacleCollision(point.x, point.y)) {
            return false;
        }
    }

    return true;
}

function findValidTarget() {
    // 35% chance to target near a player structure or tank so defense HP matters
    let targets = [];
    if (typeof turrets !== 'undefined' && turrets.length > 0) {
        targets = targets.concat(turrets);
    }
    if (typeof tanks !== 'undefined' && tanks.length > 0) {
        targets = targets.concat(tanks);
    }

    if (targets.length > 0 && random() < 0.35) {
        let chosen = random(targets);
        let cell = findNearestWalkableCell(chosen.x, chosen.y);
        return cellCenter(cell.gx, cell.gy);
    }

    // Prefer neutral or player walkable cells so aliens spread across the map
    if (typeof walkableCells !== 'undefined' && walkableCells.length > 0) {
        for (let attempt = 0; attempt < 15; attempt++) {
            let cell = random(walkableCells);
            if (territory[cell.gx] && territory[cell.gx][cell.gy] !== 'alien') {
                return cellCenter(cell.gx, cell.gy);
            }
        }
        let fallback = random(walkableCells);
        return cellCenter(fallback.gx, fallback.gy);
    }

    return { x: width / 2, y: height / 2 };
}

function assignAlienTargetAndPath(alien) {
    alien.target = findValidTarget();
    alien.path = findPath(alien.x, alien.y, alien.target.x, alien.target.y);
    alien.pathIndex = 0;
    if (alien.path.length === 0) {
        alien.path = [alien.target];
    }
}

function updateAlien(alien) {
    if (!alien.path || alien.pathIndex >= alien.path.length) {
        assignAlienTargetAndPath(alien);
    }

    let waypoint = alien.path[alien.pathIndex];
    let dx = waypoint.x - alien.x;
    let dy = waypoint.y - alien.y;
    let distance = sqrt(dx * dx + dy * dy);
    let arriveRadius = max(3.5, alien.speed * 1.2);

    if (distance <= arriveRadius) {
        alien.pathIndex++;
        if (alien.pathIndex >= alien.path.length) {
            assignAlienTargetAndPath(alien);
        }
    } else {
        let stepSize = min(alien.speed, distance);
        let moveX = (dx / distance) * stepSize;
        let moveY = (dy / distance) * stepSize;
        let alienRadius = 5.5;

        if (canMoveTo(alien.x + moveX, alien.y + moveY, alienRadius)) {
            alien.x += moveX;
            alien.y += moveY;
        } else if (canMoveTo(alien.x + moveX, alien.y, alienRadius)) {
            alien.x += moveX;
        } else if (canMoveTo(alien.x, alien.y + moveY, alienRadius)) {
            alien.y += moveY;
        } else {
            // Slide toward current cell center to align cleanly with the path corridor
            let curCell = findNearestWalkableCell(alien.x, alien.y);
            let center = cellCenter(curCell.gx, curCell.gy);
            let cdx = center.x - alien.x;
            let cdy = center.y - alien.y;
            let cdist = sqrt(cdx * cdx + cdy * cdy);
            if (cdist > 0.5) {
                alien.x += (cdx / cdist) * min(alien.speed, cdist);
                alien.y += (cdy / cdist) * min(alien.speed, cdist);
            }
        }
    }

    // Failsafe stuck detector: if stalled for 25 frames, snap to walkable cell & repath
    if (!alien.lastCheckPos) {
        alien.lastCheckPos = { x: alien.x, y: alien.y };
        alien.stuckFrames = 0;
    }
    let movedSinceCheck = sqrt((alien.x - alien.lastCheckPos.x) ** 2 + (alien.y - alien.lastCheckPos.y) ** 2);
    if (movedSinceCheck < 0.8) {
        alien.stuckFrames++;
        if (alien.stuckFrames > 25) {
            let safeCell = findNearestWalkableCell(alien.x, alien.y);
            let safeCenter = cellCenter(safeCell.gx, safeCell.gy);
            alien.x = safeCenter.x;
            alien.y = safeCenter.y;
            assignAlienTargetAndPath(alien);
            alien.stuckFrames = 0;
            alien.lastCheckPos = { x: alien.x, y: alien.y };
        }
    } else {
        alien.stuckFrames = 0;
        alien.lastCheckPos = { x: alien.x, y: alien.y };
    }

    // Attack nearby player structures or tanks
    if (alien.attackCooldown > 0) {
        alien.attackCooldown--;
    } else {
        let attackRange = 22;
        let meleeDamage = 8 + Math.floor(gameState.wave * 1.2);
        let attacked = false;

        for (let turret of turrets) {
            let d = sqrt((turret.x - alien.x) ** 2 + (turret.y - alien.y) ** 2);
            if (d <= attackRange) {
                turret.hp -= meleeDamage;
                turret.damageFlash = 6;
                attacked = true;
                break;
            }
        }

        if (!attacked && typeof tanks !== 'undefined') {
            for (let tank of tanks) {
                let d = sqrt((tank.x - alien.x) ** 2 + (tank.y - alien.y) ** 2);
                if (d <= attackRange) {
                    tank.hp -= meleeDamage * 0.75;
                    tank.damageFlash = 6;
                    attacked = true;
                    break;
                }
            }
        }

        if (attacked) {
            alien.attackCooldown = 45;
        }
    }

    // Capture territory
    let gridX = floor(alien.x / cellSize);
    let gridY = floor(alien.y / cellSize);
    if (gridX >= 0 && gridX < mapCols && gridY >= 0 && gridY < mapRows) {
        territory[gridX][gridY] = 'alien';
    }
}

function getAlienBounty() {
    return 6 + Math.floor(gameState.wave / 4);
}

function spawnAlien() {
    let geneIndex = floor(random(alienGenes.length));
    let gene = alienGenes[geneIndex];
    let waveHpMultiplier = 1 + (gameState.wave - 1) * 0.06;

    let alien = {
        x: 0,
        y: 0,
        health: gene.health * waveHpMultiplier,
        maxHealth: gene.health * waveHpMultiplier,
        geneHealth: gene.health,
        speed: gene.speed,
        geneIndex: geneIndex,
        target: null,
        path: [],
        pathIndex: 0,
        captureRadius: 30,
        stuckFrames: 0,
        lastCheckPos: null,
        attackCooldown: 0,
        spawnTime: frameCount
    };

    // Pick a guaranteed walkable cell on the chosen edge side
    let edgeCandidates = [];
    if (typeof walkableCells !== 'undefined' && walkableCells.length > 0) {
        for (let c of walkableCells) {
            if (gene.spawnSide === 0 && c.gy <= 2) edgeCandidates.push(c);
            else if (gene.spawnSide === 1 && c.gx >= mapCols - 3) edgeCandidates.push(c);
            else if (gene.spawnSide === 2 && c.gy >= mapRows - 3) edgeCandidates.push(c);
            else if (gene.spawnSide === 3 && c.gx <= 2) edgeCandidates.push(c);
        }
    }

    let spawnCell;
    if (edgeCandidates.length > 0) {
        spawnCell = random(edgeCandidates);
    } else if (typeof walkableCells !== 'undefined' && walkableCells.length > 0) {
        spawnCell = random(walkableCells);
    } else {
        spawnCell = findNearestWalkableCell(width / 2, height / 2);
    }

    let pos = cellCenter(spawnCell.gx, spawnCell.gy);
    alien.x = pos.x;
    alien.y = pos.y;
    alien.lastCheckPos = { x: alien.x, y: alien.y };

    assignAlienTargetAndPath(alien);
    aliens.push(alien);
}

function trackAlienPerformance(alien) {
    if (!alien.spawnTime) {
        alien.spawnTime = frameCount;
    }

    if (alien.health <= 0) {
        let bounty = getAlienBounty();
        gameState.money += bounty;
        gameState.aliensKilled++;
        if (typeof floatingTexts !== 'undefined') {
            floatingTexts.push({
                x: alien.x,
                y: alien.y - 10,
                text: `+$${bounty}`,
                color: [140, 255, 140],
                life: 35,
                maxLife: 35
            });
        }

        alien.survivalTime = frameCount - alien.spawnTime;

        if (alien.geneIndex !== undefined && alienGenes[alien.geneIndex]) {
            if (!alienGenes[alien.geneIndex].totalSurvivalTime) {
                alienGenes[alien.geneIndex].totalSurvivalTime = 0;
                alienGenes[alien.geneIndex].spawnCount = 0;
            }
            alienGenes[alien.geneIndex].totalSurvivalTime += alien.survivalTime;
            alienGenes[alien.geneIndex].spawnCount++;
        }
    }
}

function evolveAliens() {
    let newGenes = [];

    for (let gene of alienGenes) {
        if (gene.spawnCount > 0) {
            gene.avgSurvivalTime = gene.totalSurvivalTime / gene.spawnCount;
            gene.fitness = gene.avgSurvivalTime + (gene.health * 0.1) + (gene.speed * 10);
        } else {
            gene.fitness = gene.health * 0.1;
        }
    }

    alienGenes.sort((a, b) => (b.fitness || 0) - (a.fitness || 0));

    for (let i = 0; i < populationSize / 2; i++) {
        newGenes.push({
            health: alienGenes[i].health,
            speed: alienGenes[i].speed,
            spawnSide: alienGenes[i].spawnSide
        });
    }

    while (newGenes.length < populationSize) {
        let parent1 = random(newGenes);
        let parent2 = random(newGenes);

        let child = {
            health: lerp(parent1.health, parent2.health, 0.5),
            speed: lerp(parent1.speed, parent2.speed, 0.5),
            spawnSide: random() < 0.5 ? parent1.spawnSide : parent2.spawnSide
        };

        if (random() < mutationRate) {
            child.health += random(-40, 75);
            child.speed += random(-0.4, 0.4);
            child.spawnSide = floor(random(4));
        }

        child.health = constrain(child.health, 35, 380);
        child.speed = constrain(child.speed, 0.4, 3.6);

        newGenes.push(child);
    }

    alienGenes = newGenes;
}
