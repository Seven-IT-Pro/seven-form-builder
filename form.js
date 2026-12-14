(function () {
  'use strict';

  if (window.PmFormBootstrapped) return;
  window.PmFormBootstrapped = true;

  var MAX_FIELDS = 40;
  var DEFAULT_BG = '#22c55e';
  var DEFAULT_TEXT = '#ffffff';
  var DEFAULT_MESSAGE = 'Thank you! Your submission was received.';
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var FIELD_TYPES = ['text', 'textarea', 'email', 'number', 'url', 'tel', 'select', 'radio'];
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

  var mountCount = 0;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function knownType(type) {
    return FIELD_TYPES.indexOf(type) !== -1 ? type : 'text';
  }

  function knownWidth(width) {
    if (width === 'half' || width === 'third' || width === 'quarter') return width;
    return 'full';
  }

  function sanitizeName(value) {
    return String(value || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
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

  function readOptions(field) {
    var options = [];
    var used = {};
    var raw = Array.isArray(field.options) ? field.options : [];
    raw.forEach(function (option) {
      if (!option || typeof option !== 'object') return;
      var value = String(option.value == null ? '' : option.value).trim();
      var label = String(option.label == null ? '' : option.label).trim();
      if (!value || used[value]) return;
      used[value] = true;
      options.push({ value: value, label: label || value });
    });
    return options;
  }

  function normalizeField(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var type = knownType(raw.type);
    var name = sanitizeName(raw.name);
    if (!name) return null;
    var field = {
      type: type,
      name: name,
      label: String(raw.label || '').trim() || name,
      width: knownWidth(raw.width),
      required: raw.required === true || raw.required === 1 || raw.required === '1',
      placeholder: String(raw.placeholder || '').trim(),
      helpText: String(raw.helpText || raw.help_text || '').trim(),
      businessEmail: type === 'email' && (raw.businessEmail === true || raw.business_email === true || raw.business_email === 1)
    };
    if (type === 'textarea') field.rows = clampRows(raw.rows);
    if (type === 'number') {
      field.min = sanitizeNumber(raw.min);
      field.max = sanitizeNumber(raw.max);
      field.step = sanitizeNumber(raw.step);
    }
    if (type === 'select' || type === 'radio') field.options = readOptions(raw);
    return field;
  }

  function readConfig(root) {
    var script = root.querySelector('script[type="application/json"]');
    if (!script) return null;
    var data;
    try {
      data = JSON.parse(script.textContent);
    } catch (err) {
      return null;
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
    var fields = Array.isArray(data.fields) ? data.fields : [];
    var normalized = [];
    fields.slice(0, MAX_FIELDS).forEach(function (field) {
      var next = normalizeField(field);
      if (next) normalized.push(next);
    });
    if (!normalized.length) return null;
    var message = String(data.postSubmitMessage || data.post_submit_message || '').trim();
    return {
      slug: String(data.slug || '').trim(),
      title: String(data.title || '').trim(),
      submitUrl: String(data.submitUrl || data.submit_url || '').trim(),
      submitButtonBgColor: sanitizeColor(data.submitButtonBgColor || data.submit_button_bg_color, DEFAULT_BG),
      submitButtonTextColor: sanitizeColor(data.submitButtonTextColor || data.submit_button_text_color, DEFAULT_TEXT),
      postSubmitMessage: message || DEFAULT_MESSAGE,
      gaMeasurementId: String(data.gaMeasurementId || data.ga_measurement_id || '').trim(),
      fields: normalized
    };
  }

  function groupClass(field) {
    var classes = 'pm-form__group pm-form__group--' + field.type;
    if (field.width !== 'full') classes += ' pm-form__group--w-' + field.width;
    return classes;
  }

  function appendLabel(parent, field, inputId) {
    var label = el('label', 'pm-form__label');
    label.htmlFor = inputId;
    label.appendChild(document.createTextNode(field.label));
    if (field.required) {
      label.appendChild(document.createTextNode(' '));
      label.appendChild(el('span', 'pm-form__required', '*'));
    }
    parent.appendChild(label);
  }

  function renderForm(root, config) {
    mountCount += 1;
    var prefix = 'pm-form-' + mountCount;
    root.style.setProperty('--cfi-submit-bg', config.submitButtonBgColor);
    root.style.setProperty('--cfi-submit-text', config.submitButtonTextColor);
    root.replaceChildren();

    var formEl = document.createElement('form');
    formEl.className = 'pm-form__form';
    formEl.noValidate = true;

    config.fields.forEach(function (field, index) {
      var inputId = prefix + '-' + field.name + '-' + index;
      var group = el('div', groupClass(field));
      if (field.type === 'radio') {
        var legend = el('div', 'pm-form__label');
        legend.appendChild(document.createTextNode(field.label));
        if (field.required) {
          legend.appendChild(document.createTextNode(' '));
          legend.appendChild(el('span', 'pm-form__required', '*'));
        }
        group.appendChild(legend);
        var radios = el('div', 'pm-form__radio-group');
        radios.setAttribute('role', 'radiogroup');
        radios.setAttribute('aria-label', field.label);
        field.options.forEach(function (option, optionIndex) {
          var optionId = inputId + '-opt-' + optionIndex;
          var optionLabel = el('label', 'pm-form__radio-option');
          optionLabel.htmlFor = optionId;
          var input = document.createElement('input');
          input.id = optionId;
          input.type = 'radio';
          input.name = field.name;
          input.value = option.value;
          if (field.required && optionIndex === 0) input.required = true;
          optionLabel.appendChild(input);
          optionLabel.appendChild(el('span', null, option.label));
          radios.appendChild(optionLabel);
        });
        group.appendChild(radios);
      } else if (field.type === 'textarea') {
        appendLabel(group, field, inputId);
        var textarea = document.createElement('textarea');
        textarea.id = inputId;
        textarea.className = 'pm-form__textarea';
        textarea.name = field.name;
        textarea.rows = field.rows;
        if (field.required) textarea.required = true;
        if (field.placeholder) textarea.placeholder = field.placeholder;
        group.appendChild(textarea);
      } else if (field.type === 'select') {
        appendLabel(group, field, inputId);
        var select = document.createElement('select');
        select.id = inputId;
        select.className = 'pm-form__select';
        select.name = field.name;
        if (field.required) select.required = true;
        var placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = '- Choose -';
        select.appendChild(placeholder);
        field.options.forEach(function (option) {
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
        input.type = field.type === 'email' || field.type === 'number' || field.type === 'url' || field.type === 'tel' ? field.type : 'text';
        input.name = field.name;
        if (field.required) input.required = true;
        if (field.placeholder) input.placeholder = field.placeholder;
        if (field.type === 'number') {
          if (field.min !== '') input.min = field.min;
          if (field.max !== '') input.max = field.max;
          if (field.step !== '') input.step = field.step;
        }
        group.appendChild(input);
      }
      if (field.helpText) group.appendChild(el('div', 'pm-form__help', field.helpText));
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
    return formEl;
  }

  function showMessage(formEl, text, type) {
    var message = formEl.querySelector('.pm-form__message');
    if (!message) return;
    message.textContent = text || '';
    message.className = 'pm-form__message' + (type ? ' is-' + type : '');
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
    var value = new FormData(formEl).get(fieldName);
    if (value == null) return '';
    return String(value).trim();
  }

  function validateFields(formEl, config) {
    for (var i = 0; i < config.fields.length; i += 1) {
      var field = config.fields[i];
      var value = getFieldValue(formEl, field.name);
      if (field.required && value === '') return field.label + ' is required.';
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

  function getGaClientIdFromCookie() {
    var match = document.cookie.match(/(?:^|; )_ga=([^;]+)/);
    if (!match || !match[1]) return '';
    var parts = decodeURIComponent(match[1]).split('.');
    if (parts.length >= 4) return parts[2] + '.' + parts[3];
    return match[1];
  }

  function buildBody(formEl, config, clientId) {
    var body = {};
    new FormData(formEl).forEach(function (value, key) {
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

  function showSuccess(root, config) {
    root.replaceChildren();
    var success = el('div', 'pm-form__message is-success', config.postSubmitMessage);
    success.setAttribute('role', 'status');
    root.appendChild(success);
  }

  function sendBody(root, formEl, config, body) {
    var submit = formEl.querySelector('.pm-form__submit');
    if (submit) submit.disabled = true;
    showMessage(formEl, '', '');
    fetch(config.submitUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res.ok) throw new Error('Request failed');
      showSuccess(root, config);
    }).catch(function () {
      if (submit) submit.disabled = false;
      showMessage(formEl, 'Something went wrong. Please try again.', 'error');
    });
  }

  function submitForm(root, formEl, config, clientId) {
    sendBody(root, formEl, config, buildBody(formEl, config, clientId));
  }

  function onSubmit(root, formEl, config, event) {
    event.preventDefault();
    var submit = formEl.querySelector('.pm-form__submit');
    if (submit && submit.disabled) return;
    showMessage(formEl, '', '');
    var error = validateFields(formEl, config);
    if (error) {
      showMessage(formEl, error, 'error');
      return;
    }
    if (!isHttpUrl(config.submitUrl)) {
      showMessage(formEl, 'Submit URL is not configured for this form.', 'error');
      return;
    }
    var gaId = config.gaMeasurementId;
    if (!gaId || typeof window.gtag !== 'function') {
      submitForm(root, formEl, config, '');
      return;
    }
    var done = false;
    var timeout = setTimeout(function () {
      if (done) return;
      done = true;
      submitForm(root, formEl, config, getGaClientIdFromCookie());
    }, 2000);
    window.gtag('get', gaId, 'client_id', function (clientId) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      submitForm(root, formEl, config, clientId || '');
    });
  }

  function showLoadError(root) {
    root.replaceChildren();
    var message = el('div', 'pm-form__message is-error', 'This form could not be loaded.');
    message.setAttribute('role', 'status');
    root.appendChild(message);
  }

  function mount(root) {
    if (!root || root.getAttribute('data-pm-bound') === '1') return;
    root.setAttribute('data-pm-bound', '1');
    var config = readConfig(root);
    if (!config) {
      showLoadError(root);
      return;
    }
    var formEl = renderForm(root, config);
    formEl.addEventListener('submit', function (event) {
      onSubmit(root, formEl, config, event);
    });
  }

  function init() {
    var roots = document.querySelectorAll('.pm-form');
    for (var i = 0; i < roots.length; i += 1) mount(roots[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
