const form = document.getElementById('askForm');
const questionInput = document.getElementById('question');
const answerEl = document.getElementById('answer');
const sourcesEl = document.getElementById('sources');
const sampleBtn = document.getElementById('sampleBtn');
const healthText = document.getElementById('healthText');
const queryMeta = document.getElementById('queryMeta');
const sourceTemplate = document.getElementById('sourceTemplate');
const documentInput = document.getElementById('documentInput');
const documentStatus = document.getElementById('documentStatus');

function classifyQueryComplexity(question) {
  const normalized = String(question ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return 'simple';
  }

  const tokens = normalized.split(' ').filter(Boolean);
  const tokenCount = tokens.length;
  const hasQuestionConnector = /\b(and|or|but|while|whereas|versus|vs)\b/.test(normalized);
  const hasStepIntent = /\b(compare|difference|trade[- ]?off|pros|cons|steps?|how to|why|analyze|evaluate|design|architecture|implement)\b/.test(normalized);
  const punctuationCount = (normalized.match(/[?,:;()]/g) ?? []).length;

  let complexityScore = 0;
  if (tokenCount >= 14) complexityScore += 2;
  else if (tokenCount >= 8) complexityScore += 1;
  if (hasQuestionConnector) complexityScore += 1;
  if (hasStepIntent) complexityScore += 1;
  if (punctuationCount >= 2) complexityScore += 1;

  if (complexityScore >= 3) return 'complex';
  if (complexityScore >= 1) return 'medium';
  return 'simple';
}

let uploadedDocument = {
  title: '',
  text: '',
};

async function loadHealth() {
  try {
    const response = await fetch('/health');
    const data = await response.json();
    healthText.textContent = data.status === 'ok' ? `Online (v${data.version ?? '1'})` : 'Unhealthy';
  } catch {
    healthText.textContent = 'Offline';
  }
}

function setDocumentStatus(message) {
  documentStatus.textContent = message;
}

async function readUploadedDocument(file) {
  const text = await file.text();
  uploadedDocument = {
    title: file.name,
    text,
  };
  setDocumentStatus(`Loaded ${file.name}`);
}

function setQueryMeta(type, suffix = '') {
  const normalizedType = ['simple', 'medium', 'complex'].includes(type) ? type : '';
  queryMeta.classList.remove('query-simple', 'query-medium', 'query-complex');

  if (!normalizedType) {
    queryMeta.textContent = 'Query Type: -';
    return;
  }

  queryMeta.classList.add(`query-${normalizedType}`);
  queryMeta.textContent = `Query Type: ${normalizedType}${suffix ? ` · ${suffix}` : ''}`;
}

function renderSources(sources = []) {
  sourcesEl.replaceChildren();

  if (!sources.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'No sources returned.';
    sourcesEl.appendChild(empty);
    return;
  }

  for (const source of sources) {
    const node = sourceTemplate.content.cloneNode(true);
    node.querySelector('.source-title').textContent = source.title || 'Untitled';
    node.querySelector('.source-score').textContent = `Score ${Number(source.combinedScore ?? 0).toFixed(3)}`;
    node.querySelector('.source-meta').textContent = `${source.source || 'index'} · chunk ${source.chunkIndex ?? 0}`;
    node.querySelector('.source-text').textContent = source.text || '';
    sourcesEl.appendChild(node);
  }
}

async function ask(question) {
  answerEl.textContent = 'Thinking...';
  setQueryMeta(classifyQueryComplexity(question), 'calculating...');
  sourcesEl.innerHTML = '';

  const response = await fetch('/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      documentTitle: uploadedDocument.title,
      documentText: uploadedDocument.text,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  answerEl.textContent = data.answer || 'No answer returned.';
  setQueryMeta(data.queryComplexity || classifyQueryComplexity(question));
  renderSources(data.sources || []);
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = questionInput.value.trim();
  if (!question) return;

  if (!uploadedDocument.text) {
    answerEl.textContent = 'Upload a document first.';
    setQueryMeta('');
    sourcesEl.innerHTML = '';
    return;
  }

  try {
    await ask(question);
  } catch (error) {
    answerEl.textContent = error.message;
    setQueryMeta('');
    sourcesEl.innerHTML = '';
  }
});

sampleBtn.addEventListener('click', () => {
  questionInput.value = 'What is this project about?';
  questionInput.focus();
});

documentInput.addEventListener('change', async () => {
  const file = documentInput.files?.[0];
  if (!file) {
    uploadedDocument = { title: '', text: '' };
    setDocumentStatus('No document uploaded yet.');
    return;
  }

  try {
    await readUploadedDocument(file);
  } catch (error) {
    uploadedDocument = { title: '', text: '' };
    setDocumentStatus(error.message || 'Failed to load document');
  }
});

loadHealth();