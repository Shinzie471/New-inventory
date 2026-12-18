'use strict';

const Suite = {
  store: { inventory: [], invoices: [], investments: [] },
  view: 'dashboard',

  KEYS: { data: 'suite-data-v1' },

  boot() {
    this.load();
    Inventory.init();
    Invoices.init();
    Investments.init();
    this.bindShell();
    this.switchView('dashboard');
  },

  load() {
    try {
      const raw = localStorage.getItem(this.KEYS.data);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.store.inventory = parsed.inventory || [];
        this.store.invoices = parsed.invoices || [];
        this.store.investments = parsed.investments || [];
      }
    } catch (e) { console.error('load failed', e); }
  },

  save() {
    try {
      localStorage.setItem(this.KEYS.data, JSON.stringify(this.store));
      const el = document.getElementById('footSaved');
      if (el) {
        el.textContent = 'Saved ✓ ' + new Date().toLocaleTimeString();
        clearTimeout(this._saveT);
        this._saveT = setTimeout(() => { el.textContent = 'All data saved locally'; }, 2500);
      }
    } catch (e) { console.error('save failed', e); }
  },

  bindShell() {
    document.querySelectorAll('.nav-btn').forEach(btn =>
      btn.addEventListener('click', () => this.switchView(btn.dataset.view)));
    document.getElementById('modalClose').addEventListener('click', () => this.closeModal());
    document.getElementById('modalBackdrop').addEventListener('click', e => {
      if (e.target === e.currentTarget) this.closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.closeModal();
    });
  },

  switchView(name) {
    this.view = name;
    document.querySelectorAll('.nav-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.view === name));
    ['dashboard', 'inventory', 'invoices', 'investments'].forEach(v =>
      document.getElementById('view-' + v).classList.toggle('hidden', v !== name));
    ({ dashboard: Dashboard, inventory: Inventory, invoices: Invoices, investments: Investments })[name].render();
  },

  // ---- helpers ----
  money(n) {
    return (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },

  today() { return new Date().toISOString().slice(0, 10); },
  fmtDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d) ? iso : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  },

  toast(msg, isErr) {
    const box = document.getElementById('toasts');
    const t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  },

  openModal(title, bodyHTML, wide) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHTML;
    document.querySelector('.modal').classList.toggle('wide', !!wide);
    document.getElementById('modalBackdrop').classList.remove('hidden');
    const first = document.getElementById('modalBody').querySelector('input, select, textarea');
    if (first) first.focus();
  },

  closeModal() {
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.getElementById('modalBody').innerHTML = '';
  },

  confirm(msg, onYes) {
    this.openModal('Confirm', `
      <p style="margin-bottom:18px">${this.esc(msg)}</p>
      <div class="modal-foot">
        <button class="btn ghost" id="cNo">Cancel</button>
        <button class="btn primary" id="cYes">Yes</button>
      </div>`);
    document.getElementById('cNo').onclick = () => this.closeModal();
    document.getElementById('cYes').onclick = () => { this.closeModal(); onYes(); };
  },

  downloadFile(name, content, type) {
    const blob = new Blob([content], { type: type || 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

const Inventory = {
  init() {},

  render() {
    const el = document.getElementById('view-inventory');
    const items = Suite.store.inventory;
    const totalValue = items.reduce((s, i) => s + i.qty * i.cost, 0);
    const lowCount = items.filter(i => i.qty <= i.reorder).length;

    el.innerHTML = `
      <div class="view-head">
        <div>
          <h2>Inventory</h2>
          <div class="sub">${items.length} Items · ${lowCount} low stock · stock value ${Suite.money(totalValue)}</div>
        </div>
        <div class="head-actions">
          <button class="btn ghost" id="invExport">Export CSV</button>
          <button class="btn primary" id="invAdd">+ Add Item</button>
        </div>
      </div>
      <div class="cards">
        <div class="card"><div class="k">Total Items</div><div class="v">${items.length}</div></div>
        <div class="card"><div class="k">Stock Value</div><div class="v">${Suite.money(totalValue)}</div></div>
        <div class="card"><div class="k">Low / Out of Stock</div><div class="v ${lowCount ? 'bad' : 'good'}">${lowCount}</div></div>
        <div class="card"><div class="k">Units on Hand</div><div class="v">${items.reduce((s, i) => s + i.qty, 0)}</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Items</th><th>Name</th><th>Category</th>
            <th class="num">Qty</th><th class="num">Cost</th><th class="num">Price</th><th class="num">Value</th>
            <th>Status</th><th></th>
          </tr></thead>
          <tbody>
            ${items.length === 0 ? '<tr><td colspan="9" class="empty">No items yet — click “+ Add Item”</td></tr>' :
              items.map(i => {
                const status = i.qty === 0 ? ['Out', 'red'] : i.qty <= i.reorder ? ['Low', 'amber'] : ['In stock', 'green'];
                return `<tr>
                  <td><strong>${Suite.esc(i.items)}</strong></td>
                  <td>${Suite.esc(i.name)}</td>
                  <td>${Suite.esc(i.category || '—')}</td>
                  <td class="num">${i.qty}</td>
                  <td class="num">${Suite.money(i.cost)}</td>
                  <td class="num">${Suite.money(i.price)}</td>
                  <td class="num">${Suite.money(i.qty * i.cost)}</td>
                  <td><span class="badge ${status[1]}">${status[0]}</span></td>
                  <td><div class="row-actions">
                    <button class="btn small ghost" data-act="adj" data-id="${i.id}">Adjust</button>
                    <button class="btn small ghost" data-act="edit" data-id="${i.id}">Edit</button>
                    <button class="btn small danger" data-act="del" data-id="${i.id}">✕</button>
                  </div></td>
                </tr>`;
              }).join('')}
          </tbody>
        </table>
      </div>`;

    document.getElementById('invAdd').onclick = () => this.openForm();
    document.getElementById('invExport').onclick = () => this.exportCSV();
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const item = items.find(i => i.id === b.dataset.id);
      if (!item) return;
      if (b.dataset.act === 'edit') this.openForm(item);
      if (b.dataset.act === 'del') Suite.confirm(`Delete “${item.name}” from inventory?`, () => {
        Suite.store.inventory = Suite.store.inventory.filter(i => i.id !== item.id);
        Suite.save(); this.render();
      });
      if (b.dataset.act === 'adj') this.openAdjust(item);
    }));
  },

  openForm(item) {
    const it = item || { sku: '', name: '', category: '', qty: 0, cost: 0, price: 0, reorder: 5 };
    Suite.openModal(item ? 'Edit Item' : 'Add Item', `
      <div class="form-grid">
        <div class="field"><label>SKU *</label><input id="fSku" value="${Suite.esc(it.sku)}" placeholder="e.g. WD-1001"></div>
        <div class="field"><label>Name *</label><input id="fName" value="${Suite.esc(it.name)}" placeholder="Product name"></div>
        <div class="field"><label>Category</label><input id="fCat" value="${Suite.esc(it.category)}" placeholder="e.g. Widgets"></div>
        <div class="field"><label>Reorder level</label><input id="fReorder" type="number" min="0" value="${it.reorder}"></div>
        <div class="field"><label>Quantity on hand</label><input id="fQty" type="number" min="0" value="${it.qty}"></div>
        <div class="field"><label>Unit cost ($)</label><input id="fCost" type="number" min="0" step="0.01" value="${it.cost}"></div>
        <div class="field"><label>Sale price ($)</label><input id="fPrice" type="number" min="0" step="0.01" value="${it.price}"></div>
      </div>
      <div class="modal-foot">
        <button class="btn ghost" id="fCancel">Cancel</button>
        <button class="btn primary" id="fSave">${item ? 'Save Changes' : 'Add Item'}</button>
      </div>`);
    document.getElementById('fCancel').onclick = () => Suite.closeModal();
    document.getElementById('fSave').onclick = () => {
      const sku = document.getElementById('fSku').value.trim();
      const name = document.getElementById('fName').value.trim();
      if (!sku || !name) { Suite.toast('SKU and name are required', true); return; }
      const dup = Suite.store.inventory.find(i => i.sku.toLowerCase() === sku.toLowerCase() && i.id !== (item && item.id));
      if (dup) { Suite.toast('That SKU already exists', true); return; }
      const num = id => Math.max(0, parseFloat(document.getElementById(id).value) || 0);
      const rec = {
        id: item ? item.id : Suite.uid(),
        sku, name,
        category: document.getElementById('fCat').value.trim(),
        qty: num('fQty'), cost: num('fCost'), price: num('fPrice'),
        reorder: num('fReorder'),
      };
      if (item) Object.assign(item, rec); else Suite.store.inventory.push(rec);
      Suite.save(); Suite.closeModal(); this.render();
      Suite.toast(item ? 'Item updated' : 'Item added');
    };
  },

  openAdjust(item) {
    Suite.openModal('Adjust Stock — ' + item.name, `
      <div class="field"><label>Movement</label>
        <select id="aDir">
          <option value="in">Stock in (+)</option>
          <option value="out">Stock out (−)</option>
        </select></div>
      <div class="field"><label>Quantity</label><input id="aQty" type="number" min="1" value="1"></div>
      <div class="field"><label>Note (optional)</label><input id="aNote" placeholder="e.g. PO #123 received"></div>
      <div class="modal-foot">
        <button class="btn ghost" id="aCancel">Cancel</button>
        <button class="btn primary" id="aSave">Apply</button>
      </div>`);
    document.getElementById('aCancel').onclick = () => Suite.closeModal();
    document.getElementById('aSave').onclick = () => {
      const q = parseInt(document.getElementById('aQty').value, 10) || 0;
      if (q <= 0) { Suite.toast('Enter a quantity', true); return; }
      const dir = document.getElementById('aDir').value;
      item.qty = Math.max(0, item.qty + (dir === 'in' ? q : -q));
      Suite.save(); Suite.closeModal(); this.render();
      Suite.toast(`Stock ${dir === 'in' ? 'added' : 'removed'}: ${item.sku} → ${item.qty}`);
    };
  },

  exportCSV() {
    const rows = [['Item', 'Name', 'Category', 'Qty', 'Cost', 'Price', 'Reorder', 'StockValue']];
    Suite.store.inventory.forEach(i =>
      rows.push([i.sku, i.name, i.category, i.qty, i.cost, i.price, i.reorder, (i.qty * i.cost).toFixed(2)]));
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    Suite.downloadFile('inventory.csv', csv, 'text/csv');
    Suite.toast('Inventory exported');
  },
};
