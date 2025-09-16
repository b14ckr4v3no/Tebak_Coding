// ----- Dynamic question generator and game logic -----
const seededQuestions = [
  { code: "print(2 + 3 * 2)  # Python", answer: "8", lang: "python", difficulty: "easy" },
  { code: "console.log('Hello' + 5);  // JavaScript", answer: "Hello5", lang: "js", difficulty: "easy" },
  { code: "print('3' * 2)  # Python", answer: "33", lang: "python", difficulty: "easy" }
];

let questions = [];
let currentIndex = 0;
let score = 0;
let timerInterval = null;
let QUESTION_TIME = 20; // seconds per question (default)
let timeLeft = QUESTION_TIME;
let sessionActive = false;
// session size (number of questions per play)
let sessionSize = 10;
// last used difficulty for session summaries
let lastSessionDifficulty = 'mixed';

// High score from localStorage
function getHighScore() {
  return Number(localStorage.getItem('t_educourse_high') || 0);
}
function setHighScore(v) {
  localStorage.setItem('t_educourse_high', String(v));
  const el = document.getElementById('high-score');
  if (el) el.textContent = v;
}

// Theme
function toggleTheme() {
  const root = document.documentElement;
  const btn = document.getElementById('theme-toggle');
  const pressed = btn.getAttribute('aria-pressed') === 'true';
  if (pressed) {
    root.classList.remove('dark');
    btn.setAttribute('aria-pressed','false');
    btn.textContent = '🌙';
    localStorage.setItem('t_educourse_theme','light');
  } else {
    root.classList.add('dark');
    btn.setAttribute('aria-pressed','true');
    btn.textContent = '☀️';
    localStorage.setItem('t_educourse_theme','dark');
  }
}

// Confetti (simple) - append pieces and animate
function celebrateConfetti() {
  const container = document.createElement('div');
  container.className = 'confetti';
  document.body.appendChild(container);
  const colors = ['#ff6b6b','#ffd93d','#6be95b','#4aa3ff','#c78bff'];
  for (let i=0;i<60;i++) {
    const p = document.createElement('div'); p.className = 'piece';
    p.style.background = colors[i % colors.length];
    p.style.left = Math.random() * 100 + '%';
    p.style.top = (-10 - Math.random()*20) + '%';
    p.style.transform = `rotate(${Math.random()*360}deg)`;
    container.appendChild(p);
    // animate
    const dx = (Math.random()-0.5)*200;
    const dy = 600 + Math.random()*200;
    p.animate([{ transform: `translate(0,0) rotate(${Math.random()*360}deg)`, opacity:1 }, { transform: `translate(${dx}px, ${dy}px) rotate(${Math.random()*720}deg)`, opacity:0 }], { duration: 2000 + Math.random()*1200, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  setTimeout(()=> container.remove(), 3800);
}

// Utility: random int in [min, max]
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate arithmetic output questions for Python/JS styles
function genArithmeticQuestion(op, min, max, lang) {
  const a = randInt(min, max);
  const b = randInt(min, max);
  let expr;
  let result;

  switch (op) {
    case '+': result = a + b; expr = `${a} + ${b}`; break;
    case '-': result = a - b; expr = `${a} - ${b}`; break;
    case '*': result = a * b; expr = `${a} * ${b}`; break;
    case '/': result = (b === 0) ? null : (a / b); expr = `${a} / ${b}`; break;
    case '%': result = (b === 0) ? null : (a % b); expr = `${a} % ${b}`; break;
    case '**': result = Math.pow(a,b); expr = `${a} ** ${b}`; break;
    default: result = a + b; expr = `${a} + ${b}`;
  }

  if (result === null) return null;

  if (lang === 'python') {
    return { code: `print(${expr})  # Python`, answer: String(result), lang: 'python' };
  }
  // default JS console.log
  return { code: `console.log(${expr});  // JavaScript`, answer: String(result), lang: 'js' };
}

// Generate string operations
function genStringQuestion(type) {
  if (type === 'concat') {
    const a = ['Hi', 'Hello', 'A', 'X'][randInt(0,3)];
    const b = ['World', '5', 'JS'][randInt(0,2)];
    return { code: `console.log('${a}' + '${b}');  // JavaScript`, answer: `${a}${b}`, lang: 'js' };
  }

  if (type === 'repeat') {
    const s = ['3','ab','x'][randInt(0,2)];
    const n = randInt(2,4);
    return { code: `print('${s}' * ${n})  # Python`, answer: s.repeat(n), lang: 'python' };
  }

  return null;
}

// Boolean comparison questions
function genBooleanQuestion(lang) {
  const a = randInt(0, 10);
  const b = randInt(0, 10);
  const ops = ['<','>','==','!=','<=','>='];
  const op = ops[randInt(0, ops.length-1)];
  const expr = `${a} ${op} ${b}`;
  if (lang === 'python') return { code: `print(${expr})  # Python`, answer: String(eval(expr) ? 'True' : 'False'), lang: 'python' };
  return { code: `console.log(${expr});  // JavaScript`, answer: String(eval(expr) ? 'true' : 'false'), lang: 'js' };
}

// Indexing (arrays / lists)
function genIndexQuestion(lang) {
  const len = randInt(3,5);
  const vals = Array.from({length: len}, ()=> randInt(0,9));
  const idx = randInt(0, len-1);
  if (lang === 'python') {
    return { code: `print(${JSON.stringify(vals)}[${idx}])  # Python`, answer: String(vals[idx]), lang: 'python' };
  }
  return { code: `console.log(${JSON.stringify(vals)}[${idx}]);  // JavaScript`, answer: String(vals[idx]), lang: 'js' };
}

// Slicing (Python)
function genSliceQuestion() {
  const s = ['abcd','xyz','hello','code'][randInt(0,3)];
  const a = randInt(0, Math.max(0,s.length-2));
  const b = randInt(a+1, s.length);
  return { code: `print('${s}'[${a}:${b}])  # Python`, answer: s.slice(a,b), lang: 'python' };
}

// Loop-sum question (small loops)
function genLoopSumQuestion(lang) {
  const n = randInt(2,5);
  if (lang === 'python') {
    const code = `s=0\nfor i in range(1,${n+1}):\n  s+=i\nprint(s)`;
    // sum 1..n
    const total = (n*(n+1))/2;
    return { code: code + '  # Python', answer: String(total), lang: 'python' };
  }
  const code = `let s=0; for(let i=1;i<=${n};i++){ s+=i; } console.log(s);  // JavaScript`;
  const total = (n*(n+1))/2;
  return { code, answer: String(total), lang: 'js' };
}

// Function return question
function genFunctionReturnQuestion(lang) {
  const mul = randInt(2,5);
  const arg = randInt(1,6);
  if (lang === 'python') {
    const code = `def f(x):\n  return x * ${mul}\nprint(f(${arg}))`;
    return { code: code + '  # Python', answer: String(arg * mul), lang: 'python' };
  }
  const code = `function f(x){ return x * ${mul}; } console.log(f(${arg}));  // JavaScript`;
  return { code, answer: String(arg * mul), lang: 'js' };
}

// Array method / join question (JavaScript focused)
function genArrayMethodQuestion() {
  const parts = ['a','b','c','x','y','z'];
  const len = randInt(2,4);
  const arr = [];
  for (let i=0;i<len;i++) arr.push(parts[randInt(0,parts.length-1)]);
  const sep = ['-','/',''][randInt(0,2)];
  const code = `console.log(${JSON.stringify(arr)}.join('${sep}'));  // JavaScript`;
  return { code, answer: arr.join(sep), lang: 'js' };
}

// Type coercion simple JS questions
function genTypeCoercionQuestion() {
  const variants = ["'5' - 2","'5' + 2","true + 1","'10' / 2"];
  const expr = variants[randInt(0, variants.length-1)];
  const code = `console.log(${expr});  // JavaScript`;
  // evaluate safely for expected answer
  // Use Function to evaluate JS expression
  let ans = '';
  try { ans = String(Function('return ('+expr+');')()); } catch(e){ ans='NaN' }
  return { code, answer: ans, lang: 'js' };
}

// Branching (if/else) questions
function genBranchQuestion(lang) {
  const n = randInt(1, 20);
  // simple parity check
  if (lang === 'python') {
    const code = `n = ${n}\nif n % 2 == 0:\n  print('genap')\nelse:\n  print('ganjil')`;
    return { code: code + '  # Python', answer: (n % 2 === 0) ? 'genap' : 'ganjil', lang: 'python' };
  }
  const code = `const n = ${n}; if (n % 2 === 0) console.log('genap'); else console.log('ganjil');  // JavaScript`;
  return { code, answer: (n % 2 === 0) ? 'genap' : 'ganjil', lang: 'js' };
}

// While-loop variant (sum using while)
function genWhileLoopQuestion(lang) {
  const n = randInt(2,6);
  const total = (n*(n+1))/2;
  if (lang === 'python') {
    const code = `s=0\ni=${n}\nwhile i>0:\n  s+=i\n  i-=1\nprint(s)`;
    return { code: code + '  # Python', answer: String(total), lang: 'python' };
  }
  const code = `let s=0; let i=${n}; while(i>0){ s+=i; i--; } console.log(s);  // JavaScript`;
  return { code, answer: String(total), lang: 'js' };
}

function buildQuestionBank(difficulty = 'mixed', total = 200) {
  const bank = [...seededQuestions];

  const opsEasy = ['+','-','*'];
  const opsMedium = ['+','-','*','/','%'];
  const opsHard = ['+','-','*','/','%','**'];

  for (let i=0;i<total;i++) {
    const pickType = Math.random();
    if (pickType < 0.45) {
      // arithmetic
      let ops = opsEasy;
      let min = 1, max = 10, lang = (Math.random() < 0.5) ? 'python' : 'js';
      if (difficulty === 'medium') { ops = opsMedium; min = -10; max = 20; }
      if (difficulty === 'hard') { ops = opsHard; min = -50; max = 50; }
      if (difficulty === 'mixed') {
        const d = ['easy','medium','hard'][randInt(0,2)];
        if (d === 'easy') { ops = opsEasy; min=1; max=10; }
        if (d === 'medium') { ops = opsMedium; min=-10; max=20; }
        if (d === 'hard') { ops = opsHard; min=-50; max=50; }
      }
      const op = ops[randInt(0, ops.length-1)];
      const q = genArithmeticQuestion(op, min, max, lang);
      if (q) bank.push(q);
    } else if (pickType < 0.65) {
      // string
      const t = (Math.random() < 0.5) ? 'concat' : 'repeat';
      const q = genStringQuestion(t);
      if (q) bank.push(q);
    } else if (pickType < 0.75) {
      // boolean comparisons
      const lang = (Math.random() < 0.5) ? 'python' : 'js';
      const q = genBooleanQuestion(lang);
      if (q) bank.push(q);
    } else if (pickType < 0.82) {
      // indexing (arrays/lists)
      const lang = (Math.random() < 0.5) ? 'python' : 'js';
      const q = genIndexQuestion(lang);
      if (q) bank.push(q);
    } else if (pickType < 0.88) {
      // slicing (python) or array-method (js)
      if (Math.random() < 0.5) {
        const q = genSliceQuestion(); if (q) bank.push(q);
      } else { const q = genArrayMethodQuestion(); if (q) bank.push(q); }
    } else if (pickType < 0.92) {
      // loop sum or function
      if (Math.random() < 0.5) { const lang = (Math.random() < 0.5) ? 'python' : 'js'; const q = genLoopSumQuestion(lang); if (q) bank.push(q); }
      else { const lang = (Math.random() < 0.5) ? 'python' : 'js'; const q = genFunctionReturnQuestion(lang); if (q) bank.push(q); }
    } else if (pickType < 0.96) {
      // branching or while-loop
      if (Math.random() < 0.5) { const lang = (Math.random() < 0.5) ? 'python' : 'js'; const q = genBranchQuestion(lang); if (q) bank.push(q); }
      else { const lang = (Math.random() < 0.5) ? 'python' : 'js'; const q = genWhileLoopQuestion(lang); if (q) bank.push(q); }
    } else {
      // type coercion (JS heavy)
      const q = genTypeCoercionQuestion(); if (q) bank.push(q);
    }
  }

  // shuffle
  for (let i = bank.length -1; i>0; i--) {
    const j = randInt(0,i);
    [bank[i], bank[j]] = [bank[j], bank[i]];
  }

  return bank;
}

function setUIQuestion() {
  const el = document.getElementById('code-block');
  if (!questions.length) {
    endSession();
    return;
  }

  const q = questions[currentIndex];
  // ensure answered flag exists
  if (typeof q._answered === 'undefined') q._answered = false;
  el.textContent = q.code;
  document.getElementById('answer').value = '';
  document.getElementById('feedback').textContent = '';
  document.getElementById('answer').style.display = '';
  // record start time for this question for per-question stats
  q._startedAt = Date.now();
  // enable submit button
  document.getElementById('submit-btn').disabled = false;
  // update question counter
  document.getElementById('q-number').textContent = currentIndex + 1;
  // remaining should reflect how many questions left in the session
  const rem = Math.max(0, sessionSize - (currentIndex + 1));
  document.getElementById('remaining').textContent = rem;
  updateProgress();
  // start/reset timer when question appears
  resetTimer();
}

function checkAnswer() {
  if (!questions.length) return;
  const userAnswer = document.getElementById('answer').value.trim();
  const correct = questions[currentIndex].answer;

  // flexible compare: normalize numbers and strings
  const norm = (s) => s.replace(/\s+/g,'').toLowerCase();
  const isNum = !isNaN(Number(userAnswer)) && !isNaN(Number(correct));

  if ((isNum && Number(userAnswer) === Number(correct)) || (!isNum && norm(userAnswer) === norm(correct))) {
    // if not already answered correctly, award score
    if (!questions[currentIndex]._answered) {
      document.getElementById('feedback').textContent = '✅ Benar!';
      document.getElementById('feedback').style.color = 'green';
      score++;
      questions[currentIndex]._answered = true;
      // record per-question detail
      try {
        questions[currentIndex]._chosen = userAnswer;
        questions[currentIndex]._timeTaken = Math.max(0, Math.round((Date.now() - (questions[currentIndex]._startedAt || Date.now()))/1000));
        questions[currentIndex]._result = 'correct';
      } catch(e) {}
      const scEl = document.getElementById('score');
      if (scEl) {
        scEl.textContent = score;
        scEl.classList.add('score-pulse');
        setTimeout(()=> scEl.classList.remove('score-pulse'), 420);
      }
    }
    // disable submit to prevent double submit
    document.getElementById('submit-btn').disabled = true;
    // animate feedback
    const fb = document.getElementById('feedback'); fb.classList.add('feedback-anim','correct'); setTimeout(()=>fb.classList.remove('correct'),220);
    // if this was the last unanswered question, end the session immediately
    const allAnsweredNow = questions.length && questions.every(q => q._answered === true);
    if (allAnsweredNow) {
      // small delay to let feedback show before ending
      setTimeout(()=> endSession(), 450);
      return;
    }
    // otherwise, auto-advance to the next unanswered question (wrap-around), give a brief pause
    let nextIdx = -1;
    for (let i = 1; i < questions.length; i++) {
      const idx = (currentIndex + i) % questions.length;
      if (!questions[idx]._answered) { nextIdx = idx; break; }
    }
    if (nextIdx !== -1) {
      setTimeout(()=>{
        currentIndex = nextIdx;
        setUIQuestion();
      }, 650);
    }
  } else {
    // Mark as wrong, show correct answer, mark question answered and auto-advance
    document.getElementById('feedback').textContent = `❌ Salah. Jawaban: ${correct}`;
    document.getElementById('feedback').style.color = 'red';
    const fb = document.getElementById('feedback'); fb.classList.add('feedback-anim','wrong'); setTimeout(()=>fb.classList.remove('wrong'),220);
    // mark this question as answered (counts as wrong, no score awarded)
    questions[currentIndex]._answered = true;
    try {
      questions[currentIndex]._chosen = userAnswer;
      questions[currentIndex]._timeTaken = Math.max(0, Math.round((Date.now() - (questions[currentIndex]._startedAt || Date.now()))/1000));
      questions[currentIndex]._result = 'wrong';
    } catch(e) {}
    // disable submit so user cannot retry
    document.getElementById('submit-btn').disabled = true;
      // animate timer bar to finished state so the blue line 'reaches the end'
      try {
        const bar = document.getElementById('timer-bar');
        const tl = document.querySelector('.time-left');
        if (tl) { tl.textContent = `0s`; tl.classList.add('low'); }
        if (bar) bar.style.transform = `scaleX(0)`;
      } catch(e) { /* ignore UI animation errors */ }
    // auto-advance to next unanswered question or end session
    let nextIdx = -1;
    for (let i = 1; i < questions.length; i++) {
      const idx = (currentIndex + i) % questions.length;
      if (!questions[idx]._answered) { nextIdx = idx; break; }
    }
    // advance to next unanswered after brief pause
    setTimeout(()=>{ advanceToNextUnanswered(); }, 650);
  }
}

function nextQuestion() {
  if (!questions.length) return;
  // move to next index
  if (currentIndex < questions.length -1) {
    currentIndex++;
    setUIQuestion();
    // if this question already answered, disable submit
    if (questions[currentIndex]._answered) document.getElementById('submit-btn').disabled = true;
  } else {
    // if all questions answered or at last question, finish session
    const allAnswered = questions.every(q => q._answered === true);
    if (allAnswered) {
      endSession();
    } else {
      // at last question but not all answered: still show UI (user can answer)
      setUIQuestion();
    }
  }
}

function updateProgress() {
  const total = sessionSize;
  const done = questions.reduce((acc,q)=> acc + (q._answered ? 1 : 0), 0);
  const pct = Math.round((done / total) * 100);
  const bar = document.getElementById('progress-bar');
  if (bar) bar.style.width = `${pct}%`;
  // set percent text on wrapper for CSS pseudo content
  const wrap = document.querySelector('.progress-wrap');
  if (wrap) wrap.setAttribute('data-percent', String(pct));
}

// Advance to the next unanswered question; if none found, end the session
function advanceToNextUnanswered() {
  try {
    if (!questions.length) { console.debug('advanceToNextUnanswered: no questions -> endSession'); endSession(); return; }
    console.debug('advanceToNextUnanswered: currentIndex=', currentIndex, 'answered=', questions.map(q=>q._answered));
    let nextIdx = -1;
    for (let i = 1; i <= questions.length; i++) {
      const idx = (currentIndex + i) % questions.length;
      if (!questions[idx]._answered) { nextIdx = idx; break; }
    }
    if (nextIdx !== -1) {
      console.debug('advanceToNextUnanswered: advancing to', nextIdx);
      currentIndex = nextIdx;
      setUIQuestion();
    } else {
      console.debug('advanceToNextUnanswered: none left -> endSession');
      endSession();
    }
  } catch (err) {
    console.error('advanceToNextUnanswered encountered error', err);
    // fallback to safe termination to avoid stuck states
    try { endSession(); } catch(e) { console.error('endSession failed during fallback', e); }
  }
}

function endSession() {
  // stop timer and show results modal
  clearInterval(timerInterval);
  // update final score text
  const finalEl = document.getElementById('final-score');
  if (finalEl) finalEl.textContent = score;
  const modal = document.getElementById('end-modal');
  if (modal) modal.setAttribute('aria-hidden', 'false');
  const answerEl = document.getElementById('answer');
  if (answerEl) answerEl.style.display = 'none';
  // update high score in storage if beaten
  const high = getHighScore();
  if (score > high) setHighScore(score);
  // celebration for perfect
  if (score === 10) celebrateConfetti();
  // reset start button UI
  const startBtn = document.getElementById('start-btn');
  if (startBtn) { startBtn.textContent = 'Mulai'; startBtn.classList.remove('start-active'); }
  sessionActive = false;
  // save a short summary to localStorage for dashboard
  try {
    const summary = {
      timestamp: new Date().toISOString(),
      score: score,
      total: sessionSize,
      difficulty: lastSessionDifficulty || 'mixed',
      details: (questions || []).map(q => ({ code: q.code, answer: q.answer, chosen: q._chosen || null, timeTaken: q._timeTaken || null, result: q._result || (q._answered ? 'answered' : 'unseen'), lang: q.lang || null }))
    };
    localStorage.setItem('t_educourse_last', JSON.stringify(summary));
    // append history
    try {
      const raw = localStorage.getItem('t_educourse_history');
      const arr = raw ? JSON.parse(raw) : [];
      arr.unshift(summary);
      // keep only last 50 entries
      if (arr.length > 50) arr.length = 50;
      localStorage.setItem('t_educourse_history', JSON.stringify(arr));
    } catch (e) { /* ignore */ }
  } catch (e) { /* ignore storage errors */ }
  // clear active questions so UI reflects ended state
  questions = [];
  updateProgress();
}

function closeModal() {
  const modal = document.getElementById('end-modal');
  modal.setAttribute('aria-hidden', 'true');
  clearInterval(timerInterval);
}

function playAgain() {
  closeModal();
  startGame();
}

function revealAnswer() {
  if (!questions.length) return;
  const correct = questions[currentIndex].answer;
  document.getElementById('feedback').textContent = `🔎 Jawaban: ${correct}`;
  document.getElementById('feedback').style.color = 'blue';
}

function resetTimer() {
  clearInterval(timerInterval);
  timeLeft = QUESTION_TIME;
  document.querySelector('.time-left').textContent = `${timeLeft}s`;
  const bar = document.getElementById('timer-bar');
  if (bar) bar.style.transform = `scaleX(1)`;
  // don't start the countdown unless a session is active
  if (!sessionActive) return;
  timerInterval = setInterval(()=>{
    timeLeft -= 1;
    const tl = document.querySelector('.time-left');
    // when time is 0 or less, treat as timeout immediately (don't wait extra tick)
    if (timeLeft <= 0) {
      // ensure UI shows 0s
      if (tl) tl.textContent = `0s`;
      clearInterval(timerInterval);
      // timeout behaviour: treat as wrong (skip without points), show correct answer, disable submit and auto-advance
      if (questions.length && typeof questions[currentIndex]._answered === 'undefined') questions[currentIndex]._answered = false;
      const correct = questions.length ? questions[currentIndex].answer : '';
      document.getElementById('feedback').textContent = `⏰ Waktu habis. Jawaban: ${correct}`;
      document.getElementById('feedback').style.color = 'red';
      // mark as answered (counts as wrong/timeout)
      if (questions.length) {
        questions[currentIndex]._answered = true;
        try {
          questions[currentIndex]._chosen = null;
          questions[currentIndex]._timeTaken = Math.max(0, Math.round((Date.now() - (questions[currentIndex]._startedAt || Date.now()))/1000));
          questions[currentIndex]._result = 'timeout';
        } catch(e) {}
      }
      document.getElementById('submit-btn').disabled = true;
      // update progress
      updateProgress();
      // visually set timer bar to finished so it appears empty/complete
      try { const bar = document.getElementById('timer-bar'); if (bar) bar.style.transform = 'scaleX(0)'; } catch(e) {}
      // determine next unanswered index directly and advance after a short pause
      setTimeout(()=>{
        try {
          console.debug('Timeout: computing nextIdx from', currentIndex, 'answered=', questions.map(q=>q._answered));
          let nextIdx = -1;
          for (let i = 1; i <= questions.length; i++) {
            const idx = (currentIndex + i) % questions.length;
            if (!questions[idx]._answered) { nextIdx = idx; break; }
          }
          if (nextIdx !== -1) {
            console.debug('Timeout: advancing to', nextIdx);
            currentIndex = nextIdx;
            setUIQuestion();
          } else {
            console.debug('Timeout: no unanswered left -> endSession');
            endSession();
          }
        } catch (err) {
          console.error('Error while advancing after timeout', err);
          try { endSession(); } catch(e) { console.error('endSession fallback failed', e); }
        }
      }, 200);
      return;
    }
    if (tl) tl.textContent = `${timeLeft}s`;
    // low-time visual
    if (timeLeft <= Math.ceil(QUESTION_TIME * 0.3)) {
      if (tl) tl.classList.add('low');
    } else {
      if (tl) tl.classList.remove('low');
    }
    const pct = timeLeft / QUESTION_TIME;
    if (bar) bar.style.transform = `scaleX(${pct})`;
  },1000);
}

function showHint() {
  if (!questions.length) return;
  const ans = String(questions[currentIndex].answer);
  const hint = ans.split('').map((c,i)=> i===0 ? c : '_').join('');
  document.getElementById('feedback').textContent = `Hint: ${hint}`;
  document.getElementById('feedback').style.color = '#444';
}

function startGame() {
  // read selected difficulty from pills
  const activePill = document.querySelector('.pill.active');
  const diff = activePill ? activePill.getAttribute('data-diff') : 'mixed';
  // remember difficulty for endSession summary
  lastSessionDifficulty = diff;
  // map difficulty to time per question
  if (diff === 'easy') QUESTION_TIME = 30;
  else if (diff === 'medium') QUESTION_TIME = 20;
  else if (diff === 'hard') QUESTION_TIME = 12;
  else QUESTION_TIME = 20; // mixed
  score = 0;
  document.getElementById('score').textContent = score;
  // Build a large pool, then sample a fixed session size (from global sessionSize)
  const pool = buildQuestionBank(diff, 200);
  // shuffle pool again and pick first sessionSize
  for (let i = pool.length -1; i>0; i--) {
    const j = randInt(0,i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  questions = pool.slice(0, sessionSize);
  currentIndex = 0;
  document.getElementById('remaining').textContent = sessionSize - 1;
  // mark session active and update start button UI BEFORE showing question so timer can start
  sessionActive = true;
  const startBtn = document.getElementById('start-btn');
  if (startBtn) { startBtn.textContent = 'Reset'; startBtn.classList.add('start-active'); }
  setUIQuestion();
  // show high score in storage only (no DOM element)
}

// Wire up buttons
window.addEventListener('load', ()=>{
  document.getElementById('submit-btn').addEventListener('click', checkAnswer);
  document.getElementById('hint-btn').addEventListener('click', showHint);
  document.getElementById('reveal-btn').addEventListener('click', revealAnswer);
  // modal controls
  document.getElementById('play-again').addEventListener('click', playAgain);
  document.getElementById('close-modal').addEventListener('click', closeModal);
  // theme toggle
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
  // difficulty pills
  const pills = document.querySelectorAll('.pill');
  pills.forEach(p => {
    p.addEventListener('click', ()=>{
      pills.forEach(x => x.classList.remove('active'));
      p.classList.add('active');
      updateDiffDesc(p.getAttribute('data-diff'));
    });
    p.addEventListener('keydown', (e)=>{ if (e.key === 'Enter' || e.key === ' ') { p.click(); e.preventDefault(); } });
  });
  // init description
  const active = document.querySelector('.pill.active');
  if (active) updateDiffDesc(active.getAttribute('data-diff'));
  // keyboard: Enter to submit
  document.getElementById('answer').addEventListener('keydown', (e)=>{
    if (e.key === 'Enter') checkAnswer();
  });

  // initialize small bank
  questions = [...seededQuestions];
  currentIndex = 0;
  setUIQuestion();
  updateProgress();
  // show high score at load
  const hs = getHighScore();
  const hsEl = document.getElementById('high-score');
  if (hsEl) hsEl.textContent = hs;
  // ensure remaining shows session-size preview before start
  const remEl = document.getElementById('remaining');
  if (remEl) remEl.textContent = sessionSize - 1;
  // init theme from localStorage
  const savedTheme = localStorage.getItem('t_educourse_theme') || 'light';
  const themeBtn2 = document.getElementById('theme-toggle');
  if (savedTheme === 'dark') {
    document.documentElement.classList.add('dark');
    if (themeBtn2) { themeBtn2.setAttribute('aria-pressed','true'); themeBtn2.textContent = '☀️'; }
  } else {
    document.documentElement.classList.remove('dark');
    if (themeBtn2) { themeBtn2.setAttribute('aria-pressed','false'); themeBtn2.textContent = '🌙'; }
  }

  // start/reset button behaviour: switch label and show reset modal
  const startBtn = document.getElementById('start-btn');
  startBtn.addEventListener('click', ()=>{
    if (!sessionActive) {
      // start session
      startGame();
      sessionActive = true;
      startBtn.textContent = 'Reset';
      startBtn.classList.add('start-active');
    } else {
      // confirm reset
      document.getElementById('reset-modal').setAttribute('aria-hidden','false');
    }
  });

  // reset modal controls
  document.getElementById('confirm-reset').addEventListener('click', ()=>{
    // reset session fully
    questions = [];
    score = 0;
    document.getElementById('score').textContent = score;
    document.getElementById('end-modal').setAttribute('aria-hidden','true');
    document.getElementById('reset-modal').setAttribute('aria-hidden','true');
    startBtn.textContent = 'Mulai';
    startBtn.classList.remove('start-active');
    sessionActive = false;
    // stop timer
    clearInterval(timerInterval);
    // re-init to seed
    questions = [...seededQuestions];
    currentIndex = 0;
    setUIQuestion();
    updateProgress();
  });
  document.getElementById('cancel-reset').addEventListener('click', ()=>{
    document.getElementById('reset-modal').setAttribute('aria-hidden','true');
  });

  // UI: set total value display
  const totalEl = document.getElementById('total'); if (totalEl) totalEl.textContent = String(sessionSize);

  // Add ripple effect for interactive buttons
  document.querySelectorAll('.interactive').forEach(btn => {
    btn.addEventListener('click', (e)=>{
      const rect = btn.getBoundingClientRect();
      const r = document.createElement('span'); r.className = 'ripple';
      const size = Math.max(rect.width, rect.height) * 1.2;
      r.style.width = r.style.height = size + 'px';
      r.style.left = (e.clientX - rect.left - size/2) + 'px';
      r.style.top = (e.clientY - rect.top - size/2) + 'px';
      btn.appendChild(r);
      setTimeout(()=> r.remove(), 650);
    });
  });

  // Animate score on change: wrap set of score updates with helper
  const scoreEl = document.getElementById('score');
  const origSetScore = (v)=>{ if (scoreEl) scoreEl.textContent = String(v); };
  // replace direct writes by invoking score pulse manually where score increments; we'll add pulses in checkAnswer()
});

function updateDiffDesc(diff) {
  const el = document.getElementById('diff-desc');
  if (!el) return;
  if (diff === 'easy') el.textContent = 'Mudah: angka kecil, lebih banyak waktu (30s).';
  else if (diff === 'medium') el.textContent = 'Sedang: variasi sedang, waktu 20s.';
  else if (diff === 'hard') el.textContent = 'Sulit: angka besar/eksponensial, waktu singkat (12s).';
  else el.textContent = 'Campur: campuran mudah-sulit, waktu menengah (20s).';
}
