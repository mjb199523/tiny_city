// Tiny City - Game Logic
// 21 Days • 21 Games (Day 15)

// --- Game State & Constants ---
const state = {
    screen: 'home',
    mode: 'campaign',
    money: 5000,
    population: 10,
    happiness: 100,
    powerProduced: 0,
    powerConsumed: 0,
    waterProduced: 0,
    waterConsumed: 0,
    pollution: 0,
    level: 1,
    gridSize: 5,
    maxGridSize: 11,
    buildings: [],
    grid: [], // 2D array
    offsetX: 0,
    offsetY: 0,
    selectedBuildingType: null,
    selectedTile: null, // For info popup
    lastTick: 0,
    dayTime: 0, // Time accumulator for economy ticks
    stats: {
        citiesBuilt: 1,
        highestPop: 0,
        highestHappy: 0,
        maxLevel: 1,
        totalBuildings: 0,
        moneyEarned: 0,
        lowestPollution: 100,
        objectives: 0
    },
    achievements: {},
    settings: {
        sound: true,
        music: true,
        particles: true,
        animations: true,
        gridVisible: true,
        shake: true,
        theme: 'default'
    }
};

const BUILDING_TYPES = {
    'road': { id: 'road', name: 'Road', type: 'road', cat: 'roads', cost: 10, pop: 0, income: 0, power: 0, water: 0, pollution: 0, happy: 0, color: '#4b5563', char: '🚧' },
    
    'house': { id: 'house', name: 'House', type: 'res', cat: 'residential', cost: 500, pop: 5, income: 0, power: -1, water: -1, pollution: 1, happy: 0, color: '#3b82f6', char: '🏠' },
    'apartment': { id: 'apartment', name: 'Apartment', type: 'res', cat: 'residential', cost: 1500, pop: 20, income: 0, power: -3, water: -3, pollution: 2, happy: -5, color: '#1d4ed8', char: '🏢' },
    
    'shop': { id: 'shop', name: 'Shop', type: 'com', cat: 'commercial', cost: 1000, pop: 0, income: 50, power: -2, water: -1, pollution: 2, happy: 0, color: '#f59e0b', char: '🏪' },
    'office': { id: 'office', name: 'Office', type: 'com', cat: 'commercial', cost: 2500, pop: 0, income: 120, power: -4, water: -2, pollution: 3, happy: -2, color: '#d97706', char: '🏢' },
    
    'park': { id: 'park', name: 'Park', type: 'svc', cat: 'services', cost: 750, pop: 0, income: -10, power: 0, water: -1, pollution: -5, happy: 10, color: '#10b981', char: '🌳' },
    'hospital': { id: 'hospital', name: 'Hospital', type: 'svc', cat: 'services', cost: 3000, pop: 0, income: -50, power: -5, water: -2, pollution: 0, happy: 20, color: '#ef4444', char: '🏥' },
    
    'powerplant': { id: 'powerplant', name: 'Power Plant', type: 'util', cat: 'utilities', cost: 2000, pop: 0, income: -30, power: 20, water: 0, pollution: 10, happy: -5, color: '#eab308', char: '⚡' },
    'waterplant': { id: 'waterplant', name: 'Water Plant', type: 'util', cat: 'utilities', cost: 2000, pop: 0, income: -30, power: -2, water: 20, pollution: 2, happy: 0, color: '#0ea5e9', char: '💧' }
};

const CITY_LEVELS = [
    { level: 1, name: 'Village', popReq: 0 },
    { level: 2, name: 'Town', popReq: 50 },
    { level: 3, name: 'City', popReq: 200 },
    { level: 4, name: 'Metro', popReq: 500 },
    { level: 5, name: 'Megacity', popReq: 1000 }
];

// --- Canvas & Rendering ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const TILE_SIZE = 60;
let isDragging = false;
let dragStartX = 0, dragStartY = 0;
let cameraX = 0, cameraY = 0;

function resizeCanvas() {
    const wrapper = document.getElementById('canvasWrapper');
    canvas.width = wrapper.clientWidth;
    canvas.height = wrapper.clientHeight;
    render();
}
window.addEventListener('resize', resizeCanvas);

// --- Initialization ---
function initGrid() {
    state.grid = [];
    const offset = Math.floor(state.maxGridSize / 2);
    const startIdx = offset - Math.floor(state.gridSize / 2);
    const endIdx = offset + Math.floor(state.gridSize / 2);
    
    for (let y = 0; y < state.maxGridSize; y++) {
        let row = [];
        for (let x = 0; x < state.maxGridSize; x++) {
            let unlocked = (x >= startIdx && x <= endIdx && y >= startIdx && y <= endIdx);
            row.push({
                x, y,
                unlocked,
                building: null
            });
        }
        state.grid.push(row);
    }
}

function startGame(mode) {
    state.mode = mode;
    state.money = mode === 'sandbox' ? 9999999 : 5000;
    state.population = 10;
    state.happiness = 100;
    state.level = 1;
    state.gridSize = 5;
    initGrid();
    
    showScreen('screenGame');
    resizeCanvas();
    
    // Center camera AFTER resizing canvas
    cameraX = (canvas.width / 2) - ((state.maxGridSize * TILE_SIZE) / 2);
    cameraY = (canvas.height / 2) - ((state.maxGridSize * TILE_SIZE) / 2);
    
    updateHUD();
    populateBuildMenu('roads');
    
    state.lastTick = performance.now();
    requestAnimationFrame(gameLoop);
}

// --- Input Handling ---
canvas.addEventListener('mousedown', e => {
    isDragging = true;
    dragStartX = e.clientX - cameraX;
    dragStartY = e.clientY - cameraY;
});

canvas.addEventListener('mousemove', e => {
    if (isDragging) {
        cameraX = e.clientX - dragStartX;
        cameraY = e.clientY - dragStartY;
    }
});

canvas.addEventListener('mouseup', e => {
    isDragging = false;
});

canvas.addEventListener('click', e => {
    // If we dragged, don't trigger click
    if (Math.abs(e.clientX - dragStartX - cameraX) > 5 || Math.abs(e.clientY - dragStartY - cameraY) > 5) return;
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left - cameraX;
    const mouseY = e.clientY - rect.top - cameraY;
    
    const gridX = Math.floor(mouseX / TILE_SIZE);
    const gridY = Math.floor(mouseY / TILE_SIZE);
    
    if (gridX >= 0 && gridX < state.maxGridSize && gridY >= 0 && gridY < state.maxGridSize) {
        handleTileClick(gridX, gridY);
    }
});

canvas.addEventListener('contextmenu', e => {
    e.preventDefault(); // Prevent browser menu
    cancelBuildSelection();
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        cancelBuildSelection();
        hideBuildingInfo();
    }
});

function cancelBuildSelection() {
    state.selectedBuildingType = null;
    if (typeof movingTile !== 'undefined') movingTile = null;
    document.querySelectorAll('.build-item').forEach(i => i.classList.remove('selected'));
    canvas.style.cursor = 'default';
}

// --- Core Logic ---
function handleTileClick(x, y) {
    const tile = state.grid[y][x];
    if (!tile.unlocked) return; // Expand city logic could go here
    
    if (typeof movingTile !== 'undefined' && movingTile) {
        if (!tile.building) {
            tile.building = movingTile.building;
            movingTile.building = null;
            movingTile = null;
            canvas.style.cursor = 'default';
            playSound('build');
            updateRoadConnections();
            recalculateCityStats();
            updateHUD();
        } else {
            triggerEvent("Tile is occupied!", "⚠️");
        }
        return;
    }

    if (state.selectedBuildingType) {
        build(x, y, state.selectedBuildingType);
    } else {
        if (tile.building) {
            showBuildingInfo(tile);
        } else {
            hideBuildingInfo();
        }
    }
}

function build(x, y, typeId) {
    const bData = BUILDING_TYPES[typeId];
    if (state.money >= bData.cost) {
        const tile = state.grid[y][x];
        if (!tile.building) {
            state.money -= bData.cost;
            tile.building = {
                ...bData,
                level: 1,
                hasRoadAccess: typeId === 'road' ? true : checkRoadAccess(x, y)
            };
            playSound('build');
            recalculateCityStats();
            updateRoadConnections();
            updateHUD();
            checkAchievements();
            state.stats.totalBuildings++;
        }
    } else {
        triggerEvent("Not enough money!", "⚠️");
    }
}

function checkRoadAccess(x, y) {
    const dirs = [[0,-1],[1,0],[0,1],[-1,0]];
    for (let d of dirs) {
        const nx = x + d[0], ny = y + d[1];
        if (nx >=0 && nx < state.maxGridSize && ny >=0 && ny < state.maxGridSize) {
            if (state.grid[ny][nx].building && state.grid[ny][nx].building.id === 'road') {
                return true;
            }
        }
    }
    return false;
}

function updateRoadConnections() {
    for (let y = 0; y < state.maxGridSize; y++) {
        for (let x = 0; x < state.maxGridSize; x++) {
            const tile = state.grid[y][x];
            if (tile.building && tile.building.id !== 'road') {
                tile.building.hasRoadAccess = checkRoadAccess(x, y);
            }
        }
    }
}

function recalculateCityStats() {
    let power = 0, water = 0, poll = 0, happyBase = 100, maxPop = 10; // Start with 10 base pop capacity
    let pConsumed = 0, wConsumed = 0;
    
    for (let y = 0; y < state.maxGridSize; y++) {
        for (let x = 0; x < state.maxGridSize; x++) {
            const b = state.grid[y][x].building;
            if (b) {
                if (b.power > 0) power += b.power;
                else if (b.power < 0) pConsumed += Math.abs(b.power);
                
                if (b.water > 0) water += b.water;
                else if (b.water < 0) wConsumed += Math.abs(b.water);
                
                poll += b.pollution;
                happyBase += b.happy;
                
                if (b.type === 'res' && b.hasRoadAccess) {
                    maxPop += b.pop * b.level;
                }
            }
        }
    }
    
    state.powerProduced = power;
    state.powerConsumed = pConsumed;
    state.waterProduced = water;
    state.waterConsumed = wConsumed;
    state.pollution = Math.max(0, poll);
    
    // Happiness calculation
    let penalty = 0;
    if (state.powerProduced < state.powerConsumed) penalty += 20;
    if (state.waterProduced < state.waterConsumed) penalty += 20;
    penalty += state.pollution * 2;
    
    state.happiness = Math.max(0, Math.min(100, happyBase - penalty));
    
    // Check level up
    let currentLevel = CITY_LEVELS[0];
    for (let l of CITY_LEVELS) {
        if (state.population >= l.popReq) currentLevel = l;
    }
    
    if (currentLevel.level > state.level) {
        state.level = currentLevel.level;
        triggerEvent(`City leveled up to ${currentLevel.name}!`, "🎉");
        state.money += 1000;
        state.stats.maxLevel = Math.max(state.stats.maxLevel, state.level);
    }
}

function doEconomyTick() {
    let income = 0;
    for (let y = 0; y < state.maxGridSize; y++) {
        for (let x = 0; x < state.maxGridSize; x++) {
            const b = state.grid[y][x].building;
            if (b) {
                // If it has road access and we have power/water (simplified: if overall city has enough)
                let multiplier = b.hasRoadAccess ? 1 : 0;
                if (state.powerProduced < state.powerConsumed) multiplier *= 0.5;
                if (state.waterProduced < state.waterConsumed) multiplier *= 0.5;
                
                if (b.income > 0) {
                    income += (b.income * b.level) * multiplier;
                } else if (b.income < 0) {
                    income += b.income; // Maintenance cost
                }
            }
        }
    }
    
    // Tax from pop
    income += Math.floor(state.population * (state.happiness / 100));
    
    // Convert to per-tick (tick is approx 1 sec, let's say values in definition are per minute, so divide by 60)
    state.money += (income / 60);
    if(income > 0) state.stats.moneyEarned += (income/60);
    
    // Population growth
    if (state.happiness > 50) {
        let maxPop = 10;
        for(let r of state.grid) for(let t of r) if(t.building && t.building.type === 'res' && t.building.hasRoadAccess) maxPop += t.building.pop * t.building.level;
        
        if (state.population < maxPop) {
            state.population += Math.max(0.1, (state.happiness / 100) * 0.5);
        }
    } else if (state.happiness < 30) {
        state.population -= 0.5;
    }
    
    state.population = Math.max(0, state.population);
    state.stats.highestPop = Math.max(state.stats.highestPop, Math.floor(state.population));
    state.stats.highestHappy = Math.max(state.stats.highestHappy, Math.floor(state.happiness));
    
    updateHUD();
    
    // Random events
    if (Math.random() < 0.005) {
        triggerRandomEvent();
    }
}

function gameLoop(time) {
    if (state.screen !== 'screenGame') return;
    
    const dt = time - state.lastTick;
    state.lastTick = time;
    state.dayTime += dt;
    
    if (state.dayTime > 1000) { // 1 second = 1 tick
        doEconomyTick();
        state.dayTime = 0;
    }
    
    render();
    requestAnimationFrame(gameLoop);
}

// --- Drawing ---
function render() {
    ctx.fillStyle = '#1e293b'; // Base map color
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(cameraX, cameraY);
    
    // Draw Grid
    for (let y = 0; y < state.maxGridSize; y++) {
        for (let x = 0; x < state.maxGridSize; x++) {
            const tile = state.grid[y][x];
            const px = x * TILE_SIZE;
            const py = y * TILE_SIZE;
            
            if (tile.unlocked) {
                ctx.fillStyle = state.settings.gridVisible ? 'rgba(255,255,255,0.05)' : 'transparent';
                ctx.fillRect(px, py, TILE_SIZE - 1, TILE_SIZE - 1);
                
                if (tile.building) {
                    ctx.fillStyle = tile.building.color;
                    ctx.fillRect(px, py, TILE_SIZE - 2, TILE_SIZE - 2);
                    
                    ctx.font = '30px Arial';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(tile.building.char, px + TILE_SIZE/2, py + TILE_SIZE/2);
                    
                    if (tile.building.id !== 'road' && !tile.building.hasRoadAccess) {
                        ctx.fillStyle = 'rgba(239,68,68,0.8)';
                        ctx.beginPath();
                        ctx.arc(px + TILE_SIZE - 10, py + 10, 8, 0, Math.PI*2);
                        ctx.fill();
                        ctx.fillStyle = 'white';
                        ctx.font = '10px Arial';
                        ctx.fillText('!', px + TILE_SIZE - 10, py + 10);
                    }
                }
            } else {
                ctx.fillStyle = 'rgba(0,0,0,0.3)';
                ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            }
        }
    }
    
    // Draw placement preview
    if (state.selectedBuildingType) {
        const rect = canvas.getBoundingClientRect();
        // Since we don't have mouse coordinates directly in render easily unless saved, 
        // we skip preview in render or save mouseX/Y. For simplicity, just relying on click is fine.
    }
    
    ctx.restore();
}

// --- UI & Menus ---
function showScreen(id) {
    document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    state.screen = id;
}

document.getElementById('btnPlay').addEventListener('click', () => {
    startGame('campaign');
});
document.getElementById('btnModes').addEventListener('click', () => showScreen('screenModes'));
document.getElementById('btnStats').addEventListener('click', () => {
    updateStatsScreen();
    showScreen('screenStats');
});
document.getElementById('btnNavSettings').addEventListener('click', () => showScreen('screenSettings'));
document.querySelectorAll('.btnBackToHome').forEach(btn => {
    btn.addEventListener('click', () => showScreen('screenHome'));
});

// HUD buttons
document.getElementById('btnHudPause').addEventListener('click', () => {
    showScreen('screenPause');
});
document.getElementById('btnResume').addEventListener('click', () => {
    showScreen('screenGame');
    state.lastTick = performance.now();
    requestAnimationFrame(gameLoop);
});
document.getElementById('btnRestart').addEventListener('click', () => {
    startGame(state.mode);
});
document.getElementById('btnPauseSettings').addEventListener('click', () => {
    showScreen('screenSettings');
});
document.getElementById('btnPauseHome').addEventListener('click', () => {
    showScreen('screenHome');
    saveGame();
});
document.getElementById('btnStartMode').addEventListener('click', () => {
    const selected = document.querySelector('#modeSelector .selected');
    if (selected) {
        startGame(selected.dataset.mode);
    }
});
document.getElementById('btnContinueEnd').addEventListener('click', () => {
    showScreen('screenGame');
    state.lastTick = performance.now();
    requestAnimationFrame(gameLoop);
});
document.getElementById('btnPlayAgain').addEventListener('click', () => {
    startGame(state.mode);
});

// Build Menu Tabs
document.querySelectorAll('.build-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
        document.querySelectorAll('.build-tab').forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        populateBuildMenu(e.target.dataset.cat);
    });
});

function populateBuildMenu(category) {
    const list = document.getElementById('buildList');
    list.innerHTML = '';
    
    Object.values(BUILDING_TYPES).filter(b => b.cat === category).forEach(b => {
        const item = document.createElement('div');
        item.className = 'build-item';
        if (state.selectedBuildingType === b.id) item.classList.add('selected');
        
        item.innerHTML = `
            <div class="build-item-header">
                <span>${b.char} ${b.name}</span>
                <span class="build-item-cost">💰${b.cost}</span>
            </div>
            <div class="build-item-desc">
                ${b.pop ? 'Pop: +'+b.pop : ''}
                ${b.income ? 'Inc: '+b.income : ''}
                ${b.power ? 'Pwr: '+b.power : ''}
                ${b.happy ? 'Hpy: '+b.happy : ''}
            </div>
        `;
        
        item.addEventListener('click', () => {
            if (state.selectedBuildingType === b.id) {
                state.selectedBuildingType = null;
                item.classList.remove('selected');
                canvas.style.cursor = 'default';
            } else {
                state.selectedBuildingType = b.id;
                document.querySelectorAll('.build-item').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
                canvas.style.cursor = 'crosshair';
                hideBuildingInfo();
            }
        });
        
        list.appendChild(item);
    });
}

function updateHUD() {
    document.getElementById('hudMoney').textContent = `💰 ${Math.floor(state.money).toLocaleString()}`;
    document.getElementById('hudPop').textContent = `👥 ${Math.floor(state.population).toLocaleString()}`;
    document.getElementById('hudPop').style.color = state.population < 10 ? '#ef4444' : '#f8fafc';
    
    document.getElementById('hudHappy').textContent = `😊 ${Math.floor(state.happiness)}%`;
    document.getElementById('hudHappy').style.color = state.happiness < 40 ? '#ef4444' : '#f8fafc';
    
    document.getElementById('hudPower').textContent = `⚡ ${state.powerProduced}/${state.powerConsumed}`;
    document.getElementById('hudPower').style.color = state.powerProduced < state.powerConsumed ? '#ef4444' : '#fbbf24';
    
    document.getElementById('hudWater').textContent = `💧 ${state.waterProduced}/${state.waterConsumed}`;
    document.getElementById('hudWater').style.color = state.waterProduced < state.waterConsumed ? '#ef4444' : '#3b82f6';
    
    document.getElementById('hudPollution').textContent = `🌱 ${state.pollution}%`;
    document.getElementById('hudLevel').textContent = CITY_LEVELS[state.level-1].name;
}

// --- Building Info & Interaction ---
function showBuildingInfo(tile) {
    state.selectedTile = tile;
    const b = tile.building;
    const info = document.getElementById('buildingInfo');
    
    document.getElementById('biName').textContent = b.char + ' ' + b.name;
    document.getElementById('biLevel').textContent = 'Level: ' + b.level;
    document.getElementById('biStats').textContent = `Income: ${b.income * b.level} / Pop: ${b.pop * b.level}`;
    
    const upgBtn = document.getElementById('btnUpgrade');
    if (b.id !== 'road' && b.level < 3) {
        upgBtn.style.display = 'block';
        upgBtn.textContent = `Upgrade (💰${b.cost * b.level})`;
    } else {
        upgBtn.style.display = 'none';
    }
    
    // Position near the tile
    const px = tile.x * TILE_SIZE + cameraX + TILE_SIZE;
    const py = tile.y * TILE_SIZE + cameraY;
    info.style.left = px + 'px';
    info.style.top = py + 'px';
    info.classList.add('active');
}

function hideBuildingInfo() {
    state.selectedTile = null;
    document.getElementById('buildingInfo').classList.remove('active');
}

document.getElementById('btnUpgrade').addEventListener('click', () => {
    if (state.selectedTile && state.selectedTile.building) {
        const b = state.selectedTile.building;
        const cost = b.cost * b.level;
        if (state.money >= cost && b.level < 3) {
            state.money -= cost;
            b.level++;
            recalculateCityStats();
            updateHUD();
            showBuildingInfo(state.selectedTile); // refresh
        }
    }
});

let movingTile = null;

document.getElementById('btnMove').addEventListener('click', () => {
    if (state.selectedTile && state.selectedTile.building) {
        movingTile = state.selectedTile;
        hideBuildingInfo();
        canvas.style.cursor = 'move';
        triggerEvent("Select an empty tile to move to.", "↔️");
    }
});

document.getElementById('btnDemolish').addEventListener('click', () => {
    if (state.selectedTile && state.selectedTile.building) {
        state.selectedTile.building = null;
        hideBuildingInfo();
        recalculateCityStats();
        updateRoadConnections();
        updateHUD();
    }
});

// --- Events ---
function triggerEvent(text, icon) {
    const el = document.getElementById('eventNotification');
    document.getElementById('evIcon').textContent = icon;
    document.getElementById('evText').textContent = text;
    el.classList.remove('active');
    void el.offsetWidth; // trigger reflow
    el.classList.add('active');
    
    setTimeout(() => el.classList.remove('active'), 3000);
}

function triggerRandomEvent() {
    const events = [
        { text: "Economic Boom! Money gained.", icon: "📈", action: () => state.money += 2000 },
        { text: "Festival! Happiness maxed temporarily.", icon: "🎉", action: () => state.happiness = 100 },
        { text: "Heavy Rain! Solar power drops.", icon: "🌧️", action: () => state.powerProduced *= 0.8 }
    ];
    const ev = events[Math.floor(Math.random() * events.length)];
    ev.action();
    triggerEvent(ev.text, ev.icon);
    recalculateCityStats();
    updateHUD();
}

// --- Theme & Settings ---
document.querySelectorAll('#themeSelector .option-card').forEach(card => {
    card.addEventListener('click', (e) => {
        document.querySelectorAll('#themeSelector .option-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        const theme = card.dataset.theme;
        state.settings.theme = theme;
        if(theme === 'default') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.setAttribute('data-theme', theme);
        saveGame();
    });
});

// --- Stats & Saves ---
function updateStatsScreen() {
    document.getElementById('statCities').textContent = state.stats.citiesBuilt;
    document.getElementById('statPop').textContent = Math.floor(state.stats.highestPop);
    document.getElementById('statHappy').textContent = state.stats.highestHappy + '%';
    document.getElementById('statLevel').textContent = state.stats.maxLevel;
    document.getElementById('statBuildings').textContent = state.stats.totalBuildings;
    document.getElementById('statMoney').textContent = Math.floor(state.stats.moneyEarned);
    document.getElementById('statPollution').textContent = state.stats.lowestPollution + '%';
}

function saveGame() {
    localStorage.setItem('tinyCitySave_day15', JSON.stringify({
        money: state.money,
        pop: state.population,
        grid: state.grid,
        stats: state.stats,
        settings: state.settings,
        level: state.level
    }));
}

function loadGame() {
    const saved = localStorage.getItem('tinyCitySave_day15');
    if (saved) {
        try {
            const data = JSON.parse(saved);
            if (data.grid && data.grid.length > 0) {
                document.getElementById('btnContinue').style.display = 'block';
                document.getElementById('btnContinue').addEventListener('click', () => {
                    state.money = data.money;
                    state.population = data.pop;
                    state.grid = data.grid;
                    state.stats = data.stats;
                    state.settings = data.settings;
                    state.level = data.level;
                    
                    if (state.settings.theme && state.settings.theme !== 'default') {
                        document.documentElement.setAttribute('data-theme', state.settings.theme);
                        document.querySelectorAll('#themeSelector .option-card').forEach(c => c.classList.remove('selected'));
                        document.querySelector(`#themeSelector .option-card[data-theme="${state.settings.theme}"]`).classList.add('selected');
                    }
                    recalculateCityStats();
                    
                    showScreen('screenGame');
                    resizeCanvas();
                    
                    // Center camera
                    cameraX = (canvas.width / 2) - ((state.maxGridSize * TILE_SIZE) / 2);
                    cameraY = (canvas.height / 2) - ((state.maxGridSize * TILE_SIZE) / 2);
                    
                    updateHUD();
                    populateBuildMenu('roads');
                    
                    state.lastTick = performance.now();
                    requestAnimationFrame(gameLoop);
                });
            }
        } catch(e) {}
    }
}

function checkAchievements() {
    if (state.stats.totalBuildings === 1 && !state.achievements['first_b']) {
        state.achievements['first_b'] = true;
        showAchievement('First Building', 'You placed your first structure!');
    }
}

function showAchievement(title, desc) {
    const popup = document.getElementById('achievementPopup');
    document.getElementById('achievTitle').textContent = title;
    popup.querySelector('p').textContent = desc;
    popup.classList.add('show');
    setTimeout(() => popup.classList.remove('show'), 4000);
}

function playSound(type) {
    if (!state.settings.sound) return;
    // Simple synthesized blip
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    if(type === 'build') osc.frequency.setValueAtTime(440, ctx.currentTime);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
}

// Initial load
loadGame();
