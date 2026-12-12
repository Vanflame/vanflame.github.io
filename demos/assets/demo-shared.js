(function () {
  const openedAt = Date.now();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const revealItems = document.querySelectorAll('.hero-copy, .panel, .info-card, .section-head, .flow-step, .work-order, .timeline-step, .table-wrap, .hardware-node');
  if (!reduced && 'IntersectionObserver' in window) {
    revealItems.forEach((el, i) => {
      el.setAttribute('data-reveal', '');
      el.style.transitionDelay = `${Math.min(i % 6, 5) * 45}ms`;
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealItems.forEach((el) => io.observe(el));
  }

  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count || '0');
    const suffix = el.dataset.suffix || '';
    if (reduced) { el.textContent = end + suffix; return; }
    const start = performance.now();
    const duration = 1000;
    function tick(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });

  const money = (n) => '₱' + n.toLocaleString('en-PH', { maximumFractionDigits: 0 });
  const inr = (n) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

  const register = document.querySelector('[data-pos-register]');
  if (register) {
    const lines = register.querySelector('.ticket-lines');
    const totalEl = register.querySelector('[data-pos-total]');
    const status = register.querySelector('.sale-status');
    const saleNo = register.querySelector('[data-sale-no]');
    const search = register.querySelector('[data-pos-search]');
    const totals = new Map();
    let sale = 428;

    function render() {
      lines.innerHTML = '';
      let total = 0;
      if (!totals.size) lines.innerHTML = '<p class="ticket-empty">Scan or tap an item to begin</p>';
      totals.forEach((item, key) => {
        total += item.price * item.qty;
        const row = document.createElement('div');
        row.className = 'ticket-line';
        row.innerHTML = `<span>${item.qty}×</span><span>${key}</span><span>${money(item.price * item.qty)}</span>`;
        lines.appendChild(row);
      });
      totalEl.textContent = money(total);
    }
    register.querySelectorAll('.product-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        const name = btn.dataset.name;
        const item = totals.get(name) || { qty: 0, price: Number(btn.dataset.price) };
        item.qty += 1;
        totals.set(name, item);
        status.textContent = '';
        render();
      });
    });
    register.querySelector('[data-pos-charge]').addEventListener('click', () => {
      if (!totals.size) { status.textContent = 'No items on the ticket'; return; }
      totals.clear(); sale += 1; saleNo.textContent = String(sale).padStart(5, '0');
      status.textContent = 'Payment recorded. Receipt queued for print.';
      render();
    });
    register.querySelector('[data-pos-clear]').addEventListener('click', () => { totals.clear(); status.textContent = ''; render(); });
    if (search) search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      register.querySelectorAll('.product-key').forEach((btn) => btn.classList.toggle('hidden', q && !btn.dataset.name.toLowerCase().includes(q) && !btn.dataset.sku.toLowerCase().includes(q)));
    });
    render();
  }

  const orderDemo = document.querySelector('[data-pharma-order]');
  if (orderDemo) {
    const lines = orderDemo.querySelector('.slip-lines');
    const totalEl = orderDemo.querySelector('[data-order-total]');
    const taxEl = orderDemo.querySelector('[data-order-tax]');
    const status = orderDemo.querySelector('.order-status');
    const items = new Map();
    function render() {
      lines.innerHTML = '';
      let subtotal = 0;
      if (!items.size) lines.innerHTML = '<p class="slip-empty">Select molecules to build a purchase order</p>';
      items.forEach((item, name) => {
        subtotal += item.price * item.qty;
        const row = document.createElement('div');
        row.className = 'slip-line';
        row.innerHTML = `<span>${item.qty} × ${name}</span><span>${inr(item.price * item.qty)}</span>`;
        lines.appendChild(row);
      });
      const tax = subtotal * 0.12;
      taxEl.textContent = inr(tax);
      totalEl.textContent = inr(subtotal + tax);
    }
    orderDemo.querySelectorAll('.catalog-row').forEach((row) => {
      row.addEventListener('click', () => {
        const name = row.dataset.name;
        const item = items.get(name) || { qty: 0, price: Number(row.dataset.price) };
        item.qty += Number(row.dataset.pack || 1);
        items.set(name, item);
        status.textContent = '';
        render();
      });
    });
    orderDemo.querySelector('[data-order-submit]').addEventListener('click', () => {
      if (!items.size) { status.textContent = 'Purchase order is empty'; return; }
      items.clear(); render();
      status.textContent = 'PO-240118 queued for depot confirmation';
    });
    const search = orderDemo.querySelector('[data-catalog-search]');
    if (search) search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      orderDemo.querySelectorAll('.catalog-row').forEach((row) => row.classList.toggle('hidden', q && !row.textContent.toLowerCase().includes(q)));
    });
    render();
  }

  const catalogPage = document.querySelector('[data-catalog-page]');
  if (catalogPage) {
    const q = catalogPage.querySelector('[data-filter-q]');
    const type = catalogPage.querySelector('[data-filter-type]');
    const chain = catalogPage.querySelector('[data-filter-chain]');
    const rows = catalogPage.querySelectorAll('tbody tr');
    function apply() {
      const query = (q.value || '').toLowerCase();
      rows.forEach((row) => {
        const okQ = !query || row.textContent.toLowerCase().includes(query);
        const okT = !type.value || row.dataset.type === type.value;
        const okC = !chain.value || row.dataset.chain === chain.value;
        row.hidden = !(okQ && okT && okC);
      });
    }
    [q, type, chain].forEach((el) => el && el.addEventListener('input', apply));
  }

  document.querySelectorAll('[data-demo-contact]').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('button[type="submit"]');
      const note = form.querySelector('.form-note');
      const data = new FormData(form);
      const fields = {};
      ['name', 'email', 'company', 'interest', 'message'].forEach((key) => fields[key] = String(data.get(key) || ''));
      button.disabled = true;
      note.textContent = 'Sending message';
      try {
        const response = await fetch('https://www.vanflame.dev/api/contact', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ source: form.dataset.source, page: location.href, fields, _hp: '', _t: openedAt, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })
        });
        if (!response.ok) throw new Error('Message could not be sent');
        form.reset();
        note.textContent = 'Message sent. Expect a reply within 24 hours.';
      } catch (error) {
        note.textContent = 'Message could not be sent. Try again in a moment.';
      } finally {
        button.disabled = false;
      }
    });
  });
})();
