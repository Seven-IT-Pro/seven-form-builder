(function () {
  'use strict';

  var MAX_FIELDS = 40;
  var MAX_FORMS = 50;
  var DEFAULT_BG = '#22c55e';
  var DEFAULT_TEXT = '#ffffff';
  var DEFAULT_MESSAGE = 'Thank you! Your submission was received.';
  var DEFAULT_CSS = 'https://cdn.jsdelivr.net/gh/Seven-IT-Pro/seven-form-builder@1.0.0/form.css';
  var DEFAULT_JS = 'https://cdn.jsdelivr.net/gh/Seven-IT-Pro/seven-form-builder@1.0.0/form.js';
  var FORMS_KEY = 'pm-form-builder-forms';
  var SETTINGS_KEY = 'pm-form-builder-settings';
  var ACTIVE_KEY = 'pm-form-builder-active-id';

  var FIELD_TYPES = [
    { value: 'text', label: 'Text' },
    { value: 'textarea', label: 'Textarea' },
    { value: 'email', label: 'Email' },
    { value: 'number', label: 'Number' },
    { value: 'url', label: 'URL' },
    { value: 'tel', label: 'Telephone' },
    { value: 'select', label: 'Select' },
    { value: 'radio', label: 'Radio' }
  ];

  var FIELD_WIDTHS = [
    { value: 'full', label: 'Full width' },
    { value: 'half', label: 'Half width' },
    { value: 'third', label: 'One third' },
    { value: 'quarter', label: 'One quarter' }
  ];

  var BLOCKED_DOMAINS = [
    'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
    'yahoo.com', 'ymail.com', 'rocketmail.com', 'icloud.com', 'me.com', 'mac.com',
    'aol.com', 'proton.me', 'protonmail.com', 'zoho.com', 'zoho.eu', 'mail.com',
    'gmx.com', 'gmx.net', 'gmx.de', 'web.de', 'yandex.com', 'yandex.ru', 'yandex.com.tr',
    'qq.com', '163.com', '126.com', 'yeah.net', 'sina.com', 'rediffmail.com',
    'tuta.com', 'tutanota.com', 'fastmail.com', 'hushmail.com', 'mailbox.org', 'posteo.de',
    'countermail.com', 'startmail.com', 'runbox.com', 'mail.ru', 'bk.ru', 'list.ru', 'inbox.ru',
    'orange.fr', 'laposte.net', 'free.fr', 'libero.it', 'virgilio.it', 'terra.com', 'telefonica.net',
    'yahoo.co.jp', 'docomo.ne.jp', 'ezweb.ne.jp', 'softbank.ne.jp', 'naver.com', 'daum.net',
    'indiatimes.com', 'comcast.net', 'xfinity.com', 'att.net', 'sbcglobal.net', 'bellsouth.net',
    'verizon.net', 'rogers.com', 'shaw.ca', 'telus.net', 'cox.net', 'spectrum.net', 'charter.net',
    'frontier.com', 'optonline.net', 'mailinator.com', '10minutemail.com', 'guerrillamail.com',
    'temp-mail.org', 'yopmail.com', 'lycos.com', 'juno.com', 'aim.com', 'inbox.com',
    'netscape.net', 'bigpond.com', 'btinternet.com', 'sky.com', 'earthlink.net'
  ];

  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var state = {
    forms: [],
    activeId: null,
    settings: { cssUrl: DEFAULT_CSS, jsUrl: DEFAULT_JS }
  };

  var previewKey = '';
  var storageWarningShown = false;

  function uid() {
    if (window.crypto && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function sanitizeSlug(value) {
    return String(value || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '');
  }

  function sanitizeName(value) {
    return String(value || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function titleFromSlug(slug) {
    if (!slug) return '';
    return slug
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
  }

  function sanitizeColor(value, fallback) {
    var color = String(value || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(color)) return color.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(color)) {
      return ('#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3]).toLowerCase();
    }
    return fallback;
  }

  function sanitizeNumber(value) {
    var text = String(value == null ? '' : value).trim();
    if (!text) return '';
    return /^-?\d+(\.\d+)?$/.test(text) ? text : '';
  }

  function clampRows(value) {
    var rows = parseInt(value, 10);
    if (!rows || rows < 2) return 4;
    if (rows > 12) return 12;
    return rows;
  }

  function isHttpUrl(value) {
    try {
      var url = new URL(String(value || '').trim());
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch (err) {
      return false;
    }
  }

  function isAbsoluteHttps(value) {
    try {
      var url = new URL(String(value || '').trim());
      return url.protocol === 'https:';
    } catch (err) {
      return false;
    }
  }

  function knownType(type) {
    return FIELD_TYPES.some(function (item) { return item.value === type; }) ? type : 'text';
  }

  function knownWidth(width) {
    return FIELD_WIDTHS.some(function (item) { return item.value === width; }) ? width : 'full';
  }

  function parseOptions(text) {
    var options = [];
    var used = {};
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var pipe = line.indexOf('|');
      var value = pipe === -1 ? line : line.slice(0, pipe).trim();
      var label = pipe === -1 ? line : line.slice(pipe + 1).trim();
      if (!value || used[value]) return;
      used[value] = true;
      options.push({ value: value, label: label || value });
    });
    return options;
  }

  function optionsToText(options) {
    if (!Array.isArray(options)) return '';
    return options.map(function (option) {
      if (!option || typeof option !== 'object') return '';
      var value = String(option.value == null ? '' : option.value);
      var label = String(option.label == null ? value : option.label);
      if (!value) return '';
      return value + '|' + label;
    }).filter(Boolean).join('\n');
  }

  function createField(partial) {
    partial = partial || {};
    var type = knownType(partial.type || 'text');
    return {
      id: partial.id || uid(),
      type: type,
      name: String(partial.name || ''),
      label: String(partial.label || ''),
      width: knownWidth(partial.width || 'full'),
      required: !!partial.required,
      placeholder: String(partial.placeholder || ''),
      helpText: String(partial.helpText || ''),
      businessEmail: type === 'email' && !!partial.businessEmail,
      rows: clampRows(partial.rows),
      min: partial.min == null ? '' : String(partial.min),
      max: partial.max == null ? '' : String(partial.max),
      step: partial.step == null ? '' : String(partial.step),
      optionsText: String(partial.optionsText || ''),
      nameTouched: !!partial.nameTouched
    };
  }

  function defaultFields() {
    return [
      createField({ type: 'text', name: 'first_name', label: 'First Name', width: 'half', required: true, nameTouched: true }),
      createField({ type: 'text', name: 'last_name', label: 'Last Name', width: 'half', required: true, nameTouched: true }),
      createField({ type: 'email', name: 'business_email', label: 'Business Email', width: 'half', required: true, businessEmail: true, nameTouched: true }),
      createField({ type: 'text', name: 'company_name', label: 'Company Name', width: 'half', required: true, nameTouched: true }),
      createField({
        type: 'select',
        name: 'company_size',
        label: 'Company Size',
        width: 'full',
        required: true,
        nameTouched: true,
        optionsText: [
          '1000-|Under 1,000 employees',
          '1001-5000|1,001-5,000 employees',
          '5001-10000|5,001-10,000 employees',
          '10000+|Over 10,000 employees'
        ].join('\n')
      })
    ];
  }

  function blankField() {
    return createField({ type: 'text', width: 'full', nameTouched: false });
  }

  function createForm() {
    return {
      id: uid(),
      slug: '',
      title: '',
      submitUrl: '',
      submitButtonBgColor: DEFAULT_BG,
      submitButtonTextColor: DEFAULT_TEXT,
      postSubmitMessage: DEFAULT_MESSAGE,
      gaMeasurementId: '',
      slugTouched: false,
      fields: defaultFields()
    };
  }

  function normalizeField(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var name = String(raw.name || '');
    return createField({
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      type: raw.type,
      name: name,
      label: raw.label,
      width: raw.width,
      required: raw.required === true || raw.required === 1 || raw.required === '1',
      placeholder: raw.placeholder,
      helpText: raw.helpText || raw.help_text,
      businessEmail: raw.businessEmail === true || raw.business_email === true || raw.business_email === 1,
      rows: raw.rows,
      min: raw.min,
      max: raw.max,
      step: raw.step,
      optionsText: typeof raw.optionsText === 'string'
        ? raw.optionsText
        : (typeof raw.options_text === 'string' ? raw.options_text : optionsToText(raw.options)),
      nameTouched: typeof raw.nameTouched === 'boolean' ? raw.nameTouched : name.length > 0
    });
  }

  function normalizeForm(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var slug = String(raw.slug || '');
    var fields = Array.isArray(raw.fields) ? raw.fields.map(normalizeField) : [];
    if (!fields.length) fields = defaultFields();
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : uid(),
      slug: slug,
      title: String(raw.title || ''),
      submitUrl: String(raw.submitUrl || raw.submit_url || ''),
      submitButtonBgColor: sanitizeColor(raw.submitButtonBgColor || raw.submit_button_bg_color, DEFAULT_BG),
      submitButtonTextColor: sanitizeColor(raw.submitButtonTextColor || raw.submit_button_text_color, DEFAULT_TEXT),
      postSubmitMessage: String(raw.postSubmitMessage || raw.post_submit_message || DEFAULT_MESSAGE),
      gaMeasurementId: String(raw.gaMeasurementId || raw.ga_measurement_id || ''),
      slugTouched: typeof raw.slugTouched === 'boolean' ? raw.slugTouched : slug.length > 0,
      fields: fields.slice(0, MAX_FIELDS)
    };
  }

  function readJson(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function loadForms() {
    var stored = readJson(FORMS_KEY);
    if (!Array.isArray(stored)) return [];
    return stored.slice(0, MAX_FORMS).map(normalizeForm);
  }

  function loadSettings() {
    var stored = readJson(SETTINGS_KEY);
    if (!stored || typeof stored !== 'object') {
      return { cssUrl: DEFAULT_CSS, jsUrl: DEFAULT_JS };
    }
    return {
      cssUrl: typeof stored.cssUrl === 'string' ? stored.cssUrl : DEFAULT_CSS,
      jsUrl: typeof stored.jsUrl === 'string' ? stored.jsUrl : DEFAULT_JS
    };
  }

  function showStorageWarning() {
    if (storageWarningShown) return;
    storageWarningShown = true;
    var banner = document.getElementById('storage-warning');
    if (banner) banner.hidden = false;
  }

  function save() {
    try {
      localStorage.setItem(FORMS_KEY, JSON.stringify(state.forms));
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
      localStorage.setItem(ACTIVE_KEY, state.activeId || '');
    } catch (err) {
      showStorageWarning();
    }
  }

  function activeForm() {
    for (var i = 0; i < state.forms.length; i += 1) {
      if (state.forms[i].id === state.activeId) return state.forms[i];
    }
    return null;
  }

  function fieldById(form, id) {
    if (!form) return null;
    for (var i = 0; i < form.fields.length; i += 1) {
      if (form.fields[i].id === id) return form.fields[i];
    }
    return null;
  }

  function displayTitle(form) {
    var title = String(form.title || '').trim();
    if (title) return title;
    var fromSlug = titleFromSlug(sanitizeSlug(form.slug));
    return fromSlug || 'Untitled form';
  }

  function exportField(field) {
    var type = knownType(field.type);
    var name = sanitizeName(field.name);
    var label = String(field.label || '').trim() || titleFromSlug(name);
    var exported = {
      type: type,
      name: name,
      label: label,
      width: knownWidth(field.width),
      required: !!field.required
    };
    var placeholder = String(field.placeholder || '').trim();
    var helpText = String(field.helpText || '').trim();
    if (placeholder) exported.placeholder = placeholder;
    if (helpText) exported.helpText = helpText;
    if (type === 'email' && field.businessEmail) exported.businessEmail = true;
    if (type === 'textarea') exported.rows = clampRows(field.rows);
    if (type === 'number') {
      var min = sanitizeNumber(field.min);
      var max = sanitizeNumber(field.max);
      var step = sanitizeNumber(field.step);
      if (min !== '') exported.min = min;
      if (max !== '') exported.max = max;
      if (step !== '') exported.step = step;
    }
    if (type === 'select' || type === 'radio') exported.options = parseOptions(field.optionsText);
    return exported;
  }

  function buildConfig(form) {
    var slug = sanitizeSlug(form.slug);
    var config = {
      slug: slug,
      title: String(form.title || '').trim() || titleFromSlug(slug),
      submitUrl: String(form.submitUrl || '').trim(),
      submitButtonBgColor: sanitizeColor(form.submitButtonBgColor, DEFAULT_BG),
      submitButtonTextColor: sanitizeColor(form.submitButtonTextColor, DEFAULT_TEXT),
      postSubmitMessage: String(form.postSubmitMessage || '').trim() || DEFAULT_MESSAGE
    };
    var ga = String(form.gaMeasurementId || '').trim();
    if (ga) config.gaMeasurementId = ga;
    config.fields = form.fields.slice(0, MAX_FIELDS).map(exportField);
    return config;
  }

  function buildEmbed(form) {
    var json = JSON.stringify(buildConfig(form), null, 2).replace(/</g, '\\u003c');
    var indented = json.split('\n').map(function (line) { return '    ' + line; }).join('\n');
    return [
      '<link rel="stylesheet" href="' + escapeAttr(String(state.settings.cssUrl || '').trim()) + '">',
      '<div class="pm-form">',
      '  <script type="application/json">',
      indented,
      '  </script>',
      '</div>',
      '<script src="' + escapeAttr(String(state.settings.jsUrl || '').trim()) + '" defer></script>',
      ''
    ].join('\n');
  }

  function parseEmbed(text) {
    var raw = String(text || '').trim();
    if (!raw) throw new Error('Paste an embed or JSON.');
    var jsonText = raw;
    if (raw.charAt(0) !== '{') {
      var match = raw.match(/<script\b[^>]*type\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i);
      if (!match) throw new Error('No form JSON found. Paste a copied embed or the JSON object.');
      jsonText = match[1].trim();
    }
    var data;
    try {
      data = JSON.parse(jsonText);
    } catch (err) {
      throw new Error('That JSON could not be parsed.');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Form JSON must be an object.');
    }
    if (!Array.isArray(data.fields) || data.fields.length === 0) {
      throw new Error('That form has no fields.');
    }
    if (data.fields.length > MAX_FIELDS) {
      throw new Error('That form has more than ' + MAX_FIELDS + ' fields.');
    }
    return data;
  }

  function configToForm(data, keepId) {
    return normalizeForm({
      id: keepId || uid(),
      slug: data.slug,
      title: data.title,
      submitUrl: data.submitUrl || data.submit_url,
      submitButtonBgColor: data.submitButtonBgColor || data.submit_button_bg_color,
      submitButtonTextColor: data.submitButtonTextColor || data.submit_button_text_color,
      postSubmitMessage: data.postSubmitMessage || data.post_submit_message,
      gaMeasurementId: data.gaMeasurementId || data.ga_measurement_id,
      slugTouched: true,
      fields: data.fields
    });
  }

  function validateForm(form) {
    var issues = [];
    if (!form) return ['Create a form before copying an embed.'];
    var slug = sanitizeSlug(form.slug);
    if (!slug) {
      issues.push('Enter a slug using letters, numbers, dashes, or underscores.');
    } else if (state.forms.some(function (other) {
      return other.id !== form.id && sanitizeSlug(other.slug) === slug;
    })) {
      issues.push('That slug is already used by another saved form.');
    }
    if (!isHttpUrl(form.submitUrl)) issues.push('Enter a valid submit URL.');
    if (!form.fields.length) issues.push('Add at least one field.');
    if (form.fields.length > MAX_FIELDS) issues.push('A form can have at most ' + MAX_FIELDS + ' fields.');

    var names = {};
    form.fields.forEach(function (field, index) {
      var name = sanitizeName(field.name);
      var label = String(field.label || '').trim() || ('Field ' + (index + 1));
      if (!name) {
        issues.push(label + ' needs a payload name.');
      } else if (names[name]) {
        issues.push('The payload name "' + name + '" is used more than once.');
      } else {
        names[name] = true;
      }
      if ((field.type === 'select' || field.type === 'radio') && parseOptions(field.optionsText).length === 0) {
        issues.push(label + ' needs at least one option.');
      }
    });

    if (!isAbsoluteHttps(state.settings.cssUrl)) {
      issues.push('Stylesheet URL must be an absolute https:// link.');
    }
    if (!isAbsoluteHttps(state.settings.jsUrl)) {
      issues.push('Script URL must be an absolute https:// link.');
    }
    return issues;
  }

  function optionList(items, selected) {
    return items.map(function (item) {
      var selectedAttr = item.value === selected ? ' selected' : '';
      return '<option value="' + escapeHtml(item.value) + '"' + selectedAttr + '>' + escapeHtml(item.label) + '</option>';
    }).join('');
  }

  function fieldCardHtml(field, index, count) {
    var type = knownType(field.type);
    return ''
      + '<article class="field-card" data-field-id="' + escapeHtml(field.id) + '">'
      + '<div class="field-card-top"><span>Field ' + (index + 1) + '</span>'
      + '<div class="field-card-actions">'
      + '<button type="button" class="button-small" data-action="move-up" data-field-id="' + escapeHtml(field.id) + '"' + (index === 0 ? ' disabled' : '') + '>Up</button>'
      + '<button type="button" class="button-small" data-action="move-down" data-field-id="' + escapeHtml(field.id) + '"' + (index === count - 1 ? ' disabled' : '') + '>Down</button>'
      + '<button type="button" class="button-small button-danger" data-action="remove-field" data-field-id="' + escapeHtml(field.id) + '"' + (count <= 1 ? ' disabled' : '') + '>Remove</button>'
      + '</div></div>'
      + '<div class="field-grid">'
      + '<label class="stack">Label<input data-prop="label" type="text" value="' + escapeHtml(field.label) + '" autocomplete="off"></label>'
      + '<label class="stack">Name (payload key)<input data-prop="name" type="text" value="' + escapeHtml(field.name) + '" autocomplete="off" spellcheck="false" placeholder="example_field"></label>'
      + '<label class="stack">Type<select data-prop="type">' + optionList(FIELD_TYPES, type) + '</select></label>'
      + '<label class="stack">Placement<select data-prop="width">' + optionList(FIELD_WIDTHS, knownWidth(field.width)) + '</select></label>'
      + '<div class="checks span-2">'
      + '<label><input data-prop="required" type="checkbox"' + (field.required ? ' checked' : '') + '> Required</label>'
      + '<label data-field-group="email"' + (type === 'email' ? '' : ' hidden') + '><input data-prop="businessEmail" type="checkbox"' + (field.businessEmail ? ' checked' : '') + '> Enforce business email</label>'
      + '</div>'
      + '<label class="stack">Placeholder<input data-prop="placeholder" type="text" value="' + escapeHtml(field.placeholder) + '" autocomplete="off"></label>'
      + '<label class="stack">Help text<input data-prop="helpText" type="text" value="' + escapeHtml(field.helpText) + '" autocomplete="off"></label>'
      + '<label class="stack span-2" data-field-group="textarea"' + (type === 'textarea' ? '' : ' hidden') + '>Textarea rows'
      + '<input data-prop="rows" type="number" min="2" max="12" value="' + escapeHtml(String(clampRows(field.rows))) + '"></label>'
      + '<div class="stack span-2" data-field-group="number"' + (type === 'number' ? '' : ' hidden') + '><span>Number limits</span>'
      + '<div class="number-limits">'
      + '<input data-prop="min" type="text" value="' + escapeHtml(field.min) + '" placeholder="min" autocomplete="off">'
      + '<input data-prop="max" type="text" value="' + escapeHtml(field.max) + '" placeholder="max" autocomplete="off">'
      + '<input data-prop="step" type="text" value="' + escapeHtml(field.step) + '" placeholder="step" autocomplete="off">'
      + '</div></div>'
      + '<label class="stack span-2" data-field-group="choice"' + (type === 'select' || type === 'radio' ? '' : ' hidden') + '>Options <span class="hint">value|label per line</span>'
      + '<textarea data-prop="optionsText" rows="4" spellcheck="false">' + escapeHtml(field.optionsText) + '</textarea></label>'
      + '</div></article>';
  }

  function renderFormList() {
    var mount = document.getElementById('form-list');
    var create = document.getElementById('create-form');
    mount.replaceChildren();
    if (create) create.disabled = state.forms.length >= MAX_FORMS;
    if (!state.forms.length) {
      mount.appendChild(el('p', 'empty-copy', 'No forms yet. Create one, then copy an embed into the page.'));
      return;
    }
    state.forms.forEach(function (form) {
      var row = el('div', 'form-chip' + (form.id === state.activeId ? ' is-active' : ''));
      var select = document.createElement('button');
      select.type = 'button';
      select.className = 'form-chip-select';
      select.dataset.action = 'select-form';
      select.dataset.formId = form.id;
      select.appendChild(el('span', 'form-chip-title', displayTitle(form)));
      select.appendChild(el('span', 'form-chip-slug', sanitizeSlug(form.slug) || 'no slug'));
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'form-chip-delete';
      remove.dataset.action = 'delete-form';
      remove.dataset.formId = form.id;
      remove.textContent = 'Delete';
      row.appendChild(select);
      row.appendChild(remove);
      mount.appendChild(row);
    });
    if (state.forms.length >= MAX_FORMS) {
      mount.appendChild(el('p', 'empty-copy', MAX_FORMS + ' forms is the maximum.'));
    }
  }

  function renderEditor() {
    var mount = document.getElementById('editor');
    var form = activeForm();
    if (!form) {
      mount.innerHTML = '<p class="empty-copy">Create a form, or load an embed you copied earlier.</p>';
      return;
    }
    var slug = sanitizeSlug(form.slug);
    var fieldsHtml = form.fields.map(function (field, index) {
      return fieldCardHtml(field, index, form.fields.length);
    }).join('');
    mount.innerHTML = ''
      + '<div class="form-grid">'
      + '<label class="stack" for="form-slug">Form slug'
      + '<input id="form-slug" type="text" value="' + escapeHtml(form.slug) + '" autocomplete="off" spellcheck="false" placeholder="sales-form">'
      + '<span class="hint" id="slug-hint">' + (slug ? 'Embed slug: ' + escapeHtml(slug) : 'Used in the submission as form_slug.') + '</span></label>'
      + '<label class="stack" for="form-title">Internal title'
      + '<input id="form-title" type="text" value="' + escapeHtml(form.title) + '" autocomplete="off" placeholder="Sales Form"></label>'
      + '<label class="stack span-2" for="form-submit-url">Submit URL'
      + '<input id="form-submit-url" type="text" inputmode="url" value="' + escapeHtml(form.submitUrl) + '" autocomplete="off" spellcheck="false" placeholder="https://your-endpoint.com/submit">'
      + '<span class="hint" id="url-hint">Power Automate trigger URL for this form.</span></label>'
      + '<label class="stack color-row" for="form-button-bg">Submit button color'
      + '<input id="form-button-bg" type="color" value="' + escapeHtml(sanitizeColor(form.submitButtonBgColor, DEFAULT_BG)) + '"></label>'
      + '<label class="stack color-row" for="form-button-text">Submit button text color'
      + '<input id="form-button-text" type="color" value="' + escapeHtml(sanitizeColor(form.submitButtonTextColor, DEFAULT_TEXT)) + '"></label>'
      + '<label class="stack span-2" for="form-message">Post-submit message'
      + '<input id="form-message" type="text" value="' + escapeHtml(form.postSubmitMessage) + '" autocomplete="off" placeholder="' + escapeHtml(DEFAULT_MESSAGE) + '"></label>'
      + '<label class="stack span-2" for="form-ga">Google Analytics measurement ID'
      + '<input id="form-ga" type="text" value="' + escapeHtml(form.gaMeasurementId) + '" autocomplete="off" spellcheck="false" placeholder="G-XXXXXXXXXX">'
      + '<span class="hint">Optional. Leave empty and the embed omits it.</span></label>'
      + '</div>'
      + '<div class="section-head"><h2 class="section-title">Fields</h2><p class="muted">' + form.fields.length + ' / ' + MAX_FIELDS + '</p></div>'
      + '<div class="field-list" id="field-list">' + fieldsHtml + '</div>'
      + '<div class="editor-actions">'
      + '<button type="button" class="button button-secondary" id="add-field" data-action="add-field"' + (form.fields.length >= MAX_FIELDS ? ' disabled' : '') + '>Add field</button>'
      + '</div>'
      + '<div class="editor-actions">'
      + '<button type="button" class="button button-primary" id="copy-embed" data-action="copy-embed">Copy embed</button>'
      + '<button type="button" class="button button-secondary" data-action="open-load">Load embed</button>'
      + '</div>'
      + '<ul id="form-issues" class="issues" hidden></ul>'
      + '<p class="paste-note muted">Paste the embed where the form should appear. Each copy includes the stylesheet and script, so the page does not need a shared header. On the demo page, replace the #ff-compose block.</p>';
  }

  function renderValidity() {
    var form = activeForm();
    var issues = validateForm(form);
    var list = document.getElementById('form-issues');
    var copy = document.getElementById('copy-embed');
    var add = document.getElementById('add-field');
    var library = document.getElementById('library-button');
    var cssError = document.getElementById('css-url-error');
    var jsError = document.getElementById('js-url-error');
    var slugHint = document.getElementById('slug-hint');

    if (library) {
      var urlsOk = isAbsoluteHttps(state.settings.cssUrl) && isAbsoluteHttps(state.settings.jsUrl);
      library.classList.toggle('is-warning', !urlsOk);
    }
    if (cssError) {
      cssError.textContent = isAbsoluteHttps(state.settings.cssUrl) ? '' : 'Use an absolute https:// URL.';
    }
    if (jsError) {
      jsError.textContent = isAbsoluteHttps(state.settings.jsUrl) ? '' : 'Use an absolute https:// URL.';
    }
    if (slugHint && form) {
      var slug = sanitizeSlug(form.slug);
      slugHint.textContent = slug ? 'Embed slug: ' + slug : 'Used in the submission as form_slug.';
    }
    if (copy) copy.disabled = issues.length > 0;
    if (add && form) add.disabled = form.fields.length >= MAX_FIELDS;
    if (!list) return;
    list.replaceChildren();
    if (!issues.length) {
      list.hidden = true;
      return;
    }
    list.hidden = false;
    issues.forEach(function (issue) {
      list.appendChild(el('li', null, issue));
    });
  }

  function formVisualKey(form) {
    return JSON.stringify(form.fields.map(function (field) {
      return {
        id: field.id,
        type: field.type,
        name: field.name,
        label: field.label,
        width: field.width,
        required: field.required,
        placeholder: field.placeholder,
        helpText: field.helpText,
        businessEmail: field.businessEmail,
        rows: field.rows,
        min: field.min,
        max: field.max,
        step: field.step,
        optionsText: field.optionsText
      };
    }));
  }

  function applyPreviewColors(form) {
    var root = document.getElementById('preview-root');
    if (!root) return;
    root.style.setProperty('--cfi-submit-bg', sanitizeColor(form.submitButtonBgColor, DEFAULT_BG));
    root.style.setProperty('--cfi-submit-text', sanitizeColor(form.submitButtonTextColor, DEFAULT_TEXT));
  }

  function appendLabel(parent, field, inputId) {
    var label = document.createElement('label');
    label.className = 'pm-form__label';
    label.htmlFor = inputId;
    label.appendChild(document.createTextNode(field.label.trim() || field.name || 'Field'));
    if (field.required) {
      label.appendChild(document.createTextNode(' '));
      label.appendChild(el('span', 'pm-form__required', '*'));
    }
    parent.appendChild(label);
  }

  function groupClass(field) {
    var width = knownWidth(field.width);
    var classes = 'pm-form__group pm-form__group--' + knownType(field.type);
    if (width === 'half') classes += ' pm-form__group--w-half';
    if (width === 'third') classes += ' pm-form__group--w-third';
    if (width === 'quarter') classes += ' pm-form__group--w-quarter';
    return classes;
  }

  function buildPreview(form) {
    var root = el('div', 'pm-form');
    root.id = 'preview-root';
    var formEl = document.createElement('form');
    formEl.className = 'pm-form__form';
    formEl.noValidate = true;
    form.fields.forEach(function (field, index) {
      var type = knownType(field.type);
      var name = sanitizeName(field.name);
      var inputId = 'preview-' + field.id;
      var group = el('div', groupClass(field));
      if (type === 'radio') {
        var legend = el('div', 'pm-form__label');
        legend.appendChild(document.createTextNode(field.label.trim() || name || 'Field'));
        if (field.required) {
          legend.appendChild(document.createTextNode(' '));
          legend.appendChild(el('span', 'pm-form__required', '*'));
        }
        group.appendChild(legend);
        var radios = el('div', 'pm-form__radio-group');
        radios.setAttribute('role', 'radiogroup');
        radios.setAttribute('aria-label', field.label.trim() || name || 'Field');
        parseOptions(field.optionsText).forEach(function (option, optionIndex) {
          var optionId = inputId + '-opt-' + optionIndex;
          var optionLabel = document.createElement('label');
          optionLabel.className = 'pm-form__radio-option';
          optionLabel.htmlFor = optionId;
          var input = document.createElement('input');
          input.id = optionId;
          input.type = 'radio';
          if (name) input.name = name;
          input.value = option.value;
          if (field.required && optionIndex === 0) input.required = true;
          optionLabel.appendChild(input);
          optionLabel.appendChild(el('span', null, option.label));
          radios.appendChild(optionLabel);
        });
        group.appendChild(radios);
      } else if (type === 'textarea') {
        appendLabel(group, field, inputId);
        var textarea = document.createElement('textarea');
        textarea.id = inputId;
        textarea.className = 'pm-form__textarea';
        if (name) textarea.name = name;
        textarea.rows = clampRows(field.rows);
        if (field.required) textarea.required = true;
        if (field.placeholder) textarea.placeholder = field.placeholder;
        group.appendChild(textarea);
      } else if (type === 'select') {
        appendLabel(group, field, inputId);
        var select = document.createElement('select');
        select.id = inputId;
        select.className = 'pm-form__select';
        if (name) select.name = name;
        if (field.required) select.required = true;
        var placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = '- Choose -';
        select.appendChild(placeholder);
        parseOptions(field.optionsText).forEach(function (option) {
          var choice = document.createElement('option');
          choice.value = option.value;
          choice.textContent = option.label;
          select.appendChild(choice);
        });
        group.appendChild(select);
      } else {
        appendLabel(group, field, inputId);
        var input = document.createElement('input');
        input.id = inputId;
        input.className = 'pm-form__input';
        input.type = type === 'email' || type === 'number' || type === 'url' || type === 'tel' ? type : 'text';
        if (name) input.name = name;
        if (field.required) input.required = true;
        if (field.placeholder) input.placeholder = field.placeholder;
        if (type === 'number') {
          var min = sanitizeNumber(field.min);
          var max = sanitizeNumber(field.max);
          var step = sanitizeNumber(field.step);
          if (min !== '') input.min = min;
          if (max !== '') input.max = max;
          if (step !== '') input.step = step;
        }
        group.appendChild(input);
      }
      if (String(field.helpText || '').trim()) {
        group.appendChild(el('div', 'pm-form__help', String(field.helpText).trim()));
      }
      formEl.appendChild(group);
    });
    var submit = document.createElement('button');
    submit.type = 'submit';
    submit.className = 'pm-form__submit';
    submit.textContent = 'Submit';
    formEl.appendChild(submit);
    var message = el('div', 'pm-form__message', '');
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    formEl.appendChild(message);
    root.appendChild(formEl);
    return root;
  }

  function renderPreview() {
    var mount = document.getElementById('preview');
    var payload = document.getElementById('payload');
    var form = activeForm();
    if (!form) {
      previewKey = '';
      mount.replaceChildren(el('p', 'empty-copy', 'Create a form to see it here.'));
      payload.hidden = true;
      payload.replaceChildren();
      return;
    }
    var key = formVisualKey(form);
    if (key === previewKey && document.getElementById('preview-root')) {
      applyPreviewColors(form);
      return;
    }
    previewKey = key;
    payload.hidden = true;
    payload.replaceChildren();
    mount.replaceChildren(buildPreview(form));
    applyPreviewColors(form);
  }

  function renderAll() {
    renderFormList();
    renderEditor();
    renderPreview();
    renderValidity();
  }

  function isValidEmail(email) {
    return typeof email === 'string' && email.trim() !== '' && EMAIL_PATTERN.test(email.trim());
  }

  function validateBusinessEmail(email) {
    if (!isValidEmail(email)) return 'Please enter a valid email address.';
    var parts = String(email || '').trim().toLowerCase().split('@');
    if (parts.length !== 2 || BLOCKED_DOMAINS.indexOf(parts[1]) !== -1) {
      return 'Please use a business email address, not a personal email (e.g. Gmail, Yahoo, Outlook).';
    }
    return '';
  }

  function getFieldValue(formEl, fieldName) {
    var data = new FormData(formEl);
    var value = data.get(fieldName);
    if (value == null) return '';
    return String(value).trim();
  }

  function validatePreview(formEl, form) {
    for (var i = 0; i < form.fields.length; i += 1) {
      var field = form.fields[i];
      var name = sanitizeName(field.name);
      if (!name) continue;
      var label = String(field.label || '').trim() || name;
      var value = getFieldValue(formEl, name);
      if (field.required && value === '') return label + ' is required.';
      if (value !== '' && field.type === 'email') {
        if (field.businessEmail) {
          var businessError = validateBusinessEmail(value);
          if (businessError) return businessError;
        } else if (!isValidEmail(value)) {
          return 'Please enter a valid email address.';
        }
      }
    }
    return '';
  }

  function getUtmAndSource() {
    var params = new URLSearchParams(window.location.search);
    return {
      utm_source: params.get('utm_source') || '',
      utm_medium: params.get('utm_medium') || '',
      utm_campaign: params.get('utm_campaign') || '',
      utm_term: params.get('utm_term') || '',
      utm_content: params.get('utm_content') || '',
      referrer: document.referrer || ''
    };
  }

  function getOriginalSource() {
    var source = new URLSearchParams(window.location.search).get('utm_source');
    if (!source) source = document.referrer || 'direct';
    return source;
  }

  function buildPreviewBody(formEl, form, clientId) {
    var config = buildConfig(form);
    var data = new FormData(formEl);
    var body = {};
    data.forEach(function (value, key) {
      body[key] = value;
    });
    body.form_slug = config.slug;
    body.form_title = config.title;
    body.page_url = window.location.href;
    var utm = getUtmAndSource();
    Object.keys(utm).forEach(function (key) { body[key] = utm[key]; });
    var source = getOriginalSource();
    body.ga_client_id = clientId ? clientId + '_' + source : source;
    body.original_source = source;
    return body;
  }

  function showPreviewMessage(text, type) {
    var message = document.querySelector('#preview-root .pm-form__message');
    if (!message) return;
    message.textContent = text || '';
    message.className = 'pm-form__message' + (type ? ' is-' + type : '');
  }

  function showPayload(body) {
    var payload = document.getElementById('payload');
    payload.hidden = false;
    payload.replaceChildren();
    payload.appendChild(el('h3', null, 'Payload'));
    var pre = el('pre');
    pre.textContent = JSON.stringify(body, null, 2);
    payload.appendChild(pre);
    payload.appendChild(el('p', 'muted', 'This is the JSON body the live form would post. page_url, referrer, and UTM values come from this browser tab. Nothing was sent.'));
    var reset = el('button', 'button button-secondary', 'Show the form again');
    reset.type = 'button';
    reset.dataset.action = 'reset-preview';
    payload.appendChild(reset);
  }

  function finishPreviewSubmit(formEl, form, clientId) {
    var config = buildConfig(form);
    var body = buildPreviewBody(formEl, form, clientId);
    var root = document.getElementById('preview-root');
    if (!root) return;
    root.replaceChildren();
    var success = el('div', 'pm-form__message is-success', config.postSubmitMessage);
    success.setAttribute('role', 'status');
    root.appendChild(success);
    showPayload(body);
  }

  function handlePreviewSubmit(formEl) {
    var form = activeForm();
    if (!form) return;
    var error = validatePreview(formEl, form);
    if (error) {
      showPreviewMessage(error, 'error');
      return;
    }
    var gaId = String(form.gaMeasurementId || '').trim();
    if (!gaId || typeof window.gtag !== 'function') {
      finishPreviewSubmit(formEl, form, '');
      return;
    }
    var done = false;
    var timeout = setTimeout(function () {
      if (done) return;
      done = true;
      finishPreviewSubmit(formEl, form, '');
    }, 2000);
    window.gtag('get', gaId, 'client_id', function (clientId) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      finishPreviewSubmit(formEl, form, clientId || '');
    });
  }

  function syncFieldGroups(card, type) {
    card.querySelectorAll('[data-field-group]').forEach(function (group) {
      var name = group.getAttribute('data-field-group');
      var visible = false;
      if (name === 'textarea') visible = type === 'textarea';
      if (name === 'number') visible = type === 'number';
      if (name === 'choice') visible = type === 'select' || type === 'radio';
      if (name === 'email') visible = type === 'email';
      group.hidden = !visible;
    });
  }

  function onEditorInput(event) {
    var target = event.target;
    var form = activeForm();
    if (!form || !target) return;

    if (target.id === 'form-title') {
      form.title = target.value;
      if (!form.slugTouched) {
        form.slug = sanitizeSlug(form.title);
        var slugInput = document.getElementById('form-slug');
        if (slugInput && document.activeElement !== slugInput) slugInput.value = form.slug;
      }
    } else if (target.id === 'form-slug') {
      form.slugTouched = true;
      form.slug = target.value;
    } else if (target.id === 'form-submit-url') {
      form.submitUrl = target.value;
    } else if (target.id === 'form-button-bg') {
      form.submitButtonBgColor = target.value;
    } else if (target.id === 'form-button-text') {
      form.submitButtonTextColor = target.value;
    } else if (target.id === 'form-message') {
      form.postSubmitMessage = target.value;
    } else if (target.id === 'form-ga') {
      form.gaMeasurementId = target.value;
    } else if (target.dataset && target.dataset.prop) {
      var card = target.closest('.field-card');
      var field = card ? fieldById(form, card.dataset.fieldId) : null;
      if (!field) return;
      var prop = target.dataset.prop;
      if (prop === 'required' || prop === 'businessEmail') {
        field[prop] = target.checked;
      } else if (prop === 'label') {
        field.label = target.value;
        if (!field.nameTouched) {
          field.name = sanitizeName(field.label);
          var nameInput = card.querySelector('[data-prop="name"]');
          if (nameInput && document.activeElement !== nameInput) nameInput.value = field.name;
        }
      } else if (prop === 'name') {
        field.nameTouched = true;
        field.name = target.value;
      } else if (prop === 'type') {
        field.type = knownType(target.value);
        if (field.type !== 'email') {
          field.businessEmail = false;
          var business = card.querySelector('[data-prop="businessEmail"]');
          if (business) business.checked = false;
        }
        syncFieldGroups(card, field.type);
      } else {
        field[prop] = target.value;
      }
    } else {
      return;
    }

    save();
    renderFormList();
    renderPreview();
    renderValidity();
  }

  function onEditorBlur(event) {
    var target = event.target;
    var form = activeForm();
    if (!form || !target) return;
    if (target.id === 'form-slug' && form.slugTouched) {
      form.slug = sanitizeSlug(target.value);
      target.value = form.slug;
      save();
      renderFormList();
      renderValidity();
      return;
    }
    if (target.dataset && target.dataset.prop === 'name') {
      var card = target.closest('.field-card');
      var field = card ? fieldById(form, card.dataset.fieldId) : null;
      if (!field || !field.nameTouched) return;
      field.name = sanitizeName(target.value);
      target.value = field.name;
      save();
      renderPreview();
      renderValidity();
    }
  }

  function selectForm(id) {
    if (id === state.activeId) return;
    state.activeId = id;
    previewKey = '';
    save();
    renderAll();
  }

  function createNewForm() {
    if (state.forms.length >= MAX_FORMS) return;
    var form = createForm();
    state.forms.push(form);
    state.activeId = form.id;
    previewKey = '';
    save();
    renderAll();
    var title = document.getElementById('form-title');
    if (title) title.focus();
  }

  function deleteForm(id) {
    var form = null;
    for (var i = 0; i < state.forms.length; i += 1) {
      if (state.forms[i].id === id) form = state.forms[i];
    }
    if (!form) return;
    if (!window.confirm('Delete “' + displayTitle(form) + '”? It is only removed from this browser.')) return;
    state.forms = state.forms.filter(function (item) { return item.id !== id; });
    if (state.activeId === id) {
      state.activeId = state.forms.length ? state.forms[0].id : null;
      previewKey = '';
    }
    save();
    renderAll();
  }

  function addField() {
    var form = activeForm();
    if (!form || form.fields.length >= MAX_FIELDS) return;
    form.fields.push(blankField());
    save();
    renderEditor();
    renderPreview();
    renderValidity();
    var cards = document.querySelectorAll('.field-card');
    var last = cards[cards.length - 1];
    if (last) {
      var label = last.querySelector('[data-prop="label"]');
      if (label) label.focus();
    }
  }

  function moveField(id, direction) {
    var form = activeForm();
    if (!form) return;
    var index = -1;
    for (var i = 0; i < form.fields.length; i += 1) {
      if (form.fields[i].id === id) index = i;
    }
    var next = index + direction;
    if (index < 0 || next < 0 || next >= form.fields.length) return;
    var moved = form.fields.splice(index, 1)[0];
    form.fields.splice(next, 0, moved);
    save();
    renderEditor();
    renderPreview();
    renderValidity();
  }

  function removeField(id) {
    var form = activeForm();
    if (!form || form.fields.length <= 1) return;
    form.fields = form.fields.filter(function (field) { return field.id !== id; });
    save();
    renderEditor();
    renderPreview();
    renderValidity();
  }

  function openDialog(id) {
    var dialog = document.getElementById(id);
    if (dialog && typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  }

  function closeParentDialog(button) {
    var dialog = button.closest('dialog');
    if (dialog) dialog.close();
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* The textarea in the dialog is the fallback. */
    }
    try {
      var area = document.getElementById('embed-output');
      area.value = text;
      area.focus();
      area.select();
      return document.execCommand('copy');
    } catch (err) {
      return false;
    }
  }

  async function copyEmbed() {
    var form = activeForm();
    if (!form || validateForm(form).length) return;
    var text = buildEmbed(form);
    var output = document.getElementById('embed-output');
    var status = document.getElementById('embed-status');
    output.value = text;
    status.textContent = '';
    openDialog('embed-dialog');
    output.focus();
    output.select();
    var copied = await copyText(text);
    status.textContent = copied
      ? 'Copied. Paste it into the page.'
      : 'Select the embed and copy it manually.';
  }

  function confirmLoad(event) {
    if (event) event.preventDefault();
    var error = document.getElementById('load-error');
    try {
      var data = parseEmbed(document.getElementById('load-input').value);
      var current = activeForm();
      if (!current && state.forms.length >= MAX_FORMS) {
        throw new Error('Delete a saved form before loading another.');
      }
      var next = configToForm(data, current ? current.id : null);
      if (current) {
        var index = -1;
        for (var i = 0; i < state.forms.length; i += 1) {
          if (state.forms[i].id === current.id) index = i;
        }
        state.forms[index] = next;
      } else {
        state.forms.push(next);
      }
      state.activeId = next.id;
      previewKey = '';
      save();
      error.textContent = '';
      document.getElementById('load-dialog').close();
      renderAll();
      var title = document.getElementById('form-title');
      if (title) title.focus();
    } catch (err) {
      error.textContent = err.message || 'Could not load that embed.';
    }
  }

  function onSettingsInput() {
    state.settings.cssUrl = document.getElementById('css-url').value;
    state.settings.jsUrl = document.getElementById('js-url').value;
    save();
    renderValidity();
  }

  function onClick(event) {
    var button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    var action = button.dataset.action;
    if (action === 'create-form') createNewForm();
    else if (action === 'select-form') selectForm(button.dataset.formId);
    else if (action === 'delete-form') deleteForm(button.dataset.formId);
    else if (action === 'add-field') addField();
    else if (action === 'remove-field') removeField(button.dataset.fieldId);
    else if (action === 'move-up') moveField(button.dataset.fieldId, -1);
    else if (action === 'move-down') moveField(button.dataset.fieldId, 1);
    else if (action === 'open-settings') openDialog('settings-dialog');
    else if (action === 'open-load') {
      document.getElementById('load-error').textContent = '';
      openDialog('load-dialog');
      document.getElementById('load-input').focus();
    } else if (action === 'close-dialog') closeParentDialog(button);
    else if (action === 'copy-embed' || action === 'copy-again') copyEmbed();
    else if (action === 'reset-preview') {
      previewKey = '';
      renderPreview();
    }
  }

  function bind() {
    document.body.addEventListener('click', onClick);
    var editor = document.getElementById('editor');
    editor.addEventListener('input', onEditorInput);
    editor.addEventListener('change', onEditorInput);
    editor.addEventListener('focusout', onEditorBlur);
    document.getElementById('preview-column').addEventListener('submit', function (event) {
      var formEl = event.target;
      if (!formEl.classList || !formEl.classList.contains('pm-form__form')) return;
      event.preventDefault();
      handlePreviewSubmit(formEl);
    });
    document.getElementById('css-url').addEventListener('input', onSettingsInput);
    document.getElementById('js-url').addEventListener('input', onSettingsInput);
    document.getElementById('load-form').addEventListener('submit', confirmLoad);
    document.querySelectorAll('dialog').forEach(function (dialog) {
      dialog.addEventListener('click', function (event) {
        if (event.target === dialog) dialog.close();
      });
    });
  }

  function init() {
    state.forms = loadForms();
    state.settings = loadSettings();
    var storedActive = '';
    try {
      storedActive = localStorage.getItem(ACTIVE_KEY) || '';
    } catch (err) {
      showStorageWarning();
    }
    state.activeId = state.forms.some(function (form) { return form.id === storedActive; })
      ? storedActive
      : (state.forms[0] ? state.forms[0].id : null);
    document.getElementById('css-url').value = state.settings.cssUrl;
    document.getElementById('js-url').value = state.settings.jsUrl;
    bind();
    renderAll();
  }

  init();
})();
