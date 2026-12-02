let walkableCells = [];

function initializeTerritory() {
    territory = [];
    for (let i = 0; i < mapCols; i++) {
        territory[i] = [];
        for (let j = 0; j < mapRows; j++) {
            territory[i][j] = 'neutral'; // 'neutral', 'player', 'alien'
        }
    }
}

function generateMap() {
    // Define tile types and their adjacency rules
    let tileTypes = {
        'ground': { adjacent: ['ground', 'rock'], color: [34, 139, 34] },
        'rock': { adjacent: ['ground', 'rock'], color: [105, 105, 105] }
    };

    // Initialize grid with all possibilities
    let waveGrid = [];
    for (let i = 0; i < mapCols; i++) {
        waveGrid[i] = [];
        for (let j = 0; j < mapRows; j++) {
            let possibilities = [];
            for (let k = 0; k < 9; k++) {
                possibilities.push('ground');
            }
            for (let k = 0; k < 1; k++) {
                possibilities.push('rock');
            }
            waveGrid[i][j] = possibilities;
        }
    }

    // Simple WFC implementation
    let maxIterations = mapCols * mapRows * 2;
    let iterations = 0;

    while (!isFullyCollapsed(waveGrid) && iterations < maxIterations) {
        let cell = findLowestEntropy(waveGrid);
        if (cell) {
            let chosenTile = random(waveGrid[cell.x][cell.y]);
            waveGrid[cell.x][cell.y] = [chosenTile];
            propagateConstraints(waveGrid, cell.x, cell.y, tileTypes);
        }
        iterations++;
    }

    window.terrainGrid = [];
    for (let i = 0; i < mapCols; i++) {
        window.terrainGrid[i] = [];
        for (let j = 0; j < mapRows; j++) {
            window.terrainGrid[i][j] = waveGrid[i][j].length > 0 ? waveGrid[i][j][0] : 'ground';
        }
    }

    // Keep the center area clear so fallback spawns/patrols always have space
    let midX = floor(mapCols / 2);
    let midY = floor(mapRows / 2);
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            let gx = midX + dx;
            let gy = midY + dy;
            if (gx >= 0 && gx < mapCols && gy >= 0 && gy < mapRows) {
                window.terrainGrid[gx][gy] = 'ground';
            }
        }
    }

    ensureConnectedMap();
}

/**
 * Ensures all walkable ground tiles form a single connected component so
 * aliens and tanks never get trapped in isolated pockets.
 */
function ensureConnectedMap() {
    let visited = Array.from({ length: mapCols }, () => new Uint8Array(mapRows));
    let components = [];

    for (let i = 0; i < mapCols; i++) {
        for (let j = 0; j < mapRows; j++) {
            if (window.terrainGrid[i][j] === 'ground' && !visited[i][j]) {
                let comp = [];
                let queue = [{ x: i, y: j }];
                visited[i][j] = 1;
                let head = 0;

                while (head < queue.length) {
                    let cur = queue[head++];
                    comp.push(cur);

                    let dirs = [
                        { dx: 1, dy: 0 },
                        { dx: -1, dy: 0 },
                        { dx: 0, dy: 1 },
                        { dx: 0, dy: -1 }
                    ];
                    for (let d of dirs) {
                        let nx = cur.x + d.dx;
                        let ny = cur.y + d.dy;
                        if (nx >= 0 && nx < mapCols && ny >= 0 && ny < mapRows &&
                            !visited[nx][ny] && window.terrainGrid[nx][ny] === 'ground') {
                            visited[nx][ny] = 1;
                            queue.push({ x: nx, y: ny });
                        }
                    }
                }
                components.push(comp);
            }
        }
    }

    if (components.length > 1) {
        // Keep the largest component and seal tiny disconnected pockets into rocks
        components.sort((a, b) => b.length - a.length);
        for (let k = 1; k < components.length; k++) {
            for (let cell of components[k]) {
                window.terrainGrid[cell.x][cell.y] = 'rock';
            }
        }
    }

    rebuildObstaclesAndWalkable();
}

function rebuildObstaclesAndWalkable() {
    obstacles = [];
    walkableCells = [];
    for (let i = 0; i < mapCols; i++) {
        for (let j = 0; j < mapRows; j++) {
            if (window.terrainGrid[i][j] === 'rock') {
                obstacles.push({ x: i * cellSize, y: j * cellSize });
            } else {
                walkableCells.push({ gx: i, gy: j });
            }
        }
    }
}

function isWalkableCell(gx, gy) {
    if (gx < 0 || gx >= mapCols || gy < 0 || gy >= mapRows) {
        return false;
    }
    if (!window.terrainGrid) return true;
    return window.terrainGrid[gx][gy] !== 'rock';
}

function cellCenter(gx, gy) {
    return {
        x: constrain((gx + 0.5) * cellSize, cellSize * 0.5, width - cellSize * 0.5),
        y: constrain((gy + 0.5) * cellSize, cellSize * 0.5, height - cellSize * 0.5)
    };
}

function findNearestWalkableCell(x, y) {
    let startGx = constrain(floor(x / cellSize), 0, mapCols - 1);
    let startGy = constrain(floor(y / cellSize), 0, mapRows - 1);

    if (isWalkableCell(startGx, startGy)) {
        return { gx: startGx, gy: startGy };
    }

    for (let r = 1; r <= max(mapCols, mapRows); r++) {
        for (let dx = -r; dx <= r; dx++) {
            for (let dy = -r; dy <= r; dy++) {
                if (abs(dx) !== r && abs(dy) !== r) continue;
                let gx = startGx + dx;
                let gy = startGy + dy;
                if (isWalkableCell(gx, gy)) {
                    return { gx, gy };
                }
            }
        }
    }

    return { gx: floor(mapCols / 2), gy: floor(mapRows / 2) };
}

/**
 * Computes an 8-directional A* grid path with no diagonal corner-cutting.
 * Returns an array of {x, y} world-space cell centers.
 */
function findPath(startX, startY, endX, endY) {
    if (!window.terrainGrid || mapCols <= 0 || mapRows <= 0) return [];

    let start = findNearestWalkableCell(startX, startY);
    let goal = findNearestWalkableCell(endX, endY);

    if (start.gx === goal.gx && start.gy === goal.gy) {
        return [cellCenter(goal.gx, goal.gy)];
    }

    let total = mapCols * mapRows;
    let gScore = new Float32Array(total);
    gScore.fill(Infinity);
    let closed = new Uint8Array(total);
    let parent = new Int32Array(total);
    parent.fill(-1);

    let startIdx = start.gx * mapRows + start.gy;
    let goalIdx = goal.gx * mapRows + goal.gy;
    gScore[startIdx] = 0;

    // Min-heap of { idx, f }
    let heap = [{ idx: startIdx, f: heuristicDist(start.gx, start.gy, goal.gx, goal.gy) }];

    const dirs = [
        { dx: 1, dy: 0, cost: 1 },
        { dx: -1, dy: 0, cost: 1 },
        { dx: 0, dy: 1, cost: 1 },
        { dx: 0, dy: -1, cost: 1 },
        { dx: 1, dy: 1, cost: 1.414 },
        { dx: 1, dy: -1, cost: 1.414 },
        { dx: -1, dy: 1, cost: 1.414 },
        { dx: -1, dy: -1, cost: 1.414 }
    ];

    while (heap.length > 0) {
        let current = heapPop(heap);
        let cIdx = current.idx;

        if (closed[cIdx]) continue;
        closed[cIdx] = 1;

        if (cIdx === goalIdx) {
            return reconstructPath(parent, goalIdx, startIdx);
        }

        let cx = floor(cIdx / mapRows);
        let cy = cIdx % mapRows;

        for (let d of dirs) {
            let nx = cx + d.dx;
            let ny = cy + d.dy;
            if (!isWalkableCell(nx, ny)) continue;

            // Disallow diagonal corner-cutting across rock tiles
            if (d.dx !== 0 && d.dy !== 0) {
                if (!isWalkableCell(cx + d.dx, cy) || !isWalkableCell(cx, cy + d.dy)) {
                    continue;
                }
            }

            let nIdx = nx * mapRows + ny;
            if (closed[nIdx]) continue;

            let tentativeG = gScore[cIdx] + d.cost;
            if (tentativeG < gScore[nIdx]) {
                parent[nIdx] = cIdx;
                gScore[nIdx] = tentativeG;
                let f = tentativeG + heuristicDist(nx, ny, goal.gx, goal.gy);
                heapPush(heap, { idx: nIdx, f });
            }
        }
    }

    return [];
}

function heuristicDist(x1, y1, x2, y2) {
    let dx = abs(x1 - x2);
    let dy = abs(y1 - y2);
    return max(dx, dy) + 0.414 * min(dx, dy);
}

function heapPush(heap, node) {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
        let p = (i - 1) >> 1;
        if (heap[p].f <= heap[i].f) break;
        let tmp = heap[p];
        heap[p] = heap[i];
        heap[i] = tmp;
        i = p;
    }
}

function heapPop(heap) {
    let top = heap[0];
    let last = heap.pop();
    if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        let n = heap.length;
        while (true) {
            let left = (i << 1) + 1;
            let right = left + 1;
            let smallest = i;
            if (left < n && heap[left].f < heap[smallest].f) smallest = left;
            if (right < n && heap[right].f < heap[smallest].f) smallest = right;
            if (smallest === i) break;
            let tmp = heap[i];
            heap[i] = heap[smallest];
            heap[smallest] = tmp;
            i = smallest;
        }
    }
    return top;
}

function reconstructPath(parent, goalIdx, startIdx) {
    let path = [];
    let cur = goalIdx;
    while (cur !== -1 && cur !== startIdx) {
        let gx = floor(cur / mapRows);
        let gy = cur % mapRows;
        path.push(cellCenter(gx, gy));
        cur = parent[cur];
    }
    path.reverse();
    return path;
}

function isFullyCollapsed(grid) {
    for (let i = 0; i < grid.length; i++) {
        for (let j = 0; j < grid[i].length; j++) {
            if (grid[i][j].length > 1) {
                return false;
            }
        }
    }
    return true;
}

function findLowestEntropy(grid) {
    let minEntropy = Infinity;
    let candidates = [];

    for (let i = 0; i < grid.length; i++) {
        for (let j = 0; j < grid[i].length; j++) {
            let entropy = grid[i][j].length;
            if (entropy > 1 && entropy < minEntropy) {
                minEntropy = entropy;
                candidates = [{ x: i, y: j }];
            } else if (entropy === minEntropy && entropy > 1) {
                candidates.push({ x: i, y: j });
            }
        }
    }

    return candidates.length > 0 ? random(candidates) : null;
}

function propagateConstraints(grid, x, y, tileTypes) {
    let stack = [{ x: x, y: y }];

    while (stack.length > 0) {
        let current = stack.pop();
        let currentTile = grid[current.x][current.y][0];

        let neighbors = [
            { x: current.x - 1, y: current.y },
            { x: current.x + 1, y: current.y },
            { x: current.x, y: current.y - 1 },
            { x: current.x, y: current.y + 1 }
        ];

        for (let neighbor of neighbors) {
            if (neighbor.x >= 0 && neighbor.x < grid.length &&
                neighbor.y >= 0 && neighbor.y < grid[0].length) {

                if (grid[neighbor.x][neighbor.y].length > 1) {
                    let oldLength = grid[neighbor.x][neighbor.y].length;

                    grid[neighbor.x][neighbor.y] = grid[neighbor.x][neighbor.y].filter(tile =>
                        tileTypes[currentTile].adjacent.includes(tile)
                    );

                    if (grid[neighbor.x][neighbor.y].length < oldLength &&
                        grid[neighbor.x][neighbor.y].length > 0) {
                        stack.push(neighbor);
                    }

                    if (grid[neighbor.x][neighbor.y].length === 0) {
                        grid[neighbor.x][neighbor.y] = ['ground'];
                    }
                }
            }
        }
    }
}

function updateTerritory() {
    // Slowly convert alien territory back to neutral
    if (frameCount % 300 === 0) {
        for (let i = 0; i < mapCols; i++) {
            for (let j = 0; j < mapRows; j++) {
                if (territory[i][j] === 'alien' && random() < 0.1) {
                    territory[i][j] = 'neutral';
                }
            }
        }
    }
}

function calculateCapturedPercent() {
    let alienCells = 0;
    let totalGround = walkableCells.length > 0 ? walkableCells.length : (mapCols * mapRows * 0.8);

    for (let i = 0; i < mapCols; i++) {
        for (let j = 0; j < mapRows; j++) {
            if (territory[i][j] === 'alien') {
                alienCells++;
            }
        }
    }

    capturedPercent = (alienCells / totalGround) * 100;
}
