'use strict';

const Dashboard = {
  render() {
    const el = document.getElementById('view-dashboard');
    const items = Suite.store.inventory;
    const invs = Suite.store.invoices;
    const hs = Suite.store.investments;

    const stockValue = items.reduce((s, i) => s + i.qty * i.cost, 0);
    const lowItems = items.filter(i => i.qty <= i.reorder);
    const outstanding = invs.filter(i => !i.paid).reduce((s, i) => s + Invoices.calc(i).total, 0);
    const overdue = invs.filter(i => !i.paid && Date.now() > new Date(i.due + 'T23:59:59'));
    const port = Investments.portfolio();
    const pGain = port.value - port.cost;

    el.innerHTML = `
      <div class="view-head">
        <div>
          <h2>Dashboard</h2>
          <div class="sub">${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
        </div>
      </div>

      <div class="cards">
        <div class="card"><div class="k">Stock Value</div><div class="v">${Suite.money(stockValue)}</div>
          <div class="d">${items.length} total items, ${lowItems.length} low</div></div>
        <div class="card"><div class="k">Outstanding Invoices</div><div class="v ${outstanding ? 'bad' : ''}">${Suite.money(outstanding)}</div>
          <div class="d">${invs.filter(i => !i.paid).length} open, ${overdue.length} overdue</div></div>
        <div class="card"><div class="k">Portfolio Value</div><div class="v">${Suite.money(port.value)}</div>
          <div class="d ${pGain >= 0 ? '' : ''}" style="color:${pGain >= 0 ? 'var(--green)' : 'var(--red)'}">
            ${pGain >= 0 ? '▲' : '▼'} ${Suite.money(Math.abs(pGain))} unrealized</div></div>
        <div class="card"><div class="k">Net Position</div><div class="v">${Suite.money(stockValue + port.value + outstanding)}</div>
          <div class="d">stock + portfolio + receivables</div></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">
        <div class="panel">
          <h3>⚠ Low Stock Alerts</h3>
          ${lowItems.length === 0 ? '<div class="empty" style="padding:12px 0">All items sufficiently stocked ✓</div>' :
            lowItems.slice(0, 6).map(i => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                <div><strong>${Suite.esc(i.name)}</strong> <span style="color:var(--muted);font-size:12px">${Suite.esc(i.sku)}</span></div>
                <div><span class="badge ${i.qty === 0 ? 'red' : 'amber'}">${i.qty} left</span></div>
              </div>`).join('')}
        </div>

        <div class="panel">
          <h3>🧾 Recent Invoices</h3>
          ${invs.length === 0 ? '<div class="empty" style="padding:12px 0">No invoices yet</div>' :
            [...invs].sort((a, b) => b.issued.localeCompare(a.issued)).slice(0, 6).map(i => {
              const [label, cls] = Invoices.status(i);
              return `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                <div><strong>${Suite.esc(i.client)}</strong> <span style="color:var(--muted);font-size:12px">${Suite.esc(i.number)}</span></div>
                <div style="display:flex;gap:8px;align-items:center">
                  <span>${Suite.money(Invoices.calc(i).total)}</span>
                  <span class="badge ${cls}">${label}</span>
                </div>
              </div>`;
            }).join('')}
        </div>

        <div class="panel">
          <h3>📈 Top Holdings</h3>
          ${hs.length === 0 ? '<div class="empty" style="padding:12px 0">No holdings yet</div>' :
            [...hs].sort((a, b) => Investments.value(b) - Investments.value(a)).slice(0, 6).map(h => {
              const g = Investments.gain(h);
              return `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                <div><strong>${Suite.esc(h.symbol.toUpperCase())}</strong> <span style="color:var(--muted);font-size:12px">${h.shares} sh @ ${Suite.money(h.price)}</span></div>
                <div style="color:${g >= 0 ? 'var(--green)' : 'var(--red)'}">${Suite.money(g)}</div>
              </div>`;
            }).join('')}
        </div>
      </div>`;
  },
};
