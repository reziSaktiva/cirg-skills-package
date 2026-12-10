// Added only when the form is served by `cirg auth --serve`: Save posts to the local helper instead of copying to the clipboard.
// It relies on the form's own build(), wipe() and msg. It never falls back to the clipboard: no watcher is running to clear it.
(function () {
  var btn = document.getElementById('copy');
  btn.addEventListener('click', function (e) {
    e.stopImmediatePropagation();
    var text = build();
    if (!text) { msg.textContent = 'Type at least one key first.'; return; }
    msg.textContent = 'Saving on this computer...';
    fetch('/save', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: text, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        text = '';
        if (res.error) { msg.textContent = res.error; return; }
        var parts = [];
        res.saved.forEach(function (l) { parts.push(l + ' saved.'); });
        res.failed.forEach(function (f) { parts.push(f.label + ': ' + f.reason + ' Nothing saved for it.'); });
        if (!res.failed.length) wipe();
        msg.textContent = parts.join(' ') + (res.done ? ' You can close this tab. Your agent will check the keys next.' : ' Fix it and press Save again.');
      })
      .catch(function () {
        text = '';
        msg.textContent = 'Could not confirm the save. Your agent will say whether the keys were saved; if it says nothing was saved, press Save again.';
      });
  }, true);
})();
