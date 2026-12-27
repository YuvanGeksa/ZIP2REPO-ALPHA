(() => {
  const history = [];
  const speech = window.speechSynthesis;
  let preferences = {};
  let waiting = false;
  try { preferences = JSON.parse(localStorage.getItem('z2r-preferences') || '{}'); } catch {}

  $('tts').checked = !!preferences.tts;
  $('vol').value = preferences.volume ?? .8;
  $('roam').checked = preferences.roam !== false;
  clawd.roam($('roam').checked);

  const savePreferences = () => {
    try {
      localStorage.setItem('z2r-preferences', JSON.stringify({
        tts: $('tts').checked,
        volume: Number($('vol').value),
        roam: $('roam').checked
      }));
    } catch {}
  };
  const restoreMascot = () => clawd(busy ? 'working' : 'idle');

  function speak(message, animate = true) {
    if (animate) clawd('talking');
    if (!$('tts').checked || !speech) {
      if (animate) setTimeout(restoreMascot, 2200);
      return;
    }
    speech.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = 'id-ID';
    const voice = speech.getVoices().find(item => /^(id|in)[-_]/i.test(item.lang));
    if (voice) utterance.voice = voice;
    utterance.pitch = 1.12;
    utterance.rate = 1.02;
    utterance.volume = Number($('vol').value);
    if (animate) {
      utterance.onend = utterance.onerror = restoreMascot;
      setTimeout(restoreMascot, Math.min(18000, 1200 + message.length * 80));
    }
    speech.speak(utterance);
  }

  const originalToast = toast;
  toast = (message, bad = false) => {
    originalToast(message, bad);
    if ($('tts').checked) speak(message, false);
  };

  function addBubble(message, role) {
    const bubble = document.createElement('p');
    bubble.className = role;
    bubble.textContent = message;
    $('log').append(bubble);
    $('log').scrollTop = $('log').scrollHeight;
    return bubble;
  }

  const localHelp = [
    [/zip|upload|unggah|ekstrak/i, 'Pilih tab ZIP lalu pilih arsip kamu. ZIP akan diekstrak di browser dan struktur foldernya dipertahankan. Batasnya 30 MB untuk ZIP, 500 file, 3 MB per file, dan 50 MB total.'],
    [/repo|branch|github/i, 'Hubungkan GitHub di kanan atas, pilih repository tujuan, lalu pilih branch. Pastikan akun punya izin tulis ke repository itu.'],
    [/konflik|timpa|overwrite/i, 'Tekan “Periksa konflik” setelah preview siap. File dengan path yang sama akan ditampilkan. Penimpaan hanya dilakukan setelah kamu mengaktifkan persetujuannya.'],
    [/rahasia|env|token|sensitif|secret|key/i, 'ZIP2REPO memberi peringatan berdasarkan nama file seperti .env, private key, dan credential. Pemeriksaan nama saja tidak sempurna—pastikan tidak ada secret di proyek sebelum publish.'],
    [/status|error|gagal|publish|commit/i, null]
  ];

  function localReply(question) {
    const match = localHelp.find(([pattern]) => pattern.test(question));
    if (!match) return '';
    return match[1] || `Status aplikasi saat ini: ${$('status').textContent}`;
  }

  const setWaiting = value => {
    waiting = value;
    $('ask').disabled = value;
    $('f').querySelector('button').disabled = value;
  };

  async function send(question) {
    setWaiting(true);
    const bubble = addBubble('Clawd sedang berpikir…', 'bot');
    let spoken = '';
    try {
      // History holds only successful user/assistant pairs, so roles always alternate.
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: [...history.slice(-20), { role: 'user', content: question }] })
      }).catch(() => { throw new Error('Masalah jaringan: server tidak bisa dihubungi. Periksa koneksi internet.'); });
      const result = await response.json().catch(() => ({}));
      const answer = String(result.text || '').trim();
      if (!response.ok || !answer) throw new Error(result.error || `Server membalas HTTP ${response.status} tanpa jawaban AI.`);
      history.push({ role: 'user', content: question }, { role: 'assistant', content: answer.slice(0, 1000) });
      bubble.textContent = spoken = answer;
      $('mode').textContent = `AI aktif · ${result.model || 'Gemini'}`;
    } catch (error) {
      bubble.textContent = `⚠️ ${error.message} `;
      const help = localReply(question);
      const helpBubble = help && addBubble(`Bantuan lokal (bukan jawaban AI): ${help}`, 'bot');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'button button-subtle';
      retry.textContent = 'Coba lagi';
      retry.addEventListener('click', () => {
        if (waiting) return;
        bubble.remove();
        if (helpBubble) helpBubble.remove();
        send(question);
      });
      bubble.append(retry);
      $('mode').textContent = 'AI gagal menjawab';
      clawd('error');
    }
    $('log').scrollTop = $('log').scrollHeight;
    setWaiting(false);
    $('ask').focus({ preventScroll: true });
    if (spoken) speak(spoken);
  }

  $('pet').addEventListener('click', () => {
    if (!$('log').children.length) addBubble('Halo! Aku Clawd. Mau tanya apa?', 'bot');
    $('chat').showModal();
    $('ask').focus({ preventScroll: true });
  });
  $('chat').addEventListener('close', () => {
    speech?.cancel();
    restoreMascot();
  });

  $('f').addEventListener('submit', event => {
    event.preventDefault();
    const question = $('ask').value.trim();
    if (!question || waiting) return;
    $('ask').value = '';
    addBubble(question, 'me');
    send(question);
  });

  $('tts').addEventListener('change', () => {
    savePreferences();
    if ($('tts').checked) speak('Suara Clawd aktif. Halo!', false);
    else speech?.cancel();
  });
  $('vol').addEventListener('input', savePreferences);
  $('roam').addEventListener('change', () => {
    savePreferences();
    clawd.roam($('roam').checked);
  });
  if (!speech || !('SpeechSynthesisUtterance' in window)) {
    $('tts').disabled = true;
    $('tts').checked = false;
  }
})();
