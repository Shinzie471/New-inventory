'use strict';

const Investments = {
  sortKey: 'value',
  sortDir: -1,

  init() {},

  value(h) { return h.shares * h.price; },
  gain(h) { return (h.price - h.cost) * h.shares; },
  gainPct(h) { return h.cost > 0 ? ((h.price - h.cost) / h.cost) * 100 : 0; },

  portfolio() {
    const hs = Suite.store.investments;
    return {
      cost: hs.reduce((s, h) => s + h.shares * h.cost, 0),
      value: hs.reduce((s, h) => s + this.value(h), 0),
    };
  },

  render() {
    const el = document.getElementById('view-investments');
    const hs = Suite.store.investments;
    const p = this.portfolio();
    const gain = p.value - p.cost;
    const gainPct = p.cost > 0 ? gain / p.cost * 100 : 0;

    const sorted = [...hs].sort((a, b) => {
      const k = this.sortKey;
      const va = k === 'name' ? (a.name || '').toLowerCase() : k === 'gain' ? this.gain(a) : this.value(a);
      const vb = k === 'name' ? (b.name || '').toLowerCase() : k === 'gain' ? this.gain(b) : this.value(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * this.sortDir;
    });

    el.innerHTML = `
      <div class="view-head">
        <div>
          <h2>Investments</h2>
          <div class="sub">Portfolio of ${hs.length} holdings · prices updated manually or via quote fetch</div>
        </div>
        <div class="head-actions">
          <button class="btn ghost" id="xRefresh">↻ Refresh quotes</button>
          <button class="btn primary" id="xAdd">+ Add Holding</button>
        </div>
      </div>
      <div class="cards">
        <div class="card"><div class="k">Portfolio Value</div><div class="v">${Suite.money(p.value)}</div></div>
        <div class="card"><div class="k">Total Cost Basis</div><div class="v">${Suite.money(p.cost)}</div></div>
        <div class="card"><div class="k">Unrealized P/L</div><div class="v ${gain >= 0 ? 'good' : 'bad'}">${Suite.money(gain)} (${gainPct >= 0 ? '+' : ''}${gainPct.toFixed(1)}%)</div></div>
        <div class="card"><div class="k">Holdings</div><div class="v">${hs.length}</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr>
            <th style="cursor:pointer" data-sort="name">Symbol / Name ${this.arrow('name')}</th>
            <th class="num">Shares</th>
            <th class="num">Avg Cost</th>
            <th class="num" style="cursor:pointer" data-sort="value">Price ${this.arrow('value')}</th>
            <th class="num" style="cursor:pointer" data-sort="gain">Gain/Loss ${this.arrow('gain')}</th>
            <th class="num">Value</th><th></th>
          </tr></thead>
          <tbody>
            ${hs.length === 0 ? '<tr><td colspan="7" class="empty">No holdings yet — click “+ Add Holding”</td></tr>' :
              sorted.map(h => {
                const g = this.gain(h);
                const gp = this.gainPct(h);
                return `<tr>
                  <td><strong>${Suite.esc(h.symbol.toUpperCase())}</strong> <span style="color:var(--muted)">· ${Suite.esc(h.name)}</span></td>
                  <td class="num">${h.shares}</td>
                  <td class="num">${Suite.money(h.cost)}</td>
                  <td class="num">${Suite.money(h.price)}</td>
                  <td class="num ${g >= 0 ? '' : ''}" style="color:${g >= 0 ? 'var(--green)' : 'var(--red)'}">
                    ${Suite.money(g)} <span style="font-size:11px;opacity:.8">(${gp >= 0 ? '+' : ''}${gp.toFixed(1)}%)</span></td>
                  <td class="num">${Suite.money(this.value(h))}</td>
                  <td><div class="row-actions">
                    <button class="btn small ghost" data-act="edit" data-id="${h.id}">Edit</button>
                    <button class="btn small danger" data-act="del" data-id="${h.id}">✕</button>
                  </div></td>
                </tr>`;
              }).join('')}
          </tbody>
        </table>
      </div>
      <p style="margin-top:12px;font-size:12px;color:var(--muted)">Quote fetch uses Stooq's public CSV endpoint (no key). If it's unreachable, enter prices manually.</p>`;

    document.getElementById('xAdd').onclick = () => this.openForm();
    document.getElementById('xRefresh').onclick = () => this.refreshQuotes();
    el.querySelectorAll('[data-sort]').forEach(th => th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (this.sortKey === k) this.sortDir *= -1; else { this.sortKey = k; this.sortDir = k === 'name' ? 1 : -1; }
      this.render();
    }));
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
      const h = Suite.store.investments.find(x => x.id === b.dataset.id);
      if (!h) return;
      if (b.dataset.act === 'edit') this.openForm(h);
      if (b.dataset.act === 'del') Suite.confirm(`Remove ${h.symbol.toUpperCase()} from portfolio?`, () => {
        Suite.store.investments = Suite.store.investments.filter(x => x.id !== h.id);
        Suite.save(); this.render();
      });
    }));
  },

  arrow(k) {
    if (this.sortKey !== k) return '';
    return this.sortDir === 1 ? '▲' : '▼';
  },

  openForm(h) {
    const x = h || { symbol: '', name: '', shares: 0, cost: 0, price: 0 };
    Suite.openModal(h ? 'Edit Holding' : 'Add Holding', `
      <div class="form-grid">
        <div class="field"><label>Symbol *</label><input id="hSym" value="${Suite.esc(x.symbol)}" placeholder="e.g. AAPL" style="text-transform:uppercase"></div>
        <div class="field"><label>Name</label><input id="hName" value="${Suite.esc(x.name)}" placeholder="Company / fund name"></div>
        <div class="field"><label>Shares</label><input id="hShares" type="number" min="0" step="any" value="${x.shares}"></div>
        <div class="field"><label>Avg cost / share ($)</label><input id="hCost" type="number" min="0" step="0.01" value="${x.cost}"></div>
        <div class="field"><label>Current price ($)</label><input id="hPrice" type="number" min="0" step="0.01" value="${x.price}"></div>
      </div>
      <div class="modal-foot">
        <button class="btn ghost" id="hCancel">Cancel</button>
        <button class="btn primary" id="hSave">${h ? 'Save Changes' : 'Add Holding'}</button>
      </div>`);
    document.getElementById('hCancel').onclick = () => Suite.closeModal();
    document.getElementById('hSave').onclick = () => {
      const symbol = document.getElementById('hSym').value.trim().toUpperCase();
      if (!symbol) { Suite.toast('Symbol is required', true); return; }
      const num = id => parseFloat(document.getElementById(id).value) || 0;
      const rec = {
        id: h ? h.id : Suite.uid(),
        symbol,
        name: document.getElementById('hName').value.trim(),
        shares: num('hShares'), cost: num('hCost'), price: num('hPrice'),
      };
      if (h) Object.assign(h, rec); else Suite.store.investments.push(rec);
      Suite.save(); Suite.closeModal(); this.render();
      Suite.toast(h ? 'Holding updated' : 'Holding added');
    };
  },

  // Fetch live quotes from Stooq (free, no API key). US symbols only.
  refreshQuotes() {
    const hs = Suite.store.investments;
    if (!hs.length) { Suite.toast('No holdings to refresh'); return; }
    const symbols = [...new Set(hs.map(h => h.symbol.toLowerCase()))];
    const btn = document.getElementById('xRefresh');
    btn.textContent = 'Fetching…';
    btn.disabled = true;

    // stooq symbolic example: https://stooq.com/q/l/?s=aapl.us&f=sd2t2ohlcv&h&e=csv
    const url = 'https://stooq.com/q/l/?s=' + symbols.map(s => s + '.us').join(',') + '&f=sd2t2ohlcv&h&e=csv';

    fetch(url)
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(text => {
        const lines = text.trim().split('\n').slice(1);
        let updated = 0;
        const rows = lines.map(l => l.split(','));
        hs.forEach(h => {
          const row = rows.find(r => r[0] && r[0].toLowerCase() === h.symbol.toLowerCase());
          const close = row ? parseFloat(row[6]) : NaN;
          if (!isNaN(close) && close > 0) { h.price = close; updated++; }
        });
        Suite.save(); this.render();
        Suite.toast(updated ? `Updated ${updated} quote${updated === 1 ? '' : 's'}` : 'No quotes returned — check symbols', !updated);
      })
      .catch(err => {
        Suite.toast('Quote fetch failed (' + err.message + ') — enter prices manually', true);
        btn.textContent = '↻ Refresh quotes'; btn.disabled = false;
      });
  },
};
