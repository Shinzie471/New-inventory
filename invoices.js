'use strict';

const Invoices = {
  TAX_RATE_DEFAULT: 8,

  init() {},

  nextNumber() {
    const year = new Date().getFullYear();
    const nums = Suite.store.invoices
      .map(i => i.number)
      .filter(n => n.startsWith('INV-' + year))
      .map(n => parseInt(n.split('-')[2], 10) || 0);
    return `INV-${year}-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, '0')}`;
  },

  calc(inv) {
    const subtotal = inv.items.reduce((s, it) => s + it.qty * it.rate, 0);
    const tax = subtotal * (inv.taxRate || 0) / 100;
    return { subtotal, tax, total: subtotal + tax };
  },

  status(inv) {
    if (inv.paid) return ['Paid', 'green'];
    const due = new Date(inv.due + 'T23:59:59');
    if (Date.now() > due) return ['Overdue', 'red'];
    return ['Open', 'blue'];
  },

  render() {
    const el = document.getElementById('view-invoices');
    const invs = [...Suite.store.invoices].sort((a, b) => b.number.localeCompare(a.number));
    const outstanding = invs.filter(i => !i.paid).reduce((s, i) => s + this.calc(i).total, 0);
    const paidTotal = invs.filter(i => i.paid).reduce((s, i) => s + this.calc(i).total, 0);

    el.innerHTML = `
      <div class="view-head">
        <div>
          <h2>Invoices</h2>
          <div class="sub">${invs.length} invoices · ${Suite.money(outstanding)} outstanding</div>
        </div>
        <div class="head-actions">
          <button class="btn primary" id="invNew">+ New Invoice</button>
        </div>
      </div>
      <div class="cards">
        <div class="card"><div class="k">Outstanding</div><div class="v ${outstanding ? 'bad' : ''}">${Suite.money(outstanding)}</div></div>
        <div class="card"><div class="k">Collected</div><div class="v good">${Suite.money(paidTotal)}</div></div>
        <div class="card"><div class="k">Invoices</div><div class="v">${invs.length}</div></div>
        <div class="card"><div class="k">Overdue</div><div class="v ${invs.some(i => !i.paid && Date.now() > new Date(i.due)) ? 'bad' : ''}">
          ${invs.filter(i => !i.paid && Date.now() > new Date(i.due)).length}</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th>Invoice</th><th>Client</th><th>Issued</th><th>Due</th>
            <th class="num">Total</th><th>Status</th><th></th>
          </tr></thead>
          <tbody>
            ${invs.length === 0 ? '<tr><td colspan="7" class="empty">No invoices yet — click “+ New Invoice”</td></tr>' :
              invs.map(i => {
                const [label, cls] = this.status(i);
                return `<tr>
                  <td><strong>${Suite.esc(i.number)}</strong></td>
                  <td>${Suite.esc(i.client)}</td>
                  <td>${Suite.fmtDate(i.issued)}</td>
                  <td>${Suite.fmtDate(i.due)}</td>
                  <td class="num">${Suite.money(this.calc(i).total)}</td>
                  <td><span class="badge ${cls}">${label}</span></td>
                  <td><div class="row-actions">
                    ${i.paid ? '' : `<button class="btn small ghost" data-act="paid" data-id="${i.id}">Mark Paid</button>`}
                    <button class="btn small ghost" data-act="view" data-id="${i.id}">View</button>
                    <button class="btn small ghost" data-act="print" data-id="${i.id}">Print</button>
                    <button class="btn small danger" data-act="del" data-id="${i.id}">✕</button>
                  </div></td>
                </tr>`;
              }).join('')}
          </tbody>
        </table>
      </div>`;

    document.getElementById('invNew').onclick = () => this.openForm();
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const inv = Suite.store.invoices.find(i => i.id === b.dataset.id);
      if (!inv) return;
      const act = b.dataset.act;
      if (act === 'paid') {
        inv.paid = true; Suite.save(); this.render(); Suite.toast('Invoice marked paid');
      }
      if (act === 'view') this.openView(inv);
      if (act === 'print') this.printInvoice(inv);
      if (act === 'del') Suite.confirm(`Delete invoice ${inv.number}?`, () => {
        Suite.store.invoices = Suite.store.invoices.filter(i => i.id !== inv.id);
        Suite.save(); this.render();
      });
    }));
  },

  openForm() {
    Suite.openModal('New Invoice', `
      <div class="form-grid">
        <div class="field"><label>Invoice #</label><input id="nNum" value="${this.nextNumber()}" readonly></div>
        <div class="field"><label>Client *</label><input id="nClient" placeholder="Client name"></div>
        <div class="field"><label>Client email</label><input id="nEmail" type="email" placeholder="optional"></div>
        <div class="field"><label>Issue date</label><input id="nIssued" type="date" value="${Suite.today()}"></div>
        <div class="field"><label>Due date</label><input id="nDue" type="date" value="${Suite.today()}"></div>
        <div class="field"><label>Tax rate (%)</label><input id="nTax" type="number" min="0" step="0.1" value="${this.TAX_RATE_DEFAULT}"></div>
        <div class="field full"><label>Notes</label><input id="nNotes" placeholder="Payment terms, thank-you note…"></div>
      </div>
      <h3 style="margin:14px 0 10px;font-size:14px">Line items</h3>
      <div id="lineItems"></div>
      <button class="btn small ghost" id="addLine" type="button">+ Add line</button>
      <div class="modal-foot">
        <button class="btn ghost" id="nCancel">Cancel</button>
        <button class="btn primary" id="nSave">Create Invoice</button>
      </div>`, true);

    const box = document.getElementById('lineItems');
    const addLine = () => {
      const row = document.createElement('div');
      row.className = 'form-grid';
      row.style.cssText = 'grid-template-columns:2fr 70px 90px 90px 34px;gap:8px;margin-bottom:8px;align-items:center';
      row.innerHTML = `
        <input class="li-desc" placeholder="Description">
        <input class="li-qty" type="number" min="0" step="any" value="1">
        <input class="li-rate" type="number" min="0" step="0.01" value="0">
        <div class="li-total num" style="text-align:right;color:var(--muted)">$0.00</div>
        <button class="icon-btn li-del" type="button">✕</button>`;
      const upd = () => {
        const q = parseFloat(row.querySelector('.li-qty').value) || 0;
        const r = parseFloat(row.querySelector('.li-rate').value) || 0;
        row.querySelector('.li-total').textContent = Suite.money(q * r);
      };
      row.querySelectorAll('input').forEach(i => i.addEventListener('input', upd));
      row.querySelector('.li-del').onclick = () => row.remove();
      box.appendChild(row);
      row.querySelector('.li-desc').focus();
    };
    addLine();
    document.getElementById('addLine').onclick = addLine;

    document.getElementById('nCancel').onclick = () => Suite.closeModal();
    document.getElementById('nSave').onclick = () => {
      const client = document.getElementById('nClient').value.trim();
      if (!client) { Suite.toast('Client name is required', true); return; }
      const items = [...box.querySelectorAll('.form-grid')].map(row => ({
        desc: row.querySelector('.li-desc').value.trim(),
        qty: parseFloat(row.querySelector('.li-qty').value) || 0,
        rate: parseFloat(row.querySelector('.li-rate').value) || 0,
      })).filter(it => it.desc && it.qty > 0);
      if (!items.length) { Suite.toast('Add at least one line item', true); return; }
      Suite.store.invoices.push({
        id: Suite.uid(),
        number: document.getElementById('nNum').value,
        client, email: document.getElementById('nEmail').value.trim(),
        issued: document.getElementById('nIssued').value || Suite.today(),
        due: document.getElementById('nDue').value || Suite.today(),
        taxRate: parseFloat(document.getElementById('nTax').value) || 0,
        notes: document.getElementById('nNotes').value.trim(),
        items, paid: false,
      });
      Suite.save(); Suite.closeModal(); this.render();
      Suite.toast('Invoice created');
    };
  },

  openView(inv) {
    const c = this.calc(inv);
    Suite.openModal('Invoice ' + inv.number, `
      <div class="form-grid">
        <div class="field full"><label>Client</label><div>${Suite.esc(inv.client)}${inv.email ? ' · ' + Suite.esc(inv.email) : ''}</div></div>
        <div class="field"><label>Issued</label><div>${Suite.fmtDate(inv.issued)}</div></div>
        <div class="field"><label>Due</label><div>${Suite.fmtDate(inv.due)}</div></div>
      </div>
      <div class="table-wrap" style="margin-bottom:14px">
        <table>
          <thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
          <tbody>${inv.items.map(it => `
            <tr><td>${Suite.esc(it.desc)}</td>
            <td class="num">${it.qty}</td><td class="num">${Suite.money(it.rate)}</td>
            <td class="num">${Suite.money(it.qty * it.rate)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div style="max-width:220px;margin-left:auto;font-size:13px">
        <div style="display:flex;justify-content:space-between;padding:3px 0"><span style="color:var(--muted)">Subtotal</span><span>${Suite.money(c.subtotal)}</span></div>
        <div style="display:flex;justify-content:space-between;padding:3px 0"><span style="color:var(--muted)">Tax (${inv.taxRate}%)</span><span>${Suite.money(c.tax)}</span></div>
        <div style="display:flex;justify-content:space-between;padding:8px 0 0;border-top:1px solid var(--border);margin-top:6px;font-weight:700"><span>Total</span><span>${Suite.money(c.total)}</span></div>
      </div>
      ${inv.notes ? `<p style="margin-top:14px;color:var(--muted);font-size:13px">${Suite.esc(inv.notes)}</p>` : ''}
      <div class="modal-foot">
        <button class="btn ghost" id="vClose">Close</button>
        <button class="btn primary" id="vPrint">Print / PDF</button>
      </div>`, true);
    document.getElementById('vClose').onclick = () => Suite.closeModal();
    document.getElementById('vPrint').onclick = () => this.printInvoice(inv);
  },

  printInvoice(inv) {
    const c = this.calc(inv);
    document.getElementById('printArea').innerHTML = `
      <div class="invoice-print">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div><h1 style="font-size:1.6em">Invoice</h1><div>${Suite.esc(inv.number)}</div></div>
          <div style="text-align:right"><strong>${Suite.esc(inv.client)}</strong><br>${Suite.esc(inv.email || '')}</div>
        </div>
        <p style="margin-top:10px">Issued: ${Suite.fmtDate(inv.issued)} &nbsp;·&nbsp; Due: ${Suite.fmtDate(inv.due)}</p>
        <table>
          <thead><tr><th>Description</th><th>Qty</th><th>Rate</th><th>Amount</th></tr></thead>
          <tbody>
            ${inv.items.map(it => `<tr><td>${Suite.esc(it.desc)}</td><td>${it.qty}</td><td>${Suite.money(it.rate)}</td><td>${Suite.money(it.qty * it.rate)}</td></tr>`).join('')}
          </tbody>
        </table>
        <table style="width:220px;margin-left:auto">
          <tr class="totals"><td>Subtotal</td><td style="text-align:right">${Suite.money(c.subtotal)}</td></tr>
          <tr class="totals"><td>Tax (${inv.taxRate}%)</td><td style="text-align:right">${Suite.money(c.tax)}</td></tr>
          <tr class="totals grand"><td>Total</td><td style="text-align:right">${Suite.money(c.total)}</td></tr>
        </table>
        ${inv.notes ? `<p style="margin-top:14px;font-size:0.95em">${Suite.esc(inv.notes)}</p>` : ''}
      </div>`;
    window.print();
  },
};
