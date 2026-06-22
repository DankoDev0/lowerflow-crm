const app = document.querySelector('#app');
const tokenKey = 'lowerflow_token';

const statusLabels = {
  new: 'Новый',
  in_progress: 'В работе',
  qualified: 'Квалифицирован',
  won: 'Сделка',
  lost: 'Отказ',
};

const state = {
  token: localStorage.getItem(tokenKey),
  user: null,
  view: 'dashboard',
  leads: [],
  selectedLeadId: null,
  dashboard: null,
  logs: null,
  webhooks: [],
  filters: {
    search: '',
    status: 'all',
    sort: 'newest',
  },
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}

function formatMoney(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function formatDate(value) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function leadBadge(status) {
  return `<span class="badge ${status}">${statusLabels[status] || status}</span>`;
}

async function bootstrap() {
  if (!state.token) {
    renderLanding();
    return;
  }

  try {
    const data = await api('/api/me');
    state.user = data.user;
    await loadCrmData();
    renderCrm();
  } catch {
    localStorage.removeItem(tokenKey);
    state.token = null;
    renderLanding();
  }
}

function renderLanding() {
  app.innerHTML = `
    <div class="layout">
      <header class="topbar">
        <div class="brand"><span class="brand-mark">L</span>LowerFlow CRM</div>
        <nav class="nav">
          <button data-action="show-login">Войти в CRM</button>
        </nav>
      </header>

      <main class="hero">
        <section>
          <h1>LowerFlow CRM</h1>
          <p>
            Система для сбора заявок с лендингов, обработки лидов, контроля статусов,
            комментариев менеджеров и webhook-уведомлений.
          </p>
          <div class="hero-points">
            <div class="hero-point">
              <strong>Заявки</strong>
              <span>Форма на лендинге сразу создает лид в CRM.</span>
            </div>
            <div class="hero-point">
              <strong>Воронка</strong>
              <span>Менеджер меняет статусы и видит историю действий.</span>
            </div>
            <div class="hero-point">
              <strong>Интеграции</strong>
              <span>Новые лиды можно отправлять во внешние webhook-сервисы.</span>
            </div>
          </div>
        </section>

        <section class="panel form-panel">
          <h2>Оставить заявку</h2>
          <p>Эта форма имитирует публичный лендинг малого бизнеса.</p>
          <form class="form-grid" data-form="public-lead">
            <label class="field">
              <span>Имя</span>
              <input name="name" required placeholder="Иван Петров" />
            </label>
            <label class="field">
              <span>Компания</span>
              <input name="company" placeholder="Название компании" />
            </label>
            <label class="field">
              <span>Email</span>
              <input name="email" type="email" required placeholder="mail@example.com" />
            </label>
            <label class="field">
              <span>Телефон</span>
              <input name="phone" required placeholder="+7 900 000-00-00" />
            </label>
            <label class="field">
              <span>Бюджет</span>
              <input name="budget" type="number" min="0" placeholder="100000" />
            </label>
            <label class="field">
              <span>Задача</span>
              <textarea name="message" placeholder="Коротко опишите задачу"></textarea>
            </label>
            <button class="primary-button" type="submit">Отправить заявку</button>
            <div class="notice">
              Для входа в CRM: demo@lowerflow.dev / demo1234
            </div>
          </form>
        </section>
      </main>
    </div>
  `;
}

function renderLogin() {
  app.innerHTML = `
    <main class="auth-page">
      <section class="panel auth-card">
        <div class="brand"><span class="brand-mark">L</span>LowerFlow CRM</div>
        <h1 class="section-title">Вход в CRM</h1>
        <p class="section-subtitle">Используйте демо-аккаунт или зарегистрируйте своего менеджера.</p>
        <form class="form-grid" data-form="login">
          <label class="field">
            <span>Email</span>
            <input name="email" type="email" required value="demo@lowerflow.dev" />
          </label>
          <label class="field">
            <span>Пароль</span>
            <input name="password" type="password" required value="demo1234" />
          </label>
          <button class="primary-button" type="submit">Войти</button>
          <button class="ghost-button" type="button" data-action="back-to-landing">Назад на лендинг</button>
        </form>
      </section>
    </main>
  `;
}

async function loadCrmData() {
  const [dashboard, leads, logs, webhookData] = await Promise.all([
    api('/api/dashboard'),
    api(`/api/leads?${new URLSearchParams(state.filters)}`),
    api('/api/logs'),
    api('/api/webhooks'),
  ]);

  state.dashboard = dashboard;
  state.leads = leads.leads;
  state.logs = logs;
  state.webhooks = webhookData.webhooks;
  state.selectedLeadId = state.selectedLeadId || state.leads[0]?.id || null;
}

function renderCrm() {
  app.innerHTML = `
    <div class="layout">
      <header class="topbar">
        <div class="brand"><span class="brand-mark">L</span>LowerFlow CRM</div>
        <nav class="nav">
          <button data-action="logout">Выйти</button>
        </nav>
      </header>

      <div class="app-shell">
        <aside class="sidebar">
          <div class="sidebar-user">
            <strong>${escapeHtml(state.user.name)}</strong>
            <span>${escapeHtml(state.user.email)}</span>
          </div>
          <nav class="side-nav">
            <button class="${state.view === 'dashboard' ? 'active' : ''}" data-view="dashboard">Dashboard</button>
            <button class="${state.view === 'leads' ? 'active' : ''}" data-view="leads">Лиды</button>
            <button class="${state.view === 'new-lead' ? 'active' : ''}" data-view="new-lead">Новая заявка</button>
            <button class="${state.view === 'integrations' ? 'active' : ''}" data-view="integrations">Интеграции</button>
            <button class="${state.view === 'logs' ? 'active' : ''}" data-view="logs">Логи</button>
          </nav>
        </aside>

        <main class="content">
          ${renderCurrentView()}
        </main>
      </div>
    </div>
  `;
}

function renderCurrentView() {
  if (state.view === 'leads') {
    return renderLeadsView();
  }

  if (state.view === 'new-lead') {
    return renderNewLeadView();
  }

  if (state.view === 'logs') {
    return renderLogsView();
  }

  if (state.view === 'integrations') {
    return renderIntegrationsView();
  }

  return renderDashboardView();
}

function renderDashboardView() {
  const dashboard = state.dashboard;

  return `
    <section class="toolbar">
      <div>
        <h1 class="section-title">Dashboard</h1>
        <p class="section-subtitle">Ключевые показатели по входящим заявкам.</p>
      </div>
      <button class="primary-button" data-view="new-lead">Добавить лид</button>
    </section>

    <section class="metrics">
      <div class="metric"><span>Всего лидов</span><strong>${dashboard.totalLeads}</strong></div>
      <div class="metric"><span>Новые</span><strong>${dashboard.newLeads}</strong></div>
      <div class="metric"><span>Сделки</span><strong>${dashboard.wonLeads}</strong></div>
      <div class="metric"><span>Потенциальный бюджет</span><strong>${formatMoney(dashboard.totalBudget)}</strong></div>
    </section>

    <section class="board">
      <div class="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Статус</th>
              <th>Количество</th>
            </tr>
          </thead>
          <tbody>
            ${dashboard.byStatus.map((item) => `
              <tr>
                <td>${leadBadge(item.status)}</td>
                <td>${item.count}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="panel log-list">
        <h2 class="section-title">Последние заявки</h2>
        ${dashboard.latestLeads.map((lead) => `
          <div class="log-item">
            <strong>${escapeHtml(lead.name)}</strong>
            <div class="muted">${escapeHtml(lead.company || lead.email)} · ${formatDate(lead.createdAt)}</div>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderLeadsView() {
  const selectedLead = state.leads.find((lead) => lead.id === state.selectedLeadId) || state.leads[0];

  return `
    <section class="toolbar">
      <div>
        <h1 class="section-title">Лиды</h1>
        <p class="section-subtitle">Поиск, фильтрация, статусы и карточка клиента.</p>
      </div>
      <form class="toolbar-actions" data-form="filters">
        <input name="search" value="${escapeHtml(state.filters.search)}" placeholder="Поиск" />
        <select name="status">
          <option value="all">Все статусы</option>
          ${Object.entries(statusLabels).map(([value, label]) => `
            <option value="${value}" ${state.filters.status === value ? 'selected' : ''}>${label}</option>
          `).join('')}
        </select>
        <select name="sort">
          <option value="newest" ${state.filters.sort === 'newest' ? 'selected' : ''}>Сначала новые</option>
          <option value="budget" ${state.filters.sort === 'budget' ? 'selected' : ''}>По бюджету</option>
        </select>
        <button class="primary-button" type="submit">Применить</button>
      </form>
    </section>

    <section class="board">
      <div class="panel table-wrap">
        <table>
          <thead>
            <tr>
              <th>Клиент</th>
              <th>Контакты</th>
              <th>Статус</th>
              <th>Бюджет</th>
              <th>Источник</th>
            </tr>
          </thead>
          <tbody>
            ${state.leads.map((lead) => `
              <tr>
                <td>
                  <button class="lead-name" data-action="select-lead" data-id="${lead.id}">
                    ${escapeHtml(lead.name || 'Без имени')}
                  </button>
                  <div class="muted">${escapeHtml(lead.company || 'Компания не указана')}</div>
                </td>
                <td>
                  <div>${escapeHtml(lead.phone)}</div>
                  <div class="muted">${escapeHtml(lead.email)}</div>
                </td>
                <td>${leadBadge(lead.status)}</td>
                <td>${formatMoney(lead.budget)}</td>
                <td>${escapeHtml(lead.source)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${state.leads.length ? '' : '<div class="empty">Лиды не найдены</div>'}
      </div>
      ${selectedLead ? renderLeadDetails(selectedLead) : '<aside class="panel detail-panel">Выберите лида</aside>'}
    </section>
  `;
}

function renderLeadDetails(lead) {
  return `
    <aside class="panel detail-panel">
      <div class="detail-header">
        <div>
          <h3>${escapeHtml(lead.name)}</h3>
          <div class="muted">${escapeHtml(lead.company || lead.email)}</div>
        </div>
        ${leadBadge(lead.status)}
      </div>

      <form class="form-grid" data-form="status" data-id="${lead.id}">
        <label class="field">
          <span>Статус</span>
          <select name="status">
            ${Object.entries(statusLabels).map(([value, label]) => `
              <option value="${value}" ${lead.status === value ? 'selected' : ''}>${label}</option>
            `).join('')}
          </select>
        </label>
        <button class="primary-button" type="submit">Обновить статус</button>
      </form>

      <div class="detail-list">
        <div class="detail-row"><span>Email</span><strong>${escapeHtml(lead.email)}</strong></div>
        <div class="detail-row"><span>Телефон</span><strong>${escapeHtml(lead.phone)}</strong></div>
        <div class="detail-row"><span>Бюджет</span><strong>${formatMoney(lead.budget)}</strong></div>
      </div>

      <p class="muted">${escapeHtml(lead.message || 'Комментарий клиента не указан.')}</p>

      <form class="form-grid" data-form="comment" data-id="${lead.id}">
        <label class="field">
          <span>Комментарий менеджера</span>
          <textarea name="text" placeholder="Что важно помнить по этому клиенту"></textarea>
        </label>
        <button class="primary-button" type="submit">Добавить комментарий</button>
      </form>

      <div class="timeline" data-lead-timeline="${lead.id}"></div>
    </aside>
  `;
}

function renderNewLeadView() {
  return `
    <section class="toolbar">
      <div>
        <h1 class="section-title">Новая заявка</h1>
        <p class="section-subtitle">Ручное создание лида менеджером.</p>
      </div>
    </section>
    <section class="panel form-panel">
      <form class="form-grid" data-form="manual-lead">
        <label class="field"><span>Имя</span><input name="name" required /></label>
        <label class="field"><span>Компания</span><input name="company" /></label>
        <label class="field"><span>Email</span><input name="email" type="email" required /></label>
        <label class="field"><span>Телефон</span><input name="phone" required /></label>
        <label class="field"><span>Бюджет</span><input name="budget" type="number" min="0" /></label>
        <label class="field"><span>Источник</span><input name="source" value="manual" /></label>
        <label class="field"><span>Описание</span><textarea name="message"></textarea></label>
        <button class="primary-button" type="submit">Создать лид</button>
      </form>
    </section>
  `;
}

function renderLogsView() {
  return `
    <section class="toolbar">
      <div>
        <h1 class="section-title">Логи</h1>
        <p class="section-subtitle">Входящие заявки и исходящие webhook-события.</p>
      </div>
    </section>
    <section class="logs">
      <div class="panel log-list">
        <h2 class="section-title">Входящие заявки</h2>
        ${state.logs.incomingLogs.map((log) => `
          <article class="log-item">
            <strong>${escapeHtml(log.source)}</strong>
            <div class="muted">${formatDate(log.createdAt)}</div>
            <pre>${escapeHtml(JSON.stringify(log.payload, null, 2))}</pre>
          </article>
        `).join('') || '<div class="empty">Пока нет входящих заявок</div>'}
      </div>
      <div class="panel log-list">
        <h2 class="section-title">Webhook</h2>
        ${state.logs.webhookLogs.map((log) => `
          <article class="log-item">
            <strong>${escapeHtml(log.status)}</strong>
            <div class="muted">${escapeHtml(log.url)} · ${formatDate(log.createdAt)}</div>
          </article>
        `).join('') || '<div class="empty">Активные webhook еще не отправлялись</div>'}
      </div>
    </section>
  `;
}

function renderIntegrationsView() {
  return `
    <section class="toolbar">
      <div>
        <h1 class="section-title">Интеграции</h1>
        <p class="section-subtitle">Webhook-адреса для отправки события lead.created.</p>
      </div>
    </section>

    <section class="integrations-grid">
      <div class="panel form-panel">
        <h2>Новый webhook</h2>
        <p>Активные endpoints получат JSON с событием и данными лида.</p>
        <form class="form-grid" data-form="webhook">
          <label class="field">
            <span>Название</span>
            <input name="name" required placeholder="CRM automation" />
          </label>
          <label class="field">
            <span>URL</span>
            <input name="url" required type="url" placeholder="https://example.com/webhooks/lowerflow" />
          </label>
          <label class="check-field">
            <input name="isActive" type="checkbox" value="true" />
            <span>Активировать сразу</span>
          </label>
          <button class="primary-button" type="submit">Добавить webhook</button>
        </form>
      </div>

      <div class="panel log-list">
        <h2 class="section-title">Endpoints</h2>
        ${state.webhooks.map((webhook) => `
          <article class="webhook-item">
            <div>
              <div class="webhook-title">
                <strong>${escapeHtml(webhook.name)}</strong>
                <span class="badge ${webhook.isActive ? 'won' : 'lost'}">${webhook.isActive ? 'Активен' : 'Выключен'}</span>
              </div>
              <div class="muted">${escapeHtml(webhook.url)}</div>
            </div>
            <div class="webhook-actions">
              <button class="ghost-button" data-action="toggle-webhook" data-id="${webhook.id}" data-active="${webhook.isActive ? 'false' : 'true'}">
                ${webhook.isActive ? 'Выключить' : 'Включить'}
              </button>
              <button class="danger-button" data-action="delete-webhook" data-id="${webhook.id}">Удалить</button>
            </div>
          </article>
        `).join('') || '<div class="empty">Webhook-и еще не добавлены</div>'}
      </div>
    </section>
  `;
}

async function refreshCrm() {
  await loadCrmData();
  renderCrm();
  await loadSelectedLeadTimeline();
}

async function loadSelectedLeadTimeline() {
  const target = document.querySelector('[data-lead-timeline]');
  if (!target) {
    return;
  }

  const leadId = target.dataset.leadTimeline;
  const data = await api(`/api/leads/${leadId}`);
  const items = [...data.comments, ...data.activities]
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt));

  target.innerHTML = items.map((item) => `
    <div class="timeline-item">
      <strong>${escapeHtml(item.text)}</strong>
      <span>${formatDate(item.createdAt)}</span>
    </div>
  `).join('');
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

document.addEventListener('click', async (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  const view = event.target.closest('[data-view]')?.dataset.view;

  if (action === 'show-login') {
    renderLogin();
  }

  if (action === 'back-to-landing') {
    renderLanding();
  }

  if (action === 'logout') {
    localStorage.removeItem(tokenKey);
    state.token = null;
    state.user = null;
    renderLanding();
  }

  if (action === 'select-lead') {
    state.selectedLeadId = event.target.dataset.id;
    renderCrm();
    await loadSelectedLeadTimeline();
  }

  if (action === 'toggle-webhook') {
    const button = event.target.closest('[data-action]');
    await api(`/api/webhooks/${button.dataset.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: button.dataset.active === 'true' }),
    });
    await refreshCrm();
  }

  if (action === 'delete-webhook') {
    const button = event.target.closest('[data-action]');

    if (!confirm('Удалить этот webhook?')) {
      return;
    }

    await api(`/api/webhooks/${button.dataset.id}`, { method: 'DELETE' });
    await refreshCrm();
  }

  if (view) {
    state.view = view;
    await refreshCrm();
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target;
  const name = form.dataset.form;

  if (!name) {
    return;
  }

  event.preventDefault();

  try {
    if (name === 'public-lead') {
      await api('/api/public/leads', {
        method: 'POST',
        body: JSON.stringify(formData(form)),
      });
      form.reset();
      alert('Заявка отправлена. Она уже появилась в CRM.');
    }

    if (name === 'login') {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(formData(form)),
      });

      state.token = data.token;
      state.user = data.user;
      localStorage.setItem(tokenKey, data.token);
      await refreshCrm();
    }

    if (name === 'filters') {
      state.filters = formData(form);
      await refreshCrm();
    }

    if (name === 'manual-lead') {
      await api('/api/leads', {
        method: 'POST',
        body: JSON.stringify(formData(form)),
      });
      state.view = 'leads';
      await refreshCrm();
    }

    if (name === 'status') {
      await api(`/api/leads/${form.dataset.id}`, {
        method: 'PATCH',
        body: JSON.stringify(formData(form)),
      });
      await refreshCrm();
    }

    if (name === 'comment') {
      await api(`/api/leads/${form.dataset.id}/comments`, {
        method: 'POST',
        body: JSON.stringify(formData(form)),
      });
      form.reset();
      await refreshCrm();
    }

    if (name === 'webhook') {
      const data = formData(form);

      await api('/api/webhooks', {
        method: 'POST',
        body: JSON.stringify({
          ...data,
          isActive: data.isActive === 'true',
        }),
      });
      form.reset();
      await refreshCrm();
    }
  } catch (error) {
    alert(error.message);
  }
});

bootstrap();
