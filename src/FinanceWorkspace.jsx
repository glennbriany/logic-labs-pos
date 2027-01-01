import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'
import './FinanceWorkspace.css'

const money = (value) => new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(Number(value || 0))
const today = () => {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const dateLabel = (value) => value ? new Date(String(value).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-UG', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not set'
const pages = [['Overview','◫'],['Accounts & Cash','▣'],['Transactions','↔'],['Receivables & Payables','⇄'],['Expenses & Payroll','▤'],['Capital & Opening Balances','◈'],['Financial Statements','▥'],['Period Closing','▦'],['Corrections & Approvals','✓']]
const initialForm = { entryType:'income', entryDate:today(), amount:'', memo:'', reference:'', debitAccountId:'', creditAccountId:'', file:null }
const statusLabel = (s) => ({draft:'Draft',submitted:'Awaiting review',posted:'Posted',rejected:'Rejected',reversed:'Reversed',pending:'Awaiting approval',approved:'Approved',closed:'Closed',open:'Open'}[s] || String(s || 'Unknown').replaceAll('_',' '))

function Status({ value }) { return <span className={'fw-status fw-status-' + value}>{statusLabel(value)}</span> }
function Metric({ label, value, note, tone = 'neutral' }) {
  return <article className={'fw-metric fw-tone-' + tone}><span>{label}</span><strong>{typeof value === 'string' ? value : money(value)}</strong>{note && <small>{note}</small>}</article>
}
function Field({ label, children }) { return <label className="fw-field"><span>{label}</span>{children}</label> }

export default function FinanceWorkspace({ shopId, role = 'accountant' }) {
  const canApprove = role === 'owner' || role === 'manager'
  const [page, setPage] = useState('Overview')
  const [data, setData] = useState({ accounts:[], entries:[], lines:[], periods:[], corrections:[], sessions:[], documents:[], expenses:[], payroll:[], settings:null, sourceHealth:null, receivables:[], supplierInvoices:[] })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [currentUserId, setCurrentUserId] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState(initialForm)
  const [openingDate, setOpeningDate] = useState(today())
  const [openingInputs, setOpeningInputs] = useState({})
  const [sessionAccountId, setSessionAccountId] = useState('')
  const [openingFloat, setOpeningFloat] = useState('')
  const [cashCounts, setCashCounts] = useState({})
  const [correctionTarget, setCorrectionTarget] = useState(null)
  const [correctionLines, setCorrectionLines] = useState([])
  const [correctionReference, setCorrectionReference] = useState('')
  const [correctionMemo, setCorrectionMemo] = useState('')
  const [correctionDate, setCorrectionDate] = useState(today())
  const [correctionReason, setCorrectionReason] = useState('')
  const [statementStart, setStatementStart] = useState(today().slice(0,7) + '-01')
  const [statementEnd, setStatementEnd] = useState(today())
  const [statementMode, setStatementMode] = useState('Balance Sheet')
  const [periodNotes, setPeriodNotes] = useState({})
  const [reviewNotes, setReviewNotes] = useState({})

  async function loadData() {
    if (!shopId) return
    setLoading(true)
    setError('')
    try {
      const authUser = await supabase.auth.getUser()
      if (authUser.error) throw authUser.error
      setCurrentUserId(authUser.data.user?.id || '')
      const setup = await supabase.rpc('initialize_financial_chart', { p_shop_id:shopId })
      if (setup.error) throw setup.error
      const generated = await supabase.rpc('ensure_financial_periods', { p_shop_id:shopId, p_as_of_date:today() })
      if (generated.error) throw generated.error
      const results = await Promise.all([
        supabase.from('financial_accounts').select('*').eq('shop_id',shopId).eq('is_active',true).order('code'),
        supabase.from('financial_journal_entries').select('*').eq('shop_id',shopId).order('entry_date',{ascending:false}).limit(500),
        supabase.from('financial_journal_lines').select('*').eq('shop_id',shopId).limit(4000),
        supabase.from('financial_periods').select('*').eq('shop_id',shopId).order('start_date',{ascending:false}).limit(250),
        supabase.from('financial_correction_requests').select('*').eq('shop_id',shopId).order('created_at',{ascending:false}).limit(250),
        supabase.from('financial_cash_sessions').select('*').eq('shop_id',shopId).order('opened_at',{ascending:false}).limit(100),
        supabase.from('financial_documents').select('*').eq('shop_id',shopId).order('created_at',{ascending:false}).limit(500),
        supabase.from('business_expenses').select('id,expense_number,category,description,amount,expense_date,status,paid_at').eq('shop_id',shopId).order('expense_date',{ascending:false}).limit(500),
        supabase.from('payroll_records').select('id,payroll_number,pay_period_start,pay_period_end,net_salary,status').eq('shop_id',shopId).order('pay_period_end',{ascending:false}).limit(500),
        supabase.from('shop_finance_settings').select('*').eq('shop_id',shopId).maybeSingle(),
        supabase.rpc('get_financial_source_health',{ p_shop_id:shopId }),
        supabase.from('sales').select('id,sale_number,customer_name,customer_phone,total_ugx,amount_paid_ugx,status,created_at,completed_at').eq('shop_id',shopId).in('status',['completed','partially_paid']).order('created_at',{ascending:false}).limit(500),
        supabase.from('supplier_invoices').select('id,record_number,invoice_number,supplier_id,invoice_date,due_date,total_amount,amount_paid,status,suppliers!supplier_invoices_supplier_shop_fk(company_name)').eq('shop_id',shopId).order('invoice_date',{ascending:false}).limit(500),
      ])
      const failure = results.find((result) => result.error)
      if (failure) throw failure.error
      setData({
        accounts:results[0].data || [], entries:results[1].data || [], lines:results[2].data || [],
        periods:results[3].data || [], corrections:results[4].data || [], sessions:results[5].data || [],
        documents:results[6].data || [], expenses:results[7].data || [], payroll:results[8].data || [],
        settings:results[9].data || null,
        sourceHealth:results[10].data || null,
        receivables:results[11].data || [],
        supplierInvoices:results[12].data || [],
      })
    } catch (loadError) {
      setError(loadError.message || 'Could not load the Finance Centre.')
    } finally { setLoading(false) }
  }

  useEffect(() => { loadData() }, [shopId])

  const entryMap = useMemo(() => new Map(data.entries.map((entry) => [entry.id,entry])), [data.entries])
  const linesByEntry = useMemo(() => {
    const map = new Map()
    data.lines.forEach((line) => {
      const rows = map.get(line.journal_entry_id) || []
      rows.push(line)
      map.set(line.journal_entry_id,rows)
    })
    return map
  }, [data.lines])

  const accountBalances = useMemo(() => data.accounts.map((account) => {
    const lines = data.lines.filter((line) => {
      const entry = entryMap.get(line.journal_entry_id)
      return line.account_id === account.id && entry?.status === 'posted' && entry.entry_date <= today()
    })
    const debits = lines.reduce((sum,line) => sum + Number(line.debit_ugx || 0),0)
    const credits = lines.reduce((sum,line) => sum + Number(line.credit_ugx || 0),0)
    return { ...account, debits, credits, balance:account.normal_balance === 'debit' ? debits - credits : credits - debits }
  }), [data.accounts,data.lines,entryMap])

  const totals = useMemo(() => {
    const sum = (test) => accountBalances.filter(test).reduce((n,a) => n + a.balance,0)
    const revenue = sum((a) => a.account_type === 'revenue')
    const expenses = sum((a) => a.account_type === 'expense')
    const cogs = sum((a) => a.account_subtype === 'cost_of_goods_sold')
    const grossProfit = revenue - cogs
    const netProfit = revenue - expenses
    return {
      assets:sum((a) => a.account_type === 'asset'),
      currentAssets:sum((a) => a.account_type === 'asset' && a.is_current),
      liabilities:sum((a) => a.account_type === 'liability'),
      currentLiabilities:sum((a) => a.account_type === 'liability' && a.is_current),
      equity:sum((a) => a.account_type === 'equity') + netProfit,
      cash:sum((a) => a.is_cash_account),
      revenue,expenses,grossProfit,netProfit,
      workingCapital:sum((a) => a.account_type === 'asset' && a.is_current) - sum((a) => a.account_type === 'liability' && a.is_current),
      grossMargin:revenue > 0 ? grossProfit / revenue * 100 : 0,
      netMargin:revenue > 0 ? netProfit / revenue * 100 : 0,
    }
  }, [accountBalances])

  const openingEntry = data.entries.find((entry) => entry.source_type === 'opening_balance')
  const pendingEntries = data.entries.filter((entry) => entry.status === 'submitted')
  const pendingCorrections = data.corrections.filter((item) => item.status === 'pending')
  const sourceHealth = data.sourceHealth || {}
  const outstandingSales = data.receivables.filter((sale) => !['cancelled','refunded'].includes(sale.status) && Number(sale.total_ugx || 0) > Number(sale.amount_paid_ugx || 0))
  const outstandingInvoices = data.supplierInvoices.filter((invoice) => !['cancelled','draft','paid'].includes(invoice.status) && Number(invoice.total_amount || 0) > Number(invoice.amount_paid || 0))
  const cashAccounts = data.accounts.filter((account) => account.is_cash_account)
  const selectableAccounts = data.accounts.filter((account) => account.is_active)
  const accountName = (id) => data.accounts.find((account) => account.id === id)?.name || 'Unknown account'
  const accountCode = (code) => data.accounts.find((account) => account.code === code)
  const amountForEntry = (entry) => (linesByEntry.get(entry?.id) || []).reduce((sum,line) => sum + Number(line.debit_ugx || 0),0)

  useEffect(() => {
    if (!openingEntry || !['draft','rejected'].includes(openingEntry.status)) return
    const values = {}
    ;(linesByEntry.get(openingEntry.id) || []).forEach((line) => {
      const account = data.accounts.find((item) => item.id === line.account_id)
      if (account && account.code !== '3000') {
        const amount = Number(line.debit_ugx || line.credit_ugx || 0)
        values[account.code] = String(amount)
      }
    })
    setOpeningInputs(values)
    setOpeningDate(openingEntry.entry_date || today())
  }, [openingEntry?.id, openingEntry?.status, data.lines, data.accounts])

  function defaultForm(type = 'income') {
    const cash = accountCode('1000') || cashAccounts[0]
    const bank = accountCode('1010') || cash
    const income = accountCode('4000')
    const expense = accountCode('6500')
    const capital = accountCode('3000')
    const config = {
      income:{ debitAccountId:cash?.id || '',creditAccountId:income?.id || '' },
      expense:{ debitAccountId:expense?.id || '',creditAccountId:cash?.id || '' },
      transfer:{ debitAccountId:bank?.id || '',creditAccountId:cash?.id || '' },
      capital:{ debitAccountId:cash?.id || '',creditAccountId:capital?.id || '' },
      adjustment:{ debitAccountId:cash?.id || '',creditAccountId:income?.id || '' },
    }
    return { ...initialForm,...config[type],entryType:type }
  }

  function openNewRecord(type = 'income') {
    setEditingId('')
    setForm(defaultForm(type))
    setShowForm(true)
    setPage('Transactions')
  }

  function editDraft(entry) {
    const lines = linesByEntry.get(entry.id) || []
    if (lines.length !== 2) {
      setNotice('This draft has multiple journal lines. Ask the accountant to correct the journal structure before editing.')
      return
    }
    const debit = lines.find((line) => Number(line.debit_ugx) > 0)
    const credit = lines.find((line) => Number(line.credit_ugx) > 0)
    setEditingId(entry.id)
    setForm({
      entryType:entry.source_type === 'manual' ? 'adjustment' : entry.source_type,
      entryDate:entry.entry_date,amount:String(amountForEntry(entry)),memo:entry.memo || '',
      reference:entry.reference || '',debitAccountId:debit?.account_id || '',
      creditAccountId:credit?.account_id || '',file:null,
    })
    setShowForm(true)
    setPage('Transactions')
  }

  async function saveRecord(submitAfterSave = false) {
    const amount = Number(form.amount)
    if (!form.entryDate || !form.memo.trim() || !Number.isSafeInteger(amount) || amount <= 0 ||
      !form.debitAccountId || !form.creditAccountId || form.debitAccountId === form.creditAccountId) {
      setNotice('Enter a valid date, description, whole UGX amount and two different accounts.')
      return
    }
    setBusy(true)
    setNotice('')
    try {
      let entryId = editingId
      const fields = { entry_date:form.entryDate,source_type:form.entryType,memo:form.memo.trim(),reference:form.reference.trim() || null }
      if (entryId) {
        const updated = await supabase.from('financial_journal_entries').update(fields).eq('id',entryId).eq('shop_id',shopId).select('id').single()
        if (updated.error) throw updated.error
        const removed = await supabase.from('financial_journal_lines').delete().eq('journal_entry_id',entryId).eq('shop_id',shopId)
        if (removed.error) throw removed.error
      } else {
        const inserted = await supabase.from('financial_journal_entries').insert({ shop_id:shopId,...fields,status:'draft' }).select('id').single()
        if (inserted.error) throw inserted.error
        entryId = inserted.data.id
      }
      const lines = [
        { shop_id:shopId,journal_entry_id:entryId,account_id:form.debitAccountId,line_number:1,description:form.memo.trim(),debit_ugx:amount,credit_ugx:0 },
        { shop_id:shopId,journal_entry_id:entryId,account_id:form.creditAccountId,line_number:2,description:form.memo.trim(),debit_ugx:0,credit_ugx:amount },
      ]
      const lineResult = await supabase.from('financial_journal_lines').insert(lines)
      if (lineResult.error) throw lineResult.error
      if (form.file) {
        const safeName = form.file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100)
        const objectPath = shopId + '/' + entryId + '/' + Date.now() + '-' + safeName
        const upload = await supabase.storage.from('finance-documents').upload(objectPath,form.file,{ contentType:form.file.type || 'application/octet-stream',upsert:false })
        if (upload.error) throw upload.error
        const document = await supabase.from('financial_documents').insert({
          shop_id:shopId,journal_entry_id:entryId,object_path:objectPath,file_name:form.file.name,
          mime_type:form.file.type || 'application/octet-stream',file_size:form.file.size,
        })
        if (document.error) {
          await supabase.storage.from('finance-documents').remove([objectPath])
          throw document.error
        }
      }
      if (submitAfterSave) {
        const submitted = await supabase.rpc('submit_financial_entry',{ p_shop_id:shopId,p_entry_id:entryId })
        if (submitted.error) throw submitted.error
        setNotice('Record submitted for review.')
      } else setNotice('Draft saved. You can still edit this record before submission.')
      setShowForm(false)
      setEditingId('')
      setForm(initialForm)
      await loadData()
    } catch (saveError) {
      setNotice(saveError.message || 'The financial record could not be saved.')
    } finally { setBusy(false) }
  }

  async function submitDraft(entry) {
    setBusy(true)
    try {
      const result = await supabase.rpc('submit_financial_entry',{ p_shop_id:shopId,p_entry_id:entry.id })
      if (result.error) throw result.error
      setNotice(entry.entry_number + ' submitted for review.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Unable to submit this entry.') }
    finally { setBusy(false) }
  }

  async function withdrawEntry(entry) {
    setBusy(true)
    try {
      const result = await supabase.rpc('withdraw_financial_entry',{ p_shop_id:shopId,p_entry_id:entry.id })
      if (result.error) throw result.error
      setNotice('Entry withdrawn to draft. Correct it and submit again within the correction window.')
      await loadData()
      editDraft({ ...entry,status:'draft' })
    } catch (actionError) { setNotice(actionError.message || 'Unable to withdraw this entry.') }
    finally { setBusy(false) }
  }

  async function reviewEntry(entry,decision) {
    setBusy(true)
    try {
      const result = await supabase.rpc('review_financial_entry',{
        p_shop_id:shopId,p_entry_id:entry.id,p_decision:decision,p_notes:reviewNotes[entry.id] || null,
      })
      if (result.error) throw result.error
      setNotice(entry.entry_number + (decision === 'approve' ? ' approved and posted.' : ' rejected.'))
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Unable to review this entry.') }
    finally { setBusy(false) }
  }

  function startCorrection(entry) {
    setCorrectionTarget(entry)
    setCorrectionLines((linesByEntry.get(entry.id) || []).map((line) => ({ account_id:line.account_id,description:line.description || entry.memo,debit_ugx:String(line.debit_ugx || 0),credit_ugx:String(line.credit_ugx || 0) })))
    setCorrectionReference(entry.reference || '')
    setCorrectionMemo(entry.memo || '')
    setCorrectionDate(entry.entry_date || today())
    setCorrectionReason('')
  }

  async function submitCorrection() {
    if (!correctionTarget || !correctionReason.trim()) { setNotice('Enter a reason for the correction.'); return }
    if (correctionLines.length < 2) { setNotice('A corrected journal needs at least two lines.'); return }
    const proposedLines = correctionLines.map((line) => ({
      account_id:line.account_id,
      description:String(line.description || correctionMemo).trim(),
      debit_ugx:Number(line.debit_ugx || 0),
      credit_ugx:Number(line.credit_ugx || 0),
    }))
    const debitTotal = proposedLines.reduce((sum,line) => sum + line.debit_ugx,0)
    const creditTotal = proposedLines.reduce((sum,line) => sum + line.credit_ugx,0)
    const validLines = proposedLines.every((line) =>
      line.account_id && Number.isSafeInteger(line.debit_ugx) && Number.isSafeInteger(line.credit_ugx) &&
      line.debit_ugx >= 0 && line.credit_ugx >= 0 &&
      ((line.debit_ugx > 0 && line.credit_ugx === 0) || (line.credit_ugx > 0 && line.debit_ugx === 0))
    )
    if (!validLines || debitTotal <= 0 || debitTotal !== creditTotal) {
      setNotice('Corrected journal lines must contain whole UGX values and equal debit and credit totals.')
      return
    }
    setBusy(true)
    try {
      const result = await supabase.rpc('request_financial_correction',{
        p_shop_id:shopId,p_entry_id:correctionTarget.id,p_proposed_entry_date:correctionDate,
        p_proposed_memo:correctionMemo.trim(),p_proposed_reference:correctionReference.trim() || null,
        p_proposed_lines:proposedLines,p_reason:correctionReason.trim(),
      })
      if (result.error) throw result.error
      setCorrectionTarget(null)
      setNotice('Correction request sent. An Owner or Manager must review it.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Correction request failed.') }
    finally { setBusy(false) }
  }

  async function reviewCorrection(item,decision) {
    setBusy(true)
    try {
      const result = await supabase.rpc('review_financial_correction',{
        p_shop_id:shopId,p_request_id:item.id,p_decision:decision,p_notes:reviewNotes[item.id] || null,
      })
      if (result.error) throw result.error
      setNotice(decision === 'approve' ? 'Correction approved. Original entry reversed and corrected entry posted.' : 'Correction request rejected.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Unable to review the correction.') }
    finally { setBusy(false) }
  }

  async function saveOpeningBalances() {
    if (openingEntry && !['draft','rejected'].includes(openingEntry.status)) {
      setNotice('The opening balance is already submitted or posted. Withdraw a pending submission within its correction window or request an authorized correction after posting.')
      return
    }
    const lines = []
    let assets = 0
    let liabilities = 0
    ;['1000','1010','1020','1090','1100','1200','1300','1500'].forEach((code) => {
      const amount = Number(openingInputs[code] || 0)
      const account = accountCode(code)
      if (amount > 0 && account) {
        assets += amount
        lines.push({ shop_id:shopId,account_id:account.id,line_number:lines.length + 1,description:'Opening balance',debit_ugx:amount,credit_ugx:0 })
      }
    })
    ;['2000','2050','2100','2200','2300','2400'].forEach((code) => {
      const amount = Number(openingInputs[code] || 0)
      const account = accountCode(code)
      if (amount > 0 && account) {
        liabilities += amount
        lines.push({ shop_id:shopId,account_id:account.id,line_number:lines.length + 1,description:'Opening balance',debit_ugx:0,credit_ugx:amount })
      }
    })
    const netCapital = assets - liabilities
    const capital = accountCode('3000')
    if (netCapital > 0 && capital) lines.push({ shop_id:shopId,account_id:capital.id,line_number:lines.length + 1,description:'Opening owner capital',debit_ugx:0,credit_ugx:netCapital })
    if (netCapital < 0 && capital) lines.push({ shop_id:shopId,account_id:capital.id,line_number:lines.length + 1,description:'Opening deficit',debit_ugx:Math.abs(netCapital),credit_ugx:0 })
    const debits = lines.reduce((sum,line) => sum + line.debit_ugx,0)
    const credits = lines.reduce((sum,line) => sum + line.credit_ugx,0)
    if (lines.length < 2 || debits <= 0 || debits !== credits) {
      setNotice('Enter opening assets and/or liabilities. The opening position must contain at least two balanced lines.')
      return
    }
    setBusy(true)
    try {
      let entryId = openingEntry?.id
      if (openingEntry?.status === 'rejected') {
        const reopened = await supabase.rpc('withdraw_financial_entry',{ p_shop_id:shopId,p_entry_id:openingEntry.id })
        if (reopened.error) throw reopened.error
      }
      if (entryId) {
        const updated = await supabase.from('financial_journal_entries').update({
          entry_date:openingDate,memo:'Opening financial position as at ' + openingDate,
          reference:'OPENING BALANCE',status:'draft',
        }).eq('id',entryId).eq('shop_id',shopId).select('id').single()
        if (updated.error) throw updated.error
        const removed = await supabase.from('financial_journal_lines').delete()
          .eq('journal_entry_id',entryId).eq('shop_id',shopId)
        if (removed.error) throw removed.error
      } else {
        const inserted = await supabase.from('financial_journal_entries').insert({
          shop_id:shopId,entry_date:openingDate,source_type:'opening_balance',
          memo:'Opening financial position as at ' + openingDate,reference:'OPENING BALANCE',status:'draft',
        }).select('id').single()
        if (inserted.error) throw inserted.error
        entryId = inserted.data.id
      }
      const insertedLines = await supabase.from('financial_journal_lines').insert(lines.map((line) => ({ ...line,journal_entry_id:entryId })))
      if (insertedLines.error) throw insertedLines.error
      const submitted = await supabase.rpc('submit_financial_entry',{ p_shop_id:shopId,p_entry_id:entryId })
      if (submitted.error) throw submitted.error
      setNotice('Opening balances submitted for review. Calculated opening capital: ' + money(netCapital))
      await loadData()
    } catch (actionError) {
      setNotice(actionError.message || 'Opening balances could not be saved.')
      await loadData()
    } finally { setBusy(false) }
  }

  async function openCashSession() {
    const float = Number(openingFloat)
    if (!sessionAccountId || !Number.isSafeInteger(float) || float < 0) { setNotice('Choose a cash account and enter a valid opening float.'); return }
    setBusy(true)
    try {
      const result = await supabase.from('financial_cash_sessions').insert({ shop_id:shopId,account_id:sessionAccountId,opening_float_ugx:float,status:'open' })
      if (result.error) throw result.error
      setOpeningFloat('')
      setNotice('Cash session opened.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Could not open the cash session.') }
    finally { setBusy(false) }
  }

  async function closeCashSession(session) {
    const counted = Number(cashCounts[session.id])
    if (!Number.isSafeInteger(counted) || counted < 0) { setNotice('Enter the physical cash count before closing this session.'); return }
    const movement = data.lines.reduce((sum,line) => {
      if (line.account_id !== session.account_id) return sum
      const entry = entryMap.get(line.journal_entry_id)
      if (entry?.status !== 'posted' || new Date(entry.posted_at || entry.created_at) < new Date(session.opened_at)) return sum
      return sum + Number(line.debit_ugx || 0) - Number(line.credit_ugx || 0)
    },0)
    const expected = Number(session.opening_float_ugx || 0) + movement
    setBusy(true)
    try {
      const result = await supabase.from('financial_cash_sessions').update({
        expected_cash_ugx:expected,counted_cash_ugx:counted,variance_ugx:counted - expected,
        status:'closed',closed_at:new Date().toISOString(),
      }).eq('id',session.id).eq('shop_id',shopId)
      if (result.error) throw result.error
      setNotice('Cash session closed. Variance: ' + money(counted - expected))
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Cash session could not be closed.') }
    finally { setBusy(false) }
  }

  async function reviewCashSession(session) {
    setBusy(true)
    try {
      const result = await supabase.rpc('review_financial_cash_session',{
        p_shop_id:shopId,p_session_id:session.id,p_notes:reviewNotes[session.id] || null,
      })
      if (result.error) throw result.error
      setNotice('Cash session reviewed. Variance: ' + money(session.variance_ugx))
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Unable to review this cash session.') }
    finally { setBusy(false) }
  }

  async function closePeriod(period) {
    setBusy(true)
    try {
      const result = await supabase.rpc('close_financial_period',{
        p_shop_id:shopId,p_period_id:period.id,p_notes:periodNotes[period.id] || null,
      })
      if (result.error) throw result.error
      setNotice(period.period_name + ' has been closed and its report snapshot saved.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'The accounting period could not be closed.') }
    finally { setBusy(false) }
  }

  async function saveFinanceSettings(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget).entries())
    const payload = {
      shop_id:shopId,financial_year_start_month:Number(values.financial_year_start_month),
      financial_year_start_day:Number(values.financial_year_start_day),
      correction_window_hours:Number(values.correction_window_hours),
      major_change_threshold_ugx:Number(values.major_change_threshold_ugx),
    }
    setBusy(true)
    try {
      const result = await supabase.from('shop_finance_settings').upsert(payload,{ onConflict:'shop_id' })
      if (result.error) throw result.error
      setNotice('Finance settings saved.')
      await loadData()
    } catch (actionError) { setNotice(actionError.message || 'Finance settings could not be saved.') }
    finally { setBusy(false) }
  }

  const statementBalances = data.accounts.map((account) => {
    const rows = data.lines.filter((line) => {
      const entry = entryMap.get(line.journal_entry_id)
      return line.account_id === account.id && entry?.status === 'posted' && entry.entry_date <= statementEnd
    })
    const debits = rows.reduce((sum,line) => sum + Number(line.debit_ugx || 0),0)
    const credits = rows.reduce((sum,line) => sum + Number(line.credit_ugx || 0),0)
    return { ...account,debits,credits,balance:account.normal_balance === 'debit' ? debits - credits : credits - debits }
  })
  const statementTotal = (test) => statementBalances.filter(test).reduce((sum,account) => sum + account.balance,0)
  const statementAssets = statementTotal((account) => account.account_type === 'asset')
  const statementLiabilities = statementTotal((account) => account.account_type === 'liability')
  const statementEquityAccounts = statementTotal((account) => account.account_type === 'equity')
  const cumulativeRevenue = statementTotal((account) => account.account_type === 'revenue')
  const cumulativeExpenses = statementTotal((account) => account.account_type === 'expense')
  const accumulatedProfit = cumulativeRevenue - cumulativeExpenses
  const statementEquity = statementEquityAccounts + accumulatedProfit
  const equityStatementLines = statementBalances.filter((account) => account.account_type === 'equity')
    .concat([{ id:'accumulated-profit',code:'',name:'Accumulated profit / (loss)',balance:accumulatedProfit }])
  const currentAssets = statementTotal((account) => account.account_type === 'asset' && account.is_current)
  const currentLiabilities = statementTotal((account) => account.account_type === 'liability' && account.is_current)
  const profitRows = data.lines.filter((line) => {
    const entry = entryMap.get(line.journal_entry_id)
    return entry?.status === 'posted' && entry.entry_date >= statementStart && entry.entry_date <= statementEnd
  })
  const profitByAccount = new Map()
  profitRows.forEach((line) => {
    const account = data.accounts.find((item) => item.id === line.account_id)
    if (!account || !['revenue','expense'].includes(account.account_type)) return
    const current = profitByAccount.get(account.id) || 0
    const movement = account.normal_balance === 'credit' ? Number(line.credit_ugx || 0) - Number(line.debit_ugx || 0) : Number(line.debit_ugx || 0) - Number(line.credit_ugx || 0)
    profitByAccount.set(account.id,current + movement)
  })
  const statementRevenue = data.accounts.filter((a) => a.account_type === 'revenue').reduce((s,a) => s + (profitByAccount.get(a.id) || 0),0)
  const statementExpenses = data.accounts.filter((a) => a.account_type === 'expense').reduce((s,a) => s + (profitByAccount.get(a.id) || 0),0)
  const statementProfit = statementRevenue - statementExpenses
  const statementCostOfSales = data.accounts.filter((a) => a.account_subtype === 'cost_of_goods_sold').reduce((sum,a) => sum + (profitByAccount.get(a.id) || 0),0)
  const statementGrossProfit = statementRevenue - statementCostOfSales
  const statementOperatingExpenses = statementExpenses - statementCostOfSales
  const cashAccountIds = new Set(data.accounts.filter((a) => a.is_cash_account).map((a) => a.id))
  const openingCash = data.lines.filter((line) => {
    const entry = entryMap.get(line.journal_entry_id)
    return cashAccountIds.has(line.account_id) && entry?.status === 'posted' && entry.entry_date < statementStart
  }).reduce((sum,line) => sum + Number(line.debit_ugx || 0) - Number(line.credit_ugx || 0),0)
  const periodCashRows = data.lines.filter((line) => {
    const entry = entryMap.get(line.journal_entry_id)
    return cashAccountIds.has(line.account_id) && entry?.status === 'posted' && entry.entry_date >= statementStart && entry.entry_date <= statementEnd
  })
  const netCashMovement = periodCashRows.reduce((sum,line) => sum + Number(line.debit_ugx || 0) - Number(line.credit_ugx || 0),0)
  const closingCash = openingCash + netCashMovement
  const cashMovementByType = { operating:0, investing:0, financing:0 }
  new Set(periodCashRows.map((line) => line.journal_entry_id)).forEach((entryId) => {
    const entryLines = data.lines.filter((line) => line.journal_entry_id === entryId)
    const cashDelta = entryLines.filter((line) => cashAccountIds.has(line.account_id))
      .reduce((sum,line) => sum + Number(line.debit_ugx || 0) - Number(line.credit_ugx || 0),0)
    const counterparts = entryLines.filter((line) => !cashAccountIds.has(line.account_id))
      .map((line) => data.accounts.find((account) => account.id === line.account_id)).filter(Boolean)
    if (counterparts.some((account) => account.account_type === 'equity' || account.account_subtype === 'loans')) cashMovementByType.financing += cashDelta
    else if (counterparts.some((account) => account.account_type === 'asset' && !account.is_current)) cashMovementByType.investing += cashDelta
    else cashMovementByType.operating += cashDelta
  })

  function downloadDocument(document) {
    supabase.storage.from('finance-documents').createSignedUrl(document.object_path,60)
      .then(({ data:signed,error:signedError }) => {
        if (signedError) throw signedError
        window.open(signed.signedUrl,'_blank','noopener,noreferrer')
      }).catch((downloadError) => setNotice(downloadError.message || 'Could not open the document.'))
  }

  if (loading) return <section className="finance-workspace"><div className="fw-loading">Preparing your financial records...</div></section>
  if (error) return <section className="finance-workspace"><div className="fw-error">{error}<button onClick={loadData}>Retry</button></div></section>

  return <section className="finance-workspace">
    <header className="fw-header">
      <div><span className="fw-eyebrow">STAGYON / FINANCE</span><h2>Finance Centre</h2><p>Accounting, cash control, financial statements and approvals.</p></div>
      <div className="fw-header-actions"><button className="fw-button fw-button-secondary" onClick={loadData}>Refresh</button><button className="fw-button fw-button-primary" onClick={() => openNewRecord('income')}>+ Record transaction</button></div>
    </header>
    <nav className="fw-nav" aria-label="Finance pages">
      {pages.map(([label,icon]) => <button key={label} className={page === label ? 'active' : ''} onClick={() => setPage(label)}>
        <span>{icon}</span>{label}{label === 'Corrections & Approvals' && (pendingEntries.length + pendingCorrections.length > 0) && <b>{pendingEntries.length + pendingCorrections.length}</b>}
      </button>)}
    </nav>
    {notice && <div className="fw-notice" role="status"><span>{notice}</span><button onClick={() => setNotice('')}>×</button></div>}

    {page === 'Overview' && <div className="fw-page">
      {(sourceHealth.opening_balance_status !== 'posted' || Number(sourceHealth.unposted_sales || 0) > 0 || Number(sourceHealth.unposted_payments || 0) > 0 || Number(sourceHealth.sale_item_lines_missing_cost || 0) > 0) && <div className="fw-notice fw-notice-warning">
        <span>Financial setup needs attention. Opening position: {statusLabel(sourceHealth.opening_balance_status || 'not_started')}. Unposted sales: {Number(sourceHealth.unposted_sales || 0)}. Unposted customer payments: {Number(sourceHealth.unposted_payments || 0)}. Sale lines without recorded purchase cost: {Number(sourceHealth.sale_item_lines_missing_cost || 0)} of {Number(sourceHealth.sale_item_lines || 0)}. Profit margins remain provisional until missing stock costs are reconciled.</span>
      </div>}
      <div className="fw-section-heading"><div><h3>Business financial position</h3><p>Figures are calculated from posted journal entries only.</p></div><Status value="posted"/></div>
      <div className="fw-metrics">
        <Metric label="Available money" value={totals.cash} note="Cash, bank and mobile money" tone={totals.cash > 0 ? 'green' : 'red'}/>
        <Metric label="Total assets" value={totals.assets} note="All recorded business assets" tone="blue"/>
        <Metric label="Net profit" value={totals.netProfit} note="Revenue less recorded expenses" tone={totals.netProfit >= 0 ? 'green' : 'red'}/>
        <Metric label="Working capital" value={totals.workingCapital} note="Current assets less current liabilities" tone={totals.workingCapital >= 0 ? 'green' : 'red'}/>
      </div>
      <div className="fw-metrics fw-metrics-three">
        <Metric label="Total liabilities" value={totals.liabilities} tone={totals.liabilities > 0 ? 'orange' : 'neutral'}/>
        <Metric label="Owner's equity" value={totals.equity} tone={totals.equity >= 0 ? 'green' : 'red'}/>
        <Metric label="Gross profit margin" value={totals.grossMargin.toFixed(1) + '%'} note={'Gross profit ' + money(totals.grossProfit)} tone={totals.grossMargin >= 25 ? 'green' : totals.grossMargin > 0 ? 'orange' : 'red'}/>
        <Metric label="Net profit margin" value={totals.netMargin.toFixed(1) + '%'} note={'Net profit ' + money(totals.netProfit)} tone={totals.netMargin > 10 ? 'green' : totals.netMargin > 0 ? 'orange' : 'red'}/>
      </div>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Ledger integration health</h3><p>Automatic postings from approved POS and finance source records.</p></div><Status value={Number(sourceHealth.unposted_sales || 0) + Number(sourceHealth.unposted_payments || 0) === 0 ? 'posted' : 'pending'}/></div>
        <div className="fw-check-row"><span>Completed and partially paid sales</span><b className="fw-blue">{Number(sourceHealth.completed_sales || 0)}</b></div>
        <div className="fw-check-row"><span>Customer payments posted</span><b className={Number(sourceHealth.unposted_payments || 0) === 0 ? 'fw-green' : 'fw-orange'}>{Number(sourceHealth.confirmed_payments || 0) - Number(sourceHealth.unposted_payments || 0)} / {Number(sourceHealth.confirmed_payments || 0)}</b></div>
        <div className="fw-check-row"><span>Sales without a ledger posting</span><b className={Number(sourceHealth.unposted_sales || 0) === 0 ? 'fw-green' : 'fw-red'}>{Number(sourceHealth.unposted_sales || 0)}</b></div>
        <div className="fw-check-row"><span>Sale lines missing purchase cost</span><b className={Number(sourceHealth.sale_item_lines_missing_cost || 0) === 0 ? 'fw-green' : 'fw-orange'}>{Number(sourceHealth.sale_item_lines_missing_cost || 0)} / {Number(sourceHealth.sale_item_lines || 0)}</b></div>
        <div className="fw-check-row"><span>Opening position</span><Status value={sourceHealth.opening_balance_status || 'draft'}/></div>
      </section>
      <div className="fw-columns">
        <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Account balances</h3><p>Current posted balances by account.</p></div><button onClick={() => setPage('Accounts & Cash')}>View accounts</button></div>
          {accountBalances.filter((a) => a.balance !== 0).slice(0,7).map((a) => <div className="fw-list-row" key={a.id}><div><strong>{a.name}</strong><small>{a.code} · {a.account_type}</small></div><b className={a.balance < 0 ? 'fw-red' : 'fw-green'}>{money(a.balance)}</b></div>)}
          {!accountBalances.some((a) => a.balance !== 0) && <div className="fw-empty">No opening balances or posted transactions yet.</div>}
        </section>
        <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Approval queue</h3><p>Transactions awaiting authorized review.</p></div><button onClick={() => setPage('Corrections & Approvals')}>Open queue</button></div>
          <div className="fw-queue-card"><span>Journal entries</span><strong>{pendingEntries.length}</strong><small>Submitted, not yet posted</small></div>
          <div className="fw-queue-card"><span>Correction requests</span><strong>{pendingCorrections.length}</strong><small>Changes awaiting approval</small></div>
          <div className="fw-queue-card"><span>Open cash sessions</span><strong>{data.sessions.filter((s) => s.status === 'open').length}</strong><small>Awaiting physical cash count</small></div>
        </section>
      </div>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Recent financial activity</h3><p>Latest drafts, submissions and posted records.</p></div><button onClick={() => setPage('Transactions')}>View all</button></div>
        <EntryTable entries={data.entries.slice(0,8)} linesByEntry={linesByEntry} accountName={accountName} onEdit={editDraft} onSubmit={submitDraft} onReview={reviewEntry} onCorrect={startCorrection} onWithdraw={withdrawEntry} currentUserId={currentUserId} canApprove={canApprove} busy={busy}/>
      </section>
    </div>}

    {page === 'Accounts & Cash' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Accounts and cash control</h3><p>See where business money is held and reconcile each cashier shift.</p></div></div>
      <section className="fw-panel"><h3>Chart of accounts</h3><div className="fw-table-wrap"><table className="fw-table"><thead><tr><th>Code</th><th>Account</th><th>Type</th><th>Classification</th><th>Current balance</th></tr></thead><tbody>
        {accountBalances.map((a) => <tr key={a.id}><td>{a.code}</td><td><strong>{a.name}</strong></td><td><span className={'fw-type fw-' + a.account_type}>{a.account_type}</span></td><td>{a.is_current ? 'Current' : 'Non-current'}{a.is_cash_account ? ' · Cash account' : ''}</td><td className={a.balance < 0 ? 'fw-red' : ''}>{money(a.balance)}</td></tr>)}
      </tbody></table></div></section>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Open a cash session</h3><p>Record the physical float at the start of a shift. This does not change business capital.</p></div></div>
        <div className="fw-form-grid">
          <Field label="Cash account"><select value={sessionAccountId || cashAccounts[0]?.id || ''} onChange={(e) => setSessionAccountId(e.target.value)}><option value="">Select account</option>{cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="Opening float (UGX)"><input type="number" min="0" step="1" value={openingFloat} onChange={(e) => setOpeningFloat(e.target.value)} placeholder="e.g. 100000"/></Field>
          <div className="fw-form-actions"><button className="fw-button fw-button-primary" onClick={openCashSession} disabled={busy}>Open cash session</button></div>
        </div>
      </section>
      <section className="fw-panel"><h3>Cash session register</h3>
        {data.sessions.length ? data.sessions.map((s) => <div className="fw-session-row" key={s.id}>
          <div className="fw-session-main"><strong>{s.session_number} · {accountName(s.account_id)}</strong><small>Opened {new Date(s.opened_at).toLocaleString('en-UG')} · Float {money(s.opening_float_ugx)}</small>
            {s.status !== 'open' && <small>Expected {money(s.expected_cash_ugx)} · Counted {money(s.counted_cash_ugx)} · Variance <b className={Number(s.variance_ugx) < 0 ? 'fw-red' : Number(s.variance_ugx) > 0 ? 'fw-orange' : 'fw-green'}>{money(s.variance_ugx)}</b></small>}
          </div><Status value={s.status}/>
          {s.status === 'open' && <div className="fw-close-cash"><input type="number" min="0" step="1" aria-label="Counted cash" placeholder="Counted cash" value={cashCounts[s.id] || ''} onChange={(e) => setCashCounts((current) => ({...current,[s.id]:e.target.value}))}/><button className="fw-button fw-button-secondary" onClick={() => closeCashSession(s)} disabled={busy}>Count and close</button></div>}
          {s.status === 'closed' && canApprove && currentUserId !== s.cashier_user_id && <div className="fw-review-actions"><input placeholder="Review note or variance explanation" value={reviewNotes[s.id] || ''} onChange={(e) => setReviewNotes((current) => ({...current,[s.id]:e.target.value}))}/><button className="fw-button fw-button-primary" onClick={() => reviewCashSession(s)} disabled={busy}>Review and sign off</button></div>}
        </div>) : <div className="fw-empty">No cash sessions have been opened.</div>}
      </section>
    </div>}

    {page === 'Transactions' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Financial transactions</h3><p>Draft, submit, review and trace every journal entry.</p></div><button className="fw-button fw-button-primary" onClick={() => openNewRecord('income')}>+ New record</button></div>
      {showForm && <section className="fw-panel fw-entry-form">
        <div className="fw-panel-heading"><div><h3>{editingId ? 'Edit draft record' : 'Create financial record'}</h3><p>You can freely correct a draft before submitting it.</p></div><button onClick={() => {setShowForm(false);setEditingId('')}}>Close</button></div>
        <div className="fw-form-grid">
          <Field label="Record type"><select value={form.entryType} onChange={(e) => setForm((current) => ({...current,...defaultForm(e.target.value),entryDate:current.entryDate,amount:current.amount,memo:current.memo,reference:current.reference,file:current.file}))}>
            <option value="income">Money received</option><option value="expense">Business expense</option><option value="transfer">Account transfer</option><option value="capital">Owner capital</option><option value="adjustment">Journal adjustment</option>
          </select></Field>
          <Field label="Transaction date"><input type="date" value={form.entryDate} onChange={(e) => setForm((c) => ({...c,entryDate:e.target.value}))}/></Field>
          <Field label="Amount (UGX)"><input type="number" min="1" step="1" value={form.amount} onChange={(e) => setForm((c) => ({...c,amount:e.target.value}))} placeholder="Enter amount"/></Field>
          <Field label="Reference number"><input value={form.reference} onChange={(e) => setForm((c) => ({...c,reference:e.target.value}))} placeholder="Receipt, invoice or reference"/></Field>
          <Field label="Debit account"><select value={form.debitAccountId} onChange={(e) => setForm((c) => ({...c,debitAccountId:e.target.value}))}><option value="">Select debit account</option>{selectableAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></Field>
          <Field label="Credit account"><select value={form.creditAccountId} onChange={(e) => setForm((c) => ({...c,creditAccountId:e.target.value}))}><option value="">Select credit account</option>{selectableAccounts.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></Field>
          <Field label="Description"><input value={form.memo} onChange={(e) => setForm((c) => ({...c,memo:e.target.value}))} placeholder="Explain the transaction"/></Field>
          <Field label="Receipt or supporting document"><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setForm((c) => ({...c,file:e.target.files?.[0] || null}))}/></Field>
        </div>
        <div className="fw-form-hint">Green marks positive or received money. Red marks losses or negative positions. Orange marks caution or pending reviews. Each journal must balance.</div>
        <div className="fw-form-actions"><button className="fw-button fw-button-secondary" disabled={busy} onClick={() => saveRecord(false)}>Save draft</button><button className="fw-button fw-button-primary" disabled={busy} onClick={() => saveRecord(true)}>Save and submit</button></div>
      </section>}
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Journal register</h3><p>{data.entries.length} records · Posted entries feed financial statements.</p></div></div>
        <EntryTable entries={data.entries} linesByEntry={linesByEntry} accountName={accountName} onEdit={editDraft} onSubmit={submitDraft} onReview={reviewEntry} onCorrect={startCorrection} onWithdraw={withdrawEntry} currentUserId={currentUserId} canApprove={canApprove} busy={busy}/>
      </section>
      <section className="fw-panel"><h3>Supporting documents</h3>
        {data.documents.length ? data.documents.map((doc) => <div className="fw-list-row" key={doc.id}><div><strong>{doc.file_name}</strong><small>{dateLabel(doc.created_at)} · {doc.mime_type}</small></div><button className="fw-button fw-button-secondary" onClick={() => downloadDocument(doc)}>Open file</button></div>) : <div className="fw-empty">No financial documents have been uploaded.</div>}
      </section>
    </div>}

    {page === 'Receivables & Payables' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Receivables and payables</h3><p>Outstanding balances recorded in the general ledger.</p></div></div>
      <div className="fw-metrics">
        <Metric label="Customer receivables" value={accountBalances.filter((a) => a.account_subtype === 'receivables').reduce((s,a) => s + a.balance,0)} tone="blue"/>
        <Metric label="Supplier payables" value={accountBalances.filter((a) => a.account_subtype === 'payables').reduce((s,a) => s + a.balance,0)} tone="orange"/>
        <Metric label="Payroll payable" value={accountBalances.filter((a) => a.account_subtype === 'payroll_payable').reduce((s,a) => s + a.balance,0)} tone="red"/>
        <Metric label="Other current liabilities" value={accountBalances.filter((a) => a.account_subtype === 'other_current').reduce((s,a) => s + a.balance,0)} tone="neutral"/>
      </div>
      <section className="fw-panel"><h3>Customer receivables</h3><p className="fw-muted">Unpaid balances from completed and partially paid sales.</p>
        {outstandingSales.length ? <div className="fw-table-wrap"><table className="fw-table"><thead><tr><th>Sale</th><th>Customer</th><th>Date</th><th>Sale value</th><th>Paid</th><th>Outstanding</th></tr></thead><tbody>
          {outstandingSales.map((sale) => <tr key={sale.id}><td><strong>{sale.sale_number}</strong></td><td>{sale.customer_name || sale.customer_phone || 'Walk-in customer'}</td><td>{dateLabel(sale.completed_at || sale.created_at)}</td><td>{money(sale.total_ugx)}</td><td>{money(sale.amount_paid_ugx)}</td><td className="fw-orange">{money(Math.max(0,Number(sale.total_ugx || 0)-Number(sale.amount_paid_ugx || 0)))}</td></tr>)}
        </tbody></table></div> : <div className="fw-empty">No outstanding customer balances.</div>}
      </section>
      <section className="fw-panel"><h3>Supplier payables</h3><p className="fw-muted">Outstanding amounts from supplier invoices.</p>
        {outstandingInvoices.length ? <div className="fw-table-wrap"><table className="fw-table"><thead><tr><th>Stagyon reference</th><th>Supplier invoice</th><th>Supplier</th><th>Invoice date</th><th>Due date</th><th>Invoice value</th><th>Outstanding</th></tr></thead><tbody>
          {outstandingInvoices.map((invoice) => <tr key={invoice.id}><td><strong>{invoice.record_number || 'Pending reference'}</strong></td><td>{invoice.invoice_number}</td><td>{invoice.suppliers?.company_name || 'Supplier'}</td><td>{dateLabel(invoice.invoice_date)}</td><td>{dateLabel(invoice.due_date)}</td><td>{money(invoice.total_amount)}</td><td className="fw-orange">{money(Math.max(0,Number(invoice.total_amount || 0)-Number(invoice.amount_paid || 0)))}</td></tr>)}
        </tbody></table></div> : <div className="fw-empty">No outstanding supplier invoices.</div>}
      </section>
      <section className="fw-panel"><h3>Control accounts</h3><p className="fw-muted">These balances come from posted journal entries. Use the Sales and Supplier Accounts registers for source documents and payment histories.</p>
        {accountBalances.filter((a) => ['receivables','payables','payroll_payable','other_current','loans'].includes(a.account_subtype)).map((a) => <div className="fw-list-row" key={a.id}><div><strong>{a.name}</strong><small>{a.code} · {a.is_current ? 'Current' : 'Long-term'}</small></div><b>{money(a.balance)}</b></div>)}
      </section>
    </div>}

    {page === 'Expenses & Payroll' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Expenses and payroll control</h3><p>Existing operational records feed the accounting ledger after approval, confirmation or payment.</p></div></div>
      <div className="fw-metrics">
        <Metric label="Expenses awaiting approval" value={data.expenses.filter((x) => x.status === 'pending_approval').reduce((s,x) => s + Number(x.amount || 0),0)} tone="orange"/>
        <Metric label="Approved expenses unpaid" value={data.expenses.filter((x) => x.status === 'approved').reduce((s,x) => s + Number(x.amount || 0),0)} tone="red"/>
        <Metric label="Paid expenses registered" value={data.expenses.filter((x) => x.status === 'paid').reduce((s,x) => s + Number(x.amount || 0),0)} tone="green"/>
        <Metric label="Approved payroll records" value={data.payroll.filter((x) => ['approved','partially_paid'].includes(x.status)).reduce((s,x) => s + Number(x.net_salary || 0),0)} tone="orange"/>
      </div>
      <section className="fw-panel"><h3>Existing workflows</h3>
        <div className="fw-link-row"><div><strong>Expenses</strong><small>Submit, approve and pay operational expenses.</small></div><span>{data.expenses.length} records</span></div>
        <div className="fw-link-row"><div><strong>Payroll</strong><small>Prepare salary records, review and record partial payments.</small></div><span>{data.payroll.length} records</span></div>
        <p className="fw-muted">Approved expenses, payroll obligations and completed payments are posted automatically to the general ledger. Pending and rejected records do not affect profit or cash balances.</p>
      </section>
    </div>}

    {page === 'Capital & Opening Balances' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Capital and opening position</h3><p>Record what the business owned and owed when accounting starts.</p></div><Status value={openingEntry?.status || 'draft'}/></div>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Opening financial position</h3><p>Enter balances at cost or outstanding amount as at the opening date.</p></div></div>
        {openingEntry && !['draft','rejected'].includes(openingEntry.status) ? <div className="fw-notice fw-notice-warning">
          Opening balance record {openingEntry.entry_number} is {statusLabel(openingEntry.status).toLowerCase()}. {openingEntry.status === 'submitted' ? 'It is waiting for an Owner or Manager to review.' : 'To change a posted opening position, submit an authorized correction request from Transactions.'}
        </div> : <>
          {openingEntry?.status === 'rejected' && <div className="fw-notice fw-notice-warning">The previous opening position was rejected. Correct the figures below and resubmit for independent approval.</div>}
          {openingEntry?.status === 'draft' && <div className="fw-notice fw-notice-warning">This opening position is a draft. You can correct all figures before resubmitting.</div>}
          <Field label="Opening date"><input type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)}/></Field>
          <h4>Assets</h4><div className="fw-form-grid fw-opening-grid">
            { [['1000','Cash on hand'],['1010','Bank balances'],['1020','Mobile money'],['1090','Unallocated payment clearing'],['1100','Customer receivables'],['1200','Inventory at purchase cost'],['1300','Prepayments'],['1500','Equipment and fixtures']].map(([code,label]) =>
              <Field key={code} label={label + ' (UGX)'}><input type="number" min="0" step="1" value={openingInputs[code] || ''} onChange={(e) => setOpeningInputs((current) => ({...current,[code]:e.target.value}))} placeholder="0"/></Field>)}
          </div>
          <h4>Liabilities</h4><div className="fw-form-grid fw-opening-grid">
            { [['2000','Supplier debts'],['2050','Goods received, not invoiced'],['2100','Unpaid salaries'],['2200','Other current debts'],['2300','Business loans'],['2400','Sales tax payable']].map(([code,label]) =>
              <Field key={code} label={label + ' (UGX)'}><input type="number" min="0" step="1" value={openingInputs[code] || ''} onChange={(e) => setOpeningInputs((current) => ({...current,[code]:e.target.value}))} placeholder="0"/></Field>)}
          </div>
          <div className="fw-opening-equity"><span>Calculated opening owner's capital</span><strong>{money(
            ['1000','1010','1020','1090','1100','1200','1300','1500'].reduce((sum,code) => sum + Number(openingInputs[code] || 0),0)
            - ['2000','2050','2100','2200','2300','2400'].reduce((sum,code) => sum + Number(openingInputs[code] || 0),0)
          )}</strong></div>
          <p className="fw-muted">The system balances assets against liabilities and owner's capital. Submission sends the opening position to an Owner or Manager for approval.</p>
          <button className="fw-button fw-button-primary" disabled={busy} onClick={saveOpeningBalances}>{openingEntry ? 'Save corrections and resubmit' : 'Submit opening balances for approval'}</button>
        </>}
      </section>
      <section className="fw-panel"><h3>Capital accounts</h3>
        {accountBalances.filter((a) => a.account_type === 'equity').map((a) => <div className="fw-list-row" key={a.id}><div><strong>{a.name}</strong><small>{a.code}</small></div><b>{money(a.balance)}</b></div>)}
        <p className="fw-muted">Use a capital contribution or drawing journal entry for later owner investments and withdrawals. These are not sales revenue or operating expenses.</p>
      </section>
    </div>}

    {page === 'Financial Statements' && <div className="fw-page">
      <div className="fw-section-heading fw-print-hide"><div><h3>Financial statements</h3><p>Reports generated from approved and posted journal entries.</p></div><button className="fw-button fw-button-secondary" onClick={() => window.print()}>Print / Save PDF</button></div>
      <section className="fw-panel"><div className="fw-report-controls">
        <Field label="Statement"><select value={statementMode} onChange={(e) => setStatementMode(e.target.value)}><option>Balance Sheet</option><option>Profit & Loss</option><option>Cash Flow</option><option>Trial Balance</option><option>Working Capital</option></select></Field>
        <Field label="From date"><input type="date" value={statementStart} onChange={(e) => setStatementStart(e.target.value)}/></Field>
        <Field label="As at / To date"><input type="date" value={statementEnd} onChange={(e) => setStatementEnd(e.target.value)}/></Field>
      </div></section>
      {statementMode === 'Balance Sheet' && <section className="fw-panel">
        <div className="fw-panel-heading"><div><h3>Balance Sheet</h3><p>Financial position as at {dateLabel(statementEnd)}.</p></div><Status value="posted"/></div>
        <StatementGroup title="Assets" accounts={statementBalances.filter((a) => a.account_type === 'asset')} total={statementAssets}/>
        <StatementGroup title="Liabilities" accounts={statementBalances.filter((a) => a.account_type === 'liability')} total={statementLiabilities}/>
        <StatementGroup title="Owner's equity" accounts={equityStatementLines} total={statementEquity}/>
        <div className="fw-statement-total"><span>Total liabilities and equity</span><strong>{money(statementLiabilities + statementEquity)}</strong></div>
        <div className="fw-statement-total"><span>Balance check (Assets less Liabilities and Equity)</span><strong className={Math.abs(statementAssets - statementLiabilities - statementEquity) < 1 ? 'fw-green' : 'fw-red'}>{money(statementAssets - statementLiabilities - statementEquity)}</strong></div>
      </section>}
      {statementMode === 'Profit & Loss' && <section className="fw-panel">
        <div className="fw-panel-heading"><div><h3>Profit and Loss Statement</h3><p>{dateLabel(statementStart)} to {dateLabel(statementEnd)}.</p></div></div>
        <StatementGroup title="Revenue" accounts={data.accounts.filter((a) => a.account_type === 'revenue').map((a) => ({...a,balance:profitByAccount.get(a.id) || 0}))} total={statementRevenue}/>
        <StatementGroup title="Cost of goods sold" accounts={data.accounts.filter((a) => a.account_subtype === 'cost_of_goods_sold').map((a) => ({...a,balance:profitByAccount.get(a.id) || 0}))} total={statementCostOfSales}/>
        <div className="fw-statement-total"><span>Gross profit</span><strong className={statementGrossProfit >= 0 ? 'fw-green' : 'fw-red'}>{money(statementGrossProfit)}</strong></div>
        <StatementGroup title="Operating expenses" accounts={data.accounts.filter((a) => a.account_type === 'expense' && a.account_subtype !== 'cost_of_goods_sold').map((a) => ({...a,balance:profitByAccount.get(a.id) || 0}))} total={statementOperatingExpenses}/>
        <div className="fw-statement-total fw-statement-profit"><span>Net profit / (loss)</span><strong className={statementProfit >= 0 ? 'fw-green' : 'fw-red'}>{money(statementProfit)}</strong></div>
        <div className="fw-statement-total"><span>Net profit margin</span><strong>{statementRevenue > 0 ? (statementProfit / statementRevenue * 100).toFixed(2) + '%' : '0.00%'}</strong></div>
      </section>}
      {statementMode === 'Cash Flow' && <section className="fw-panel"><h3>Cash Flow Statement</h3>
        <p className="fw-muted">{dateLabel(statementStart)} to {dateLabel(statementEnd)}. The categories use the counterpart account on each journal entry. Transfers between cash accounts cancel within net cash movement.</p>
        <div className="fw-metrics fw-metrics-three">
          <Metric label="Opening cash" value={openingCash} tone="blue"/>
          <Metric label="Net cash movement" value={netCashMovement} tone={netCashMovement >= 0 ? 'green' : 'red'}/>
          <Metric label="Closing cash" value={closingCash} tone={closingCash >= 0 ? 'green' : 'red'}/>
        </div>
        <div className="fw-statement-group">
          <div className="fw-statement-line"><span>Net cash from operating activities</span><strong>{money(cashMovementByType.operating)}</strong></div>
          <div className="fw-statement-line"><span>Net cash from investing activities</span><strong>{money(cashMovementByType.investing)}</strong></div>
          <div className="fw-statement-line"><span>Net cash from financing activities</span><strong>{money(cashMovementByType.financing)}</strong></div>
          <div className="fw-statement-total"><span>Net change in cash</span><strong>{money(cashMovementByType.operating + cashMovementByType.investing + cashMovementByType.financing)}</strong></div>
        </div>
      </section>}
      {statementMode === 'Trial Balance' && <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Trial Balance</h3><p>Posted account movements up to {dateLabel(statementEnd)}.</p></div></div>
        <div className="fw-table-wrap"><table className="fw-table"><thead><tr><th>Code</th><th>Account</th><th>Debit</th><th>Credit</th></tr></thead><tbody>
          {statementBalances.map((a) => <tr key={a.id}><td>{a.code}</td><td>{a.name}</td><td>{money(a.debits)}</td><td>{money(a.credits)}</td></tr>)}
          <tr className="fw-total-row"><td colSpan="2">Totals</td><td>{money(statementBalances.reduce((s,a) => s + a.debits,0))}</td><td>{money(statementBalances.reduce((s,a) => s + a.credits,0))}</td></tr>
        </tbody></table></div>
      </section>}
      {statementMode === 'Working Capital' && <section className="fw-panel"><h3>Working Capital Statement</h3>
        <div className="fw-metrics">
          <Metric label="Current assets" value={currentAssets} tone="green"/>
          <Metric label="Current liabilities" value={currentLiabilities} tone="orange"/>
          <Metric label="Working capital" value={currentAssets - currentLiabilities} tone={currentAssets >= currentLiabilities ? 'green' : 'red'}/>
          <Metric label="Current ratio" value={currentLiabilities > 0 ? (currentAssets / currentLiabilities).toFixed(2) + 'x' : 'N/A'} tone={currentAssets >= currentLiabilities ? 'green' : 'red'}/>
        </div>
      </section>}
      <p className="fw-muted">Sales, confirmed customer payments, goods received, supplier invoices and payments, approved expenses, payroll and returns post automatically into the ledger. Enter and approve the opening financial position before treating the Balance Sheet as complete. Profit margins remain provisional when stock purchase costs are missing.</p>
    </div>}

    {page === 'Period Closing' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Period closing</h3><p>Completed weeks, months and financial years are generated as draft reports for review.</p></div></div>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Accounting periods</h3><p>Past weekly and monthly periods are prepared on Finance Centre load.</p></div></div>
        {data.periods.length ? data.periods.map((p) => <div className="fw-period-row" key={p.id}>
          <div className="fw-period-main"><strong>{p.period_number} · {p.period_name}</strong><small>{p.period_type} · {dateLabel(p.start_date)} to {dateLabel(p.end_date)}</small>
            {p.status === 'closed' && <small>Closed {new Date(p.closed_at).toLocaleString('en-UG')} · Assets {money(p.statement_snapshot?.total_assets)} · Working capital {money(p.statement_snapshot?.working_capital)}</small>}
            {canApprove && p.status !== 'closed' && <input placeholder="Closing note (optional)" value={periodNotes[p.id] || ''} onChange={(e) => setPeriodNotes((c) => ({...c,[p.id]:e.target.value}))}/>}
          </div><Status value={p.status}/>
          {p.status !== 'closed' && canApprove && <button className="fw-button fw-button-primary" onClick={() => closePeriod(p)} disabled={busy}>Review and close</button>}
        </div>) : <div className="fw-empty">No completed accounting periods are ready yet.</div>}
      </section>
      <section className="fw-panel"><h3>Period closing checks</h3>
        <div className="fw-check-row"><span>Unsubmitted or draft entries</span><b className={data.entries.some((e) => ['draft','submitted'].includes(e.status)) ? 'fw-orange' : 'fw-green'}>{data.entries.filter((e) => ['draft','submitted'].includes(e.status)).length}</b></div>
        <div className="fw-check-row"><span>Pending correction requests</span><b className={pendingCorrections.length ? 'fw-orange' : 'fw-green'}>{pendingCorrections.length}</b></div>
        <div className="fw-check-row"><span>Open cash sessions</span><b className={data.sessions.some((s) => s.status === 'open') ? 'fw-orange' : 'fw-green'}>{data.sessions.filter((s) => s.status === 'open').length}</b></div>
        <p className="fw-muted">A period cannot close while draft or submitted journal entries remain in its date range. Closed periods retain their saved report snapshot.</p>
      </section>
      {canApprove && data.settings && <section className="fw-panel"><h3>Financial settings</h3>
        <form onSubmit={saveFinanceSettings} className="fw-form-grid">
          <Field label="Financial year starts in month"><select name="financial_year_start_month" defaultValue={data.settings.financial_year_start_month}>{Array.from({length:12},(_,i) => <option key={i+1} value={i+1}>{new Date(2027,i,1).toLocaleString('en-UG',{month:'long'})}</option>)}</select></Field>
          <Field label="Financial year start day"><input name="financial_year_start_day" type="number" min="1" max="31" defaultValue={data.settings.financial_year_start_day}/></Field>
          <Field label="Correction window (hours)"><input name="correction_window_hours" type="number" min="0" max="720" defaultValue={data.settings.correction_window_hours}/></Field>
          <Field label="Major change threshold (UGX)"><input name="major_change_threshold_ugx" type="number" min="0" step="1" defaultValue={data.settings.major_change_threshold_ugx}/></Field>
          <div className="fw-form-actions"><button className="fw-button fw-button-primary" disabled={busy}>Save finance settings</button></div>
        </form>
      </section>}
    </div>}

    {page === 'Corrections & Approvals' && <div className="fw-page">
      <div className="fw-section-heading"><div><h3>Corrections and approvals</h3><p>Keep the original entry, proposed changes, reviewer decision and final adjustment trace.</p></div></div>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Submitted financial entries</h3><p>Owner or Manager review is required before posting.</p></div><Status value="submitted"/></div>
        {pendingEntries.length ? pendingEntries.map((entry) => <div className="fw-approval-row" key={entry.id}>
          <div><strong>{entry.entry_number} · {entry.memo}</strong><small>{dateLabel(entry.entry_date)} · {money(amountForEntry(entry))}</small></div>
          {canApprove && currentUserId !== entry.created_by ? <div className="fw-review-actions"><input placeholder="Review note" value={reviewNotes[entry.id] || ''} onChange={(e) => setReviewNotes((c) => ({...c,[entry.id]:e.target.value}))}/><button className="fw-button fw-button-primary" disabled={busy} onClick={() => reviewEntry(entry,'approve')}>Approve and post</button><button className="fw-button fw-button-danger" disabled={busy} onClick={() => reviewEntry(entry,'reject')}>Reject</button></div> : <Status value="submitted"/>}
        </div>) : <div className="fw-empty">No submitted entries are awaiting review.</div>}
      </section>
      <section className="fw-panel"><div className="fw-panel-heading"><div><h3>Correction requests</h3><p>Changes to a posted record require an authorized decision.</p></div></div>
        {pendingCorrections.length ? pendingCorrections.map((item) => {
          const original = entryMap.get(item.journal_entry_id)
          const proposed = (item.proposed_lines || []).reduce((sum,line) => sum + Number(line.debit_ugx || 0),0)
          return <div className="fw-approval-row" key={item.id}>
            <div><strong>{item.correction_number} · {original?.entry_number || 'Journal'} · {item.proposed_memo}</strong><small>Original {money(amountForEntry(original))} · Proposed {money(proposed)}</small><small>Reason: {item.reason}</small><small>Proposed date: {dateLabel(item.proposed_entry_date)}</small></div>
            {canApprove && currentUserId !== item.requested_by ? <div className="fw-review-actions"><input placeholder="Review note" value={reviewNotes[item.id] || ''} onChange={(e) => setReviewNotes((c) => ({...c,[item.id]:e.target.value}))}/><button className="fw-button fw-button-primary" disabled={busy} onClick={() => reviewCorrection(item,'approve')}>Approve correction</button><button className="fw-button fw-button-danger" disabled={busy} onClick={() => reviewCorrection(item,'reject')}>Reject</button></div> : <Status value="pending"/>}
          </div>
        }) : <div className="fw-empty">No correction requests are waiting for approval.</div>}
      </section>
      <section className="fw-panel"><h3>Recent correction history</h3>
        {data.corrections.filter((x) => x.status !== 'pending').length ? data.corrections.filter((x) => x.status !== 'pending').slice(0,15).map((item) => <div className="fw-list-row" key={item.id}><div><strong>{item.correction_number} · {item.proposed_memo}</strong><small>{item.reason} · {dateLabel(item.created_at)}</small></div><Status value={item.status}/></div>) : <div className="fw-empty">No completed corrections yet.</div>}
      </section>
    </div>}

    {correctionTarget && <div className="fw-modal-backdrop" role="presentation">
      <section className="fw-modal" role="dialog" aria-modal="true" aria-labelledby="fw-correction-title">
        <div className="fw-panel-heading"><div><h3 id="fw-correction-title">Request a financial correction</h3><p>{correctionTarget.entry_number} · Original {money(amountForEntry(correctionTarget))}</p></div><button onClick={() => setCorrectionTarget(null)}>×</button></div>
        <div className="fw-form-grid">
          <Field label="Correct transaction date"><input type="date" value={correctionDate} onChange={(e) => setCorrectionDate(e.target.value)}/></Field>
          <Field label="Correct reference"><input value={correctionReference} onChange={(e) => setCorrectionReference(e.target.value)} placeholder="Receipt, invoice or reference"/></Field>
          <Field label="Correct description"><input value={correctionMemo} onChange={(e) => setCorrectionMemo(e.target.value)}/></Field>
          <Field label="Reason for correction"><textarea rows="3" value={correctionReason} onChange={(e) => setCorrectionReason(e.target.value)} placeholder="Explain the mistake and why the entry needs changing."/></Field>
        </div>
        <div className="fw-correction-lines">
          <h4>Corrected journal lines</h4>
          {correctionLines.map((line,index) => <div className="fw-correction-line" key={index}>
            <Field label={`Account ${index + 1}`}><select value={line.account_id} onChange={(e) => setCorrectionLines((current) => current.map((item,i) => i === index ? {...item,account_id:e.target.value} : item))}><option value="">Select account</option>{selectableAccounts.map((account) => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></Field>
            <Field label="Debit (UGX)"><input type="number" min="0" step="1" value={line.debit_ugx} onChange={(e) => setCorrectionLines((current) => current.map((item,i) => i === index ? {...item,debit_ugx:e.target.value,credit_ugx:Number(e.target.value) > 0 ? '0' : item.credit_ugx} : item))}/></Field>
            <Field label="Credit (UGX)"><input type="number" min="0" step="1" value={line.credit_ugx} onChange={(e) => setCorrectionLines((current) => current.map((item,i) => i === index ? {...item,credit_ugx:e.target.value,debit_ugx:Number(e.target.value) > 0 ? '0' : item.debit_ugx} : item))}/></Field>
          </div>)}
          <div className="fw-form-actions"><button type="button" className="fw-button fw-button-secondary" onClick={() => setCorrectionLines((current) => [...current,{account_id:'',description:correctionMemo,debit_ugx:'0',credit_ugx:'0'}])}>Add journal line</button></div>
        </div>
        <p className="fw-muted">This request does not alter the posted record. An Owner or Manager must approve it. Approval reverses the original journal and creates a corrected replacement.</p>
        <div className="fw-form-actions"><button className="fw-button fw-button-secondary" onClick={() => setCorrectionTarget(null)}>Cancel</button><button className="fw-button fw-button-primary" disabled={busy} onClick={submitCorrection}>Submit correction request</button></div>
      </section>
    </div>}
  </section>
}

function StatementGroup({ title,accounts,total }) {
  return <div className="fw-statement-group"><div className="fw-statement-head"><strong>{title}</strong><b>{money(total)}</b></div>
    {accounts.map((a) => <div className="fw-statement-line" key={a.id}><span>{a.code} · {a.name}</span><span>{money(a.balance)}</span></div>)}
    {!accounts.length && <div className="fw-empty">No balances recorded.</div>}
  </div>
}

function EntryTable({ entries,linesByEntry,accountName,onEdit,onSubmit,onReview,onCorrect,onWithdraw,currentUserId,canApprove,busy }) {
  if (!entries.length) return <div className="fw-empty">No financial journal entries have been created.</div>
  return <div className="fw-table-wrap"><table className="fw-table">
    <thead><tr><th>Date</th><th>Reference</th><th>Description</th><th>Accounts</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>{entries.map((entry) => {
      const lines = linesByEntry.get(entry.id) || []
      const amount = lines.reduce((sum,line) => sum + Number(line.debit_ugx || 0),0)
      const accounts = lines.map((line) => accountName(line.account_id)).join(' / ')
      return <tr key={entry.id}><td>{dateLabel(entry.entry_date)}</td><td><strong>{entry.entry_number}</strong>{entry.reference && <small>{entry.reference}</small>}</td><td>{entry.memo}</td><td>{accounts || 'No lines'}</td><td>{money(amount)}</td><td><Status value={entry.status}/></td>
        <td><div className="fw-row-actions">
          {entry.status === 'draft' && <button onClick={() => onEdit(entry)}>Edit</button>}
          {entry.status === 'draft' && <button onClick={() => onSubmit(entry)} disabled={busy}>Submit</button>}
          {entry.status === 'submitted' && currentUserId === entry.created_by && <button onClick={() => onWithdraw(entry)} disabled={busy}>Withdraw to edit</button>}
          {entry.status === 'rejected' && currentUserId === entry.created_by && <button onClick={() => onWithdraw(entry)} disabled={busy}>Reopen draft</button>}
          {entry.status === 'submitted' && canApprove && currentUserId !== entry.created_by && <button onClick={() => onReview(entry,'approve')} disabled={busy}>Approve</button>}
          {entry.status === 'posted' && <button onClick={() => onCorrect(entry)}>Request correction</button>}
        </div></td></tr>
    })}</tbody>
  </table></div>
}
