// game/sketch.js
// 聖誕糖果屋電玩店 - 2D 橫向闖關測驗遊戲（三位關主 + 最右邊出口 + 回傳分數）

let player;
let guardians = [];
let exitGate;
let groundY;

let currentQuestion = null; // { guardian, qIndex, options, selectedIndex, feedback }
let answeredCount = 0;
let score = 0;
let stageCleared = false;
let hasNotifiedParent = false;

// 鍵盤狀態
let keys = {};

// 題庫（每位關主各 1 題，共 3 題；可自行擴充或改成隨機抽題）
const QUIZ_BANK = [
  {
    guardianName: "薑餅人關主",
    badgeColor: [214, 92, 56],
    question: "聖誕節常見的「拐杖糖」傳統上最經典的顏色搭配是什麼？",
    options: ["紅白條紋", "藍綠條紋", "黑黃條紋"],
    answerIndex: 0
  },
  {
    guardianName: "馴鹿關主",
    badgeColor: [140, 82, 52],
    question: "童話故事中，白雪公主吃下毒蘋果後陷入沉睡，最後是靠什麼醒來的？",
    options: ["魔法鐘聲", "真愛之吻（或解咒）", "喝下蜂蜜水"],
    answerIndex: 1
  },
  {
    guardianName: "雪人關主",
    badgeColor: [72, 145, 210],
    question: "在聖誕樹頂端，最常見用來點亮節慶氛圍的裝飾物是什麼？",
    options: ["星星或天使", "平底鍋", "交通錐"],
    answerIndex: 0
  }
];

function setup() {
  const container = document.getElementById("p5-container");
  const w = container && container.clientWidth ? container.clientWidth : windowWidth;
  const h = container && container.clientHeight ? container.clientHeight : windowHeight;

  const canvas = createCanvas(w, h);
  if (container) {
    canvas.parent("p5-container");
  }

  textFont("sans-serif");
  resetGame();
}

function windowResized() {
  const container = document.getElementById("p5-container");
  const w = container && container.clientWidth ? container.clientWidth : windowWidth;
  const h = container && container.clientHeight ? container.clientHeight : windowHeight;
  resizeCanvas(w, h);
  groundY = height * 0.78;
  if (player) {
    player.y = groundY;
  }
  for (const g of guardians) {
    g.y = groundY;
  }
  if (exitGate) {
    exitGate.y = groundY;
  }
}

// 供外層 Three.js 每次進店時呼叫重置狀態
function resetGame() {
  groundY = height * 0.78;
  answeredCount = 0;
  score = 0;
  stageCleared = false;
  hasNotifiedParent = false;
  currentQuestion = null;

  player = {
    x: max(90, width * 0.1),
    y: groundY,
    vx: 0,
    vy: 0,
    speed: 4.6,
    jumpForce: -11.5,
    onGround: true,
    facing: 1,
    walkPhase: 0
  };

  // 三位關主平均分布在關卡中段，最右邊為出口
  const startX = width * 0.28;
  const spanX = max(240, width * 0.52);

  guardians = QUIZ_BANK.map((item, idx) => {
    const gx = startX + (spanX / (QUIZ_BANK.length - 1 || 1)) * idx;
    return {
      id: idx,
      name: item.guardianName,
      badgeColor: item.badgeColor,
      data: item,
      x: gx,
      y: groundY,
      solved: false,
      bobPhase: idx * 1.4
    };
  });

  exitGate = {
    x: min(width - 75, startX + spanX + 110),
    y: groundY,
    w: 54,
    h: 92
  };
}

function draw() {
  drawChristmasStage();

  // 繪製最右邊出口
  drawExitGate();

  // 繪製三位關主
  for (const g of guardians) {
    g.bobPhase += 0.05;
    drawGuardian(g);
  }

  // 更新與繪製主角（答題彈窗開啟時暫停移動）
  if (!currentQuestion && !stageCleared) {
    updatePlayer();
    checkGuardianEncounter();
    checkExitReached();
  }
  drawPlayer();

  // 頂部 HUD 狀態列
  drawHUD();

  // 若正在作答，繪製題目視窗
  if (currentQuestion) {
    drawQuizModal();
  }

  // 若已走到最右邊出口且完成三題
  if (stageCleared) {
    drawClearedBanner();
    notifyCompletionOnce();
  }
}

function drawChristmasStage() {
  // 夜空漸層
  for (let y = 0; y < groundY; y++) {
    const t = y / groundY;
    const r = lerp(18, 42, t);
    const g = lerp(28, 68, t);
    const b = lerp(64, 112, t);
    stroke(r, g, b);
    line(0, y, width, y);
  }
  noStroke();

  // 背景裝飾聖誕樹
  const treePositions = [0.12, 0.36, 0.62, 0.84];
  for (let i = 0; i < treePositions.length; i++) {
    drawMiniPineTree(width * treePositions[i], groundY, 0.75 + (i % 2) * 0.2);
  }

  // 雪地地面
  fill(242, 248, 255);
  rect(0, groundY, width, height - groundY);

  // 糖果紅白邊條
  fill(210, 48, 58);
  rect(0, groundY, width, 8);
}

function drawMiniPineTree(x, baseY, scaleFactor) {
  push();
  translate(x, baseY);
  scale(scaleFactor);

  // 樹幹
  fill(105, 64, 38);
  rect(-8, -22, 16, 22);

  // 三層樹冠
  fill(28, 128, 72);
  triangle(-36, -22, 36, -22, 0, -64);
  triangle(-28, -48, 28, -48, 0, -86);
  triangle(-20, -72, 20, -72, 0, -106);

  // 頂端星星
  fill(255, 214, 64);
  ellipse(0, -112, 12, 12);
  pop();
}

function drawGuardian(g) {
  push();
  translate(g.x, g.y + sin(g.bobPhase) * 3);

  // 身體
  fill(g.badgeColor[0], g.badgeColor[1], g.badgeColor[2]);
  rect(-16, -46, 32, 34, 8);

  // 頭部
  fill(255, 224, 196);
  ellipse(0, -58, 28, 28);

  // 聖誕帽
  fill(215, 42, 54);
  triangle(-14, -66, 14, -66, 0, -90);
  fill(255);
  ellipse(0, -90, 8, 8);

  // 眼睛
  fill(35);
  ellipse(-5, -58, 4, 4);
  ellipse(5, -58, 4, 4);

  // 關主頭頂狀態標籤
  textAlign(CENTER, CENTER);
  textSize(12);
  if (g.solved) {
    fill(46, 184, 114);
    rect(-28, -114, 56, 20, 10);
    fill(255);
    text("已通關 ✓", 0, -104);
  } else {
    fill(255, 196, 36);
    rect(-32, -114, 64, 20, 10);
    fill(30);
    text(g.name, 0, -104);
  }
  pop();
}

function drawExitGate() {
  const unlocked = answeredCount >= guardians.length;

  push();
  translate(exitGate.x, exitGate.y);

  // 出口門框（最右邊）
  fill(
    unlocked ? 64 : 110,
    unlocked ? 196 : 118,
    unlocked ? 128 : 132
  );
  rect(-exitGate.w / 2, -exitGate.h, exitGate.w, exitGate.h, 10, 10, 0, 0);

  // 出口門內側
  fill(
    unlocked ? 255 : 75,
    unlocked ? 248 : 82,
    unlocked ? 170 : 96
  );
  rect(-exitGate.w / 2 + 8, -exitGate.h + 12, exitGate.w - 16, exitGate.h - 12, 6, 6, 0, 0);

  // 出口招牌
  fill(
    unlocked ? 245 : 90,
    unlocked ? 185 : 95,
    unlocked ? 45 : 105
  );
  rect(-44, -exitGate.h - 32, 88, 24, 6);

  fill(unlocked ? 25 : 220);
  textAlign(CENTER, CENTER);
  textSize(13);
  text(unlocked ? "出口 (前往)" : "出口 (鎖定)", 0, -exitGate.h - 20);
  pop();
}

function updatePlayer() {
  let moveDir = 0;
  if (keys["ArrowLeft"] || keys["KeyA"] || keys["TOUCH_LEFT"]) moveDir -= 1;
  if (keys["ArrowRight"] || keys["KeyD"] || keys["TOUCH_RIGHT"]) moveDir += 1;

  player.vx = moveDir * player.speed;
  if (moveDir !== 0) {
    player.facing = moveDir;
    player.walkPhase += 0.22;
  } else {
    player.walkPhase = 0;
  }

  // 跳躍
  if ((keys["ArrowUp"] || keys["KeyW"] || keys["Space"] || keys["TOUCH_JUMP"]) && player.onGround) {
    player.vy = player.jumpForce;
    player.onGround = false;
  }

  player.vy += 0.55; // 重力
  player.x += player.vx;
  player.y += player.vy;

  if (player.y >= groundY) {
    player.y = groundY;
    player.vy = 0;
    player.onGround = true;
  }

  // 限制在畫面範圍內
  player.x = constrain(player.x, 30, exitGate.x + 12);
}

function drawPlayer() {
  const swing = sin(player.walkPhase) * 10;

  push();
  translate(player.x, player.y);
  scale(player.facing, 1);

  // 雙腿擺動
  stroke(45, 55, 85);
  strokeWeight(5);
  line(-5, -18, -5 - swing, 0);
  line(5, -18, 5 + swing, 0);

  // 身體（白雪公主風格藍裙/紅披風點綴）
  noStroke();
  fill(42, 96, 188);
  triangle(-16, 0, 16, 0, 0, -42);
  fill(218, 46, 62);
  rect(-11, -44, 22, 12, 4);

  // 手臂擺動
  stroke(255, 220, 190);
  strokeWeight(4);
  line(-10, -38, -12 + swing, -22);
  line(10, -38, 12 - swing, -22);

  // 頭部與黑髮
  noStroke();
  fill(35, 32, 42);
  ellipse(0, -56, 28, 28);
  fill(255, 222, 195);
  ellipse(2, -55, 22, 22);

  // 紅色髮箍
  fill(220, 42, 56);
  arc(2, -55, 22, 22, PI + 0.3, TWO_PI - 0.1);

  // 眼睛與紅唇
  fill(30);
  ellipse(7, -56, 3.5, 3.5);
  fill(210, 40, 60);
  ellipse(8, -49, 5, 3);

  pop();
}

function checkGuardianEncounter() {
  for (const g of guardians) {
    if (!g.solved && abs(player.x - g.x) < 34 && abs(player.y - g.y) < 40) {
      keys["TOUCH_LEFT"] = false;
      keys["TOUCH_RIGHT"] = false;
      keys["TOUCH_JUMP"] = false;
      currentQuestion = {
        guardian: g,
        selectedIndex: null,
        feedback: ""
      };
      break;
    }
  }
}

function checkExitReached() {
  const allSolved = answeredCount >= guardians.length;
  if (allSolved && abs(player.x - exitGate.x) < 38) {
    stageCleared = true;
  }
}

function drawHUD() {
  push();
  fill(15, 23, 42, 210);
  rect(16, 16, min(width - 32, 520), 46, 10);

  fill(255);
  textAlign(LEFT, CENTER);
  textSize(15);
  const allSolved = answeredCount >= guardians.length;
  const statusText = allSolved
    ? "已答完三位關主！請往最右邊「出口」前進"
    : `關主進度：${answeredCount} / ${guardians.length} ｜ 得分：${score}`;
  text(statusText, 30, 39);
  pop();
}

function drawQuizModal() {
  const qData = currentQuestion.guardian.data;

  push();
  // 半透明遮罩
  fill(10, 15, 30, 175);
  rect(0, 0, width, height);

  const boxW = min(width - 40, 560);
  const boxH = 310;
  const boxX = (width - boxW) / 2;
  const boxY = (height - boxH) / 2;

  fill(255, 250, 240);
  stroke(210, 55, 65);
  strokeWeight(3);
  rect(boxX, boxY, boxW, boxH, 16);
  noStroke();

  // 關主標題
  fill(210, 55, 65);
  textAlign(LEFT, TOP);
  textSize(18);
  text(`【${qData.guardianName}】關卡測驗`, boxX + 24, boxY + 20);

  // 題目文字
  fill(30, 35, 45);
  textSize(16);
  text(qData.question, boxX + 24, boxY + 54, boxW - 48, 54);

  // 三個選項按鈕（支援滑鼠點擊與觸控點擊）
  qData.options.forEach((opt, idx) => {
    const btnX = boxX + 24;
    const btnY = boxY + 118 + idx * 46;
    const btnW = boxW - 48;
    const btnH = 38;

    const hovered =
      mouseX >= btnX && mouseX <= btnX + btnW && mouseY >= btnY && mouseY <= btnY + btnH;

    fill(hovered ? 255 : 240, hovered ? 228 : 244, hovered ? 165 : 248);
    stroke(hovered ? 210 : 180, hovered ? 120 : 190, hovered ? 40 : 200);
    strokeWeight(1.5);
    rect(btnX, btnY, btnW, btnH, 8);

    noStroke();
    fill(25);
    textAlign(LEFT, CENTER);
    textSize(15);
    text(`${["A", "B", "C"][idx]}. ${opt}`, btnX + 14, btnY + btnH / 2);
  });

  if (currentQuestion.feedback) {
    fill(200, 40, 50);
    textAlign(CENTER, BOTTOM);
    textSize(14);
    text(currentQuestion.feedback, boxX + boxW / 2, boxY + boxH - 10);
  }

  pop();
}

function drawClearedBanner() {
  push();
  fill(15, 23, 42, 180);
  rect(0, 0, width, height);

  const w = min(width - 40, 440);
  const h = 190;
  const x = (width - w) / 2;
  const y = (height - h) / 2;

  fill(255, 251, 242);
  stroke(52, 168, 83);
  strokeWeight(3);
  rect(x, y, w, h, 16);
  noStroke();

  fill(28, 128, 72);
  textAlign(CENTER, CENTER);
  textSize(24);
  text("🎄 闖關成功！抵達出口 🎄", x + w / 2, y + 55);

  fill(35);
  textSize(18);
  text(`本局得分：${score} 分`, x + w / 2, y + 100);

  fill(90);
  textSize(14);
  text("正在返回 3D 聖誕童話小鎮...", x + w / 2, y + 142);
  pop();
}

function handleOptionClick(optionIndex) {
  if (!currentQuestion) return;
  const qData = currentQuestion.guardian.data;

  if (optionIndex === qData.answerIndex) {
    currentQuestion.guardian.solved = true;
    answeredCount += 1;
    score += 100;
    currentQuestion = null;
    // 稍微往前推一點避免立刻重複觸發
    player.x += 24;
  } else {
    score = max(0, score - 20);
    currentQuestion.feedback = "答錯囉！再仔細想一想（-20 分）";
  }
}

function mousePressed() {
  if (!currentQuestion) return;
  const qData = currentQuestion.guardian.data;
  const boxW = min(width - 40, 560);
  const boxH = 310;
  const boxX = (width - boxW) / 2;
  const boxY = (height - boxH) / 2;

  for (let idx = 0; idx < qData.options.length; idx++) {
    const btnX = boxX + 24;
    const btnY = boxY + 118 + idx * 46;
    const btnW = boxW - 48;
    const btnH = 38;

    if (mouseX >= btnX && mouseX <= btnX + btnW && mouseY >= btnY && mouseY <= btnY + btnH) {
      handleOptionClick(idx);
      break;
    }
  }
}

function keyPressed() {
  keys[keyCode] = true;
  keys[codeToName(keyCode)] = true;

  // 作答時也可用數字鍵 1 / 2 / 3 作答
  if (currentQuestion) {
    if (key === "1") handleOptionClick(0);
    if (key === "2") handleOptionClick(1);
    if (key === "3") handleOptionClick(2);
  }
}

function keyReleased() {
  keys[keyCode] = false;
  keys[codeToName(keyCode)] = false;
}

function codeToName(code) {
  if (code === LEFT_ARROW) return "ArrowLeft";
  if (code === RIGHT_ARROW) return "ArrowRight";
  if (code === UP_ARROW) return "ArrowUp";
  return "";
}

// 供外層 HTML 觸控按鈕呼叫
window.setGameTouchControl = function (controlName, isPressed) {
  keys[controlName] = isPressed;
};

// 通關後通知外層 Three.js 小鎮
function notifyCompletionOnce() {
  if (hasNotifiedParent) return;
  hasNotifiedParent = true;

  setTimeout(() => {
    const payload = {
      type: "P5_STAGE_COMPLETE",
      cleared: true,
      score: score
    };
    if (typeof window.onGameComplete === "function") {
      window.onGameComplete(payload);
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, "*");
    }
  }, 900);
}