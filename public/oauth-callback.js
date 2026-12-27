(() => {
  const STORAGE_KEY = 'zip2repo.oauth.state.v1';
  const message = document.getElementById('oauth-message');
  const home = document.getElementById('oauth-home');

  function showError(text) {
    message.textContent = text;
    home.hidden = false;
    document.querySelector('.loader')?.setAttribute('hidden', '');
  }

  async function complete() {
    const params = new URLSearchParams(window.location.search);
    const providerError = params.get('error');
    let savedState = null;

    try {
      savedState = sessionStorage.getItem(STORAGE_KEY);
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      showError('Browser tidak mengizinkan penyimpanan sementara. Aktifkan penyimpanan situs lalu coba lagi.');
      return;
    }

    if (providerError) {
      window.location.replace('/?github=cancelled');
      return;
    }

    const code = params.get('code');
    const state = params.get('state');
    if (!code || !state || !savedState || state !== savedState) {
      showError('Verifikasi koneksi GitHub tidak cocok atau sudah kedaluwarsa. Kembali ke ZIP2REPO lalu hubungkan lagi.');
      return;
    }

    try {
      const response = await fetch('/api/auth?action=callback', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, state, browserState: savedState })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.ok) {
        throw new Error(result.error || `Koneksi GitHub gagal (${response.status}).`);
      }
      window.location.replace('/');
    } catch (error) {
      showError(error instanceof Error ? error.message : 'Koneksi GitHub gagal. Silakan coba lagi.');
    }
  }

  complete();
})();
