// Small enhancements. Every page works without this script.
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  // Live card preview in the job editor.
  function setupEditor(root) {
    var form = root.querySelector('[data-editor]');
    if (!form || form.dataset.ready) return;
    form.dataset.ready = '1';
    var labelsEl = form.querySelector('[data-labels]');
    var labels = labelsEl ? JSON.parse(labelsEl.textContent) : {};
    var box = form.querySelector('[data-preview-card]');
    var gig = form.querySelector('[data-gig]');
    var val = function (n) { var el = form.elements[n]; return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; };

    function draw() {
      if (gig) gig.classList.toggle('off', val('job_type') !== 'gig');
      if (!box) return;
      var min = Number(val('salary_min')) || 0;
      var max = Number(val('salary_max')) || 0;
      var salary;
      if (val('salary_hidden') || (!min && !max)) salary = '<div class="card-salary hidden-salary">Salary not shared by the company</div>';
      else {
        var amount = min && max && min !== max ? fmt(min) + '–' + fmt(max) : fmt(min || max);
        salary = '<div class="card-salary">SAR ' + amount + ' ' + esc(labels.period[val('pay_period')] || 'a month') + '</div>';
      }
      var company = labels.company[val('company_id')] || val('company_name') || 'Private employer';
      var district = labels.district[val('district')] || '';
      var tags = '';
      if (labels.jobType[val('job_type')]) tags += '<span class="tag">' + esc(labels.jobType[val('job_type')]) + '</span>';
      if (labels.eligibility[val('eligibility')]) tags += '<span class="tag tag-elig tag-' + esc(val('eligibility')) + '">' + esc(labels.eligibility[val('eligibility')]) + '</span>';
      if (val('uses_ai_tools')) tags += '<span class="tag tag-ai">Uses AI tools</span>';
      box.innerHTML = '<div class="card job-card"><div class="card-top"><h3 class="card-title">' + esc(val('title_en') || val('title_ar') || 'Job title') +
        '</h3><span class="card-age">Preview</span></div><div class="card-co">' + esc(company) +
        (district ? '<span class="dot">·</span><span class="card-place">' + esc(district) + '</span>' : '') + '</div>' + salary +
        '<div class="tags">' + tags + '</div></div>';
    }
    form.addEventListener('input', draw);
    form.addEventListener('change', draw);
    draw();
  }

  // Ctrl+S saves and Ctrl+Enter takes the main action in the editor;
  // Ctrl+Enter submits the Quick add and Bulk add forms.
  function onKey(e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    var form = document.querySelector('[data-editor]');
    if (form) {
      var btn = null;
      if (e.key === 's' || e.key === 'S') btn = form.querySelector('[data-key="s"]');
      if (e.key === 'Enter') btn = form.querySelector('[data-key="enter"]') || form.querySelector('button[value="submit"]');
      if (btn) { e.preventDefault(); btn.click(); }
      return;
    }
    if (e.key === 'Enter') {
      var f = document.querySelector('[data-shortcut-submit]');
      if (f) { e.preventDefault(); f.requestSubmit ? f.requestSubmit() : f.submit(); }
    }
  }

  function setupCommon(root) {
    // "Select all" boxes.
    root.querySelectorAll('[data-check-all]').forEach(function (box) {
      if (box.dataset.ready) return;
      box.dataset.ready = '1';
      box.addEventListener('change', function () {
        var form = box.closest('form');
        form.querySelectorAll('input[type="checkbox"][name="' + box.dataset.checkAll + '"]:not(:disabled)').forEach(function (b) { b.checked = box.checked; });
      });
    });
    // Selects that save as soon as they change.
    root.querySelectorAll('[data-autosubmit]').forEach(function (sel) {
      if (sel.dataset.ready) return;
      sel.dataset.ready = '1';
      sel.addEventListener('change', function () { var f = sel.closest('form'); f.requestSubmit ? f.requestSubmit() : f.submit(); });
    });
    // Two-step buttons instead of browser confirm dialogs.
    root.querySelectorAll('[data-confirm]').forEach(function (btn) {
      if (btn.dataset.ready) return;
      btn.dataset.ready = '1';
      btn.addEventListener('click', function (e) {
        if (btn.classList.contains('armed')) return;
        e.preventDefault();
        btn.dataset.label = btn.textContent;
        btn.textContent = btn.dataset.confirm;
        btn.classList.add('armed');
        setTimeout(function () { btn.classList.remove('armed'); btn.textContent = btn.dataset.label; }, 4000);
      });
    });
    // Warn about a CV that is too big before it is sent.
    root.querySelectorAll('input[type="file"][name="cv"]').forEach(function (input) {
      if (input.dataset.ready) return;
      input.dataset.ready = '1';
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        input.setCustomValidity(f && f.size > 5 * 1024 * 1024 ? 'The file is larger than 5 MB.' : '');
      });
    });
  }

  function init(root) {
    root = root || document;
    setupEditor(root);
    setupCommon(root);
  }

  window.DawamUI = { init: init };
  if (!window.__dawamPreview) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(document); });
    else init(document);
    document.addEventListener('keydown', onKey);
  } else {
    document.addEventListener('keydown', onKey);
  }
})();
