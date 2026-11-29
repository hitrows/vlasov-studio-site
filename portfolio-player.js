(() => {
  // Переключатель портфолио: Александр / Дарья
  const switches = [...document.querySelectorAll('[data-portfolio]')];
  const panels = [...document.querySelectorAll('[data-portfolio-panel]')];
  switches.forEach(button => button.addEventListener('click', () => {
    switches.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    panels.forEach(panel => {
      panel.hidden = panel.dataset.portfolioPanel !== button.dataset.portfolio;
      if (panel.hidden) panel.querySelectorAll('audio').forEach(audio => audio.pause());
    });
  }));

  const formatTime = seconds => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const s = Math.floor(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const players = [...document.querySelectorAll('.music-player')];

  // Плеер: каждый .music-player работает сам по себе, data-owner - чьё портфолио.
  // <audio> скрыт, управление - свои кнопки и полоса перемотки.
  players.forEach(player => {
    const audio = player.querySelector('.player-audio');
    if (!audio) return;
    const owner = player.dataset.owner;
    const buttons = [...player.querySelectorAll('.track-button')];
    const filters = [...player.querySelectorAll('[data-filter]')];
    const status = player.querySelector('.audio-status');
    const toggle = player.querySelector('.play-toggle');
    const seek = player.querySelector('.player-seek');
    const timeCurrent = player.querySelector('.time-current');
    const timeTotal = player.querySelector('.time-total');
    let current = 0;
    let request = 0;
    let seeking = false;

    function markCurrent() {
      buttons.forEach((button, i) => {
        if (i === current) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    }
    function setProgress(value) {
      seek.value = value;
      seek.style.setProperty('--progress', value / 10 + '%');
    }
    async function play() {
      const ownRequest = ++request;
      // Одновременно играет только один плеер на странице
      players.forEach(other => { if (other !== player) other.querySelector('.player-audio')?.pause(); });
      status.textContent = audio.readyState < 2 ? t('Загрузка трека…') : '';
      try { await audio.play(); if (ownRequest === request) status.textContent = ''; }
      catch (error) {
        if (ownRequest !== request || error.name === 'AbortError') return;
        status.textContent = error.name === 'NotAllowedError' ? t('Нажмите ▶, чтобы слушать.') : t('Не удалось загрузить трек. Попробуйте ещё раз или выберите другой.');
      }
    }
    function select(index) {
      current = index;
      const button = buttons[index];
      audio.pause();
      audio.src = button.dataset.src;
      player.querySelector('.now-playing').textContent = button.querySelector('strong').textContent;
      player.querySelector('.now-credit').textContent = button.querySelector('small').textContent + ' - ' + owner;
      timeTotal.textContent = button.querySelector('.track-duration').textContent.replace(/^0(?=\d:)/, '');
      timeCurrent.textContent = '0:00';
      setProgress(0);
      markCurrent();
      play();
    }
    buttons.forEach((button, index) => button.addEventListener('click', () => {
      if (index === current && audio.currentSrc) { audio.paused ? play() : audio.pause(); return; }
      select(index);
    }));
    function visibleIndexes() { return buttons.map((button, index) => button.closest('li').hidden ? -1 : index).filter(index => index >= 0); }
    function move(direction, wrap = true) {
      const indexes = visibleIndexes();
      const pos = indexes.indexOf(current);
      const next = pos < 0 ? 0 : pos + direction;
      if (!wrap && next >= indexes.length) return;
      if (indexes.length) select(indexes[(next + indexes.length) % indexes.length]);
    }
    toggle.addEventListener('click', () => { audio.paused ? play() : audio.pause(); });
    player.querySelector('.previous-track').addEventListener('click', () => {
      // Как в обычных плеерах: если трек уже играет больше 3 секунд - в начало
      if (audio.currentTime > 3) { audio.currentTime = 0; return; }
      move(-1);
    });
    player.querySelector('.next-track').addEventListener('click', () => move(1));

    seek.addEventListener('input', () => {
      seeking = true;
      setProgress(seek.value);
      if (Number.isFinite(audio.duration)) timeCurrent.textContent = formatTime(seek.value / 1000 * audio.duration);
    });
    seek.addEventListener('change', () => {
      seeking = false;
      if (Number.isFinite(audio.duration)) audio.currentTime = seek.value / 1000 * audio.duration;
    });
    audio.addEventListener('timeupdate', () => {
      if (seeking || !Number.isFinite(audio.duration) || !audio.duration) return;
      setProgress(Math.round(audio.currentTime / audio.duration * 1000));
      timeCurrent.textContent = formatTime(audio.currentTime);
    });
    audio.addEventListener('loadedmetadata', () => { timeTotal.textContent = formatTime(audio.duration); });

    const setPlaying = playing => {
      player.classList.toggle('is-playing', playing);
      toggle.setAttribute('aria-label', playing ? t('Пауза') : t('Слушать'));
    };
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => { setPlaying(false); move(1, false); });
    audio.addEventListener('playing', () => { status.textContent = ''; });
    audio.addEventListener('waiting', () => { status.textContent = t('Загрузка трека…'); });
    audio.addEventListener('error', () => { status.textContent = t('Аудио сейчас недоступно. Попробуйте ещё раз или выберите другой трек.'); });

    filters.forEach(filter => filter.addEventListener('click', () => {
      filters.forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
      buttons.forEach(button => { const row = button.closest('li'); row.hidden = filter.dataset.filter !== 'all' && row.dataset.role !== filter.dataset.filter; });
      player.querySelector('.track-count').textContent = t('Треков: ') + visibleIndexes().length;
    }));
    markCurrent();
  });
})();
