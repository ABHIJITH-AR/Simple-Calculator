const OPERATORS = new Set(['+', '-', '*', '/']);

function formatCalculatorNumber(num) {
  if (Number.isNaN(num)) return 'Error';
  if (!Number.isFinite(num)) return 'Overflow';
  if (Object.is(num, -0) || Math.abs(num) < 1e-13) return '0';

  const abs = Math.abs(num);
  if (abs >= 1e11 || (abs > 0 && abs < 1e-7)) {
    return num.toExponential(5).replace(/\.?0+e/, 'e');
  }

  const cleaned = parseFloat(num.toPrecision(12));
  const str = cleaned.toString();
  if (str.length > 13) {
    return parseFloat(num.toPrecision(9)).toString();
  }
  return str;
}

function normalizeExpression(raw) {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');
}

function formatDisplayExpression(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    const prev = i > 0 ? raw[i - 1] : '';
    if (ch === '*') out += ' × ';
    else if (ch === '/') out += ' ÷ ';
    else if (ch === '+' && prev !== 'e') out += ' + ';
    else if (ch === '-' && i > 0 && prev !== 'e') out += ' − ';
    else out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function tokenize(expr) {
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < expr.length && (/[0-9]/.test(expr[i]) || (expr[i] === '.' && !hasDot))) {
        if (expr[i] === '.') hasDot = true;
        numStr += expr[i];
        i++;
      }

      if (i < expr.length && (expr[i] === 'e' || expr[i] === 'E')) {
        const next = expr[i + 1];
        const nextTwo = expr[i + 2];
        if (
          (next && /[0-9]/.test(next)) ||
          ((next === '+' || next === '-') && nextTwo && /[0-9]/.test(nextTwo))
        ) {
          numStr += 'e';
          i++;
          if (expr[i] === '+' || expr[i] === '-') {
            numStr += expr[i];
            i++;
          }
          while (i < expr.length && /[0-9]/.test(expr[i])) {
            numStr += expr[i];
            i++;
          }
        }
      }

      if (numStr === '.') throw new Error('Syntax error');
      tokens.push({ type: 'number', value: numStr });
      continue;
    }

    if (ch === '%') {
      tokens.push({ type: 'percent', value: '%' });
      i++;
      continue;
    }

    if (['+', '-', '*', '/'].includes(ch)) {
      tokens.push({ type: 'operator', value: ch });
      i++;
      continue;
    }

    throw new Error('Syntax error');
  }

  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  peek() {
    return this.tokens[this.pos];
  }

  consume() {
    return this.tokens[this.pos++];
  }

  parse() {
    if (this.tokens.length === 0) return 0;
    const result = this.parseAddSub();
    if (this.pos < this.tokens.length) throw new Error('Syntax error');
    return result;
  }

  parseAddSub() {
    let left = this.parseMulDiv();
    while (this.peek()?.type === 'operator' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const right = this.parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  parseMulDiv() {
    let left = this.parseUnary();
    while (this.peek()?.type === 'operator' && (this.peek().value === '*' || this.peek().value === '/')) {
      const op = this.consume().value;
      const right = this.parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('Cannot divide by 0');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  parseUnary() {
    if (this.peek()?.type === 'operator' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.consume().value;
      const val = this.parseUnary();
      return op === '-' ? -val : val;
    }
    return this.parsePostfix();
  }

  parsePostfix() {
    let val = this.parsePrimary();
    while (this.peek()?.type === 'percent') {
      this.consume();
      val = val / 100;
    }
    return val;
  }

  parsePrimary() {
    const token = this.peek();
    if (!token || token.type !== 'number') throw new Error('Syntax error');
    this.consume();
    const parsed = Number(token.value);
    if (Number.isNaN(parsed)) throw new Error('Syntax error');
    return parsed;
  }
}

function evaluateExpression(rawExpr) {
  try {
    const normalized = normalizeExpression(rawExpr);
    if (!normalized) return { ok: true, value: 0, formatted: '0' };

    const tokens = tokenize(normalized);
    const parser = new Parser(tokens);
    const val = parser.parse();

    if (Number.isNaN(val)) return { ok: false, error: 'Error' };
    if (!Number.isFinite(val)) return { ok: false, error: 'Overflow' };

    return { ok: true, value: val, formatted: formatCalculatorNumber(val) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error' };
  }
}

function extractTrailingDisplay(expr) {
  if (!expr) return '0';
  const numMatch = expr.match(/(?:^|[+\-*/])(-?\d*\.?\d+(?:e[+-]?\d+)?|-?\d+\.?)$/i);
  if (numMatch && numMatch[1]) return numMatch[1];
  const allNums = expr.match(/\d*\.?\d+/g);
  if (allNums && allNums.length > 0) return allNums[allNums.length - 1];
  return '0';
}

function saveHistory() {
  try {
    localStorage.setItem('calc_history_v1', JSON.stringify(state.history));
  } catch {
    // Storage may be unavailable (private mode, blocked storage); keep history in memory.
  }
}

// True when the expression has a real operation (not just a negative number or exponent)
function isCalculationExpr(expr) {
  if (expr.includes('%')) return true;
  for (let i = 1; i < expr.length; i++) {
    if ('+-*/'.includes(expr[i]) && /[0-9.%]/.test(expr[i - 1])) return true;
  }
  return false;
}

// App State
const state = {
  expression: '',
  display: '0',
  formulaLine: '',
  justEvaluated: false,
  hasError: false,
  historyOpen: false,
  history: (() => {
    try {
      const saved = localStorage.getItem('calc_history_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  })(),
};

// DOM References
const formulaEl = document.getElementById('dynamic-formula-display');
const resultEl = document.getElementById('dynamic-result-display');
const navHistoryBtn = document.getElementById('nav-history-btn');
const navHistoryLabel = document.getElementById('nav-history-label');
const historyOverlay = document.getElementById('history-overlay');
const historyPanel = document.getElementById('history-panel');
const historyItemsContainer = document.getElementById('history-items-container');
const historyFooter = document.getElementById('history-footer');

function renderUI() {
  resultEl.textContent = state.display;
  resultEl.setAttribute('aria-label', state.display);
  resultEl.classList.remove('size-md', 'size-sm');
  if (state.display.length > 11) {
    resultEl.classList.add('size-sm');
  } else if (state.display.length > 8) {
    resultEl.classList.add('size-md');
  }

  formulaEl.textContent = state.formulaLine;
  formulaEl.classList.toggle('error', state.hasError);

  navHistoryLabel.textContent =
    state.history.length > 0 ? `History (${state.history.length})` : 'History';

  renderHistory();
}

function renderHistory() {
  historyOverlay.classList.toggle('hidden', !state.historyOpen);
  historyPanel.classList.toggle('hidden', !state.historyOpen);
  historyFooter.classList.toggle('hidden', state.history.length === 0);

  if (!state.historyOpen) return;

  historyItemsContainer.innerHTML = '';

  if (state.history.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.innerHTML = `
      <div class="history-empty-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        </svg>
      </div>
      <p>No calculations yet</p>
      <span>Completed calculations will appear here.</span>
    `;
    historyItemsContainer.appendChild(empty);
    return;
  }

  state.history.forEach((item) => {
    const card = document.createElement('div');
    card.className = 'history-item';

    const exprDiv = document.createElement('div');
    exprDiv.className = 'history-expr';
    exprDiv.textContent = item.expression;

    const resultRow = document.createElement('div');
    resultRow.className = 'history-result-row';

    const timeSpan = document.createElement('span');
    timeSpan.className = 'history-time';
    timeSpan.textContent = new Date(item.timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const resultSpan = document.createElement('span');
    resultSpan.className = 'history-result';
    resultSpan.textContent = `= ${item.result}`;

    resultRow.appendChild(timeSpan);
    resultRow.appendChild(resultSpan);

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'history-action-btn history-delete';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => {
      state.history = state.history.filter((h) => h.id !== item.id);
      saveHistory();
      renderUI();
    });

    const recallBtn = document.createElement('button');
    recallBtn.type = 'button';
    recallBtn.className = 'history-action-btn history-recall';
    recallBtn.textContent = 'Recall';
    recallBtn.addEventListener('click', () => {
      state.expression = item.result;
      state.display = item.result;
      state.formulaLine = item.expression;
      state.justEvaluated = true;
      state.hasError = false;
      state.historyOpen = false;
      renderUI();
    });

    actions.appendChild(delBtn);
    actions.appendChild(recallBtn);

    card.appendChild(exprDiv);
    card.appendChild(resultRow);
    card.appendChild(actions);
    historyItemsContainer.appendChild(card);
  });
}

function flashKey(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('pressed');
  window.setTimeout(() => el.classList.remove('pressed'), 120);
}

// Calculator Actions
function clearAll() {
  state.expression = '';
  state.display = '0';
  state.formulaLine = '';
  state.justEvaluated = false;
  state.hasError = false;
  renderUI();
}

function inputDigit(digit) {
  if (state.hasError || state.justEvaluated) {
    state.expression = digit;
    state.display = digit;
    state.formulaLine = '';
    state.justEvaluated = false;
    state.hasError = false;
    renderUI();
    return;
  }

  const trailingNum = state.expression.match(/(\d+\.?\d*|\.\d+)$/)?.[0] || '';
  if (trailingNum.replace(/[^0-9]/g, '').length >= 14) return;

  if (state.expression === '0') {
    state.expression = digit;
  } else if (/(?:^|[+\-*/])0$/.test(state.expression)) {
    state.expression = state.expression.slice(0, -1) + digit;
  } else {
    state.expression += digit;
  }

  state.display = extractTrailingDisplay(state.expression);
  state.formulaLine = /[+\-*/%]/.test(state.expression)
    ? formatDisplayExpression(state.expression)
    : '';
  renderUI();
}

function inputDecimal() {
  if (state.hasError || state.justEvaluated) {
    state.expression = '0.';
    state.display = '0.';
    state.formulaLine = '';
    state.justEvaluated = false;
    state.hasError = false;
    renderUI();
    return;
  }

  const trailingToken = state.expression.match(/([0-9.]+)$/)?.[0] || '';
  if (trailingToken.includes('.')) return;

  const lastChar = state.expression.slice(-1);
  const needsLeadingZero = !state.expression || OPERATORS.has(lastChar);
  state.expression += needsLeadingZero ? '0.' : '.';
  state.display = extractTrailingDisplay(state.expression);
  if (/[+\-*/%]/.test(state.expression)) {
    state.formulaLine = formatDisplayExpression(state.expression);
  }
  renderUI();
}

function inputOperator(op) {
  if (state.hasError) {
    state.expression = '0' + op;
    state.display = '0';
    state.formulaLine = formatDisplayExpression(state.expression);
    state.hasError = false;
    state.justEvaluated = false;
    renderUI();
    return;
  }

  const base = state.expression || state.display || '0';
  const lastChar = base.slice(-1);

  if (state.justEvaluated) {
    state.expression = state.display + op;
    state.justEvaluated = false;
  } else if (OPERATORS.has(lastChar)) {
    if (op === '-' && lastChar !== '-') {
      state.expression = base + '-';
    } else {
      state.expression = base.replace(/[+\-*/]+$/, '') + op;
    }
  } else {
    state.expression = base + op;
  }

  state.formulaLine = formatDisplayExpression(state.expression);
  renderUI();
}

function inputPercent() {
  if (state.hasError) return;
  const base = state.justEvaluated ? state.display : state.expression || '0';
  const lastChar = base.slice(-1);
  if (OPERATORS.has(lastChar) || lastChar === '') return;

  state.expression = base + '%';
  state.justEvaluated = false;
  state.formulaLine = formatDisplayExpression(state.expression);

  const preview = evaluateExpression(state.expression);
  if (preview.ok && preview.formatted) {
    state.display = preview.formatted;
  }
  renderUI();
}

function backspaceEnd() {
  if (state.hasError || state.justEvaluated) {
    clearAll();
    return;
  }
  if (!state.expression) {
    state.display = '0';
    state.formulaLine = '';
    renderUI();
    return;
  }

  state.expression = state.expression.slice(0, -1);

  if (!state.expression) {
    state.display = '0';
    state.formulaLine = '';
  } else {
    state.display = extractTrailingDisplay(state.expression);
    state.formulaLine = /[+\-*/%]/.test(state.expression)
      ? formatDisplayExpression(state.expression)
      : '';
  }
  renderUI();
}

function evaluate() {
  if (state.hasError) return;
  const targetExpr = state.expression || state.display || '0';
  if (!targetExpr) return;

  const sanitized = targetExpr.replace(/[+\-*/]+$/, '');
  if (!sanitized) return;

  const result = evaluateExpression(sanitized);
  const prettyExpr = formatDisplayExpression(sanitized);

  if (!result.ok || result.formatted === undefined) {
    state.hasError = true;
    state.justEvaluated = true;
    state.display = result.error === 'Overflow' ? 'Overflow' : 'Error';
    state.formulaLine = result.error || 'Error';
    renderUI();
    return;
  }

  state.display = result.formatted;
  state.expression = result.formatted;
  state.formulaLine = prettyExpr;
  state.justEvaluated = true;
  state.hasError = false;

  if (isCalculationExpr(sanitized)) {
    const item = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      expression: prettyExpr,
      result: result.formatted,
      timestamp: new Date().toISOString(),
    };
    state.history = [item, ...state.history].slice(0, 50);
    saveHistory();
  }

  renderUI();
}

// Event Bindings
document.querySelectorAll('[data-digit]').forEach((btn) => {
  btn.addEventListener('click', () => inputDigit(btn.dataset.digit));
});

document.querySelectorAll('[data-op]').forEach((btn) => {
  btn.addEventListener('click', () => inputOperator(btn.dataset.op));
});

document.getElementById('btn-clear').addEventListener('click', clearAll);
document.getElementById('btn-backspace').addEventListener('click', backspaceEnd);
document.getElementById('btn-percent').addEventListener('click', inputPercent);
document.getElementById('btn-decimal').addEventListener('click', inputDecimal);
document.getElementById('btn-equals').addEventListener('click', evaluate);

navHistoryBtn.addEventListener('click', () => {
  state.historyOpen = true;
  renderUI();
});

document.getElementById('close-history-btn').addEventListener('click', () => {
  state.historyOpen = false;
  renderUI();
});

historyOverlay.addEventListener('click', () => {
  state.historyOpen = false;
  renderUI();
});

document.getElementById('clear-all-history-btn').addEventListener('click', () => {
  state.history = [];
  saveHistory();
  renderUI();
});

// Keyboard Support
window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const { key } = e;
  if (/^[0-9]$/.test(key)) {
    inputDigit(key);
    flashKey(`btn-${key}`);
  } else if (key === '.') {
    inputDecimal();
    flashKey('btn-decimal');
  } else if (key === '+') {
    inputOperator('+');
    flashKey('btn-add');
  } else if (key === '-') {
    inputOperator('-');
    flashKey('btn-subtract');
  } else if (key === '*') {
    inputOperator('*');
    flashKey('btn-multiply');
  } else if (key === '/') {
    e.preventDefault();
    inputOperator('/');
    flashKey('btn-divide');
  } else if (key === '%') {
    inputPercent();
    flashKey('btn-percent');
  } else if (key === 'Enter' || key === '=') {
    e.preventDefault();
    evaluate();
    flashKey('btn-equals');
  } else if (key === 'Backspace') {
    backspaceEnd();
    flashKey('btn-backspace');
  } else if (key === 'Escape' || key === 'Delete') {
    if (state.historyOpen) {
      state.historyOpen = false;
      renderUI();
    } else {
      clearAll();
      flashKey('btn-clear');
    }
  }
});

renderUI();
