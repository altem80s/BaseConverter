
'use strict';

const DIGITS = '0123456789ABCDEF';

const BASE_INFO = {
  2: { name: 'Binary', prefix: '0b', hint: 'Use only 0 and 1.' },
  8: { name: 'Octal', prefix: '0o', hint: 'Use digits 0–7.' },
  10: { name: 'Decimal', prefix: '', hint: 'Use digits 0–9.' },
  16: { name: 'Hexadecimal', prefix: '0x', hint: 'Use digits 0–9 and letters A–F.' }
};

const elements = {
  form: document.getElementById('converter-form'),
  input: document.getElementById('number-input'),
  inputBase: document.getElementById('input-base'),
  outputBase: document.getElementById('output-base'),
  inputBaseLabel: document.getElementById('input-base-label'),
  inputPrefix: document.getElementById('input-prefix'),
  inputBaseSubscript: document.getElementById('input-base-subscript'),
  inputHint: document.getElementById('input-hint'),
  charCount: document.getElementById('char-count'),
  error: document.getElementById('error-message'),
  resultLabel: document.getElementById('result-label'),
  resultStatus: document.getElementById('result-status'),
  resultValue: document.getElementById('result-value'),
  resultDescription: document.getElementById('result-description'),
  copy: document.getElementById('copy-button'),
  clear: document.getElementById('clear-button'),
  swap: document.getElementById('swap-button'),
  workDetails: document.getElementById('work-details'),
  workHint: document.getElementById('work-summary-hint'),
  workContent: document.getElementById('work-content'),
  referenceBody: document.getElementById('reference-body')
};

let lastResult = '';

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function baseName(base) {
  return BASE_INFO[base].name;
}

function digitValue(character) {
  return DIGITS.indexOf(character.toUpperCase());
}

function parseToBigInt(raw, base) {
  let value = raw.trim().replace(/\s+/g, '');

  const prefixes = {
    2: /^0b/i,
    8: /^0o/i,
    16: /^0x/i
  };

  if (prefixes[base]) {
    value = value.replace(prefixes[base], '');
  }

  if (!value) {
    throw new Error('Please enter a value before converting.');
  }

  const upper = value.toUpperCase();
  let total = 0n;
  const bigBase = BigInt(base);

  for (const character of upper) {
    const digit = digitValue(character);

    if (digit < 0 || digit >= base) {
      throw new Error(
        `Invalid ${baseName(base)} value. ${BASE_INFO[base].hint}`
      );
    }

    total = total * bigBase + BigInt(digit);
  }

  return {
    normalized: upper,
    decimal: total
  };
}

function formatBigInt(value, base) {
  return value.toString(base).toUpperCase();
}

function renderBaseNumber(container, value, base) {
  container.replaceChildren(document.createTextNode(value));
  container.append(makeElement('sub', 'base-subscript', String(base)));
}

function updateInputBaseSubscript() {
  const base = Number(elements.inputBase.value);
  const marker = elements.inputBaseSubscript;
  const input = elements.input;
  const value = input.value;

  marker.textContent = String(base);
  marker.hidden = !value;
  if (!value) return;

  const styles = window.getComputedStyle(input);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  context.font = styles.font;
  const textWidth = context.measureText(value).width;
  const leftPadding = parseFloat(styles.paddingLeft) || 0;
  const left = input.offsetLeft + leftPadding + textWidth + 3;

  marker.style.left = `${left}px`;
  marker.hidden = left > input.parentElement.clientWidth - 22;
}

function addStep(container, number, title, description) {
  const section = makeElement('section', 'work-step');
  const heading = makeElement('div', 'step-heading');

  heading.append(
    makeElement('span', 'step-index', String(number)),
    makeElement('h3', '', title)
  );

  section.append(heading);

  if (description) {
    section.append(
      makeElement('p', 'step-description', description)
    );
  }

  container.append(section);
  return section;
}

function addMathLine(container, text, emphasis = false) {
  container.append(
    makeElement(
      'div',
      emphasis ? 'math-line emphasis' : 'math-line',
      text
    )
  );
}

function renderWork(input, inputBase, outputBase, decimalValue, result) {
  const work = document.createDocumentFragment();

  const positional = addStep(
    work,
    1,
    `Understand the ${baseName(inputBase)} input`,
    `${baseName(inputBase)} is base ${inputBase}. Starting at the right, each digit is multiplied by a power of ${inputBase}.`
  );

  addMathLine(positional, `${input}₍${inputBase}₎`);

  const terms = [...input].map((character, index) => {
    const power = input.length - index - 1;
    const value = digitValue(character);

    return `${value} × ${inputBase}^${power}`;
  });

  addMathLine(positional, terms.join(' + '));

  const expandedTerms = [...input].map((character, index) => {
    const power = input.length - index - 1;
    const value = digitValue(character);

    return BigInt(value) *
      (BigInt(inputBase) ** BigInt(power));
  });

  addMathLine(
    positional,
    expandedTerms.map(String).join(' + ')
  );

  addMathLine(
    positional,
    `Decimal value = ${decimalValue}₁₀`,
    true
  );

  const conversion = addStep(
    work,
    2,
    `Convert decimal to ${baseName(outputBase)}`,
    outputBase === 10
      ? 'The decimal value is already in the requested base, so no further conversion is needed.'
      : `Repeatedly divide by ${outputBase}. Read the remainders from bottom to top to form the answer.`
  );

  if (outputBase === 10) {
    addMathLine(
      conversion,
      `${decimalValue}₁₀ = ${result}₁₀`,
      true
    );
  } else if (decimalValue === 0n) {
    addMathLine(conversion, '0 divided by the target base remains 0.');

    addMathLine(
      conversion,
      `Final result: ${result}₍${outputBase}₎`,
      true
    );
  } else {
    let quotient = decimalValue;
    const rows = [];

    while (quotient > 0n) {
      const remainder = quotient % BigInt(outputBase);
      const nextQuotient = quotient / BigInt(outputBase);

      rows.push({
        quotient,
        remainder,
        nextQuotient
      });

      quotient = nextQuotient;
    }

    const table = makeElement('table', 'math-table');
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');

    ['DIVISION', 'QUOTIENT', 'REMAINDER'].forEach(label => {
      headRow.append(makeElement('th', '', label));
    });

    head.append(headRow);
    table.append(head);

    const body = document.createElement('tbody');

    rows.forEach(row => {
      const tr = document.createElement('tr');

      [
        `${row.quotient} ÷ ${outputBase}`,
        String(row.nextQuotient),
        `${row.remainder} (${DIGITS[Number(row.remainder)]})`
      ].forEach(value => {
        tr.append(makeElement('td', '', value));
      });

      body.append(tr);
    });

    table.append(body);
    conversion.append(table);

    addMathLine(
      conversion,
      `Read remainders from bottom to top: ${result}`,
      true
    );
  }

  const conclusion = addStep(
    work,
    3,
    'Final conversion',
    'The value stays the same; only the way it is written changes.'
  );

  addMathLine(
    conclusion,
    `${input}₍${inputBase}₎ = ${result}₍${outputBase}₎`,
    true
  );

  if (inputBase === 2 && outputBase === 16) {
    addMathLine(
      conclusion,
      'Shortcut: each group of four binary bits corresponds to one hexadecimal digit.'
    );
  } else if (inputBase === 16 && outputBase === 2) {
    addMathLine(
      conclusion,
      'Shortcut: each hexadecimal digit can be written as exactly four binary bits.'
    );
  } else if (inputBase === 2 && outputBase === 8) {
    addMathLine(
      conclusion,
      'Shortcut: groups of three binary bits correspond to one octal digit.'
    );
  } else if (inputBase === 8 && outputBase === 2) {
    addMathLine(
      conclusion,
      'Shortcut: each octal digit corresponds to exactly three binary bits.'
    );
  }

  return work;
}

function renderReferenceTable(highlightValue) {
  elements.referenceBody.replaceChildren();

  for (let value = 0; value < 16; value++) {
    const row = document.createElement('tr');

    if (highlightValue === BigInt(value)) {
      row.classList.add('highlight');
    }

    [
      String(value),
      value.toString(2).padStart(4, '0'),
      value.toString(8),
      value.toString(16).toUpperCase()
    ].forEach(text => {
      row.append(makeElement('td', '', text));
    });

    elements.referenceBody.append(row);
  }
}

function updateBaseLabels() {
  const inputBase = Number(elements.inputBase.value);
  const outputBase = Number(elements.outputBase.value);

  const inputInfo = BASE_INFO[inputBase];

  elements.inputBaseLabel.textContent = `BASE ${inputBase}`;
  updateInputBaseSubscript();
  elements.inputPrefix.textContent = inputInfo.prefix || String(inputBase);
  elements.inputHint.textContent = inputInfo.hint;

  elements.input.placeholder =
    inputBase === 2 ? 'e.g. 10101' :
    inputBase === 8 ? 'e.g. 31' :
    inputBase === 10 ? 'e.g. 25' :
    'e.g. 2F';

  elements.input.autocapitalize =
    inputBase === 16 ? 'characters' : 'off';

  elements.resultLabel.childNodes[0].textContent =
    `${baseName(outputBase).toUpperCase()} RESULT `;

  elements.resultLabel.querySelector('span').textContent =
    `BASE ${outputBase}`;
}

function resetOutput() {
  lastResult = '';

  elements.resultValue.textContent = 'Your result will appear here';
  elements.resultValue.classList.add('placeholder');

  elements.resultStatus.textContent = 'AWAITING INPUT';
  elements.resultStatus.classList.remove('success');

  elements.resultDescription.textContent =
    'Enter a value above to get started.';

  elements.copy.disabled = true;

  elements.copy.innerHTML =
    '<span aria-hidden="true">▢</span> Copy result';

  elements.workContent.replaceChildren(
    makeElement(
      'div',
      'empty-work',
      'Your conversion steps will appear here after you convert a number.'
    )
  );

  elements.workHint.textContent =
    'Convert a value to generate a step-by-step explanation.';

  elements.workDetails.open = false;

  renderReferenceTable(null);
}

function convert(event) {
  event.preventDefault();

  elements.error.textContent = '';

  const inputBase = Number(elements.inputBase.value);
  const outputBase = Number(elements.outputBase.value);

  try {
    const parsed = parseToBigInt(
      elements.input.value,
      inputBase
    );

    const result = formatBigInt(
      parsed.decimal,
      outputBase
    );

    elements.input.removeAttribute('aria-invalid');

    lastResult = result;

    renderBaseNumber(elements.resultValue, result, outputBase);
    elements.resultValue.classList.remove('placeholder');

    elements.resultStatus.textContent = 'CONVERSION COMPLETE';
    elements.resultStatus.classList.add('success');

    elements.resultDescription.textContent =
      `${baseName(inputBase)} (base ${inputBase}) converted to ${baseName(outputBase)} (base ${outputBase}).`;

    elements.copy.disabled = false;

    elements.workContent.replaceChildren(
      renderWork(
        parsed.normalized,
        inputBase,
        outputBase,
        parsed.decimal,
        result
      )
    );

    elements.workHint.textContent =
      `Step-by-step explanation: ${baseName(inputBase)} to ${baseName(outputBase)}.`;

    renderReferenceTable(parsed.decimal);

  } catch (error) {
    elements.error.textContent =
      error.message || 'Unable to convert this value.';

    elements.input.setAttribute('aria-invalid', 'true');

    resetOutput();
  }
}

elements.form.addEventListener('submit', convert);

elements.input.addEventListener('input', () => {
  elements.charCount.textContent =
    `${elements.input.value.length} character${elements.input.value.length === 1 ? '' : 's'}`;

  updateInputBaseSubscript();

  elements.error.textContent = '';

  elements.input.removeAttribute('aria-invalid');
});

elements.inputBase.addEventListener('change', () => {
  updateBaseLabels();
  resetOutput();
});

elements.outputBase.addEventListener('change', () => {
  updateBaseLabels();
  resetOutput();
});

elements.clear.addEventListener('click', () => {
  elements.input.value = '';
  updateInputBaseSubscript();
  elements.charCount.textContent = '0 characters';
  elements.error.textContent = '';

  elements.input.removeAttribute('aria-invalid');

  resetOutput();
  elements.input.focus();
});

elements.swap.addEventListener('click', () => {
  const previousInput = elements.inputBase.value;

  elements.inputBase.value = elements.outputBase.value;
  elements.outputBase.value = previousInput;

  updateBaseLabels();
  resetOutput();
});

elements.copy.addEventListener('click', async () => {
  if (!lastResult) return;

  try {
    await navigator.clipboard.writeText(lastResult);

    elements.copy.textContent = '✓ Copied';

    window.setTimeout(() => {
      elements.copy.innerHTML =
        '<span aria-hidden="true">▢</span> Copy result';
    }, 1400);

  } catch {
    elements.error.textContent =
      'Clipboard access is unavailable. Select and copy the result manually.';
  }
});

updateBaseLabels();
renderReferenceTable(null);
