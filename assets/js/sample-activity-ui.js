// Shared visual feedback for a failed optional sample-history import.
(function () {
  function mount(root, result) {
    if (!root) return;
    var prior = root.querySelector('[data-sample-activity-error]');
    if (prior) prior.remove();
    if (!result || result.ok !== false) return;
    var notice = document.createElement('section');
    notice.className = 'his-sample-error';
    notice.dataset.sampleActivityError = 'true';
    notice.setAttribute('role', 'alert');
    var copy = document.createElement('div');
    var title = document.createElement('b');
    title.textContent = 'Sample visit history could not be loaded';
    var detail = document.createElement('p');
    detail.textContent = 'Existing records remain available. Some shared history may be incomplete. Retry after reviewing the saved records.';
    copy.appendChild(title); copy.appendChild(detail);
    var retry = document.createElement('button');
    retry.type = 'button'; retry.dataset.sampleActivityRetry = 'true'; retry.textContent = 'Retry history';
    retry.onclick = function () {
      retry.disabled = true;
      window.HIS.sampleActivity.ensure().then(function (next) {
        if (next.ok) window.location.reload();
        else { detail.textContent = 'Retry failed. Existing records were preserved. ' + (next.error || 'Review saved records before retrying.'); retry.disabled = false; }
      });
    };
    notice.appendChild(copy); notice.appendChild(retry); root.insertBefore(notice, root.firstChild);
  }
  window.HIS = window.HIS || {};
  window.HIS.sampleActivityUi = { mount: mount };
})();
