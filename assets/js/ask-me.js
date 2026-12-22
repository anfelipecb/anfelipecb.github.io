// "Ask me anything" widget. Talks to the grounded chat API (chat-api/).
// Class names are written out in full so PurgeCSS keeps their styles.
(function () {
  'use strict';

  var root = document.getElementById('ask-me');
  if (!root || !window.fetch) return;

  var ENDPOINT = root.getAttribute('data-endpoint');
  var BASEURL = root.getAttribute('data-baseurl') || '';
  var NAME = root.getAttribute('data-name') || 'Azul-I';
  var STORE_KEY = 'ask-me:v1';
  var MAX_CHARS = 600;
  var STAGES = ['Searching CV and projects', 'Drafting an answer', 'Checking every figure against sources'];
  // Keep in sync with POPULAR in chat-api/scripts/warm-cache.mjs (precomputed answers).
  var SUGGESTIONS = [
    'What data engineering has he done?',
    'How does he make LLM systems reliable?',
    'What is Nexo?',
    'Does he have leadership experience?',
  ];

  var state = { open: false, busy: false, turns: [] };
  try {
    var saved = JSON.parse(sessionStorage.getItem(STORE_KEY) || 'null');
    if (saved && Array.isArray(saved.turns)) state.turns = saved.turns.slice(-20);
  } catch (e) { /* storage unavailable */ }

  function persist() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify({ turns: state.turns.slice(-20) })); } catch (e) { /* ignore */ }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  var SPARKLE = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9L12 2zm7 12l.95 2.55L22.5 17.5l-2.55.95L19 21l-.95-2.55-2.55-.95 2.55-.95L19 14z"/></svg>';
  var CAT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M3.5 2.5l4.8 4.3A9.8 9.8 0 0112 6.2c1.3 0 2.6.2 3.7.6l4.8-4.3v8.7c.6 1 1 2.2 1 3.4 0 4.1-4.3 7.4-9.5 7.4S2.5 18.7 2.5 14.6c0-1.2.4-2.4 1-3.4V2.5zM8.6 12.4a1.4 1.6 0 100 3.2 1.4 1.6 0 000-3.2zm6.8 0a1.4 1.6 0 100 3.2 1.4 1.6 0 000-3.2zM10.8 17.2h2.4L12 18.6z"/></svg>';
  var SEND = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3.4 20.4l17.45-7.48a1 1 0 000-1.84L3.4 3.6a.993.993 0 00-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z"/></svg>';

  // ---------- safe markdown subset: **bold** and "- " bullets ----------
  function renderMarkdown(text) {
    var frag = document.createDocumentFragment();
    var list = null;
    String(text).split('\n').forEach(function (line) {
      var bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
      if (bullet) {
        if (!list) { list = el('ul', 'ask-me__list'); frag.appendChild(list); }
        var li = el('li');
        appendInline(li, bullet[1]);
        list.appendChild(li);
      } else if (line.trim()) {
        list = null;
        var p = el('p', 'ask-me__para');
        appendInline(p, line);
        frag.appendChild(p);
      }
    });
    return frag;
  }
  function appendInline(parent, text) {
    text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).forEach(function (part) {
      if (/^\*\*[^*]+\*\*$/.test(part)) appendInline(parent.appendChild(el('strong')), part.slice(2, -2));
      else if (/^`[^`]+`$/.test(part)) parent.appendChild(el('code', 'ask-me__code', part.slice(1, -1)));
      else if (part) parent.appendChild(document.createTextNode(part));
    });
  }

  // ---------- DOM ----------
  var launcher = el('button', 'ask-me__launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.innerHTML = '<span class="ask-me__launcher-icon">' + SPARKLE + '</span><span class="ask-me__launcher-text"></span>';
  launcher.querySelector('.ask-me__launcher-text').textContent = 'Ask ' + NAME;
  launcher.setAttribute('aria-label', 'Ask ' + NAME + ', the AI assistant, about Andrés');

  var panel = el('section', 'ask-me__panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat with ' + NAME);
  panel.hidden = true;

  var header = el('header', 'ask-me__header');
  var avatar = el('span', 'ask-me__avatar');
  avatar.innerHTML = CAT;
  var heading = el('div', 'ask-me__heading');
  heading.appendChild(el('div', 'ask-me__title', NAME));
  heading.appendChild(el('div', 'ask-me__subtitle', "AI assistant · answers only from Andrés's CV and projects"));
  var resetBtn = el('button', 'ask-me__icon-btn ask-me__reset', '↺');
  resetBtn.type = 'button';
  resetBtn.title = 'New conversation';
  resetBtn.setAttribute('aria-label', 'Start a new conversation');
  var closeBtn = el('button', 'ask-me__icon-btn ask-me__close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close');
  header.append(avatar, heading, resetBtn, closeBtn);

  var log = el('div', 'ask-me__log');
  log.setAttribute('aria-live', 'polite');

  var form = el('form', 'ask-me__form');
  var input = el('textarea', 'ask-me__input');
  input.rows = 1;
  input.maxLength = MAX_CHARS;
  input.placeholder = 'Ask about projects, skills, experience…';
  input.setAttribute('aria-label', 'Your question');
  var send = el('button', 'ask-me__send');
  send.type = 'submit';
  send.setAttribute('aria-label', 'Send');
  send.innerHTML = SEND;
  form.append(input, send);

  var foot = el('div', 'ask-me__foot', 'Answers are checked against cited sources. Questions are logged anonymously to improve answers.');

  panel.append(header, log, form, foot);
  root.append(panel, launcher);

  // ---------- rendering ----------
  function sourceHref(url) {
    return /^https?:/.test(url) ? url : BASEURL + url;
  }

  function renderWelcome() {
    var wrap = el('div', 'ask-me__welcome');
    wrap.appendChild(el('p', 'ask-me__para', "Hi, I'm " + NAME + ", named after Andrés's cuddly cat. I was built to help you answer questions about his work and profile."));
    var chips = el('div', 'ask-me__chips');
    SUGGESTIONS.forEach(function (q) { chips.appendChild(chip(q)); });
    wrap.appendChild(chips);
    log.appendChild(wrap);
  }

  function chip(text) {
    var b = el('button', 'ask-me__chip', text);
    b.type = 'button';
    b.addEventListener('click', function () { ask(text); });
    return b;
  }

  function renderUser(text) {
    log.appendChild(el('div', 'ask-me__msg ask-me__msg--user', text));
  }

  function renderAssistant(turn, isLast) {
    var msg = el('div', 'ask-me__msg ask-me__msg--bot');
    if (turn.error) {
      msg.classList.add('ask-me__msg--error');
      msg.appendChild(el('p', 'ask-me__para', turn.error));
      log.appendChild(msg);
      return;
    }
    msg.appendChild(renderMarkdown(turn.answer));

    if (turn.sources && turn.sources.length) {
      var sources = el('div', 'ask-me__sources');
      turn.sources.forEach(function (s) {
        var a = el('a', 'ask-me__source');
        a.href = sourceHref(s.url);
        a.appendChild(el('span', 'ask-me__source-label', s.label));
        a.appendChild(el('span', 'ask-me__source-title', s.title));
        sources.appendChild(a);
      });
      msg.appendChild(sources);
    }

    var t = turn.trace || {};
    var meta = el('details', 'ask-me__meta');
    var summary = el('summary', 'ask-me__meta-summary');
    if (turn.status === 'unverified') {
      summary.textContent = 'Could not verify, so no guess shown';
      meta.classList.add('ask-me__meta--warn');
    } else if (turn.status === 'answered' || turn.status === 'partial') {
      var bits = ['Verified', plural(turn.sources.length, 'source')];
      if (t.figuresChecked) bits.push(plural(t.figuresChecked, 'figure') + ' checked');
      summary.textContent = '✓ ' + bits.join(' · ');
    } else {
      summary.textContent = 'Outside what my sources cover';
    }
    meta.appendChild(summary);
    var detail = el('div', 'ask-me__meta-body');
    if (turn.basis) detail.appendChild(el('p', 'ask-me__para', turn.basis));
    var steps = el('ol', 'ask-me__steps');
    if (t.retrieved) steps.appendChild(el('li', null, 'Retrieved ' + plural(t.retrieved.length, 'passage') + ' from the CV and project pages'));
    if (t.verified) steps.appendChild(el('li', null, 'Checked citations and every number against those passages'));
    if (t.repaired) steps.appendChild(el('li', null, 'First draft failed a check and was rewritten'));
    if (t.cached) steps.appendChild(el('li', null, 'Served instantly from previously verified answers'));
    else if (t.ms) steps.appendChild(el('li', null, 'Answered in ' + (t.ms / 1000).toFixed(1) + 's'));
    detail.appendChild(steps);
    meta.appendChild(detail);
    msg.appendChild(meta);

    if (isLast && turn.followups && turn.followups.length) {
      var chips = el('div', 'ask-me__chips ask-me__chips--followups');
      turn.followups.forEach(function (q) { chips.appendChild(chip(q)); });
      msg.appendChild(chips);
    }
    log.appendChild(msg);
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function renderAll() {
    log.textContent = '';
    renderWelcome();
    state.turns.forEach(function (turn, i) {
      if (turn.role === 'user') renderUser(turn.content);
      else renderAssistant(turn, i === state.turns.length - 1);
    });
    scrollDown();
  }

  function scrollDown() { log.scrollTop = log.scrollHeight; }

  var thinking = null;
  var stageTimer = null;
  function showThinking() {
    thinking = el('div', 'ask-me__msg ask-me__msg--bot ask-me__thinking');
    var dots = el('span', 'ask-me__dots');
    dots.append(el('i'), el('i'), el('i'));
    var label = el('span', 'ask-me__stage', STAGES[0]);
    thinking.append(dots, label);
    log.appendChild(thinking);
    scrollDown();
    var i = 0;
    stageTimer = setInterval(function () {
      if (i < STAGES.length - 1) label.textContent = STAGES[++i];
    }, 900);
  }
  function hideThinking() {
    clearInterval(stageTimer);
    if (thinking) thinking.remove();
    thinking = null;
  }

  // ---------- behaviour ----------
  function history() {
    return state.turns
      .filter(function (t) { return !t.error; })
      .slice(-6)
      .map(function (t) { return { role: t.role, content: t.role === 'user' ? t.content : t.answer }; });
  }

  function ask(text) {
    text = String(text || '').trim().slice(0, MAX_CHARS);
    if (!text || state.busy) return;
    var prior = history();
    state.turns.push({ role: 'user', content: text });
    renderAll();
    input.value = '';
    autosize();
    setBusy(true);
    showThinking();

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: text, history: prior }),
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (!res.ok) throw new Error(body.error || 'The assistant is unavailable right now.');
          return body;
        });
      })
      .then(function (body) {
        state.turns.push({
          role: 'assistant',
          status: body.status,
          answer: body.answer || '',
          sources: body.sources || [],
          basis: body.basis || '',
          followups: body.followups || [],
          trace: body.trace || {},
        });
      })
      .catch(function (err) {
        state.turns.push({ role: 'assistant', error: (err && err.message) || 'Something went wrong. Please try again.' });
      })
      .then(function () {
        hideThinking();
        setBusy(false);
        persist();
        renderAll();
        input.focus();
      });
  }

  function setBusy(busy) {
    state.busy = busy;
    send.disabled = busy;
    panel.classList.toggle('ask-me__panel--busy', busy);
  }

  function autosize() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  }

  function open() {
    state.open = true;
    panel.hidden = false;
    root.classList.add('ask-me--open');
    launcher.setAttribute('aria-expanded', 'true');
    renderAll();
    setTimeout(function () { input.focus(); }, 30);
  }
  function close() {
    state.open = false;
    panel.hidden = true;
    root.classList.remove('ask-me--open');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.focus();
  }

  launcher.addEventListener('click', function () { state.open ? close() : open(); });
  closeBtn.addEventListener('click', close);
  resetBtn.addEventListener('click', function () {
    state.turns = [];
    persist();
    renderAll();
    input.focus();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); });
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.open) close();
  });
})();
