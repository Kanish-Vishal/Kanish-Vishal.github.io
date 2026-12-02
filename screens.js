function getIntroStartButtonRect() {
    let btnW = min(260, width - 48);
    let btnH = 48;
    let btnY = min(height - 95, max(height * 0.68, 360));
    return { x: width / 2 - btnW / 2, y: btnY, w: btnW, h: btnH };
}

function getEndPlayAgainRect() {
    let btnW = min(190, (width - 48) / 2);
    let btnH = 42;
    let gap = 12;
    let y = min(height - 62, height / 2 + 245);
    return { x: width / 2 - btnW - gap / 2, y: y, w: btnW, h: btnH };
}

function getEndMenuRect() {
    let btnW = min(190, (width - 48) / 2);
    let btnH = 42;
    let gap = 12;
    let y = min(height - 62, height / 2 + 245);
    return { x: width / 2 + gap / 2, y: y, w: btnW, h: btnH };
}

function drawIntro() {
    background(20, 20, 40);

    // Moving stars
    fill(255, 255, 255, 150);
    for (let i = 0; i < 50; i++) {
        let x = (frameCount * 0.5 + i * 123) % width;
        let y = (i * 234) % height;
        ellipse(x, y, 2, 2);
    }

    fill(255, 255, 255, 100);
    for (let i = 0; i < 20; i++) {
        let x = (frameCount * 0.2 + i * 456) % width;
        let y = (i * 789) % height;
        ellipse(x, y, 3, 3);
    }

    let isMobile = width < 520;
    let contentW = min(480, width - 24);
    let boxX = width / 2 - contentW / 2;
    let titleY = max(48, height * 0.13);

    textAlign(CENTER);

    // Title with glow
    let titleSize = isMobile ? 34 : 50;
    fill(255, 0, 0, 50);
    textSize(titleSize + 2);
    text("ALIEN INVASION", width / 2 + 2, titleY + 2);
    text("ALIEN INVASION", width / 2 - 2, titleY - 2);

    fill(255, 50, 50);
    textSize(titleSize);
    text("ALIEN INVASION", width / 2, titleY);

    // Subtitle
    let pulseAlpha = 150 + sin(frameCount * 0.1) * 105;
    fill(255, 255, 100, pulseAlpha);
    textSize(isMobile ? 16 : 22);
    text("Defend Earth from the Evolving Threat", width / 2, titleY + (isMobile ? 28 : 36));

    // Narrative text wrapped to viewport width
    fill(200, 200, 255);
    textSize(isMobile ? 12 : 15);
    let descY = titleY + (isMobile ? 48 : 62);
    text(
        "In 2157, adaptive Xenomorphs emerge from the void, evolving stronger after every wave. Fortify invasion routes and defend Earth!",
        boxX,
        descY,
        contentW
    );

    // Instructions box
    let startBtn = getIntroStartButtonRect();
    let instY = descY + (isMobile ? 54 : 58);
    let instH = max(140, min(185, startBtn.y - instY - 14));

    fill(0, 0, 0, 130);
    rect(boxX, instY, contentW, instH, 10);

    fill(255);
    textSize(isMobile ? 15 : 18);
    text("HOW TO PLAY:", width / 2, instY + 24);

    textSize(isMobile ? 11 : 13);
    textAlign(LEFT);
    let padX = boxX + 14;
    let lineGap = isMobile ? 20 : 22;
    let rowY = instY + 46;
    text("• Tap Start Wave (or SPACE) — survive 25 waves!", padX, rowY);
    text("• [1] Combat: Fast fire | [2] Bank: Generates income", padX, rowY + lineGap);
    text("• [3] Mortar: Lobs AoE shells over rock walls", padX, rowY + lineGap * 2);
    text("• [4] Tank: Hunts aliens & reclaims territory", padX, rowY + lineGap * 3);
    text("• Tap any structure or tank to Upgrade HP & Damage", padX, rowY + lineGap * 4);
    text("• Don't let aliens capture 50% of the map!", padX, rowY + lineGap * 5);

    // Start button (tappable on touch + desktop)
    textAlign(CENTER);
    let pulseScale = 1 + sin(frameCount * 0.15) * 0.04;
    let drawW = startBtn.w * pulseScale;
    let drawH = startBtn.h * pulseScale;
    let drawX = width / 2 - drawW / 2;
    let drawY = startBtn.y - (drawH - startBtn.h) / 2;

    fill(0, 150, 0, 215);
    rect(drawX, drawY, drawW, drawH, 10);

    stroke(0, 255, 0);
    strokeWeight(2);
    noFill();
    rect(drawX, drawY, drawW, drawH, 10);
    noStroke();

    fill(255);
    textSize(isMobile ? 17 : 20);
    text("TAP OR ENTER TO START", width / 2, drawY + drawH / 2 + 6);

    // Footer
    fill(150, 150, 150);
    textSize(isMobile ? 10 : 12);
    text("Wave Function Collapse • Genetic Algorithm • A* Pathfinding", width / 2, height - 18);

    // Floating alien silhouettes
    fill(255, 0, 0, 90);
    for (let i = 0; i < 4; i++) {
        let alienX = width * 0.12 + sin(frameCount * 0.02 + i) * 40;
        let alienY = 100 + i * 80 + cos(frameCount * 0.03 + i) * 20;
        ellipse(alienX, alienY, 12, 12);

        alienX = width * 0.88 + sin(frameCount * 0.025 + i + PI) * 40;
        alienY = 120 + i * 75 + cos(frameCount * 0.035 + i + PI) * 25;
        ellipse(alienX, alienY, 10, 10);
    }

    textAlign(LEFT);
}

function drawGameOver() {
    for (let i = 0; i < height; i++) {
        let inter = map(i, 0, height, 0, 1);
        let c = lerpColor(color(20, 0, 0), color(80, 20, 20), inter);
        stroke(c);
        line(0, i, width, i);
    }

    fill(0, 0, 0, 150);
    for (let i = 0; i < 8; i++) {
        let shipX = width * 0.2 + i * (width * 0.1) + sin(frameCount * 0.01 + i) * 20;
        let shipY = 50 + i * 15 + cos(frameCount * 0.015 + i) * 10;
        ellipse(shipX, shipY, 40, 15);
        ellipse(shipX, shipY - 5, 25, 8);
        fill(150, 0, 0, 100);
        ellipse(shipX - 8, shipY, 3, 3);
        ellipse(shipX + 8, shipY, 3, 3);
        fill(0, 0, 0, 150);
    }

    let flicker = 200 + sin(frameCount * 0.3) * 55;
    fill(255, 0, 0, flicker * 0.25);
    rect(0, 0, width, height);

    let isMobile = width < 520;
    let boxW = min(400, width - 24);
    let boxX = width / 2 - boxW / 2;

    textAlign(CENTER);
    fill(0, 0, 0, 150);
    textSize(isMobile ? 36 : 48);
    text("GAME OVER", width / 2 + 3, height / 2 - 177);

    fill(255, 50, 50);
    textSize(isMobile ? 34 : 45);
    text("GAME OVER", width / 2, height / 2 - 180);

    fill(255, 100, 100);
    textSize(isMobile ? 14 : 18);
    if (gameState.state === 'gameOver2') {
        text("ECONOMIC COLLAPSE", width / 2, height / 2 - 140);
        text("Resources Depleted - Defense Systems Offline", boxX, height / 2 - 122, boxW);
    } else {
        text("PLANETARY INVASION COMPLETE", width / 2, height / 2 - 140);
        text("Territory Lost - Earth Overrun", width / 2, height / 2 - 120);
    }

    fill(220, 220, 220);
    textSize(isMobile ? 13 : 15);
    text(
        "The Xenomorphs have breached Earth's final defensive line and adapted to our tactics.",
        boxX,
        height / 2 - 82,
        boxW
    );

    fill(180, 180, 255);
    textSize(isMobile ? 12 : 14);
    text(
        '"It is not the strongest of the species that survives, nor the most intelligent, but the most adaptable to change." — Charles Darwin',
        boxX,
        height / 2 + 10,
        boxW
    );

    // Statistics box
    let statsY = height / 2 + 95;
    fill(0, 0, 0, 140);
    rect(boxX, statsY, boxW, 105, 8);

    fill(255, 150, 150);
    textSize(15);
    text("FINAL STATISTICS", width / 2, statsY + 22);

    fill(200, 200, 200);
    textSize(isMobile ? 11 : 12);
    textAlign(LEFT);
    text(`Wave Reached: ${gameState.wave}`, boxX + 14, statsY + 44);
    text(`Territory Lost: ${capturedPercent.toFixed(1)}%`, boxX + 14, statsY + 61);
    text(`Units Deployed: ${turrets.length + (typeof tanks !== 'undefined' ? tanks.length : 0)}`, boxX + 14, statsY + 78);
    text(`Resources: $${gameState.money}`, boxX + 14, statsY + 95);

    textAlign(RIGHT);
    text(`Aliens Eliminated: ${gameState.aliensKilled || 0}`, boxX + boxW - 14, statsY + 44);
    text(`Duration: ${Math.floor(frameCount / 60)}s`, boxX + boxW - 14, statsY + 61);
    text(`Evolution Cycles: ${gameState.wave - 1}`, boxX + boxW - 14, statsY + 78);
    text(`Status: FAILED`, boxX + boxW - 14, statsY + 95);

    drawEndScreenButtons(false);
    textAlign(LEFT);
}

function drawGameWin() {
    for (let i = 0; i < height; i++) {
        let inter = map(i, 0, height, 0, 1);
        let c = lerpColor(color(166, 64, 221), color(102, 165, 235), inter);
        stroke(c);
        line(0, i, width, i);
    }

    // Fireworks
    for (let i = 0; i < 12; i++) {
        let fireworkX = (frameCount * 0.02 + i * 234) % width;
        let fireworkY = 50 + (i * 123) % (height * 0.4);
        for (let j = 0; j < 8; j++) {
            let angle = (j / 8) * TWO_PI + frameCount * 0.1;
            let burstRadius = 20 + sin(frameCount * 0.15 + i) * 15;
            let sparkX = fireworkX + cos(angle) * burstRadius;
            let sparkY = fireworkY + sin(angle) * burstRadius;
            fill(255, 215 + sin(frameCount * 0.1 + j) * 40, 0, 180);
            noStroke();
            ellipse(sparkX, sparkY, 4, 4);
        }
    }

    let isMobile = width < 520;
    let boxW = min(400, width - 24);
    let boxX = width / 2 - boxW / 2;

    textAlign(CENTER);
    stroke(255);
    strokeWeight(4);
    fill(255, 215, 0);
    textSize(isMobile ? 36 : 50);
    text("VICTORY!", width / 2, height / 2 - 180);
    noStroke();

    fill(255);
    textSize(isMobile ? 16 : 22);
    text("EARTH DEFENDED SUCCESSFULLY", width / 2, height / 2 - 140);

    let pulseAlpha = 200 + sin(frameCount * 0.12) * 55;
    fill(100, 255, 100, pulseAlpha);
    textSize(isMobile ? 14 : 18);
    text("The Xenomorph Threat Has Been Neutralized", width / 2, height / 2 - 110);

    fill(235, 235, 255);
    textSize(isMobile ? 13 : 15);
    text(
        "Humanity has prevailed! Earth's defenses held strong through all 25 waves of relentless alien assault.",
        boxX,
        height / 2 - 75,
        boxW
    );

    fill(220, 220, 255);
    textSize(isMobile ? 12 : 14);
    text(
        '"The ultimate measure of a man is where he stands at times of challenge and controversy." — MLK Jr.',
        boxX,
        height / 2 + 5,
        boxW
    );

    // Statistics box
    let statsY = height / 2 + 85;
    fill(0, 0, 0, 120);
    rect(boxX, statsY, boxW, 120, 8);

    fill(255, 215, 0);
    textSize(15);
    text("MISSION ACCOMPLISHED", width / 2, statsY + 22);

    fill(255);
    textSize(isMobile ? 11 : 12);
    textAlign(LEFT);
    text(`Waves Survived: ${gameState.wave - 1}/25`, boxX + 14, statsY + 44);
    text(`Defended: ${(100 - capturedPercent).toFixed(1)}%`, boxX + 14, statsY + 61);
    text(`Units & Structures: ${turrets.length + (typeof tanks !== 'undefined' ? tanks.length : 0)}`, boxX + 14, statsY + 78);
    text(`Resources: $${gameState.money}`, boxX + 14, statsY + 95);
    text(`Rating: HEROIC`, boxX + 14, statsY + 112);

    textAlign(RIGHT);
    text(`Aliens Defeated: ${gameState.aliensKilled || 0}`, boxX + boxW - 14, statsY + 44);
    text(`Duration: ${Math.floor(frameCount / 60)}s`, boxX + boxW - 14, statsY + 61);
    text(`Evolutions: ${gameState.wave - 1}`, boxX + boxW - 14, statsY + 78);
    text(`Status: VICTORIOUS`, boxX + boxW - 14, statsY + 95);
    text(`Earth: SECURED`, boxX + boxW - 14, statsY + 112);

    drawEndScreenButtons(true);
    textAlign(LEFT);
}

function drawEndScreenButtons(isVictory) {
    let playBtn = getEndPlayAgainRect();
    let menuBtn = getEndMenuRect();

    textAlign(CENTER);
    noStroke();

    fill(isVictory ? color(30, 155, 70, 230) : color(200, 50, 50, 230));
    rect(playBtn.x, playBtn.y, playBtn.w, playBtn.h, 8);
    stroke(255, 255, 255, 180);
    strokeWeight(1.5);
    noFill();
    rect(playBtn.x, playBtn.y, playBtn.w, playBtn.h, 8);
    noStroke();
    fill(255);
    textSize(14);
    text("PLAY AGAIN [R]", playBtn.x + playBtn.w / 2, playBtn.y + playBtn.h / 2 + 5);

    fill(60, 70, 95, 220);
    rect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 8);
    stroke(255, 255, 255, 140);
    strokeWeight(1);
    noFill();
    rect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h, 8);
    noStroke();
    fill(255);
    text("BRIEFING [ENTER]", menuBtn.x + menuBtn.w / 2, menuBtn.y + menuBtn.h / 2 + 5);
}
