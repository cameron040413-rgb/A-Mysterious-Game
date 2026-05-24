/* ============================================
   Pixel Runner - 2D横版闯关游戏 完整逻辑
   ============================================ */

// 游戏状态枚举
const GameState = { START:'start', DIFFICULTY:'difficulty', INSTRUCTIONS:'instructions', RECORDS:'records', PLAYING:'playing', PAUSED:'paused', LEVEL_COMPLETE:'levelComplete', GAME_COMPLETE:'gameComplete', GAME_OVER:'gameOver' };

// 难度配置 —— 四档差异全部数值化
const Difficulty = {
    EASY:   { name:'简单', key:'easy',   color:'#2ed573', obstacleCountMul:0.4, gapMin:180, gapMax:280, speedMul:0.7, jumpMul:1.15, gravityMul:0.85, checkpoints:3, hitboxPad:6, pitChance:0.0, extraHazards:0, platSpeed:0 },
    NORMAL: { name:'普通', key:'normal', color:'#ffa502', obstacleCountMul:0.6, gapMin:140, gapMax:220, speedMul:1.0, jumpMul:1.00, gravityMul:1.00, checkpoints:2, hitboxPad:2, pitChance:0.1, extraHazards:0, platSpeed:0 },
    HARD:   { name:'困难', key:'hard',   color:'#ff4757', obstacleCountMul:0.85,gapMin:100, gapMax:170, speedMul:1.25,jumpMul:0.90, gravityMul:1.1,  checkpoints:1, hitboxPad:0, pitChance:0.3, extraHazards:1, platSpeed:1 },
    HELL:   { name:'地狱', key:'hell',   color:'#e84393', obstacleCountMul:1.2, gapMin:60,  gapMax:110, speedMul:1.5, jumpMul:0.82, gravityMul:1.25, checkpoints:0, hitboxPad:-2, pitChance:0.55,extraHazards:3, platSpeed:2.2 }
};

// 状态变量
let state = GameState.START, diff = Difficulty.NORMAL, level = 1, totalLevels = 5;
let totalTime = 0, totalDeaths = 0, totalCoins = 0;
let levelStartTime = 0, levelDeaths = 0, levelCoins = 0;
let gameLoopId = null, lastTs = 0;

// 游戏世界
let player, hazards = [], platforms = [], coins = [], checkpoints = [], finishFlag = null, spawnPoint = null;
let worldWidth;

// 输入
let keys = {}, mobileInput = { left:false, right:false, jump:false };

// Canvas
let canvas, ctx, cameraX = 0;

// DOM 引用
let els = {};

// 本地记录
let records = { easy:{bestTime:0,minDeaths:0,maxCoins:0}, normal:{bestTime:0,minDeaths:0,maxCoins:0}, hard:{bestTime:0,minDeaths:0,maxCoins:0}, hell:{bestTime:0,minDeaths:0,maxCoins:0} };

/* ========== 关卡蓝图（每关不同布局） ========== */
const LEVEL_BLUEPRINTS = [
    // 第1关：平原训练场
    {
        ground: [{x:0,w:1400}],
        gaps: [],
        hazards_ground: [{x:380,w:30}, {x:520,w:30}, {x:720,w:30}],
        hazards_air: [],
        coins: [{x:280,y:340},{x:420,y:340},{x:620,y:340},{x:820,y:300},{x:1020,y:280}],
        finishX: 1300
    },
    // 第2关：峡谷桥梁
    {
        ground: [{x:0,w:350},{x:480,w:200},{x:800,w:250},{x:1150,w:350}],
        gaps: [{x:350,w:130},{x:680,w:120},{x:1050,w:100}],
        hazards_ground: [{x:200,w:28},{x:550,w:28},{x:900,w:28}],
        hazards_air: [{x:620,y:280,w:28,h:28},{x:750,y:240,w:28,h:28}],
        coins: [{x:250,y:340},{x:400,y:280},{x:600,y:280},{x:860,y:340},{x:1200,y:340}],
        finishX: 1400
    },
    // 第3关：移动工厂
    {
        ground: [{x:0,w:250},{x:350,w:180},{x:620,w:160},{x:880,w:200},{x:1200,w:400}],
        gaps: [{x:250,w:100},{x:530,w:90},{x:780,w:100},{x:1080,w:120}],
        hazards_ground: [{x:150,w:26},{x:450,w:26},{x:700,w:26},{x:950,w:26}],
        hazards_air: [{x:400,y:260,w:26,h:26,type:'moving'},{x:720,y:220,w:26,h:26,type:'moving'},{x:1050,y:300,w:26,h:26,type:'moving'}],
        coins: [{x:200,y:320},{x:420,y:240},{x:680,y:300},{x:920,y:260},{x:1280,y:340}],
        movingPlatforms: [{x:350,y:300,w:80},{x:620,y:280,w:80},{x:880,y:310,w:80}],
        finishX: 1500
    },
    // 第4关：尖刺回廊
    {
        ground: [{x:0,w:180},{x:260,w:140},{x:480,w:120},{x:680,w:100},{x:860,w:90},{x:1020,w:100},{x:1180,w:420}],
        gaps: [{x:180,w:80},{x:400,w:80},{x:600,w:80},{x:780,w:80},{x:950,w:70},{x:1120,w:60}],
        hazards_ground: [{x:80,w:26},{x:340,w:26},{x:540,w:26},{x:750,w:26},{x:910,w:26},{x:1090,w:26},{x:1300,w:26}],
        hazards_air: [{x:280,y:260,w:24,h:24},{x:500,y:220,w:24,h:24},{x:720,y:280,w:24,h:24},{x:940,y:230,w:24,h:24},{x:1150,y:260,w:24,h:24}],
        coins: [{x:140,y:320},{x:350,y:240},{x:550,y:240},{x:780,y:260},{x:1000,y:280},{x:1260,y:340}],
        finishX: 1550
    },
    // 第5关：地狱之门
    {
        ground: [{x:0,w:120},{x:180,w:100},{x:340,w:90},{x:490,w:80},{x:630,w:70},{x:760,w:60},{x:880,w:60},{x:1000,w:70},{x:1130,w:80},{x:1270,w:90},{x:1420,w:280}],
        gaps: [{x:120,w:60},{x:280,w:60},{x:430,w:60},{x:570,w:60},{x:700,w:60},{x:820,w:60},{x:940,w:60},{x:1070,w:60},{x:1210,w:60},{x:1360,w:60}],
        hazards_ground: [{x:60,w:25},{x:240,w:25},{x:400,w:25},{x:550,w:25},{x:700,w:25},{x:840,w:25},{x:980,w:25},{x:1120,w:25},{x:1300,w:25}],
        hazards_air: [{x:200,y:270,w:24,h:24,type:'moving'},{x:400,y:230,w:24,h:24,type:'moving'},{x:600,y:280,w:24,h:24,type:'moving'},{x:800,y:240,w:24,h:24,type:'moving'},{x:1000,y:270,w:24,h:24,type:'moving'},{x:1200,y:230,w:24,h:24,type:'moving'}],
        coins: [{x:100,y:300},{x:260,y:240},{x:430,y:260},{x:600,y:240},{x:770,y:260},{x:940,y:240},{x:1110,y:260},{x:1280,y:240},{x:1460,y:340}],
        movingPlatforms: [{x:180,y:290,w:60},{x:490,y:270,w:60},{x:760,y:280,w:60},{x:1000,y:270,w:60},{x:1270,y:290,w:60}],
        finishX: 1650
    }
];

/* ========== 初始化 ========== */
function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');

    const ids = ['start-screen','difficulty-screen','instructions-screen','records-screen','game-screen',
        'current-level','game-time','death-count','coin-count','current-difficulty',
        'pause-overlay','level-complete-overlay','game-complete-overlay','game-over-overlay',
        'selected-difficulty-info','records-body','record-badge'];
    ids.forEach(id => { els[id] = document.getElementById(id); });

    resizeCanvas();
    window.addEventListener('resize', () => { resizeCanvas(); if(state===GameState.PLAYING) initLevelFromBlueprint(); });
    loadRecords();
    bindAllEvents();
    showScreen('start-screen');
}

function bindAllEvents() {
    document.getElementById('play-btn').onclick = () => showScreen('difficulty-screen');
    document.getElementById('difficulty-btn').onclick = () => showScreen('difficulty-screen');
    document.getElementById('instructions-btn').onclick = () => showScreen('instructions-screen');
    document.getElementById('records-btn').onclick = () => { showScreen('records-screen'); updateRecordsDisplay(); };
    document.getElementById('clear-records-btn').onclick = clearRecords;
    document.getElementById('start-game-btn').onclick = startGame;
    document.getElementById('pause-btn').onclick = togglePause;
    document.getElementById('resume-btn').onclick = resumeGame;
    document.getElementById('restart-from-pause').onclick = restartLevel;
    document.getElementById('menu-from-pause').onclick = () => showScreen('start-screen');
    document.getElementById('restart-level-btn').onclick = restartLevel;
    document.getElementById('menu-btn').onclick = () => showScreen('start-screen');
    document.getElementById('next-level-btn').onclick = nextLevel;
    document.getElementById('menu-from-level').onclick = () => showScreen('start-screen');
    document.getElementById('play-again-btn').onclick = startGame;
    document.getElementById('menu-from-complete').onclick = () => showScreen('start-screen');
    document.getElementById('retry-btn').onclick = restartLevel;
    document.getElementById('menu-from-gameover').onclick = () => showScreen('start-screen');

    document.querySelectorAll('.difficulty-card').forEach(card => {
        card.onclick = function(){ selectDifficulty(this.classList[1]); };
    });

    document.addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        if(k==='arrowleft'||k==='a') keys['left'] = true;
        if(k==='arrowright'||k==='d') keys['right'] = true;
        if(k===' ') keys['jump'] = true;
        if(k===' '||k==='arrowup') e.preventDefault();
        if(k==='p'&&state===GameState.PLAYING) togglePause();
        if(k==='r'&&state===GameState.PLAYING) restartLevel();
    });
    document.addEventListener('keyup', e => {
        const k = e.key.toLowerCase();
        if(k==='arrowleft'||k==='a') keys['left'] = false;
        if(k==='arrowright'||k==='d') keys['right'] = false;
        if(k===' ') keys['jump'] = false;
    });

    ['mobile-left','mobile-right','mobile-jump'].forEach(id => {
        const el = document.getElementById(id);
        if(!el) return;
        const field = id==='mobile-left'?'left':id==='mobile-right'?'right':'jump';
        el.addEventListener('touchstart', e => { e.preventDefault(); mobileInput[field]=true; });
        el.addEventListener('touchend', e => { e.preventDefault(); mobileInput[field]=false; });
        el.addEventListener('mousedown', e => { e.preventDefault(); mobileInput[field]=true; });
        el.addEventListener('mouseup', e => { e.preventDefault(); mobileInput[field]=false; });
    });

    document.addEventListener('touchmove', e => { if(state===GameState.PLAYING) e.preventDefault(); }, {passive:false});
}

/* ========== 屏幕切换 ========== */
function showScreen(id) {
    if(gameLoopId){ cancelAnimationFrame(gameLoopId); gameLoopId=null; }
    document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
    document.querySelectorAll('.overlay').forEach(o=>o.classList.remove('active'));
    const t = document.getElementById(id);
    if(t) t.classList.add('active');
    state = id==='start-screen'?GameState.START:
            id==='difficulty-screen'?GameState.DIFFICULTY:
            id==='instructions-screen'?GameState.INSTRUCTIONS:
            id==='records-screen'?GameState.RECORDS:
            id==='game-screen'?GameState.PLAYING:state;
    if(id==='difficulty-screen') updateDiffInfo();
    if(id==='records-screen') updateRecordsDisplay();
}

/* ========== 难度选择 ========== */
function selectDifficulty(d) {
    document.querySelectorAll('.difficulty-card').forEach(c=>c.classList.remove('selected'));
    const card = document.querySelector(`.difficulty-card.${d}`);
    if(card) card.classList.add('selected');
    diff = Difficulty[d.toUpperCase()];
    updateDiffInfo();
    document.getElementById('start-game-btn').disabled = false;
}

function updateDiffInfo() {
    if(!diff) return;
    els['selected-difficulty-info'].innerHTML = `<p><strong>已选择: ${diff.name}</strong></p><p style="font-size:11px;margin-top:4px;">障碍密度: ${Math.round(diff.obstacleCountMul*100)}% | 坑洞概率: ${Math.round(diff.pitChance*100)}% | 检查点: ${diff.checkpoints}个</p>`;
}

/* ========== 开始游戏 ========== */
function startGame() {
    if(!diff){ alert('请先选择难度！'); return; }
    level=1; totalTime=0; totalDeaths=0; totalCoins=0;
    levelStartTime=Date.now(); levelDeaths=0; levelCoins=0;
    updateGameUI();
    showScreen('game-screen');
    resizeCanvas(); // 修复：游戏界面显示后重新调整Canvas尺寸
    initLevelFromBlueprint();
    state=GameState.PLAYING; lastTs=0;
    gameLoopId=requestAnimationFrame(gameLoop);
}

/* ========== 关卡构建 ========== */
function initLevelFromBlueprint() {
    const bp = LEVEL_BLUEPRINTS[level-1];
    worldWidth = bp.finishX + 200;
    cameraX = 0;
    spawnPoint = {x:40, y:canvas.height-160};
    hazards=[]; platforms=[]; coins=[]; checkpoints=[]; finishFlag=null;

    const pw = 22 + diff.hitboxPad, ph = 28 + diff.hitboxPad;
    player = { x:spawnPoint.x, y:spawnPoint.y, w:pw, h:ph, vx:0, vy:0, jumping:false, onGround:false, color:'#6c5ce7' };

    const groundY = canvas.height - 50;
    bp.ground.forEach(g => {
        let gx=g.x, gw=g.w;
        if(diff.key==='hell'){ const shrink=Math.floor(gw*0.25); gx+=shrink; gw-=shrink*2; }
        if(diff.key==='hard'){ const shrink=Math.floor(gw*0.1); gx+=shrink; gw-=shrink*2; }
        platforms.push({ x:gx, y:groundY, w:Math.max(40,gw), h:50, color:'#2a2a5a', isGround:true });
    });

    // 坑洞上方架设窄浮台
    if(diff.key==='hell' || diff.key==='hard') {
        if(bp.gaps) bp.gaps.forEach(gap => {
            const platW = diff.key==='hell'?50:70;
            platforms.push({ x:gap.x+gap.w/2-platW/2, y:groundY-60, w:platW, h:15, color:'#3a3a7a' });
        });
    }

    // 移动平台
    if(bp.movingPlatforms) {
        bp.movingPlatforms.forEach(mp => {
            if(diff.platSpeed===0 && diff.key!=='hell') return;
            platforms.push({ x:mp.x, y:mp.y, w:mp.w, h:16, color:'#ffa502', moving:true, origX:mp.x, mvDir:1, mvSpd:diff.platSpeed||1.5, mvRange:60 });
        });
    }

    // 地面尖刺
    const hCount = Math.max(1, Math.floor((bp.hazards_ground.length||0) * diff.obstacleCountMul));
    for(let i=0; i<hCount; i++) {
        const h = bp.hazards_ground[i] || bp.hazards_ground[0];
        const s = h.w;
        hazards.push({ x:h.x, y:groundY-s, w:s, h:s, color:'#ff4757', type:'spike', origX:h.x });
    }

    // 额外地面尖刺（困难/地狱）
    if(diff.extraHazards>0) {
        for(let i=0; i<diff.extraHazards; i++) {
            const rx = 100 + Math.random()*(worldWidth-300);
            const s = 24;
            hazards.push({ x:rx, y:groundY-s, w:s, h:s, color:'#ff4757', type:'spike', origX:rx });
        }
    }

    // 空中障碍
    if(bp.hazards_air) {
        const airCount = Math.floor(bp.hazards_air.length * diff.obstacleCountMul);
        for(let i=0; i<airCount; i++) {
            const ah = bp.hazards_air[i];
            const s = 24;
            const hObj = { x:ah.x, y:ah.y, w:s, h:s, color:'#e84393', type:ah.type||'static', origX:ah.x };
            if(ah.type==='moving') { hObj.type='moving'; hObj.mvDir=1; hObj.mvSpd=diff.platSpeed||1.5; hObj.mvRange=80; }
            hazards.push(hObj);
        }
    }

    // 地狱：额外随机移动空中障碍
    if(diff.key==='hell') {
        for(let i=0; i<4; i++) {
            const rx = 150 + Math.random()*(worldWidth-300);
            const ry = 200 + Math.random()*150;
            hazards.push({ x:rx, y:ry, w:22, h:22, color:'#ff0000', type:'moving', origX:rx, mvDir:1, mvSpd:1.5+Math.random()*2, mvRange:70+Math.random()*50 });
        }
    }

    // 金币
    if(bp.coins) {
        bp.coins.forEach((c,i) => {
            if(i<bp.coins.length) coins.push({ x:c.x, y:c.y, r:10, color:'#ffd700', collected:false });
        });
    }

    // 检查点
    if(diff.checkpoints>0 && bp.finishX>400) {
        const spacing = bp.finishX/(diff.checkpoints+1);
        for(let i=1; i<=diff.checkpoints; i++) {
            checkpoints.push({ x:spacing*i, y:groundY-120, w:20, h:40, color:'#00d2ff', activated:false });
        }
    }

    // 终点
    finishFlag = { x:bp.finishX-20, y:groundY-90, w:30, h:60, color:'#2ed573' };

    els['current-level'].textContent = `${level}/${totalLevels}`;
    els['current-difficulty'].textContent = diff.name;
    els['current-difficulty'].style.color = diff.color;
}

/* ========== 游戏循环 ========== */
function gameLoop(ts) {
    if(!lastTs) lastTs=ts;
    const dt = Math.min(ts-lastTs, 50);
    lastTs=ts;

    if(state===GameState.PLAYING) update(dt);
    render();
    gameLoopId=requestAnimationFrame(gameLoop);
}

function update(dt) {
    totalTime+=dt;
    updateGameUI();

    const l = keys['left']||mobileInput.left;
    const r = keys['right']||mobileInput.right;
    const j = keys['jump']||mobileInput.jump;

    const baseSpeed = 4.5;
    if(l&&!r) player.vx = -baseSpeed*diff.speedMul;
    else if(r&&!l) player.vx = baseSpeed*diff.speedMul;
    else { player.vx*=0.8; if(Math.abs(player.vx)<0.1) player.vx=0; }

    if(j && player.onGround && !player.jumping) {
        player.vy = -(11 * diff.jumpMul);
        player.jumping=true; player.onGround=false;
    }

    player.vy += 0.6 * diff.gravityMul;
    if(player.vy > 15) player.vy = 15;

    player.x += player.vx;
    player.y += player.vy;

    if(player.x<0) player.x=0;
    if(player.x+player.w>worldWidth) player.x=worldWidth-player.w;
    if(player.y>canvas.height+100) gameOver('掉落深渊');

    updateMovingObjects(dt);

    // 平台碰撞
    player.onGround=false;
    for(const p of platforms) {
        if(rectCollide(player,p)) {
            if(player.vy>0 && player.y+player.h-player.vy <= p.y+4) {
                player.y=p.y-player.h; player.vy=0; player.onGround=true; player.jumping=false;
            } else if(player.vy<0 && player.y-player.vy >= p.y+p.h-4) {
                player.y=p.y+p.h; player.vy=0;
            } else {
                if(player.vx>0) player.x=p.x-player.w;
                else if(player.vx<0) player.x=p.x+p.w;
                player.vx=0;
            }
        }
    }

    // 障碍碰撞
    for(const h of hazards) {
        if(rectCollide(player,h)) { gameOver('触碰陷阱'); return; }
    }

    // 金币
    for(const c of coins) {
        if(c.collected) continue;
        const dx=player.x+player.w/2-c.x, dy=player.y+player.h/2-c.y;
        if(Math.sqrt(dx*dx+dy*dy) < player.w/2+c.r) {
            c.collected=true; totalCoins++; levelCoins++; updateGameUI();
        }
    }

    // 检查点
    for(const cp of checkpoints) {
        if(!cp.activated && rectCollide(player,cp)) {
            cp.activated=true; spawnPoint={x:cp.x, y:cp.y-player.h};
        }
    }

    // 终点
    if(finishFlag && rectCollide(player,finishFlag)) levelComplete();
    if(player.x+player.w >= worldWidth-10) levelComplete();

    // 相机
    cameraX = player.x - canvas.width/3;
    if(cameraX<0) cameraX=0;
    if(cameraX>worldWidth-canvas.width) cameraX=worldWidth-canvas.width;
}

function updateMovingObjects(dt) {
    for(const p of platforms) {
        if(p.moving) {
            p.x += p.mvDir*p.mvSpd;
            if(p.x > p.origX+p.mvRange || p.x < p.origX-p.mvRange) p.mvDir*=-1;
        }
    }
    for(const h of hazards) {
        if(h.type==='moving') {
            h.x += h.mvDir*h.mvSpd;
            if(h.x > h.origX+h.mvRange || h.x < h.origX-h.mvRange) h.mvDir*=-1;
        }
    }
}

function rectCollide(a,b) {
    return a.x<b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
}

/* ========== 状态变更 ========== */
function levelComplete() {
    state=GameState.LEVEL_COMPLETE;
    const lt=Math.floor((Date.now()-levelStartTime)/1000);
    document.getElementById('level-time').textContent=formatTime(lt);
    document.getElementById('level-deaths').textContent=levelDeaths;
    document.getElementById('level-coins').textContent=`${levelCoins}/${coins.length||5}`;
    els['level-complete-overlay'].classList.add('active');
}

function nextLevel() {
    level++;
    if(level>totalLevels){ gameComplete(); return; }
    levelStartTime=Date.now(); levelDeaths=0; levelCoins=0;
    initLevelFromBlueprint();
    state=GameState.PLAYING;
    els['level-complete-overlay'].classList.remove('active');
}

function gameComplete() {
    state=GameState.GAME_COMPLETE;
    const ts=Math.floor(totalTime/1000);
    document.getElementById('final-time').textContent=formatTime(ts);
    document.getElementById('final-deaths').textContent=totalDeaths;
    document.getElementById('final-coins').textContent=`${totalCoins}/${totalLevels*5}`;
    document.getElementById('final-difficulty').textContent=diff.name;
    document.getElementById('final-difficulty').style.color=diff.color;

    const r=records[diff.key]; let nr=false;
    if(r.bestTime===0||ts<r.bestTime){ r.bestTime=ts; nr=true; }
    if(r.minDeaths===0||totalDeaths<r.minDeaths){ r.minDeaths=totalDeaths; nr=true; }
    if(r.maxCoins===0||totalCoins>r.maxCoins){ r.maxCoins=totalCoins; nr=true; }
    if(nr){ els['record-badge'].classList.add('active'); saveRecords(); }
    else els['record-badge'].classList.remove('active');
    els['game-complete-overlay'].classList.add('active');
}

function gameOver(reason) {
    state=GameState.GAME_OVER; totalDeaths++; levelDeaths++; updateGameUI();
    document.querySelector('.death-reason').textContent=reason;
    els['game-over-overlay'].classList.add('active');
}

function restartLevel() {
    document.querySelectorAll('.overlay').forEach(o=>o.classList.remove('active'));
    if(spawnPoint && player && spawnPoint.x>player.x+10) {
        player.x=spawnPoint.x; player.y=spawnPoint.y; player.vx=0; player.vy=0;
        state=GameState.PLAYING;
    } else {
        levelDeaths=0; levelCoins=0; levelStartTime=Date.now();
        initLevelFromBlueprint();
        state=GameState.PLAYING;
    }
}

function togglePause() {
    if(state===GameState.PLAYING){ state=GameState.PAUSED; els['pause-overlay'].classList.add('active'); }
    else if(state===GameState.PAUSED) resumeGame();
}
function resumeGame(){ state=GameState.PLAYING; els['pause-overlay'].classList.remove('active'); lastTs=0; }

/* ========== 渲染 ========== */
function render() {
    ctx.clearRect(0,0,canvas.width,canvas.height);

    const bg=ctx.createLinearGradient(0,0,0,canvas.height);
    bg.addColorStop(0,'#0a0a1a'); bg.addColorStop(0.5,'#111133'); bg.addColorStop(1,'#1a1a3a');
    ctx.fillStyle=bg; ctx.fillRect(0,0,canvas.width,canvas.height);

    // 视差远景
    ctx.fillStyle='rgba(42,42,90,0.15)';
    for(let x=(cameraX*0.3)%60; x<canvas.width; x+=60)
        for(let y=0; y<canvas.height; y+=60)
            ctx.fillRect(x,y,1,1);

    ctx.save();
    ctx.translate(-cameraX,0);

    for(const p of platforms) drawPlatform(p);
    for(const h of hazards) drawHazard(h);
    for(const c of coins) if(!c.collected) drawCoin(c);
    for(const cp of checkpoints) drawCheckpoint(cp);
    if(finishFlag) drawFlag(finishFlag);
    drawPlayer();

    ctx.restore();
    drawHUD();
}

function drawPlatform(p) {
    ctx.fillStyle=p.color; ctx.fillRect(p.x,p.y,p.w,p.h);
    ctx.fillStyle='rgba(255,255,255,0.08)'; ctx.fillRect(p.x,p.y,p.w,2);
    if(p.moving){ ctx.fillStyle='rgba(255,165,2,0.4)'; ctx.fillRect(p.x,p.y,p.w,p.h); }
}

function drawHazard(h) {
    ctx.fillStyle=h.color;
    if(h.type==='spike') {
        ctx.beginPath(); ctx.moveTo(h.x+h.w/2,h.y); ctx.lineTo(h.x,h.y+h.h); ctx.lineTo(h.x+h.w,h.y+h.h); ctx.closePath(); ctx.fill();
    } else {
        ctx.fillRect(h.x,h.y,h.w,h.h);
        ctx.fillStyle='white'; ctx.font='bold 12px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillText('!',h.x+h.w/2,h.y+h.h/2);
    }
    ctx.shadowColor=h.color; ctx.shadowBlur=8; ctx.fillRect(h.x,h.y,h.w,h.h); ctx.shadowBlur=0;
}

function drawCoin(c) {
    const rot=(Date.now()/200)%(Math.PI*2);
    ctx.save(); ctx.translate(c.x,c.y); ctx.rotate(rot);
    ctx.fillStyle=c.color; ctx.beginPath(); ctx.arc(0,0,c.r,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(-c.r/3,-c.r/3,c.r/3,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#ffaa00'; ctx.font='bold 11px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('$',0,1);
    ctx.restore();
    ctx.shadowColor=c.color; ctx.shadowBlur=10; ctx.beginPath(); ctx.arc(c.x,c.y,c.r,0,Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
}

function drawCheckpoint(cp) {
    ctx.fillStyle=cp.activated?'#00d2ff':'#2a2a5a'; ctx.fillRect(cp.x,cp.y,cp.w,cp.h);
    ctx.fillStyle=cp.activated?'white':'#8888aa'; ctx.font='bold 10px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('✓',cp.x+cp.w/2,cp.y+cp.h/2);
    if(cp.activated){ ctx.shadowColor='#00d2ff'; ctx.shadowBlur=15; ctx.fillRect(cp.x,cp.y,cp.w,cp.h); ctx.shadowBlur=0; }
}

function drawFlag(f) {
    ctx.fillStyle='#8888aa'; ctx.fillRect(f.x,f.y,4,f.h);
    ctx.fillStyle=f.color; ctx.beginPath(); ctx.moveTo(f.x+4,f.y+10); ctx.lineTo(f.x+28,f.y+20); ctx.lineTo(f.x+4,f.y+30); ctx.closePath(); ctx.fill();
    ctx.fillStyle='white'; ctx.font='14px Arial'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText('🏁',f.x+16,f.y+20);
    ctx.shadowColor=f.color; ctx.shadowBlur=12; ctx.fillRect(f.x,f.y,4,f.h); ctx.shadowBlur=0;
}

function drawPlayer() {
    ctx.fillStyle=player.color; ctx.fillRect(player.x,player.y,player.w,player.h);
    ctx.fillStyle='white';
    const es=Math.max(3,player.w*0.15), ex=player.w*0.2, ey=player.h*0.15;
    ctx.fillRect(player.x+ex,player.y+ey,es,es);
    ctx.fillRect(player.x+player.w-ex-es,player.y+ey,es,es);
    ctx.strokeStyle='white'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(player.x+player.w/2,player.y+player.h*0.65,player.w*0.13,0,Math.PI); ctx.stroke();
    if(player.jumping){ ctx.fillStyle='rgba(108,92,231,0.3)'; ctx.beginPath(); ctx.arc(player.x+player.w/2,player.y+player.h,8,0,Math.PI); ctx.fill(); }
    ctx.shadowColor=player.color; ctx.shadowBlur=12; ctx.fillRect(player.x,player.y,player.w,player.h); ctx.shadowBlur=0;
}

function drawHUD() {
    const prog = player.x/worldWidth;
    ctx.fillStyle='rgba(42,42,90,0.4)'; ctx.fillRect(10,8,canvas.width-20,5);
    ctx.fillStyle=diff.color; ctx.fillRect(10,8,(canvas.width-20)*prog,5);
    ctx.fillStyle='white'; ctx.font='bold 11px Arial'; ctx.textAlign='left'; ctx.fillText(`第${level}关`,12,26);
    ctx.fillStyle=diff.color; ctx.font='bold 10px Arial'; ctx.textAlign='right'; ctx.fillText(diff.name,canvas.width-12,26);
}

/* ========== 工具函数 ========== */
function resizeCanvas() {
    const c=document.querySelector('.game-container'); if(!c) return;
    canvas.width=c.clientWidth; canvas.height=c.clientHeight;
}

function updateGameUI() {
    els['game-time'].textContent=formatTime(Math.floor(totalTime/1000));
    els['death-count'].textContent=totalDeaths;
    els['coin-count'].textContent=totalCoins;
}

function formatTime(s){ const m=Math.floor(s/60), sec=s%60; return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`; }

/* ========== 记录管理 ========== */
function loadRecords(){ try{ const s=localStorage.getItem('pixelRunnerRecords'); if(s) records={...records,...JSON.parse(s)}; }catch(e){} }
function saveRecords(){ try{ localStorage.setItem('pixelRunnerRecords',JSON.stringify(records)); }catch(e){} }
function updateRecordsDisplay(){
    let h='';
    for(const [k,r] of Object.entries(records)){
        const d=Difficulty[k.toUpperCase()];
        h+=`<div class="records-row"><div class="diff-label ${k}-label">${d.name}</div><div>${r.bestTime?formatTime(r.bestTime):'--:--'}</div><div>${r.minDeaths||'--'}</div><div>${r.maxCoins||'--'}</div></div>`;
    }
    els['records-body'].innerHTML=h;
}
function clearRecords(){
    if(confirm('确定清除所有记录？')){
        records={easy:{bestTime:0,minDeaths:0,maxCoins:0},normal:{bestTime:0,minDeaths:0,maxCoins:0},hard:{bestTime:0,minDeaths:0,maxCoins:0},hell:{bestTime:0,minDeaths:0,maxCoins:0}};
        saveRecords(); updateRecordsDisplay();
    }
}

// 确保游戏初始化
if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', init);
} else {
    init();
}