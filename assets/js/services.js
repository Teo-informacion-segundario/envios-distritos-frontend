(() => {
  'use strict';

  const CONFIG = window.ENVIO_APP_CONFIG || {};

  const PHYSICAL_SOURCES = {
    LIMA_NORTE: [
      'LOS_OLIVOS',
      'CARABAYLLO',
      'COMAS',
      'INDEPENDENCIA',
      'PUENTE_PIEDRA',
      'SAN_MARTIN_DE_PORRES'
    ],
    MULTIDISTRITO: [
      'JESUS_MARIA',
      'SAN_MIGUEL',
      'PUEBLO_LIBRE',
      'SURQUILLO',
      'LINCE',
      'MAGDALENA_DEL_MAR'
    ]
  };

  const els = {
    form: document.querySelector('#requestForm'),
    periodo: document.querySelector('#periodo'),
    standardFields: document.querySelector('#standardRequestFields'),
    serviceFields: document.querySelector('#serviceFields'),
    serviceCode: document.querySelector('#serviceCode'),
    serviceCodePlaceholder: document.querySelector('#serviceCodePlaceholder'),
    serviceDistrict1: document.querySelector('#serviceDistrict1'),
    serviceDistrict2: document.querySelector('#serviceDistrict2'),
    serviceQuantity1: document.querySelector('#serviceQuantity1'),
    serviceQuantity2: document.querySelector('#serviceQuantity2'),
    serviceSingleQuantity1: document.querySelector('#serviceSingleQuantity1'),
    serviceSingleQuantity2: document.querySelector('#serviceSingleQuantity2'),
    serviceCombinedQuantity1: document.querySelector('#serviceCombinedQuantity1'),
    serviceCombinedQuantity2: document.querySelector('#serviceCombinedQuantity2'),
    serviceCustomize1: document.querySelector('#serviceCustomize1'),
    serviceCustomize2: document.querySelector('#serviceCustomize2'),
    serviceCustomFields1: document.querySelector('#serviceCustomFields1'),
    serviceCustomFields2: document.querySelector('#serviceCustomFields2'),
    serviceEmailQuantity1: document.querySelector('#serviceEmailQuantity1'),
    serviceWhatsappQuantity1: document.querySelector('#serviceWhatsappQuantity1'),
    serviceEmailQuantity2: document.querySelector('#serviceEmailQuantity2'),
    serviceWhatsappQuantity2: document.querySelector('#serviceWhatsappQuantity2'),
    serviceDistrictCard2: document.querySelector('#serviceDistrictCard2'),
    serviceAddDistrict2: document.querySelector('#serviceAddDistrict2'),
    serviceRemoveDistrict2: document.querySelector('#serviceRemoveDistrict2'),
    serviceSingleTotalSummary: document.querySelector('#serviceSingleTotalSummary'),
    serviceCombinedTotalSummary: document.querySelector('#serviceCombinedTotalSummary'),
    serviceTotal: document.querySelector('#serviceTotal'),
    serviceEmailTotal: document.querySelector('#serviceEmailTotal'),
    serviceWhatsappTotal: document.querySelector('#serviceWhatsappTotal'),
    serviceExportEstimate: document.querySelector('#serviceExportEstimate'),
    availabilityButton: document.querySelector('#availabilityButton'),
    availabilityPanel: document.querySelector('#availabilityPanel'),
    availabilityState: document.querySelector('#availabilityState'),
    availabilityMessage: document.querySelector('#availabilityMessage'),
    reusePanel: document.querySelector('#reusePanel'),
    serviceReusePanel: document.querySelector('#serviceReusePanel'),
    serviceAllowReuse: document.querySelector('#serviceAllowReuse'),
    serviceReuseHelp: document.querySelector('#serviceReuseHelp'),
    generateButton: document.querySelector('#generateButton'),
    expectedResult: document.querySelector('#expectedResult'),
    successPanel: document.querySelector('#successPanel'),
    successMessage: document.querySelector('#successMessage'),
    successDetails: document.querySelector('#successDetails'),
    toast: document.querySelector('#toast'),
    summaryPeriodo: document.querySelector('#summaryPeriodo'),
    summaryCanal: document.querySelector('#summaryCanal'),
    summaryDistrito: document.querySelector('#summaryDistrito'),
    summaryCantidad: document.querySelector('#summaryCantidad'),
    summaryServiceCodeRow: document.querySelector('#summaryServiceCodeRow'),
    summaryServiceCode: document.querySelector('#summaryServiceCode'),
    metricTotal: document.querySelector('#metricTotal'),
    metricUsed: document.querySelector('#metricUsed'),
    metricAvailable: document.querySelector('#metricAvailable'),
    metricRequested: document.querySelector('#metricRequested'),
    metricTotalLabel: document.querySelector('#metricTotalLabel'),
    metricUsedLabel: document.querySelector('#metricUsedLabel'),
    metricAvailableLabel: document.querySelector('#metricAvailableLabel'),
    metricRequestedLabel: document.querySelector('#metricRequestedLabel')
  };

  if (!els.form || !els.serviceFields) return;

  let serviceAvailability = null;
  let serviceRequestId = null;
  let serviceBusy = false;
  let servicePlaceholderTimer = null;
  let servicePlaceholderIndex = 0;
  let secondDistrictActive = false;

  const DEFAULT_SERVICE_EMAIL_QUANTITY = 4000;
  const DEFAULT_SERVICE_WHATSAPP_QUANTITY = 2000;

  const SERVICE_CODE_EXAMPLES = [
    '0-40-340-4161-102026-2012',
    '2-105-67-3829-112026-101',
    '0-34-209-3769-102026-1888'
  ];

  const COMPLETED_CODES_STORAGE_KEY = 'envios-servicios-completed-codes-v1';

  function syncServicePlaceholderVisibility() {
    if (!els.serviceCodePlaceholder || !els.serviceCode) return;
    const hasValue = Boolean(els.serviceCode.value.trim());
    els.serviceCodePlaceholder.classList.toggle('is-hidden-placeholder', hasValue);
  }

  function rotateServiceCodePlaceholder() {
    if (!els.serviceCodePlaceholder || !isServices()) return;
    if (els.serviceCode?.value.trim()) {
      syncServicePlaceholderVisibility();
      return;
    }

    els.serviceCodePlaceholder.classList.add('is-leaving');

    window.setTimeout(() => {
      servicePlaceholderIndex = (servicePlaceholderIndex + 1) % SERVICE_CODE_EXAMPLES.length;
      els.serviceCodePlaceholder.textContent = SERVICE_CODE_EXAMPLES[servicePlaceholderIndex];
      els.serviceCodePlaceholder.classList.remove('is-leaving');
      els.serviceCodePlaceholder.classList.add('is-entering');

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          els.serviceCodePlaceholder.classList.remove('is-entering');
        });
      });
    }, 220);
  }

  function startServicePlaceholderRotation() {
    if (servicePlaceholderTimer) return;
    servicePlaceholderTimer = window.setInterval(rotateServiceCodePlaceholder, 1000);
  }

  function stopServicePlaceholderRotation() {
    if (!servicePlaceholderTimer) return;
    window.clearInterval(servicePlaceholderTimer);
    servicePlaceholderTimer = null;
  }

  function readCompletedCodes() {
    try {
      const raw = window.localStorage.getItem(COMPLETED_CODES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function rememberCompletedCode(period, code) {
    if (!period || !code) return;

    const registry = readCompletedCodes();
    const key = String(period);
    const current = Array.isArray(registry[key]) ? registry[key] : [];

    if (!current.includes(code)) {
      current.push(code);
      registry[key] = current.slice(-250);
      try {
        window.localStorage.setItem(COMPLETED_CODES_STORAGE_KEY, JSON.stringify(registry));
      } catch (_) {}
    }
  }

  function isKnownCompletedCode(period, code) {
    if (!period || !code) return false;
    const registry = readCompletedCodes();
    const current = Array.isArray(registry[String(period)]) ? registry[String(period)] : [];
    return current.includes(code);
  }

  function findKnownCompletedPeriod(code) {
    if (!code) return null;
    const registry = readCompletedCodes();

    for (const [period, codes] of Object.entries(registry)) {
      if (Array.isArray(codes) && codes.includes(code)) return period;
    }

    return null;
  }

  function isCombinedService() {
    return getServiceType() === 'EMAIL_Y_WHATSAPP';
  }

  function setSecondDistrictActive(active, options = {}) {
    secondDistrictActive = Boolean(active);

    els.serviceDistrictCard2?.classList.toggle('is-active', secondDistrictActive);
    els.serviceDistrictCard2?.setAttribute('aria-hidden', secondDistrictActive ? 'false' : 'true');
    els.serviceAddDistrict2?.classList.toggle('is-hidden-control', secondDistrictActive);
    els.serviceAddDistrict2?.setAttribute('aria-expanded', secondDistrictActive ? 'true' : 'false');

    if (!secondDistrictActive && options.clear !== false) {
      els.serviceDistrict2.value = '';
      els.serviceQuantity2.value = '';
      els.serviceCustomize2.checked = false;
      els.serviceEmailQuantity2.value = '';
      els.serviceWhatsappQuantity2.value = '';
      syncCustomQuantityPanel(2);
    }

    updateSecondDistrictState();
    updateServiceSummary();
  }

  function clearSecondDistrict() {
    setSecondDistrictActive(false);
  }

  function readCombinedQuantity(index, channel) {
    const customize = index === 1 ? els.serviceCustomize1 : els.serviceCustomize2;
    const input = channel === 'EMAIL'
      ? (index === 1 ? els.serviceEmailQuantity1 : els.serviceEmailQuantity2)
      : (index === 1 ? els.serviceWhatsappQuantity1 : els.serviceWhatsappQuantity2);
    const fallback = channel === 'EMAIL'
      ? DEFAULT_SERVICE_EMAIL_QUANTITY
      : DEFAULT_SERVICE_WHATSAPP_QUANTITY;

    if (!customize?.checked) return fallback;

    const raw = String(input?.value ?? '').trim();
    if (!raw) return fallback;

    return Number(raw);
  }

  function syncCustomQuantityPanel(index) {
    const customize = index === 1 ? els.serviceCustomize1 : els.serviceCustomize2;
    const panel = index === 1 ? els.serviceCustomFields1 : els.serviceCustomFields2;
    const emailInput = index === 1 ? els.serviceEmailQuantity1 : els.serviceEmailQuantity2;
    const whatsappInput = index === 1 ? els.serviceWhatsappQuantity1 : els.serviceWhatsappQuantity2;
    const enabled = Boolean(customize?.checked);

    panel?.classList.toggle('is-active', enabled);
    panel?.setAttribute('aria-hidden', enabled ? 'false' : 'true');

    if (enabled) {
      if (!String(emailInput.value).trim()) emailInput.value = String(DEFAULT_SERVICE_EMAIL_QUANTITY);
      if (!String(whatsappInput.value).trim()) whatsappInput.value = String(DEFAULT_SERVICE_WHATSAPP_QUANTITY);
    }

    emailInput.disabled = serviceBusy || !enabled || (index === 2 && !secondDistrictActive);
    whatsappInput.disabled = serviceBusy || !enabled || (index === 2 && !secondDistrictActive);
  }

  function syncServiceTypeUi() {
    const combined = isCombinedService();

    [1, 2].forEach(index => {
      const single = index === 1 ? els.serviceSingleQuantity1 : els.serviceSingleQuantity2;
      const combinedPanel = index === 1 ? els.serviceCombinedQuantity1 : els.serviceCombinedQuantity2;

      single?.classList.toggle('is-hidden', combined);
      combinedPanel?.classList.toggle('is-hidden', !combined);

      if (combined) syncCustomQuantityPanel(index);
    });

    els.serviceSingleTotalSummary?.classList.toggle('is-hidden', combined);
    els.serviceCombinedTotalSummary?.classList.toggle('is-hidden', !combined);

    updateSecondDistrictState();
    updateServiceSummary();
  }

  function clearInvalidQuantities() {
    const invalid = [];
    const indexes = secondDistrictActive ? [1, 2] : [1];

    if (isCombinedService()) {
      indexes.forEach(index => {
        const email = readCombinedQuantity(index, 'EMAIL');
        const whatsapp = readCombinedQuantity(index, 'WHATSAPP');

        if (!Number.isInteger(email) || email <= 0) {
          const input = index === 1 ? els.serviceEmailQuantity1 : els.serviceEmailQuantity2;
          input.value = '';
          invalid.push('EMAIL de Distrito ' + index);
        }

        if (!Number.isInteger(whatsapp) || whatsapp <= 0) {
          const input = index === 1 ? els.serviceWhatsappQuantity1 : els.serviceWhatsappQuantity2;
          input.value = '';
          invalid.push('WHATSAPP de Distrito ' + index);
        }
      });
    } else {
      indexes.forEach(index => {
        const input = index === 1 ? els.serviceQuantity1 : els.serviceQuantity2;
        const value = Number(input.value);

        if (!Number.isInteger(value) || value <= 0) {
          input.value = '';
          invalid.push('Distrito ' + index);
        }
      });
    }

    if (invalid.length) updateServiceSummary();
    return invalid;
  }

  function clearServiceCode() {
    els.serviceCode.value = '';
    syncServicePlaceholderVisibility();
    updateServiceSummary();
  }

  function isServices() {
    return document.querySelector('input[name="canal"]:checked')?.value === 'SERVICIOS';
  }

  function getServiceType() {
    return document.querySelector('input[name="serviceType"]:checked')?.value || 'EMAIL';
  }

  function number(value) {
    return new Intl.NumberFormat('es-PE').format(Number(value || 0));
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function notify(message, options = {}) {
    const cleanMessage = String(message || '').replace(/^SERVICIOS:\s*/i, '').trim();
    const type = options.type || 'error';
    const title = options.title || 'Revisa la solicitud';
    const duration = Number(options.duration || 5200);

    if (typeof window.showSystemToast === 'function') {
      window.showSystemToast({
        type,
        title,
        message: cleanMessage,
        duration
      });
      return;
    }

    if (!els.toast) return;
    els.toast.textContent = cleanMessage;
    els.toast.classList.add('is-visible');
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, duration);
  }

  function setStep(step) {
    document.querySelectorAll('.step').forEach(node => {
      node.classList.toggle('is-active', Number(node.dataset.step) === Number(step));
    });
  }

  function serviceTypeLabel(value) {
    if (value === 'EMAIL_Y_WHATSAPP') return 'EMAIL Y WHATSAPP';
    return value;
  }

  function buildDistrictOptions() {
    const source = document.querySelector('#distrito');
    if (!source) return;

    const options = [...source.options].map(option => ({
      value: option.value,
      label: option.textContent
    }));

    els.serviceDistrict1.innerHTML = options
      .map(option => '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.label) + '</option>')
      .join('');

    els.serviceDistrict2.innerHTML = '<option value="">Seleccionar distrito</option>' + options
      .map(option => '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.label) + '</option>')
      .join('');
  }

  function districtLabel(select) {
    const option = select?.options?.[select.selectedIndex];
    return option ? option.textContent : '';
  }

  function physicalSources(district) {
    return PHYSICAL_SOURCES[district] || [district];
  }

  function districtRequest(index) {
    const district = index === 1 ? els.serviceDistrict1.value : els.serviceDistrict2.value;
    if (!district) return null;

    if (isCombinedService()) {
      const cantidadEmail = readCombinedQuantity(index, 'EMAIL');
      const cantidadWhatsapp = readCombinedQuantity(index, 'WHATSAPP');

      return {
        distrito: district,
        cantidad: Math.max(cantidadEmail, cantidadWhatsapp),
        cantidad_email: cantidadEmail,
        cantidad_whatsapp: cantidadWhatsapp
      };
    }

    const input = index === 1 ? els.serviceQuantity1 : els.serviceQuantity2;
    return {
      distrito: district,
      cantidad: Number(input.value)
    };
  }

  function districtRequests() {
    const requests = [];
    const first = districtRequest(1);
    if (first) requests.push(first);

    if (secondDistrictActive) {
      const second = districtRequest(2);
      if (second) requests.push(second);
    }

    return requests;
  }

  function serviceTotals() {
    const requests = districtRequests();

    if (isCombinedService()) {
      const email = requests.reduce((sum, item) => sum + Number(item.cantidad_email || 0), 0);
      const whatsapp = requests.reduce((sum, item) => sum + Number(item.cantidad_whatsapp || 0), 0);
      const pool = requests.reduce((sum, item) => sum + Number(item.cantidad || 0), 0);

      return {
        pool,
        email,
        whatsapp,
        exported: email + whatsapp
      };
    }

    const pool = requests.reduce((sum, item) => sum + (Number.isFinite(item.cantidad) ? item.cantidad : 0), 0);
    return {
      pool,
      email: getServiceType() === 'EMAIL' ? pool : 0,
      whatsapp: getServiceType() === 'WHATSAPP' ? pool : 0,
      exported: pool
    };
  }

  function totalRequested() {
    return serviceTotals().pool;
  }

  function validateServiceRequest() {
    const code = els.serviceCode.value.trim();

    if (!code) {
      throw new Error('Ingresa el código de servicio.');
    }

    if (!/^[A-Za-z0-9_-]+$/.test(code)) {
      throw new Error('El código de servicio solo puede usar letras, números, guion y guion bajo.');
    }

    const invalidQuantities = clearInvalidQuantities();
    if (invalidQuantities.length) {
      throw new Error(
        'Revisa estas cantidades: ' + invalidQuantities.join(', ') +
        '. Deben ser enteros mayores a 0.'
      );
    }

    const requests = districtRequests();

    if (requests.length < 1 || requests.length > 2) {
      throw new Error('Selecciona uno o dos distritos.');
    }

    if (secondDistrictActive && !els.serviceDistrict2.value) {
      throw new Error('Selecciona el Distrito 2 o quítalo de la solicitud.');
    }

    if (requests.length === 2) {
      const first = requests[0].distrito;
      const second = requests[1].distrito;

      if (first === second) {
        clearSecondDistrict();
        throw new Error('Los dos distritos no pueden ser iguales. Se limpió Distrito 2 para que selecciones otra opción.');
      }

      const firstSources = new Set(physicalSources(first));
      const overlap = physicalSources(second).filter(source => firstSources.has(source));

      if (overlap.length > 0) {
        clearSecondDistrict();
        throw new Error(
          'Los distritos seleccionados comparten fuentes físicas: ' +
          overlap.join(', ') +
          '. Se limpió Distrito 2 para que selecciones otra opción.'
        );
      }
    }

    return {
      codigoServicio: code,
      tipo: getServiceType(),
      distritos: requests
    };
  }

  function ensureServiceRequestId() {
    if (!serviceRequestId) {
      const suffix = (window.crypto && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
      serviceRequestId = 'SERV-' + suffix;
    }
    return serviceRequestId;
  }

  function updateSecondDistrictState() {
    const combined = isCombinedService();

    els.serviceDistrict2.disabled = serviceBusy || !secondDistrictActive;
    els.serviceQuantity2.disabled = serviceBusy || !secondDistrictActive || combined;
    els.serviceQuantity1.disabled = serviceBusy || combined;
    els.serviceCustomize1.disabled = serviceBusy || !combined;
    els.serviceCustomize2.disabled = serviceBusy || !combined || !secondDistrictActive;
    els.serviceAddDistrict2.disabled = serviceBusy;
    els.serviceRemoveDistrict2.disabled = serviceBusy;

    syncCustomQuantityPanel(1);
    syncCustomQuantityPanel(2);
  }

  function updateServiceSummary() {
    if (!isServices()) return;

    const districtNames = [districtLabel(els.serviceDistrict1)];
    if (secondDistrictActive && els.serviceDistrict2.value) {
      districtNames.push(districtLabel(els.serviceDistrict2));
    }

    const totals = serviceTotals();
    const type = getServiceType();

    els.summaryPeriodo.textContent = serviceAvailability?.periodo || 'Automático';
    els.summaryCanal.textContent = 'SERVICIOS · ' + serviceTypeLabel(type);
    els.summaryDistrito.textContent = districtNames.filter(Boolean).join(' + ') || '—';
    els.summaryServiceCode.textContent = els.serviceCode.value.trim() || '—';

    if (isCombinedService()) {
      els.summaryCantidad.textContent =
        'EMAIL ' + number(totals.email) +
        ' · WHATSAPP ' + number(totals.whatsapp);

      els.serviceEmailTotal.textContent = number(totals.email);
      els.serviceWhatsappTotal.textContent = number(totals.whatsapp);

      if (!serviceAvailability) {
        els.serviceExportEstimate.textContent =
          number(totals.exported) +
          ' filas estimadas · pool único de ' +
          number(totals.pool) +
          ' leads.';
      }
    } else {
      els.summaryCantidad.textContent = totals.pool > 0 ? number(totals.pool) : '—';
      els.serviceTotal.textContent = number(totals.pool);

      if (!serviceAvailability) {
        els.serviceExportEstimate.textContent =
          number(totals.pool) +
          ' filas estimadas para ' +
          serviceTypeLabel(type) +
          '.';
      }
    }
  }

  function restoreMetricLabels() {
    if (els.metricTotalLabel) els.metricTotalLabel.textContent = 'Total elegibles';
    if (els.metricUsedLabel) els.metricUsedLabel.textContent = 'Usados';
    if (els.metricAvailableLabel) els.metricAvailableLabel.textContent = 'Disponibles';
    if (els.metricRequestedLabel) els.metricRequestedLabel.textContent = 'Solicitados';
  }

  function setServiceMetricLabels() {
    if (els.metricTotalLabel) els.metricTotalLabel.textContent = 'Total elegibles';
    if (els.metricUsedLabel) els.metricUsedLabel.textContent = 'Nuevos disponibles';
    if (els.metricAvailableLabel) els.metricAvailableLabel.textContent = 'Reutilizables';
    if (els.metricRequestedLabel) els.metricRequestedLabel.textContent = 'Solicitados';
  }

  function setServiceControlsLocked(locked) {
    serviceBusy = locked;

    [
      els.serviceCode,
      els.serviceDistrict1,
      els.serviceDistrict2,
      els.serviceQuantity1,
      els.serviceQuantity2,
      els.serviceCustomize1,
      els.serviceCustomize2,
      els.serviceEmailQuantity1,
      els.serviceWhatsappQuantity1,
      els.serviceEmailQuantity2,
      els.serviceWhatsappQuantity2,
      els.serviceAddDistrict2,
      els.serviceRemoveDistrict2,
      ...document.querySelectorAll('input[name="serviceType"]'),
      ...document.querySelectorAll('input[name="canal"]')
    ].forEach(control => {
      if (control) control.disabled = locked;
    });

    els.periodo.disabled = true;
    updateSecondDistrictState();
    els.availabilityButton.disabled = locked;
  }

  function clearServiceAvailability() {
    serviceAvailability = null;
    serviceRequestId = null;
    els.serviceAllowReuse.checked = false;
    els.serviceReusePanel.classList.add('is-hidden');
    els.reusePanel.classList.add('is-hidden');
    els.availabilityPanel.classList.add('is-hidden');
    els.expectedResult.textContent = '—';
    els.generateButton.disabled = true;
  }

  function syncMode() {
    const active = isServices();

    els.standardFields.classList.toggle('is-hidden', active);
    els.serviceFields.classList.toggle('is-hidden', !active);
    els.summaryServiceCodeRow.classList.toggle('is-hidden', !active);

    if (active) {
      els.periodo.disabled = true;
      clearServiceAvailability();
      syncServiceTypeUi();
      updateSecondDistrictState();
      updateServiceSummary();
      syncServicePlaceholderVisibility();
      startServicePlaceholderRotation();
      setStep(1);
    } else {
      els.periodo.disabled = false;
      els.serviceReusePanel.classList.add('is-hidden');
      stopServicePlaceholderRotation();
      restoreMetricLabels();
    }
  }

  async function parseResponse(response, context) {
    const text = await response.text();
    let data = {};

    try {
      data = text ? JSON.parse(text) : {};
    } catch (_) {
      const error = new Error(context + ': el servidor devolvió una respuesta no JSON.');
      error.status = response.status;
      error.payload = {};
      throw error;
    }

    if (!response.ok || data?.ok === false) {
      let detail =
        data?.message ??
        data?.error ??
        data?.detail ??
        (response.status + ' ' + response.statusText);

      if (detail && typeof detail === 'object') {
        detail =
          detail.message ??
          detail.detail ??
          detail.error ??
          detail.status ??
          JSON.stringify(detail);
      }

      const error = new Error(String(detail || 'No se pudo procesar la solicitud.'));
      error.status = response.status;
      error.payload = data;
      throw error;
    }

    return data;
  }

  async function callServices(payload) {
    if (CONFIG.authEnabled && window.TOGA_CUTS_GATE?.allowed !== true) {
      throw new Error('Cortes bloqueados. Primero debes habilitar el mes desde Listas Negras.');
    }
    if (!CONFIG.servicesGateway) {
      throw new Error('SERVICIOS está disponible desde el dominio productivo.');
    }

    const response = await fetch(CONFIG.servicesGateway, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    return parseResponse(response, 'SERVICIOS');
  }

  function districtResultRows(result) {
    const combined = (result.tipo || getServiceType()) === 'EMAIL_Y_WHATSAPP';

    return (result.distritos || []).map(item => {
      const requested = combined
        ? 'E ' + number(item.solicitado_email || 0) + ' · W ' + number(item.solicitado_whatsapp || 0)
        : number(item.solicitado);

      return '<div class="service-result-row">' +
        '<strong>' + escapeHtml(item.distrito_nombre || item.distrito) + '</strong>' +
        '<span class="service-result-stat"><span>' + (combined ? 'EMAIL / WA' : 'Solicitado') + '</span><b>' + requested + '</b></span>' +
        '<span class="service-result-stat"><span>Nuevos</span><b>' + number(item.nuevo_disponible) + '</b></span>' +
        '<span class="service-result-stat"><span>Reutilizables</span><b>' + number(item.reutilizable) + '</b></span>' +
      '</div>';
    }).join('');
  }

  function updateServiceGenerateState() {
    if (!isServices() || !serviceAvailability) {
      els.generateButton.disabled = true;
      return;
    }

    const canComplete = Boolean(serviceAvailability.puede_completar);
    const requiresReuse = Boolean(serviceAvailability.requiere_reutilizacion);
    const reuseAccepted = !requiresReuse || els.serviceAllowReuse.checked;

    els.generateButton.disabled = serviceBusy || !canComplete || !reuseAccepted;

    if (!canComplete) {
      els.expectedResult.textContent = 'No hay data suficiente para completar la solicitud.';
      return;
    }

    if (requiresReuse && !els.serviceAllowReuse.checked) {
      els.expectedResult.textContent = 'Confirma la reutilización para poder generar.';
      return;
    }

    const total = Number(serviceAvailability.total_pool_leads || serviceAvailability.total_por_tipo || totalRequested());
    const exported = Number(serviceAvailability.total_filas_exportadas_estimadas || total);

    if (getServiceType() === 'EMAIL_Y_WHATSAPP') {
      const channelTotals = serviceAvailability.totales_por_canal || serviceTotals();

      els.expectedResult.textContent =
        'EMAIL ' + number(channelTotals.EMAIL ?? channelTotals.email) +
        ' · WHATSAPP ' + number(channelTotals.WHATSAPP ?? channelTotals.whatsapp) +
        ' · pool ' + number(total) +
        ' leads · ' + number(exported) +
        ' filas exportadas';
    } else {
      els.expectedResult.textContent = number(total) + ' registros listos para generar';
    }
  }

  function renderServiceAvailability(result) {
    serviceAvailability = result;
    setServiceMetricLabels();

    const districts = Array.isArray(result.distritos) ? result.distritos : [];
    const totalEligible = districts.reduce((sum, item) => sum + Number(item.total_elegibles || 0), 0);
    const newAvailable = districts.reduce((sum, item) => sum + Number(item.nuevo_disponible || 0), 0);
    const reusable = districts.reduce((sum, item) => sum + Number(item.reutilizable || 0), 0);
    const requested = Number(result.total_por_tipo || totalRequested());

    els.metricTotal.textContent = number(totalEligible);
    els.metricUsed.textContent = number(newAvailable);
    els.metricAvailable.textContent = number(reusable);
    els.metricRequested.textContent = number(requested);

    els.availabilityPanel.classList.remove('is-hidden');
    els.successPanel.classList.add('is-hidden');
    els.reusePanel.classList.add('is-hidden');

    const canComplete = Boolean(result.puede_completar);
    const requiresReuse = Boolean(result.requiere_reutilizacion);

    if (!canComplete) {
      els.availabilityState.textContent = 'Data insuficiente';
      els.availabilityState.classList.add('is-warning');
      els.availabilityMessage.classList.add('is-warning');
      els.availabilityMessage.innerHTML =
        '<strong>No se puede completar la solicitud.</strong>' +
        '<div class="service-result-list">' + districtResultRows(result) + '</div>';
      els.serviceReusePanel.classList.add('is-hidden');
      setStep(2);
    } else if (requiresReuse) {
      els.availabilityState.textContent = 'Requiere reutilización';
      els.availabilityState.classList.add('is-warning');
      els.availabilityMessage.classList.add('is-warning');
      els.availabilityMessage.innerHTML =
        '<strong>Hay data suficiente combinando registros nuevos y reutilizables.</strong>' +
        '<div class="service-result-list">' + districtResultRows(result) + '</div>';
      els.serviceReuseHelp.textContent = 'La solicitud requiere reutilización. Al continuar, se usarán primero todos los registros nuevos disponibles y solo luego los reutilizables necesarios.';
      els.serviceReusePanel.classList.remove('is-hidden');
      setStep(3);
    } else {
      els.availabilityState.textContent = 'Data suficiente';
      els.availabilityState.classList.remove('is-warning');
      els.availabilityMessage.classList.remove('is-warning');
      els.availabilityMessage.innerHTML =
        '<strong>Todo listo.</strong> La solicitud puede completarse únicamente con data nueva.' +
        '<div class="service-result-list">' + districtResultRows(result) + '</div>';
      els.serviceReusePanel.classList.add('is-hidden');
      setStep(2);
    }

    if ((result.tipo || getServiceType()) === 'EMAIL_Y_WHATSAPP') {
      const channelTotals = result.totales_por_canal || {};
      const pool = Number(result.total_pool_leads || result.total_por_tipo || requested);

      els.serviceExportEstimate.textContent =
        'EMAIL ' + number(channelTotals.EMAIL || 0) +
        ' · WHATSAPP ' + number(channelTotals.WHATSAPP || 0) +
        ' · pool único de ' + number(pool) +
        ' leads.';
    } else {
      els.serviceExportEstimate.textContent =
        number(result.total_filas_exportadas_estimadas || requested) +
        ' filas estimadas para ' +
        (Array.isArray(result.tipos_generados) ? result.tipos_generados.join(' + ') : serviceTypeLabel(result.tipo || getServiceType())) +
        '.';
    }

    updateServiceSummary();
    updateServiceGenerateState();
    els.availabilityPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function assertServiceAvailabilityContract(request, result) {
    if (request?.tipo !== 'EMAIL_Y_WHATSAPP') return;

    const requestedDistricts = Array.isArray(request.distritos) ? request.distritos : [];
    const responseDistricts = Array.isArray(result?.distritos) ? result.distritos : [];

    const responseByDistrict = new Map(
      responseDistricts.map(item => [String(item.distrito || ''), item])
    );

    for (const expected of requestedDistricts) {
      const actual = responseByDistrict.get(String(expected.distrito || ''));

      if (!actual) {
        throw new Error(
          'CONTRATO_SERVICIOS: la disponibilidad no devolvió el distrito ' +
          String(expected.distrito || '') +
          '. No se habilitó la generación.'
        );
      }

      const expectedEmail = Number(expected.cantidad_email);
      const expectedWhatsapp = Number(expected.cantidad_whatsapp);
      const actualEmail = Number(actual.solicitado_email);
      const actualWhatsapp = Number(actual.solicitado_whatsapp);

      if (
        actualEmail !== expectedEmail ||
        actualWhatsapp !== expectedWhatsapp
      ) {
        throw new Error(
          'CONTRATO_SERVICIOS: la solicitud salió como EMAIL ' +
          number(expectedEmail) +
          ' / WHATSAPP ' +
          number(expectedWhatsapp) +
          ', pero SERVICIOS respondió EMAIL ' +
          number(actualEmail) +
          ' / WHATSAPP ' +
          number(actualWhatsapp) +
          '. La generación quedó bloqueada para evitar un corte incorrecto.'
        );
      }
    }

    const expectedEmailTotal = requestedDistricts.reduce(
      (sum, item) => sum + Number(item.cantidad_email || 0),
      0
    );

    const expectedWhatsappTotal = requestedDistricts.reduce(
      (sum, item) => sum + Number(item.cantidad_whatsapp || 0),
      0
    );

    const responseTotals = result?.totales_por_canal || {};
    const actualEmailTotal = Number(responseTotals.EMAIL);
    const actualWhatsappTotal = Number(responseTotals.WHATSAPP);

    if (
      actualEmailTotal !== expectedEmailTotal ||
      actualWhatsappTotal !== expectedWhatsappTotal
    ) {
      throw new Error(
        'CONTRATO_SERVICIOS: los totales devueltos no coinciden con la solicitud. ' +
        'Esperado EMAIL ' + number(expectedEmailTotal) +
        ' / WHATSAPP ' + number(expectedWhatsappTotal) +
        '; recibido EMAIL ' + number(actualEmailTotal) +
        ' / WHATSAPP ' + number(actualWhatsappTotal) +
        '. La generación quedó bloqueada.'
      );
    }
  }

  async function queryServiceAvailability() {
    let controlsLocked = false;

    try {
      const request = validateServiceRequest();

      serviceRequestId = null;
      setServiceControlsLocked(true);
      controlsLocked = true;

      const label = els.availabilityButton.querySelector('span:first-child');
      if (label) label.textContent = 'Consultando...';

      const result = await callServices({
        accion: 'consultar',
        codigoServicio: request.codigoServicio,
        tipo: request.tipo,
        distritos: request.distritos
      });

      assertServiceAvailabilityContract(
        request,
        result
      );

      // La consulta terminó. Los campos siguen bloqueados, pero Generar
      // ya puede habilitarse según disponibilidad/reutilización.
      serviceBusy = false;
      renderServiceAvailability(result);

      if (label) label.textContent = 'Consultar disponibilidad';
      els.availabilityButton.disabled = true;
    } catch (error) {
      if (controlsLocked) setServiceControlsLocked(false);

      const label = els.availabilityButton.querySelector('span:first-child');
      if (label) label.textContent = 'Consultar disponibilidad';

      let message = error?.message || 'No se pudo consultar SERVICIOS.';
      let title = 'No se pudo validar';

      const duplicateCode =
        error?.status === 409 &&
        /c[oó]digo de servicio/i.test(message) &&
        /ya existe en el periodo/i.test(message);

      if (/^CONTRATO_SERVICIOS:/i.test(message)) {
        title = 'Cantidades no coinciden';
        message = message.replace(/^CONTRATO_SERVICIOS:\s*/i, '');
      } else if (duplicateCode) {
        title = 'Código de servicio duplicado';
        clearServiceCode();
      } else if (/Error in workflow/i.test(message)) {
        message =
          'El flujo rechazó la solicitud antes de completar la validación. ' +
          'Revisa el código y los datos ingresados e inténtalo nuevamente.';
        title = 'Solicitud rechazada';
      } else if (error?.status === 409) {
        title = 'Solicitud no disponible';
      } else if (error?.status === 422) {
        title = 'Revisa los datos ingresados';
      }

      notify(message, {
        type: 'error',
        title,
        duration: duplicateCode ? 6200 : 5800
      });
    }
  }

  function renderServiceSuccess(result) {
    const districts = Array.isArray(result.distritos) ? result.distritos : [];
    const generated = districts.reduce((sum, item) => sum + Number(item.generado || 0), 0);
    const fresh = districts.reduce((sum, item) => sum + Number(item.nuevos || 0), 0);
    const reused = districts.reduce((sum, item) => sum + Number(item.reutilizados || 0), 0);
    const type = result.tipo || getServiceType();
    const exported = Number(result.total_filas_exportadas || generated);

    els.successMessage.textContent =
      'Servicio ' + (result.codigo_servicio || els.serviceCode.value.trim()) + ' generado y confirmado.';

    els.successDetails.innerHTML =
      '<div><span>Periodo</span><strong>' + escapeHtml(result.periodo || '—') + '</strong></div>' +
      '<div><span>Código</span><strong>' + escapeHtml(result.codigo_servicio || '—') + '</strong></div>' +
      '<div><span>Tipo</span><strong>' + escapeHtml(serviceTypeLabel(type)) + '</strong></div>' +
      '<div><span>Batch ID</span><strong>' + escapeHtml(result.batch_id || '—') + '</strong></div>' +
      '<div><span>Generados</span><strong>' + number(generated) + '</strong></div>' +
      '<div><span>Nuevos</span><strong>' + number(fresh) + '</strong></div>' +
      '<div><span>Reutilizados</span><strong>' + number(reused) + '</strong></div>' +
      '<div><span>Filas exportadas</span><strong>' + number(exported) + '</strong></div>';

    rememberCompletedCode(
      result.periodo || serviceAvailability?.periodo,
      result.codigo_servicio || els.serviceCode.value.trim()
    );

    els.successPanel.classList.remove('is-hidden');
    els.availabilityPanel.classList.add('is-hidden');
    els.serviceReusePanel.classList.add('is-hidden');
    setStep(4);

    serviceAvailability = null;
    serviceRequestId = null;
    els.serviceCode.value = '';
    syncServicePlaceholderVisibility();
    els.serviceQuantity1.value = '';
    els.serviceQuantity2.value = '';
    els.serviceCustomize1.checked = false;
    els.serviceCustomize2.checked = false;
    els.serviceEmailQuantity1.value = '';
    els.serviceWhatsappQuantity1.value = '';
    els.serviceEmailQuantity2.value = '';
    els.serviceWhatsappQuantity2.value = '';
    els.serviceAllowReuse.checked = false;

    setSecondDistrictActive(false);
    setServiceControlsLocked(false);
    syncServiceTypeUi();
    updateServiceSummary();

    els.successPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function generateService() {
    if (!serviceAvailability) return;

    let request = null;

    try {
      request = validateServiceRequest();

      const period = serviceAvailability?.periodo || null;

      if (isKnownCompletedCode(period, request.codigoServicio)) {
        const duplicateCode = request.codigoServicio;
        clearServiceCode();
        throw new Error(
          'El código de servicio ' +
          duplicateCode +
          ' ya existe en el periodo ' +
          period +
          '.'
        );
      }

      if (!serviceAvailability.puede_completar) {
        throw new Error('La solicitud no puede completarse con la data disponible.');
      }

      const requiresReuse = Boolean(serviceAvailability.requiere_reutilizacion);
      if (requiresReuse && !els.serviceAllowReuse.checked) {
        throw new Error('Confirma la reutilización antes de generar.');
      }

      serviceBusy = true;
      els.generateButton.disabled = true;
      els.generateButton.textContent = 'Generando...';

      const result = await callServices({
        accion: 'generar',
        codigoServicio: request.codigoServicio,
        tipo: request.tipo,
        requestId: ensureServiceRequestId(),
        reutilizar: requiresReuse && els.serviceAllowReuse.checked,
        distritos: request.distritos
      });

      if (String(result.estado || '').toUpperCase() !== 'COMPLETED') {
        throw new Error('El servicio no terminó en estado COMPLETED.');
      }

      renderServiceSuccess(result);
    } catch (error) {
      serviceBusy = false;

      let message = String(error?.message || 'No se pudo generar SERVICIOS.');
      const period = serviceAvailability?.periodo || null;
      const code = request?.codigoServicio || els.serviceCode.value.trim();

      const duplicateExplicit =
        /c[oó]digo de servicio/i.test(message) &&
        /ya existe en el periodo/i.test(message);

      if (duplicateExplicit) {
        clearServiceCode();
      } else if (
        code &&
        period &&
        isKnownCompletedCode(period, code)
      ) {
        clearServiceCode();
        message =
          'El código de servicio ' +
          code +
          ' ya existe en el periodo ' +
          period +
          '.';
      }

      notify(message, {
        type: 'error',
        title: /ya existe en el periodo/i.test(message)
          ? 'Código de servicio duplicado'
          : 'No se pudo generar',
        duration: 5800
      });
      updateServiceGenerateState();
    } finally {
      els.generateButton.textContent = 'Generar corte';
    }
  }

  function resetServiceUi() {
    serviceAvailability = null;
    serviceRequestId = null;
    serviceBusy = false;

    els.serviceCode.value = '';
    syncServicePlaceholderVisibility();

    els.serviceQuantity1.value = '';
    els.serviceQuantity2.value = '';
    els.serviceCustomize1.checked = false;
    els.serviceCustomize2.checked = false;
    els.serviceEmailQuantity1.value = '';
    els.serviceWhatsappQuantity1.value = '';
    els.serviceEmailQuantity2.value = '';
    els.serviceWhatsappQuantity2.value = '';

    els.serviceAllowReuse.checked = false;
    els.serviceExportEstimate.textContent = 'La estimación final se mostrará al consultar disponibilidad.';
    els.serviceReusePanel.classList.add('is-hidden');

    setSecondDistrictActive(false);
    syncCustomQuantityPanel(1);
    syncCustomQuantityPanel(2);
    restoreMetricLabels();
    syncMode();
  }

  function bind() {
    els.serviceCode?.addEventListener('input', syncServicePlaceholderVisibility);
    els.serviceCode?.addEventListener('focus', syncServicePlaceholderVisibility);
    els.serviceCode?.addEventListener('blur', syncServicePlaceholderVisibility);

    document.querySelectorAll('input[name="canal"]').forEach(input => {
      input.addEventListener('change', syncMode);
    });

    document.querySelectorAll('input[name="serviceType"]').forEach(input => {
      input.addEventListener('change', () => {
        clearServiceAvailability();
        syncServiceTypeUi();
      });
    });

    [
      els.serviceCode,
      els.serviceDistrict1,
      els.serviceDistrict2,
      els.serviceQuantity1,
      els.serviceQuantity2,
      els.serviceEmailQuantity1,
      els.serviceWhatsappQuantity1,
      els.serviceEmailQuantity2,
      els.serviceWhatsappQuantity2
    ].forEach(input => {
      input?.addEventListener('input', updateServiceSummary);
      input?.addEventListener('change', updateServiceSummary);
    });

    els.serviceCustomize1?.addEventListener('change', () => {
      syncCustomQuantityPanel(1);
      updateServiceSummary();
    });

    els.serviceCustomize2?.addEventListener('change', () => {
      syncCustomQuantityPanel(2);
      updateServiceSummary();
    });

    els.serviceAddDistrict2?.addEventListener('click', () => {
      if (serviceBusy) return;
      setSecondDistrictActive(true, { clear: false });

      window.setTimeout(() => {
        els.serviceDistrict2?.focus();
      }, 180);
    });

    els.serviceRemoveDistrict2?.addEventListener('click', () => {
      if (serviceBusy) return;
      clearSecondDistrict();
    });

    els.serviceAllowReuse.addEventListener('change', updateServiceGenerateState);

    els.form.addEventListener('submit', event => {
      if (!isServices()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void queryServiceAvailability();
    }, true);

    els.generateButton.addEventListener('click', event => {
      if (!isServices()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void generateService();
    }, true);

    els.form.addEventListener('reset', () => {
      window.setTimeout(resetServiceUi, 0);
    });
  }

  buildDistrictOptions();
  setSecondDistrictActive(false, { clear: false });
  bind();
  syncServiceTypeUi();
  syncMode();
})();
