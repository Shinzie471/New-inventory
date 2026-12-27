from datetime import datetime
import html

class Dashboard:
    @staticmethod
    def render(suite, invoices, investments) -> str:
        items = suite.store.get("inventory", [])
        invs = suite.store.get("invoices", [])
        hs = suite.store.get("investments", [])

        # Calculations
        stock_value = sum(i["qty"] * i["cost"] for i in items)
        low_items = [i for i in items if i["qty"] <= i["reorder"]]
        
        open_invs = [i for i in invs if not i.get("paid")]
        outstanding = sum(invoices.calc(i)["total"] for i in open_invs)
        
        now = datetime.now()
        overdue = [
            i for i in open_invs 
            if now > datetime.strptime(f"{i['due']} 23:59:59", "%Y-%m-%d %H:%M:%S")
        ]
        
        port = investments.portfolio()
        p_gain = port["value"] - port["cost"]

        # Formatting Date (e.g., "Sunday, December 27, 2026")
        # Note: %-d works on Linux/Mac; use %#d on Windows if you don't want leading zeros
        formatted_date = now.strftime("%A, %B %d, %Y")

        # Build Low Stock Alerts HTML
        if not low_items:
            low_stock_html = '<div class="empty" style="padding:12px 0">All items sufficiently stocked ✓</div>'
        else:
            low_stock_rows = []
            for i in low_items[:6]:
                badge_cls = "red" if i["qty"] == 0 else "amber"
                low_stock_rows.append(f"""
                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                  <div><strong>{html.escape(str(i['name']))}</strong> <span style="color:var(--muted);font-size:12px">{html.escape(str(i['sku']))}</span></div>
                  <div><span class="badge {badge_cls}">{i['qty']} left</span></div>
                </div>""")
            low_stock_html = "".join(low_stock_rows)

        # Build Recent Invoices HTML
        if not invs:
            invoices_html = '<div class="empty" style="padding:12px 0">No invoices yet</div>'
        else:
            sorted_invs = sorted(invs, key=lambda x: x["issued"], reverse=True)[:6]
            invoice_rows = []
            for i in sorted_invs:
                label, cls = invoices.status(i)
                total = suite.money(invoices.calc(i)["total"])
                invoice_rows.append(f"""
                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                  <div><strong>{html.escape(str(i['client']))}</strong> <span style="color:var(--muted);font-size:12px">{html.escape(str(i['number']))}</span></div>
                  <div style="display:flex;gap:8px;align-items:center">
                    <span>{total}</span>
                    <span class="badge {cls}">{label}</span>
                  </div>
                </div>""")
            invoices_html = "".join(invoice_rows)

        # Build Top Holdings HTML
        if not hs:
            holdings_html = '<div class="empty" style="padding:12px 0">No holdings yet</div>'
        else:
            sorted_hs = sorted(hs, key=lambda h: investments.value(h), reverse=True)[:6]
            holding_rows = []
            for h in sorted_hs:
                g = investments.gain(h)
                g_color = "var(--green)" if g >= 0 else "var(--red)"
                symbol = html.escape(str(h["symbol"]).upper())
                price = suite.money(h["price"])
                gain_str = suite.money(g)
                holding_rows.append(f"""
                <div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid rgba(255,255,255,0.05)">
                  <div><strong>{symbol}</strong> <span style="color:var(--muted);font-size:12px">{h['shares']} sh @ {price}</span></div>
                  <div style="color:{g_color}">{gain_str}</div>
                </div>""")
            holdings_html = "".join(holding_rows)

        # Main Template Assembly
        gain_color = "var(--green)" if p_gain >= 0 else "var(--red)"
        gain_arrow = "▲" if p_gain >= 0 else "▼"
        outstanding_cls = "bad" if outstanding else ""

        return f"""
        <div class="view-head">
          <div>
            <h2>Dashboard</h2>
            <div class="sub">{formatted_date}</div>
          </div>
        </div>

        <div class="cards">
          <div class="card"><div class="k">Stock Value</div><div class="v">{suite.money(stock_value)}</div>
            <div class="d">{len(items)} total items, {len(low_items)} low</div></div>
          <div class="card"><div class="k">Outstanding Invoices</div><div class="v {outstanding_cls}">{suite.money(outstanding)}</div>
            <div class="d">{len(open_invs)} open, {len(overdue)} overdue</div></div>
          <div class="card"><div class="k">Portfolio Value</div><div class="v">{suite.money(port['value'])}</div>
            <div class="d" style="color:{gain_color}">
              {gain_arrow} {suite.money(abs(p_gain))} unrealized</div></div>
          <div class="card"><div class="k">Net Position</div><div class="v">{suite.money(stock_value + port['value'] + outstanding)}</div>
            <div class="d">stock + portfolio + receivables</div></div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px">
          <div class="panel">
            <h3>⚠ Low Stock Alerts</h3>
            {low_stock_html}
          </div>

          <div class="panel">
            <h3>🧾 Recent Invoices</h3>
            {invoices_html}
          </div>

          <div class="panel">
            <h3>📈 Top Holdings</h3>
            {holdings_html}
          </div>
        </div>
        """
