// One Heart chant: sing-along player. Adapted from the Sangha page (arctic-flint-9ers.here.now).
// Timing comes from how the recordings were built: the voice starts 2.76 s in, each phrase
// starts every 4 beats at 70 a minute, and the two words of a phrase are sung 2/3 s apart.
(function () {
  var B = 60 / 90, B70 = 60 / 70, START = 2.4 + 0.36, CYC = 32 * B70;
  var BT = [0, 1, 4, 5, 8, 9, 12, 13, 16, 17, 20, 21, 24, 25, 28, 29];
  var ON = BT.map(function (b, i) { return b * B + Math.floor(i / 2) * 4 * (B70 - B); });
  var WORDS = ['My', 'heart,', 'our', 'hearts,', 'more', 'hearts,', 'all', 'hearts,', 'One', 'Heart.', 'One', 'Love,', 'One', 'Song,', 'One', 'Heart.'];
  var VERS = { short: { passes: 4, dur: 120.11 }, long: { passes: 6, dur: 174.97 } };
  var cur = 'short';
  function srcFor(len) { return 'one-heart-70-' + len + '.mp3'; }

  var $ = function (id) { return document.getElementById(id); };
  var audio = $('audio'), rings = $('rings'), pulse = $('pulse'), lineEl = $('line'), whereEl = $('where');
  var seek = $('seek'), curEl = $('cur'), durEl = $('dur'), playBtn = $('play'), ico = $('ico'), msg = $('msg');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var dragging = false;

  var spans = [];
  function buildLine(from, to) {
    var frag = document.createDocumentFragment();
    for (var i = from; i < to; i++) {
      var s = document.createElement('span'); s.className = 'w'; s.textContent = WORDS[i];
      spans[i] = s; frag.appendChild(s); if (i < to - 1) frag.appendChild(document.createTextNode(' '));
    }
    return frag;
  }
  var lineA = buildLine(0, 10), lineB = buildLine(10, 16), shownLine = -1;
  function showLine(n) {
    if (n === shownLine) return; shownLine = n;
    lineEl.textContent = '';
    lineEl.appendChild(n === 1 ? lineB : lineA);
  }
  showLine(0);

  function fmt(t) { t = Math.max(0, t); var m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + (s < 10 ? '0' : '') + s; }

  function stateAt(t) {
    var v = VERS[cur], rel = t - START;
    if (rel < 0) return { pass: -1, word: -1, onset: null };
    var pass = Math.floor(rel / CYC);
    if (pass >= v.passes) return { pass: v.passes - 1, word: 15, onset: START + (v.passes - 1) * CYC + ON[15], after: true };
    var x = rel - pass * CYC, w = 0;
    for (var i = 0; i < 16; i++) if (x >= ON[i] - 0.001) w = i;
    return { pass: pass, word: w, onset: START + pass * CYC + ON[w] };
  }

  var lastWord = -2, lastPass = -2;
  function render() {
    var t = audio.currentTime || 0, v = VERS[cur], st = stateAt(t);
    if (!dragging) seek.value = t;
    curEl.textContent = fmt(t);
    if (st.pass < 0) {
      rings.removeAttribute('data-phase'); showLine(0);
      for (var i = 0; i < 16; i++) spans[i].className = 'w';
      whereEl.textContent = t > 0.05 ? 'Here we go' : 'Ready';
      lastWord = -1; lastPass = -1;
      pulse.style.transform = '';
      return;
    }
    var ph = Math.floor(st.word / 2);
    if (st.after && t > v.dur - 0.3) rings.removeAttribute('data-phase');
    else rings.setAttribute('data-phase', String(ph));
    showLine(st.word >= 10 ? 1 : 0);
    if (st.word !== lastWord || st.pass !== lastPass) {
      for (var k = 0; k < 16; k++) spans[k].className = 'w' + (k === st.word ? ' on' : (k < st.word ? ' sung' : ''));
      whereEl.textContent = st.after ? 'Rest in One Heart' : 'Time ' + (st.pass + 1) + ' of ' + v.passes;
      lastWord = st.word; lastPass = st.pass;
    }
    if (!reduce) {
      var since = t - st.onset, held = (st.word === 15 || st.word === 9);
      var amp = since >= 0 && since < 0.9 ? 0.32 * Math.exp(-since * 4.2) : 0;
      var breath = held && ph === 7 ? 0.08 * Math.sin(Math.min(since, 2.6) / 2.6 * Math.PI) : 0;
      pulse.style.transform = 'scale(' + (1 + amp + breath).toFixed(3) + ')';
    }
  }

  var raf = 0;
  function loop() { render(); raf = audio.paused ? 0 : requestAnimationFrame(loop); }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  var resumeAt = null;
  function load(at) {
    var v = VERS[cur];
    resumeAt = at > 0 ? at : null;
    audio.src = srcFor(cur);
    seek.max = v.dur; durEl.textContent = fmt(v.dur);
    render();
  }
  audio.addEventListener('loadedmetadata', function () {
    if (resumeAt !== null) { try { audio.currentTime = resumeAt; } catch (e) {} resumeAt = null; }
    if (isFinite(audio.duration)) { seek.max = audio.duration; durEl.textContent = fmt(audio.duration); }
  });
  audio.addEventListener('error', function () { msg.textContent = 'The recording could not load. Check your connection and reload the page.'; });

  var wake = null;
  function setWake(on) {
    try {
      if (on && navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; }).catch(function () {});
      if (!on && wake) { wake.release().catch(function () {}); wake = null; }
    } catch (e) {}
  }
  function setIcon() {
    var playing = !audio.paused;
    ico.innerHTML = playing ? '<path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"></path>' : '<path d="M7 4.5v15l13-7.5z"></path>';
    playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  playBtn.addEventListener('click', function () {
    if (audio.paused) {
      var p = audio.play(); if (p && p.catch) p.catch(function () { msg.textContent = 'Tap play again to start the sound.'; });
    } else audio.pause();
  });
  audio.addEventListener('play', function () { setIcon(); setWake(true); msg.textContent = ''; kick(); });
  audio.addEventListener('pause', function () { setIcon(); setWake(false); render(); });
  audio.addEventListener('ended', function () { setIcon(); setWake(false); audio.currentTime = 0; render(); });
  audio.addEventListener('seeked', render);

  seek.addEventListener('input', function () { dragging = true; audio.currentTime = parseFloat(seek.value); curEl.textContent = fmt(audio.currentTime); render(); });
  seek.addEventListener('change', function () { dragging = false; });

  var grp = document.querySelector('.choice');
  grp.querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      var name = b.getAttribute('data-v');
      if (name === cur) return;
      var wasPlaying = !audio.paused;
      audio.pause();
      cur = name;
      grp.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      lastWord = -2; load(0);
      if (wasPlaying) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    });
  });

  load(0);
})();
