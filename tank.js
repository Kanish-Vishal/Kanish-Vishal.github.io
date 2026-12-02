function createTank(x, y) {
    let cfg = UNIT_CONFIG.tank;
    return {
        x: x,
        y: y,
        type: 'tank',
        level: 1,
        hp: cfg.baseHp,
        maxHp: cfg.baseHp,
        damage: cfg.baseDamage,
        range: cfg.baseRange,
        fireRate: cfg.baseFireRate,
        speed: cfg.baseSpeed,
        angle: 0,
        turretAngle: 0,
        path: [],
        pathIndex: 0,
        repathTimer: 0,
        patrolTarget: null,
        lastFireFrame: 0,
        damageFlash: 0,
        lastCheckPos: { x: x, y: y },
        stuckFrames: 0
    };
}

function updateTank(tank) {
    if (tank.damageFlash > 0) tank.damageFlash--;

    if (tank.hp <= 0) {
        let idx = tanks.indexOf(tank);
        if (idx > -1) {
            explosions.push({
                x: tank.x,
                y: tank.y,
                radius: 0,
                maxRadius: 55,
                life: 40,
                maxLife: 40
            });
            tanks.splice(idx, 1);
        }
        if (typeof selectedEntity !== 'undefined' && selectedEntity === tank) {
            selectedEntity = null;
        }
        return;
    }

    // Reclaim alien/neutral territory as the tank roves
    let gx = floor(tank.x / cellSize);
    let gy = floor(tank.y / cellSize);
    if (gx >= 0 && gx < mapCols && gy >= 0 && gy < mapRows &&
        window.terrainGrid && window.terrainGrid[gx][gy] !== 'rock') {
        territory[gx][gy] = 'player';
    }

    // Find nearest alien to hunt
    let targetAlien = null;
    let nearestDist = Infinity;
    for (let alien of aliens) {
        let d = sqrt((alien.x - tank.x) ** 2 + (alien.y - tank.y) ** 2);
        if (d < nearestDist) {
            nearestDist = d;
            targetAlien = alien;
        }
    }

    if (tank.repathTimer > 0) tank.repathTimer--;

    if (targetAlien) {
        let canSee = hasLineOfSight(tank.x, tank.y, targetAlien.x, targetAlien.y);
        tank.turretAngle = atan2(targetAlien.y - tank.y, targetAlien.x - tank.x);

        // Shoot when in range and line of sight is clear
        if (nearestDist <= tank.range && canSee) {
            if (frameCount - tank.lastFireFrame >= tank.fireRate) {
                tank.lastFireFrame = frameCount;
                projectiles.push({
                    type: 'tankShell',
                    x: tank.x + cos(tank.turretAngle) * 12,
                    y: tank.y + sin(tank.turretAngle) * 12,
                    target: targetAlien,
                    speed: 8,
                    damage: tank.damage,
                    life: 90
                });
            }
        }

        // Advance toward alien if out of optimal firing range or blocked by rocks
        if (!canSee || nearestDist > tank.range * 0.65) {
            if (tank.repathTimer <= 0 || !tank.path || tank.pathIndex >= tank.path.length) {
                tank.path = findPath(tank.x, tank.y, targetAlien.x, targetAlien.y);
                tank.pathIndex = 0;
                tank.repathTimer = 18;
            }
            moveTankAlongPath(tank);
        }
    } else {
        // Patrol between walkable cells when no aliens are currently active
        if (!tank.path || tank.pathIndex >= tank.path.length) {
            if (typeof walkableCells !== 'undefined' && walkableCells.length > 0) {
                let patrolCell = random(walkableCells);
                let dest = cellCenter(patrolCell.gx, patrolCell.gy);
                tank.path = findPath(tank.x, tank.y, dest.x, dest.y);
                tank.pathIndex = 0;
            }
        }
        if (tank.path && tank.path.length > 0) {
            moveTankAlongPath(tank, 0.7);
        }
    }
}

function moveTankAlongPath(tank, speedScale = 1.0) {
    if (!tank.path || tank.pathIndex >= tank.path.length) return;

    let wp = tank.path[tank.pathIndex];
    let dx = wp.x - tank.x;
    let dy = wp.y - tank.y;
    let dist = sqrt(dx * dx + dy * dy);
    let moveSpeed = tank.speed * speedScale;

    if (dist <= max(4, moveSpeed * 1.5)) {
        tank.pathIndex++;
        return;
    }

    let step = min(moveSpeed, dist);
    let vx = (dx / dist) * step;
    let vy = (dy / dist) * step;

    // Gentle separation from other tanks
    for (let other of tanks) {
        if (other === tank) continue;
        let ox = tank.x - other.x;
        let oy = tank.y - other.y;
        let od = sqrt(ox * ox + oy * oy);
        if (od > 0 && od < 22) {
            vx += (ox / od) * 0.4;
            vy += (oy / od) * 0.4;
        }
    }

    let tankRadius = 6.5;
    if (canMoveTo(tank.x + vx, tank.y + vy, tankRadius)) {
        tank.x += vx;
        tank.y += vy;
        tank.angle = atan2(vy, vx);
    } else if (canMoveTo(tank.x + vx, tank.y, tankRadius)) {
        tank.x += vx;
        tank.angle = atan2(0, vx);
    } else if (canMoveTo(tank.x, tank.y + vy, tankRadius)) {
        tank.y += vy;
        tank.angle = atan2(vy, 0);
    }

    // Anti-stuck safeguard
    let moved = sqrt((tank.x - tank.lastCheckPos.x) ** 2 + (tank.y - tank.lastCheckPos.y) ** 2);
    if (moved < 0.6) {
        tank.stuckFrames++;
        if (tank.stuckFrames > 25) {
            let safe = findNearestWalkableCell(tank.x, tank.y);
            let center = cellCenter(safe.gx, safe.gy);
            tank.x = center.x;
            tank.y = center.y;
            tank.path = [];
            tank.pathIndex = 0;
            tank.stuckFrames = 0;
            tank.lastCheckPos = { x: tank.x, y: tank.y };
        }
    } else {
        tank.stuckFrames = 0;
        tank.lastCheckPos = { x: tank.x, y: tank.y };
    }
}

function drawTank(tank) {
    let isSelected = (typeof selectedEntity !== 'undefined' && selectedEntity === tank);

    if (isSelected) {
        stroke(0, 255, 255, 130);
        strokeWeight(1);
        noFill();
        ellipse(tank.x, tank.y, tank.range * 2);
        stroke(0, 255, 255, 220);
        strokeWeight(2);
        ellipse(tank.x, tank.y, 28, 28);
        noStroke();
    }

    push();
    translate(tank.x, tank.y);
    rotate(tank.angle);

    // Treads
    fill(35, 35, 35);
    rectMode(CENTER);
    rect(0, -8, 22, 5, 2);
    rect(0, 8, 22, 5, 2);

    // Hull
    if (tank.damageFlash > 0) {
        fill(255, 120, 120);
    } else {
        fill(45, 165, 145);
    }
    stroke(20, 60, 55);
    strokeWeight(1.5);
    rect(0, 0, 20, 14, 3);
    pop();

    // Rotating turret + cannon
    push();
    translate(tank.x, tank.y);
    rotate(tank.turretAngle);
    stroke(20, 50, 45);
    strokeWeight(1.5);
    fill(70, 210, 185);
    rectMode(CORNER);
    rect(0, -2, 14, 4, 1);
    ellipse(0, 0, 11, 11);
    pop();
    noStroke();

    // Level badge & HP bar
    fill(255);
    textAlign(CENTER);
    textSize(10);
    text(`L${tank.level}`, tank.x, tank.y + 21);

    let barW = 24;
    fill(40, 40, 40, 200);
    rect(tank.x - barW / 2, tank.y - 18, barW, 3);
    let hpRatio = constrain(tank.hp / tank.maxHp, 0, 1);
    fill(hpRatio > 0.5 ? color(0, 230, 120) : hpRatio > 0.25 ? color(255, 200, 0) : color(255, 60, 60));
    rect(tank.x - barW / 2, tank.y - 18, barW * hpRatio, 3);
    textAlign(LEFT);
}
