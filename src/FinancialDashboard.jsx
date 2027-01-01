import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './FinancialDashboard.css'

const money = (value) => new Intl.NumberFormat('en-UG', {
  style: 'currency', currency: 'UGX', maximumFractionDigits: 0,
}).format(Number(value || 0))

const dateKey = (value) => {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return String(value)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date)
}
const addDays = (key, count) => {
  const parts = key.split('-').map(Number)
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + count))
  return date.toISOString().slice(0, 10)
}
const gapDays = (from, to) => {
  if (!from || !to) return null
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000)
}
const dateLabel = (value) => {
  const key = dateKey(value)
  return key ? new Date(key + 'T00:00:00Z').toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : 'Not set'
}
const total = (rows, field = 'amount') => rows.reduce((n, row) => n + Number(row[field] || 0), 0)
const completed = (status) => String(status || '').toLowerCase() === 'completed'
const titleCase = (value) => String(value || 'Not recorded').replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())

function Due({ date, today }) {
  if (!date) return <span className="fd-due fd-no-date">Due date not set</span>
  const days = gapDays(today, date)
  if (days < 0) return <span className="fd-due fd-overdue">Overdue by {Math.abs(days)} days</span>
  if (days === 0) return <span className="fd-due fd-today">Due today</span>
  return <span className="fd-due">{days} days remaining</span>
}

function Metric({ label, value, note, tone = '' }) {
  return <article className={'fd-metric ' + tone}>
    <span>{label}</span><strong>{money(value)}</strong>{note && <small>{note}</small>}
  </article>
}

function Ledger({ rows }) {
  return <div className="fd-table-scroll"><table className="fd-table">
    <thead><tr><th>Date</th><th>Direction</th><th>Category</th><th>Reference</th><th>Details</th><th>Method</th><th>Amount</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td>{dateLabel(row.date)}</td>
      <td><span className={'fd-flow ' + row.flow}>{row.flow === 'in' ? 'Money in' : 'Money out'}</span></td>
      <td>{row.category}</td><td><strong>{row.reference}</strong></td><td>{row.details}</td><td>{row.method}</td>
      <td className={row.flow === 'in' ? 'fd-positive' : 'fd-negative'}>{row.flow === 'in' ? '+' : '−'}{money(row.amount)}</td>
    </tr>)}
    {!rows.length && <tr><td colSpan="7" className="fd-empty">No cash movement records found.</td></tr>}</tbody>
  </table></div>
}

export default function FinancialDashboard({ shopId, mode = 'overview', showPayroll = true, onOpenAnalysis }) {
  const [records, setRecords] = useState({
    payments: [], expenses: [], invoices: [], supplierPayments: [], orders: [],
    returns: [], sales: [], payroll: [], payrollPayments: [], employees: [], suppliers: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('30')
  const [search, setSearch] = useState('')
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (!shopId) return undefined
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const payrollQuery = showPayroll
          ? supabase.from('payroll_records').select('id,employee_user_id,payroll_number,pay_period_start,pay_period_end,basic_salary,allowances,deductions,salary_advance,net_salary,status,created_at').eq('shop_id', shopId).order('pay_period_end').limit(1500)
          : Promise.resolve({ data: [], error: null })
        const payrollPaymentsQuery = showPayroll
          ? supabase.from('payroll_payments').select('id,payroll_record_id,payment_number,amount,payment_date,payment_method,reference_number,status,created_at').eq('shop_id', shopId).order('payment_date', { ascending: false }).limit(1500)
          : Promise.resolve({ data: [], error: null })
        const employeeQuery = showPayroll
          ? supabase.rpc('get_shop_employees', { target_shop_id: shopId })
          : Promise.resolve({ data: [], error: null })
        const results = await Promise.all([
          supabase.from('payments').select('id,sale_id,method,status,amount_ugx,received_at,created_at,reference').eq('shop_id', shopId).order('created_at', { ascending: false }).limit(2000),
          supabase.from('business_expenses').select('id,expense_number,category,description,amount,expense_date,payment_method,paid_to,reference_number,status,paid_at,created_at').eq('shop_id', shopId).order('expense_date', { ascending: false }).limit(1500),
          supabase.from('supplier_invoices').select('id,supplier_id,purchase_order_id,invoice_number,invoice_date,due_date,total_amount,amount_paid,status').eq('shop_id', shopId).order('due_date').limit(1500),
          supabase.from('supplier_payments').select('id,supplier_id,supplier_invoice_id,payment_number,amount,payment_date,payment_method,reference_number,status,created_at').eq('shop_id', shopId).order('payment_date', { ascending: false }).limit(1500),
          supabase.from('purchase_orders').select('id,supplier_id,order_number,expected_delivery_date,status,total').eq('shop_id', shopId).in('status', ['sent', 'partially_received']).limit(500),
          supabase.from('returns').select('id,return_number,status,refund_method,refund_amount_ugx,processed_at,created_at').eq('shop_id', shopId).eq('status', 'completed').limit(1500),
          supabase.from('sales').select('id,sale_number,customer_name,total_ugx,amount_paid_ugx,status,created_at').eq('shop_id', shopId).order('created_at', { ascending: false }).limit(2000),
          payrollQuery, payrollPaymentsQuery, employeeQuery,
          supabase.from('suppliers').select('id,company_name').eq('shop_id', shopId).limit(1500),
        ])
        const critical = results.slice(0, 8).concat([results[10]])
        const failure = critical.find((item) => item.error)
        if (failure) throw failure.error
        if (showPayroll && (results[7].error || results[8].error)) throw results[7].error || results[8].error
        if (!active) return
        setRecords({
          payments: results[0].data || [], expenses: results[1].data || [], invoices: results[2].data || [],
          supplierPayments: results[3].data || [], orders: results[4].data || [], returns: results[5].data || [],
          sales: results[6].data || [], payroll: results[7].data || [], payrollPayments: results[8].data || [],
          employees: results[9].error ? [] : (results[9].data || []), suppliers: results[10].data || [],
        })
      } catch (loadError) {
        if (active) setError(loadError.message || 'Could not load financial records.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [shopId, showPayroll])

  const today = dateKey(new Date())
  const month = today.slice(0, 7)
  const finance = useMemo(() => {
    const employees = new Map(records.employees.map((item) => [item.user_id || item.id, item.full_name || item.name || 'Employee']))
    const suppliers = new Map(records.suppliers.map((item) => [item.id, item.company_name || 'Supplier']))
    const sales = new Map(records.sales.map((item) => [item.id, item]))
    const paidPayroll = new Map()
    const paidInvoices = new Map()
    records.payrollPayments.filter((p) => completed(p.status)).forEach((p) => paidPayroll.set(p.payroll_record_id, (paidPayroll.get(p.payroll_record_id) || 0) + Number(p.amount || 0)))
    records.supplierPayments.filter((p) => completed(p.status) && p.supplier_invoice_id).forEach((p) => paidInvoices.set(p.supplier_invoice_id, (paidInvoices.get(p.supplier_invoice_id) || 0) + Number(p.amount || 0)))

    const ledger = []
    records.payments.filter((p) => p.status === 'confirmed' && Number(p.amount_ugx) > 0).forEach((p) => {
      const sale = sales.get(p.sale_id)
      ledger.push({ id: 'in-' + p.id, date: dateKey(p.received_at || p.created_at), flow: 'in', category: 'Customer payments', reference: sale?.sale_number || 'Sale receipt', details: sale?.customer_name || 'Customer collection', amount: Number(p.amount_ugx), method: titleCase(p.method) })
    })
    records.payrollPayments.filter((p) => completed(p.status) && Number(p.amount) > 0).forEach((p) => {
      const record = records.payroll.find((r) => r.id === p.payroll_record_id)
      ledger.push({ id: 'pay-' + p.id, date: dateKey(p.payment_date || p.created_at), flow: 'out', category: 'Payroll', reference: p.payment_number || record?.payroll_number || 'Salary', details: employees.get(record?.employee_user_id) || 'Employee salary', amount: Number(p.amount), method: titleCase(p.payment_method) })
    })
    records.supplierPayments.filter((p) => completed(p.status) && Number(p.amount) > 0).forEach((p) => {
      ledger.push({ id: 'sup-' + p.id, date: dateKey(p.payment_date || p.created_at), flow: 'out', category: 'Supplier payments', reference: p.payment_number || 'Supplier payment', details: suppliers.get(p.supplier_id) || 'Supplier', amount: Number(p.amount), method: titleCase(p.payment_method) })
    })
    records.expenses.filter((p) => p.status === 'paid' && Number(p.amount) > 0).forEach((p) => {
      ledger.push({ id: 'exp-' + p.id, date: dateKey(p.paid_at || p.expense_date || p.created_at), flow: 'out', category: 'Business expenses', reference: p.expense_number || p.category || 'Expense', details: p.description || p.paid_to || 'Business expense', amount: Number(p.amount), method: titleCase(p.payment_method) })
    })
    records.returns.filter((p) => Number(p.refund_amount_ugx) > 0).forEach((p) => {
      ledger.push({ id: 'refund-' + p.id, date: dateKey(p.processed_at || p.created_at), flow: 'out', category: 'Customer refunds', reference: p.return_number || 'Refund', details: 'Customer refund issued', amount: Number(p.refund_amount_ugx), method: titleCase(p.refund_method) })
    })
    ledger.sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id))

    const payrollRows = records.payroll.map((p) => {
      const paid = paidPayroll.get(p.id) || 0
      const net = Number(p.net_salary || 0)
      return { ...p, employee: employees.get(p.employee_user_id) || 'Employee', paid, balance: Math.max(0, net - paid), due: dateKey(p.pay_period_end) }
    })
    const payrollDue = payrollRows.filter((p) => ['approved', 'partially_paid'].includes(p.status) && p.balance > 0)
    const payrollPending = payrollRows.filter((p) => ['draft', 'pending_approval'].includes(p.status))
    const invoiceRows = records.invoices.map((p) => {
      const paid = Math.max(Number(p.amount_paid || 0), paidInvoices.get(p.id) || 0)
      return { ...p, supplier: suppliers.get(p.supplier_id) || 'Supplier', paid, balance: Math.max(0, Number(p.total_amount || 0) - paid), due: dateKey(p.due_date) }
    })
    const invoiceDue = invoiceRows.filter((p) => p.balance > 0 && !['cancelled', 'draft'].includes(p.status))
    const expensesApproved = records.expenses.filter((p) => p.status === 'approved')
    const expensesPending = records.expenses.filter((p) => p.status === 'pending_approval')
    const receivables = records.sales.filter((p) => !['cancelled', 'refunded'].includes(p.status) && Number(p.total_ugx) > Number(p.amount_paid_ugx))
    const obligations = [
      ...payrollDue.map((p) => ({ id: 'pay-' + p.id, kind: 'Payroll', who: p.employee, reference: p.payroll_number, amount: p.balance, due: p.due, detail: dateLabel(p.pay_period_start) + ' to ' + dateLabel(p.pay_period_end) })),
      ...invoiceDue.map((p) => ({ id: 'inv-' + p.id, kind: 'Supplier invoice', who: p.supplier, reference: p.invoice_number, amount: p.balance, due: p.due, detail: 'Invoice dated ' + dateLabel(p.invoice_date) })),
      ...expensesApproved.map((p) => ({ id: 'exp-' + p.id, kind: 'Approved expense', who: p.paid_to || p.category || 'Payee', reference: p.expense_number || p.description, amount: Number(p.amount || 0), due: '', detail: p.description || 'Approved, awaiting payment' })),
    ].sort((a, b) => !a.due ? 1 : !b.due ? -1 : a.due.localeCompare(b.due))
    const openOrders = records.orders.map((p) => {
      const billed = total(records.invoices.filter((i) => i.purchase_order_id === p.id), 'total_amount')
      return { ...p, supplier: suppliers.get(p.supplier_id) || 'Supplier', unbilled: Math.max(0, Number(p.total || 0) - billed) }
    })
    const customerDue = total(receivables.map((p) => ({ amount: Math.max(0, Number(p.total_ugx) - Number(p.amount_paid_ugx)) })))
    const dayRows = Array.from({ length: 14 }, (_, i) => {
      const key = addDays(today, i - 13)
      const rows = ledger.filter((p) => p.flow === 'out' && p.date === key)
      return { key, payroll: total(rows.filter((p) => p.category === 'Payroll')), suppliers: total(rows.filter((p) => p.category === 'Supplier payments')), expenses: total(rows.filter((p) => p.category === 'Business expenses')), refunds: total(rows.filter((p) => p.category === 'Customer refunds')), amount: total(rows) }
    })
    const monthRows = ledger.filter((p) => p.date.startsWith(month))
    const todayRows = ledger.filter((p) => p.date === today)
    const incoming = (rows) => total(rows.filter((p) => p.flow === 'in'))
    const outgoing = (rows) => total(rows.filter((p) => p.flow === 'out'))
    const categories = {}
    monthRows.filter((p) => p.flow === 'out').forEach((p) => { categories[p.category] = (categories[p.category] || 0) + p.amount })
    return {
      ledger, payrollRows, payrollDue, payrollPending, invoiceRows, invoiceDue, expensesApproved, expensesPending,
      receivables, customerDue, obligations, openOrders, openOrderValue: total(openOrders, 'unbilled'),
      dayIn: incoming(todayRows), dayOut: outgoing(todayRows), monthIn: incoming(monthRows), monthOut: outgoing(monthRows),
      dayRows, monthCategories: Object.entries(categories).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount),
      pendingPayments: records.payments.filter((p) => p.status === 'pending'),
    }
  }, [records, month, today])

  const start = period === 'all' ? '' : addDays(today, 1 - Number(period))
  const reportRows = finance.ledger.filter((p) => !start || (p.date >= start && p.date <= today))
  const rangeIn = total(reportRows.filter((p) => p.flow === 'in'))
  const rangeOut = total(reportRows.filter((p) => p.flow === 'out'))
  const categoryTotals = {}
  reportRows.filter((p) => p.flow === 'out').forEach((p) => { categoryTotals[p.category] = (categoryTotals[p.category] || 0) + p.amount })
  const categories = Object.entries(categoryTotals).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
  const methods = {}
  reportRows.forEach((p) => { const key = (p.flow === 'in' ? 'Received via ' : 'Paid via ') + p.method; methods[key] = (methods[key] || 0) + p.amount })
  const filteredLedger = reportRows.filter((p) => [p.category, p.reference, p.details, p.method].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
  const monthPayroll = total(finance.ledger.filter((p) => p.flow === 'out' && p.category === 'Payroll' && p.date.startsWith(month)))
  const monthSuppliers = total(finance.ledger.filter((p) => p.flow === 'out' && p.category === 'Supplier payments' && p.date.startsWith(month)))
  const monthExpenses = total(finance.ledger.filter((p) => p.flow === 'out' && p.category === 'Business expenses' && p.date.startsWith(month)))
  const monthRefunds = total(finance.ledger.filter((p) => p.flow === 'out' && p.category === 'Customer refunds' && p.date.startsWith(month)))
  const maxSpend = Math.max(1, ...finance.dayRows.map((p) => p.amount))
  const lastSevenDays = finance.dayRows.slice(-7)

  if (loading) return <section className="financial-dashboard fd-loading">Loading financial records...</section>
  if (error) return <section className="financial-dashboard"><div className="fd-error">{error}</div></section>

  if (mode === 'overview') return <section className="financial-dashboard fd-overview">
    <header className="fd-heading"><div><span className="fd-eyebrow">FINANCIAL CONTROL</span><h2>Business cash flow and obligations</h2><p>Recorded money received, payouts, outstanding balances and upcoming payment deadlines.</p></div>
      {onOpenAnalysis && <button type="button" onClick={onOpenAnalysis}>Open Financial Analysis ↗</button>}
    </header>
    <div className="fd-metrics">
      <Metric label="Money received today" value={finance.dayIn} note="Confirmed customer payments" tone="fd-positive-card" />
      <Metric label="Money paid out today" value={finance.dayOut} note="Completed payout records" tone="fd-negative-card" />
      <Metric label="Net movement today" value={finance.dayIn - finance.dayOut} note="Receipts less recorded payouts" />
      <Metric label="Outstanding obligations" value={total(finance.obligations)} note="Approved payroll, supplier invoices and expenses" tone="fd-warning-card" />
    </div>
    <div className="fd-metrics fd-secondary">
      <Metric label="Received this month" value={finance.monthIn} note="Confirmed customer collections" />
      <Metric label="Paid out this month" value={finance.monthOut} note="Payroll, suppliers, expenses and refunds" />
      <Metric label="Net movement this month" value={finance.monthIn - finance.monthOut} note="Recorded cash movement" />
      <Metric label="Customer balances due" value={finance.customerDue} note={finance.receivables.length + ' sale(s) with a balance'} tone="fd-warning-card" />
    </div>
    <div className="fd-quick-totals">
      <div><span>Paid to employees this month</span><strong>{money(monthPayroll)}</strong></div>
      <div><span>Paid to suppliers this month</span><strong>{money(monthSuppliers)}</strong></div>
      <div><span>Business expenses paid this month</span><strong>{money(monthExpenses)}</strong></div>
      <div><span>Customer refunds this month</span><strong>{money(monthRefunds)}</strong></div>
    </div>
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Daily money paid out</h3><p>Payroll, supplier, expense and refund payments for the last 14 days.</p></div><strong>{money(total(lastSevenDays))}</strong></header>
        <div className="fd-bars">{finance.dayRows.slice(-7).reverse().map((day) => <div className="fd-bar-row" key={day.key}><time>{dateLabel(day.key)}</time><div><span style={{ width: (day.amount / maxSpend * 100) + '%' }} /></div><strong>{money(day.amount)}</strong><small className="fd-bar-detail">Payroll {money(day.payroll)} · Suppliers {money(day.suppliers)} · Expenses {money(day.expenses)} · Refunds {money(day.refunds)}</small></div>)}</div>
        <div className="fd-key"><span>Payroll {money(total(lastSevenDays, 'payroll'))}</span><span>Suppliers {money(total(lastSevenDays, 'suppliers'))}</span><span>Expenses {money(total(lastSevenDays, 'expenses'))}</span><span>Refunds {money(total(lastSevenDays, 'refunds'))}</span></div>
      </section>
      <section className="fd-panel"><header><div><h3>Upcoming payments and overdue balances</h3><p>Approved amounts still waiting to be paid.</p></div><strong>{finance.obligations.length} items</strong></header>
        {finance.obligations.slice(0, 9).map((p) => <article className="fd-obligation" key={p.id}><div><strong>{p.who}</strong><small>{p.kind} · {p.reference}</small><small>{p.detail}</small><Due date={p.due} today={today} /></div><b>{money(p.amount)}</b></article>)}
        {!finance.obligations.length && <div className="fd-empty">No approved balances are waiting for payment.</div>}
      </section>
    </div>
    {showPayroll && <section className="fd-panel"><header><div><h3>Employee salary balances</h3><p>Net amount, every completed payment, remaining balance and pay-period deadline.</p></div><strong>{money(total(finance.payrollDue, 'balance'))} due</strong></header>
      <div className="fd-table-scroll"><table className="fd-table"><thead><tr><th>Employee</th><th>Pay period</th><th>Net salary</th><th>Paid so far</th><th>Balance due</th><th>Deadline</th><th>Status</th></tr></thead>
      <tbody>{finance.payrollRows.filter((p) => ['approved', 'partially_paid', 'paid'].includes(p.status)).map((p) => <tr key={p.id}><td><strong>{p.employee}</strong><small>{p.payroll_number}</small></td><td>{dateLabel(p.pay_period_start)} to {dateLabel(p.pay_period_end)}</td><td>{money(p.net_salary)}</td><td>{money(p.paid)}</td><td className={p.balance ? 'fd-negative' : 'fd-positive'}>{money(p.balance)}</td><td><strong>{dateLabel(p.due)}</strong><small><Due date={p.due} today={today} /></small></td><td>{titleCase(p.status)}</td></tr>)}
      {!finance.payrollRows.some((p) => ['approved', 'partially_paid', 'paid'].includes(p.status)) && <tr><td colSpan="7" className="fd-empty">No approved payroll records.</td></tr>}</tbody></table></div>
      {finance.payrollPending.length > 0 && <p className="fd-note">{finance.payrollPending.length} draft or pending approval payroll record(s), totalling {money(total(finance.payrollPending, 'net_salary'))}, are excluded from approved payments due.</p>}
    </section>}
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Supplier invoices and balances</h3><p>Invoice value, completed payments and remaining balance.</p></div><strong>{money(total(finance.invoiceDue, 'balance'))}</strong></header>
        <div className="fd-table-scroll"><table className="fd-table"><thead><tr><th>Supplier / invoice</th><th>Total</th><th>Paid</th><th>Balance</th><th>Due</th></tr></thead><tbody>
          {finance.invoiceDue.slice(0, 10).map((p) => <tr key={p.id}><td><strong>{p.supplier}</strong><small>{p.invoice_number}</small></td><td>{money(p.total_amount)}</td><td>{money(p.paid)}</td><td className="fd-negative">{money(p.balance)}</td><td><strong>{dateLabel(p.due)}</strong><small><Due date={p.due} today={today} /></small></td></tr>)}
          {!finance.invoiceDue.length && <tr><td colSpan="5" className="fd-empty">No unpaid supplier invoices.</td></tr>}
        </tbody></table></div>
      </section>
      <section className="fd-panel"><header><div><h3>Expenses waiting for action</h3><p>Expenses awaiting approval and expenses approved but not paid.</p></div></header>
        <div className="fd-two-metrics"><div><span>Awaiting approval</span><strong>{money(total(finance.expensesPending))}</strong><small>{finance.expensesPending.length} record(s)</small></div><div><span>Approved, unpaid</span><strong>{money(total(finance.expensesApproved))}</strong><small>{finance.expensesApproved.length} record(s)</small></div></div>
        {[...finance.expensesApproved, ...finance.expensesPending].slice(0, 8).map((p) => <article className="fd-obligation" key={p.id}><div><strong>{p.description || p.category}</strong><small>{p.expense_number} · {p.category}</small><small>{p.paid_to || 'Payee not recorded'} · {dateLabel(p.expense_date)}</small><span className="fd-flow">{titleCase(p.status)}</span></div><b>{money(p.amount)}</b></article>)}
        {!finance.expensesApproved.length && !finance.expensesPending.length && <div className="fd-empty">No expenses are waiting for approval or payment.</div>}
      </section>
    </div>
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Open purchase commitments</h3><p>Uninvoiced sent or partially received order value, kept separate from invoice balances.</p></div><strong>{money(finance.openOrderValue)}</strong></header>
        {finance.openOrders.slice(0, 8).map((p) => <article className="fd-obligation" key={p.id}><div><strong>{p.supplier}</strong><small>{p.order_number} · {titleCase(p.status)}</small><small>Expected {dateLabel(p.expected_delivery_date)}</small></div><b>{money(p.unbilled)}</b></article>)}
        {!finance.openOrders.length && <div className="fd-empty">No open purchase orders.</div>}
      </section>
      <section className="fd-panel"><header><div><h3>Customer balances to collect</h3><p>Sales with an amount still outstanding.</p></div><strong>{money(finance.customerDue)}</strong></header>
        <div className="fd-table-scroll"><table className="fd-table"><thead><tr><th>Sale / customer</th><th>Total</th><th>Received</th><th>Balance</th></tr></thead><tbody>
          {finance.receivables.slice(0, 8).map((p) => <tr key={p.id}><td><strong>{p.sale_number}</strong><small>{p.customer_name || 'Walk-in customer'}</small></td><td>{money(p.total_ugx)}</td><td>{money(p.amount_paid_ugx)}</td><td className="fd-negative">{money(Math.max(0, Number(p.total_ugx) - Number(p.amount_paid_ugx)))}</td></tr>)}
          {!finance.receivables.length && <tr><td colSpan="4" className="fd-empty">No outstanding customer balances.</td></tr>}
        </tbody></table></div>
      </section>
    </div>
    <section className="fd-panel"><header><div><h3>Recent money in and money out</h3><p>Confirmed customer receipts and completed payout transactions.</p></div><strong>{finance.ledger.length} transactions</strong></header><Ledger rows={finance.ledger.slice(0, 15)} /></section>
    <p className="fd-footnote">These figures show recorded cash movement, not a live bank or cash-on-hand balance. Opening balances and account balances are not tracked in this POS yet.</p>
  </section>

  return <section className="financial-dashboard fd-analysis">
    <header className="fd-heading"><div><span className="fd-eyebrow">BUSINESS PERFORMANCE</span><h2>Financial Analysis</h2><p>Analyse money received, payouts, costs, payroll obligations, supplier debt and customer balances.</p></div>
      <nav className="fd-periods">{[['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['365', '12 months'], ['all', 'All records']].map(([value, label]) => <button key={value} className={period === value ? 'selected' : ''} onClick={() => setPeriod(value)} type="button">{label}</button>)}</nav>
    </header>
    <p className="fd-range">{period === 'all' ? 'All available recorded transactions' : dateLabel(start) + ' to ' + dateLabel(today)}</p>
    <div className="fd-metrics"><Metric label="Confirmed money received" value={rangeIn} note="Customer receipts" tone="fd-positive-card" /><Metric label="Completed money paid out" value={rangeOut} note="Payroll, suppliers, expenses and refunds" tone="fd-negative-card" /><Metric label="Net cash movement" value={rangeIn - rangeOut} note="Receipts less payouts" /><Metric label="Outstanding obligations" value={total(finance.obligations)} note="Current approved unpaid commitments" tone="fd-warning-card" /></div>
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Money paid out by category</h3><p>Completed payouts in the selected period.</p></div></header>
        {categories.map((p) => <div className="fd-category" key={p.name}><div><strong>{p.name}</strong><b>{money(p.amount)}</b></div><div className="fd-track"><span style={{ width: (rangeOut ? p.amount / rangeOut * 100 : 0) + '%' }} /></div><small>{rangeOut ? (p.amount / rangeOut * 100).toFixed(1) : '0.0'}% of outgoing payments</small></div>)}
        {!categories.length && <div className="fd-empty">No payout activity in this period.</div>}
      </section>
      <section className="fd-panel"><header><div><h3>Payment methods</h3><p>How recorded cash entered or left the business.</p></div></header>
        {Object.entries(methods).sort((a, b) => b[1] - a[1]).map(([key, value]) => <div className="fd-method" key={key}><span>{key}</span><strong>{money(value)}</strong></div>)}
        {!Object.keys(methods).length && <div className="fd-empty">No payment method records.</div>}
      </section>
    </div>
    <section className="fd-panel"><header><div><h3>Cash movement ledger</h3><p>Search receipts and completed payouts by person, category, reference or method.</p></div><strong>{filteredLedger.length} records</strong></header>
      <input className="fd-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search financial transactions" />
      <Ledger rows={filteredLedger.slice(0, showAll ? 1000 : 100)} />
      {filteredLedger.length > 100 && <button className="fd-more" type="button" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Show fewer' : 'Show up to 1,000 records'}</button>}
    </section>
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Payroll balances</h3><p>Approved salaries, payments made and due dates.</p></div><strong>{money(total(finance.payrollDue, 'balance'))}</strong></header>
        {showPayroll ? finance.payrollDue.map((p) => <article className="fd-obligation" key={p.id}><div><strong>{p.employee}</strong><small>{p.payroll_number} · {dateLabel(p.pay_period_start)} to {dateLabel(p.pay_period_end)}</small><small>{money(p.paid)} paid of {money(p.net_salary)}</small><Due date={p.due} today={today} /></div><b>{money(p.balance)}</b></article>) : <div className="fd-empty">Detailed payroll is restricted to Owner and Manager roles.</div>}
        {showPayroll && !finance.payrollDue.length && <div className="fd-empty">No outstanding approved payroll balances.</div>}
      </section>
      <section className="fd-panel"><header><div><h3>Supplier balances</h3><p>Outstanding invoice totals and due dates.</p></div><strong>{money(total(finance.invoiceDue, 'balance'))}</strong></header>
        {finance.invoiceDue.map((p) => <article className="fd-obligation" key={p.id}><div><strong>{p.supplier}</strong><small>{p.invoice_number} · {money(p.paid)} paid of {money(p.total_amount)}</small><Due date={p.due} today={today} /></div><b>{money(p.balance)}</b></article>)}
        {!finance.invoiceDue.length && <div className="fd-empty">No unpaid supplier invoices.</div>}
      </section>
    </div>
    <div className="fd-columns">
      <section className="fd-panel"><header><div><h3>Expense approval and payment queue</h3><p>Do not confuse approval with actual payment.</p></div></header><div className="fd-two-metrics"><div><span>Awaiting approval</span><strong>{money(total(finance.expensesPending))}</strong></div><div><span>Approved, unpaid</span><strong>{money(total(finance.expensesApproved))}</strong></div></div></section>
      <section className="fd-panel"><header><div><h3>Purchasing commitments</h3><p>Uninvoiced value on open purchase orders.</p></div></header><Metric label="Open order value" value={finance.openOrderValue} note={finance.openOrders.length + ' open order(s)'} /></section>
    </div>
    <p className="fd-footnote">Cash movement includes confirmed customer receipts and completed payout records. The POS does not yet track opening bank balances or live cash account balances.</p>
  </section>
}
