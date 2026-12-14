// ============================================================
// Pet Marketplace — client-side behaviour
// ============================================================

// ---- Auto-dismiss flash alerts ----
(function () {
  const box = document.getElementById('alerts');
  if (!box) return;
  setTimeout(() => {
    Array.from(box.children).forEach((el, i) => {
      setTimeout(() => {
        el.style.transition = 'opacity .3s, transform .3s';
        el.style.opacity = '0';
        el.style.transform = 'translateX(-20px)';
        setTimeout(() => el.remove(), 320);
      }, i * 120);
    });
  }, 4500);
})();

// ---- Close the user dropdown on outside click ----
document.addEventListener('click', function (e) {
  const menu = document.getElementById('userMenu');
  if (menu && !menu.contains(e.target)) menu.classList.remove('open');
});

// ---- Favorite toggle (used by listing cards and the detail page) ----
async function toggleFav(event, btn) {
  event.preventDefault();
  event.stopPropagation();

  const id = btn.dataset.listing;
  if (!id) return;

  btn.disabled = true;
  try {
    const res = await fetch('/favorite/' + id, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }

    const data = await res.json();
    if (data.ok) {
      btn.classList.toggle('on', data.favorited);
      const label = btn.querySelector('span');
      if (label) label.textContent = data.favorited ? 'في المفضلة' : 'أضف للمفضلة';
    }
  } catch (err) {
    console.error('favorite failed', err);
  } finally {
    btn.disabled = false;
  }
}

// ---- Close the mobile filter panel when clicking the backdrop ----
document.addEventListener('click', function (e) {
  const panel = document.getElementById('filtersPanel');
  if (!panel || !panel.classList.contains('open')) return;
  if (e.target === panel) panel.classList.remove('open');
});

// ---- Escape closes overlays ----
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  document.getElementById('filtersPanel')?.classList.remove('open');
  document.getElementById('userMenu')?.classList.remove('open');
});
