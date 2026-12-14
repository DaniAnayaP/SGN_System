// ---------------------------------------------------------------------------
// COBRO, PIEZA 2 (y 3: renglón «Comisión de SGN» del modo «Cobra el negocio») (Daniel, 2026-12-13): el ESTADO DE CUENTA mensual de un negocio, dibujado igual para quien lo ve en SGN (Nuestros Clientes › «Estado de cuenta») y para la administración del propio negocio
// (Administración del Negocio › Servicio Contratado › Nuestros Accesos y Permisos). Los datos y el cálculo son del servidor (billingDb.js); aquí solo se ponen las palabras en el idioma de la persona.
//   window.BillingStatement.render(contenedor, { statement, months }, { onMonth(mes) })
// Una línea con cantidad pero sin precio sale «Sin definir» (vale 0 y el total queda marcado como incompleto). SGN no guarda tarjetas ni mueve dinero: no hay ningún botón de pago.
// Todo el texto se pone con textContent (nada del servidor entra como HTML).
// ---------------------------------------------------------------------------
(function () {
    'use strict';
    const t = (key, params) => {
        let text = Dashboard.t(key);
        Object.entries(params || {}).forEach(([name, value]) => { text = text.split(`{${name}}`).join(String(value)); });
        return text;
    };
    const locale = () => (localStorage.getItem('lang') === 'en' ? 'en-US' : 'es-MX');
    const monthText = (month) => {
        const m = /^(\d{4})-(\d{2})$/.exec(month || '');
        return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : String(month || '');
    };
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    const qtyText = (n) => Number(n || 0).toLocaleString(locale());

    function lineLabel(line, statement) {
        if (line.kind === 'plan') return t('admin.statementLinePlan', { name: statement.plan ? statement.plan.name : '' });
        if (line.kind === 'module') return t('admin.statementLineModule', { name: line.labelKey ? Dashboard.t(line.labelKey) : line.key });
        if (line.kind === 'users') return t('admin.statementLineUsers', { peak: statement.usage.users.peak, included: statement.usage.users.included });
        if (line.kind === 'centers') return t('admin.statementLineCenters', { peak: statement.usage.centers.peak, included: statement.usage.centers.included });
        // Pieza 3 («Cobra el negocio»): lo que SGN se queda de lo que el negocio registró como cobrado (una línea por moneda). SGN ve el total y cuántos pagos, nunca quién pagó.
        if (line.kind === 'commission') {
            return t('admin.statementLineCommission', { percent: line.state === 'undefined' ? t('admin.statementUndefined') : `${percentText(line.percent)} %`, base: Dashboard.formatCurrency(line.base, line.currency), n: qtyText(line.qty) });
        }
        return t('admin.statementLineFinals');
    }
    const percentText = (n) => Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: 2 });

    function usageRow(label, usage) {
        const row = el('div', 'billing-usage-item');
        row.append(el('span', 'billing-usage-label', label));
        const value = usage.included === null || usage.included === undefined
            ? t('admin.statementUsageNoCap', { peak: usage.peak })
            : t('admin.statementUsageOf', { peak: usage.peak, included: usage.included });
        const text = el('strong', usage.extra > 0 ? 'billing-usage-value billing-usage-over' : 'billing-usage-value', value);
        row.append(text);
        return row;
    }

    function render(container, data, options) {
        const opts = options || {};
        container.textContent = '';
        container.classList.add('billing-root');
        const statement = data && data.statement;
        if (!statement) return;
        const months = Array.isArray(data.months) ? data.months : [];

        // 1) el mes y si todavía puede cambiar
        const bar = el('div', 'billing-bar');
        const label = el('label', 'billing-month-label', t('admin.statementMonth'));
        const select = document.createElement('select');
        select.className = 'billing-month';
        select.setAttribute('aria-label', t('admin.statementMonth'));
        (months.length ? months : [statement.month]).forEach((month) => {
            const option = document.createElement('option');
            option.value = month;
            option.textContent = monthText(month);
            if (month === statement.month) option.selected = true;
            select.appendChild(option);
        });
        select.addEventListener('change', () => { if (opts.onMonth) opts.onMonth(select.value); });
        label.appendChild(select);
        bar.append(label, el('span', `billing-badge billing-badge-${statement.status}`, t(statement.status === 'open' ? 'admin.statementOpen' : 'admin.statementClosed')));
        container.appendChild(bar);
        if (statement.status === 'open') container.appendChild(el('p', 'admin-hint billing-note', t('admin.statementOpenNote')));
        if (statement.usage && statement.usage.estimated) container.appendChild(el('p', 'admin-hint billing-note billing-note-warn', t('admin.statementEstimated')));

        // 2) el uso del mes (con tope solo cuando el nivel lo define)
        const usage = el('div', 'billing-usage');
        usage.append(usageRow(t('admin.statementUsageUsers'), statement.usage.users), usageRow(t('admin.statementUsageCenters'), statement.usage.centers));
        if (statement.finalCustomers > 0) {
            const finals = el('div', 'billing-usage-item');
            finals.append(el('span', 'billing-usage-label', t('admin.statementUsageFinals')), el('strong', 'billing-usage-value', qtyText(statement.finalCustomers)));
            usage.appendChild(finals);
        }
        container.appendChild(usage);

        // 3) las líneas
        if (!statement.lines.length) {
            container.appendChild(el('p', 'admin-hint billing-empty', t('admin.statementEmpty')));
        } else {
            const table = el('table', 'billing-table');
            const head = el('thead');
            const headRow = el('tr');
            [['admin.statementColConcept', 'billing-col-concept'], ['admin.statementColQty', 'billing-col-num'], ['admin.statementColUnit', 'billing-col-num'], ['admin.statementColAmount', 'billing-col-num']].forEach(([key, cls]) => {
                const th = el('th', cls, t(key));
                th.scope = 'col';
                headRow.appendChild(th);
            });
            head.appendChild(headRow);
            const body = el('tbody');
            statement.lines.forEach((line) => {
                const undefinedPrice = line.state === 'undefined';
                const tr = el('tr', undefinedPrice ? 'billing-line billing-line-undefined' : 'billing-line');
                const concept = el('td', 'billing-col-concept', lineLabel(line, statement));
                concept.dataset.label = t('admin.statementColConcept');
                const qty = el('td', 'billing-col-num', qtyText(line.qty));
                qty.dataset.label = t('admin.statementColQty');
                const unit = el('td', 'billing-col-num');
                if (undefinedPrice) unit.appendChild(el('span', 'billing-undefined-chip', t('admin.statementUndefined')));
                else if (line.kind === 'commission') unit.textContent = `${percentText(line.percent)} %`;
                else unit.textContent = Dashboard.formatCurrency(line.unit, line.currency);
                unit.dataset.label = t('admin.statementColUnit');
                const amount = el('td', 'billing-col-num billing-col-amount', undefinedPrice ? '—' : Dashboard.formatCurrency(line.amount, line.currency));
                amount.dataset.label = t('admin.statementColAmount');
                tr.append(concept, qty, unit, amount);
                body.appendChild(tr);
            });
            table.append(head, body);
            container.appendChild(table);
        }

        // 4) el total (uno por moneda: nunca se suman pesos con dólares)
        const totals = el('div', 'billing-totals');
        (statement.totals || []).forEach((total) => {
            const row = el('div', 'billing-total');
            row.append(el('span', 'billing-total-label', t('admin.statementTotal')), el('strong', 'billing-total-amount', Dashboard.formatCurrency(total.amount, total.currency)));
            totals.appendChild(row);
        });
        container.appendChild(totals);
        if (statement.incomplete) container.appendChild(el('p', 'admin-hint billing-note billing-note-warn', t('admin.statementIncomplete')));
        container.appendChild(el('p', 'admin-hint billing-note', t('admin.statementFootnote')));
    }

    window.BillingStatement = { render, monthText };
})();
