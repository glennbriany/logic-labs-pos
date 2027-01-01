import React, { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase'

const formatUGX = (amount) => new Intl.NumberFormat('en-UG', {
  style: 'currency', currency: 'UGX', maximumFractionDigits: 0,
}).format(Number(amount || 0))

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const documentRef = () => 'AUTO' // The database replaces this placeholder with the official reference.
const amount = (value) => Number(value || 0)
const messageOf = (error) => error?.message || 'The action could not be completed.'

function ModuleField({ label, value, onChange, type = 'text', required = false, placeholder = '', step, min }) {
  return (
    <label className="erp-field">
      <span>{label}{required ? ' *' : ''}</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} placeholder={placeholder} step={step} min={min} />
    </label>
  )
}

function ModuleSelect({ label, value, onChange, options, required = false, placeholder = 'Select...' }) {
  return (
    <label className="erp-field">
      <span>{label}{required ? ' *' : ''}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} required={required}>
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

function ModuleText({ label, value, onChange, rows = 3, placeholder = '' }) {
  return (
    <label className="erp-field erp-field-wide">
      <span>{label}</span>
      <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  )
}

function ModuleTable({ columns, children, empty = 'No records found.' }) {
  return children ? (
    <div className="table-scroll erp-table-wrap">
      <table className="inventory-table erp-table">
        <thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  ) : <div className="inventory-state">{empty}</div>
}

function StateLabel({ value }) {
  const text = String(value || 'unknown').replaceAll('_', ' ')
  return <span className={`erp-status erp-status-${String(value || '').toLowerCase()}`}>{text}</span>
}

const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'mobile_money', label: 'Mobile money' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
]

const categories = ['Rent', 'Utilities', 'Transport', 'Repairs and maintenance', 'Internet and telephone', 'Office supplies', 'Marketing', 'Staff welfare', 'Bank charges', 'Other']

export default function ErpModules({ activeTab, staff, onInventoryChanged }) {
  const role = staff?.role || ''
  const isOwnerOrManager = ['owner', 'manager'].includes(role)
  const isFinance = ['owner', 'manager', 'accountant'].includes(role)
  const shopId = staff?.shopId
  const allowed = {
    Suppliers: isFinance,
    'Purchase Orders': isFinance,
    'Supplier Accounts': isFinance,
    Expenses: isFinance,
    Payroll: isOwnerOrManager,
  }[activeTab]

  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')

  const [suppliers, setSuppliers] = useState([])
  const [products, setProducts] = useState([])
  const [purchaseOrders, setPurchaseOrders] = useState([])
  const [orderItems, setOrderItems] = useState([])
  const [goodsReceipts, setGoodsReceipts] = useState([])
  const [supplierInvoices, setSupplierInvoices] = useState([])
  const [supplierPayments, setSupplierPayments] = useState([])
  const [expenses, setExpenses] = useState([])
  const [expenseHistory, setExpenseHistory] = useState([])
  const [employees, setEmployees] = useState([])
  const [payrollRecords, setPayrollRecords] = useState([])
  const [payrollPayments, setPayrollPayments] = useState([])

  const [editingSupplierId, setEditingSupplierId] = useState('')
  const [supplierForm, setSupplierForm] = useState({
    company_name: '', contact_person: '', phone: '', email: '', address: '',
    payment_terms: '', products_supplied: '', notes: '',
  })

  const [orderForm, setOrderForm] = useState({
    supplier_id: '', expected_delivery_date: '', discount: '0', notes: '',
  })
  const [purchaseLines, setPurchaseLines] = useState([
    { product_id: '', description: '', quantity: '1', unit_cost: '' },
  ])
  const [receivingOrderId, setReceivingOrderId] = useState('')
  const [receiveForm, setReceiveForm] = useState({ received_date: today(), notes: '' })
  const [receiveLines, setReceiveLines] = useState([])

  const [invoiceForm, setInvoiceForm] = useState({
    supplier_id: '', purchase_order_id: '', goods_received_id: '',
    invoice_number: '', invoice_date: today(), due_date: '',
    subtotal: '', tax_amount: '0', discount: '0', notes: '',
  })
  const [paymentInvoiceId, setPaymentInvoiceId] = useState('')
  const [supplierPayForm, setSupplierPayForm] = useState({
    amount: '', payment_method: 'cash', reference_number: '', notes: '',
  })

  const [expenseForm, setExpenseForm] = useState({
    category: 'Rent', description: '', amount: '', expense_date: today(),
    paid_to: '', reference_number: '', receipt_url: '',
  })
  const [expenseReviewNotes, setExpenseReviewNotes] = useState('')
  const [expensePayId, setExpensePayId] = useState('')
  const [expensePayForm, setExpensePayForm] = useState({ payment_method: 'cash', reference_number: '' })

  const [payrollForm, setPayrollForm] = useState({
    employee_user_id: '', pay_period_start: today().slice(0, 8) + '01',
    pay_period_end: today(), basic_salary: '', allowances: '0', deductions: '0',
    salary_advance: '0', notes: '',
  })
  const [payrollReviewNotes, setPayrollReviewNotes] = useState('')
  const [payrollPayId, setPayrollPayId] = useState('')
  const [payrollPayForm, setPayrollPayForm] = useState({
    amount: '', payment_method: 'cash', reference_number: '', notes: '',
  })

  const productOptions = useMemo(() => products.map((product) => ({
    value: product.id,
    label: `${product.title} · ${product.sku}${product.is_serialized ? ' · Serialized' : ''}`,
  })), [products])

  const filteredSuppliers = useMemo(() => suppliers.filter((supplier) =>
    [supplier.company_name, supplier.contact_person, supplier.phone, supplier.email]
      .some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))
  ), [suppliers, search])

  const getSupplierName = (id) => suppliers.find((supplier) => supplier.id === id)?.company_name || 'Supplier'

  const loadBaseData = async () => {
    const [supplierResult, productResult] = await Promise.all([
      supabase.from('suppliers').select('*').eq('shop_id', shopId).order('company_name', { ascending: true }),
      supabase.from('products').select('id,sku,title,brand,model,is_serialized,cost_price_ugx,selling_price_ugx,is_active').eq('is_active', true).order('title', { ascending: true }),
    ])
    if (supplierResult.error) throw supplierResult.error
    if (productResult.error) throw productResult.error
    setSuppliers(supplierResult.data || [])
    setProducts(productResult.data || [])
  }

  const loadModule = async () => {
    if (!shopId || !allowed) return
    setLoading(true)
    setError('')
    try {
      if (activeTab === 'Suppliers') {
        await loadBaseData()
      } else if (activeTab === 'Purchase Orders') {
        await loadBaseData()
        const [orderResult, itemResult, receiptResult] = await Promise.all([
          supabase.from('purchase_orders').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }),
          supabase.from('purchase_order_items').select('*').eq('shop_id', shopId).order('created_at', { ascending: true }),
          supabase.from('goods_received').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }),
        ])
        if (orderResult.error) throw orderResult.error
        if (itemResult.error) throw itemResult.error
        if (receiptResult.error) throw receiptResult.error
        setPurchaseOrders(orderResult.data || [])
        setOrderItems(itemResult.data || [])
        setGoodsReceipts(receiptResult.data || [])
      } else if (activeTab === 'Supplier Accounts') {
        await loadBaseData()
        const [invoiceResult, paymentResult, orderResult, receiptResult] = await Promise.all([
          supabase.from('supplier_invoices').select('*').eq('shop_id', shopId).order('invoice_date', { ascending: false }),
          supabase.from('supplier_payments').select('*').eq('shop_id', shopId).order('payment_date', { ascending: false }),
          supabase.from('purchase_orders').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }),
          supabase.from('goods_received').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }),
        ])
        if (invoiceResult.error) throw invoiceResult.error
        if (paymentResult.error) throw paymentResult.error
        if (orderResult.error) throw orderResult.error
        if (receiptResult.error) throw receiptResult.error
        setSupplierInvoices(invoiceResult.data || [])
        setSupplierPayments(paymentResult.data || [])
        setPurchaseOrders(orderResult.data || [])
        setGoodsReceipts(receiptResult.data || [])
      } else if (activeTab === 'Expenses') {
        const [expenseResult, historyResult] = await Promise.all([
          supabase.from('business_expenses').select('*').eq('shop_id', shopId).order('expense_date', { ascending: false }),
          supabase.from('expense_approval_history').select('*').eq('shop_id', shopId).order('created_at', { ascending: false }),
        ])
        if (expenseResult.error) throw expenseResult.error
        if (historyResult.error) throw historyResult.error
        setExpenses(expenseResult.data || [])
        setExpenseHistory(historyResult.data || [])
      } else if (activeTab === 'Payroll') {
        const [employeeResult, payrollResult, paymentResult] = await Promise.all([
          supabase.rpc('get_shop_employees', { target_shop_id: shopId }),
          supabase.from('payroll_records').select('*').eq('shop_id', shopId).order('pay_period_start', { ascending: false }),
          supabase.from('payroll_payments').select('*').eq('shop_id', shopId).order('payment_date', { ascending: false }),
        ])
        if (employeeResult.error) throw employeeResult.error
        if (payrollResult.error) throw payrollResult.error
        if (paymentResult.error) throw paymentResult.error
        setEmployees((employeeResult.data || []).filter((employee) => employee.is_active))
        setPayrollRecords(payrollResult.data || [])
        setPayrollPayments(paymentResult.data || [])
      }
    } catch (loadError) {
      setError(messageOf(loadError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setSearch('')
    setError('')
    setNotice('')
    loadModule()
    // Refresh each screen whenever the selected module or shop changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, shopId])

  const perform = async (key, action, successMessage, reload = true) => {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      await action()
      if (reload) await loadModule()
      setNotice(successMessage)
    } catch (actionError) {
      setError(messageOf(actionError))
    } finally {
      setBusy('')
    }
  }

  const resetSupplierForm = () => {
    setEditingSupplierId('')
    setSupplierForm({
      company_name: '', contact_person: '', phone: '', email: '', address: '',
      payment_terms: '', products_supplied: '', notes: '',
    })
  }

  const saveSupplier = async (event) => {
    event.preventDefault()
    if (!supplierForm.company_name.trim()) {
      setError('Enter the supplier company name.')
      return
    }
    await perform('supplier-save', async () => {
      const payload = {
        ...supplierForm,
        shop_id: shopId,
        company_name: supplierForm.company_name.trim(),
        contact_person: supplierForm.contact_person.trim() || null,
        phone: supplierForm.phone.trim() || null,
        email: supplierForm.email.trim() || null,
        address: supplierForm.address.trim() || null,
        payment_terms: supplierForm.payment_terms.trim() || null,
        products_supplied: supplierForm.products_supplied.trim() || null,
        notes: supplierForm.notes.trim() || null,
      }
      const result = editingSupplierId
        ? await supabase.from('suppliers').update(payload).eq('id', editingSupplierId).eq('shop_id', shopId)
        : await supabase.from('suppliers').insert({ ...payload, created_by: staff.userId })
      if (result.error) throw result.error
      resetSupplierForm()
    }, editingSupplierId ? 'Supplier details updated.' : 'Supplier registered.')
  }

  const editSupplier = (supplier) => {
    setEditingSupplierId(supplier.id)
    setSupplierForm({
      company_name: supplier.company_name || '',
      contact_person: supplier.contact_person || '',
      phone: supplier.phone || '',
      email: supplier.email || '',
      address: supplier.address || '',
      payment_terms: supplier.payment_terms || '',
      products_supplied: supplier.products_supplied || '',
      notes: supplier.notes || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const deleteSupplier = async (supplier) => {
    if (!window.confirm(`Delete supplier ${supplier.company_name}? This only works when no records refer to the supplier.`)) return
    await perform(`supplier-delete-${supplier.id}`, async () => {
      const result = await supabase.from('suppliers').delete().eq('id', supplier.id).eq('shop_id', shopId)
      if (result.error) throw result.error
    }, 'Supplier deleted.')
  }

  const updatePurchaseLine = (index, key, value) => {
    setPurchaseLines((current) => current.map((line, i) => {
      if (i !== index) return line
      if (key === 'product_id') {
        const product = products.find((item) => item.id === value)
        return {
          ...line,
          product_id: value,
          description: product?.title || '',
          unit_cost: product?.cost_price_ugx != null ? String(product.cost_price_ugx) : line.unit_cost,
        }
      }
      return { ...line, [key]: value }
    }))
  }

  const savePurchaseOrder = async (event) => {
    event.preventDefault()
    const validLines = purchaseLines.map((line) => ({
      ...line,
      quantity: Number(line.quantity),
      unit_cost: Number(line.unit_cost),
    })).filter((line) => line.description.trim())
    if (!orderForm.supplier_id) {
      setError('Select a supplier for this purchase order.')
      return
    }
    if (!validLines.length || validLines.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity <= 0 || !Number.isSafeInteger(line.unit_cost) || line.unit_cost < 0)) {
      setError('Add at least one line with a description, whole quantity and valid unit cost.')
      return
    }
    const subtotal = validLines.reduce((sum, line) => sum + line.quantity * line.unit_cost, 0)
    const discount = Number(orderForm.discount || 0)
    if (!Number.isSafeInteger(discount) || discount < 0 || discount > subtotal) {
      setError('Enter a valid purchase order discount.')
      return
    }
    await perform('order-save', async () => {
      const result = await supabase.rpc('create_purchase_order', {
        p_shop_id: shopId,
        p_supplier_id: orderForm.supplier_id,
        p_expected_delivery_date: orderForm.expected_delivery_date || null,
        p_discount: discount,
        p_notes: orderForm.notes.trim() || null,
        p_items: validLines.map((line) => ({
          product_id: line.product_id || null,
          description: line.description.trim(),
          quantity: line.quantity,
          unit_cost: line.unit_cost,
        })),
      })
      if (result.error) throw result.error
      if (!result.data?.success) throw new Error('Purchase order was not saved.')
      setOrderForm({ supplier_id: '', expected_delivery_date: '', discount: '0', notes: '' })
      setPurchaseLines([{ product_id: '', description: '', quantity: '1', unit_cost: '' }])
    }, 'Purchase order saved as draft.')
  }

  const markOrderSent = async (order) => {
    await perform(`order-send-${order.id}`, async () => {
      const result = await supabase.from('purchase_orders')
        .update({ status: 'sent' })
        .eq('id', order.id).eq('shop_id', shopId).eq('status', 'draft')
      if (result.error) throw result.error
    }, `${order.order_number} marked as sent to supplier.`)
  }

  const startReceiving = (order) => {
    const lines = orderItems.filter((item) => item.purchase_order_id === order.id)
    setReceivingOrderId(order.id)
    setReceiveForm({ received_date: today(), notes: '' })
    setReceiveLines(lines.map((line) => ({
      purchase_order_item_id: line.id,
      quantity_accepted: '0',
      quantity_damaged: '0',
      quantity_incomplete: '0',
      serial_numbers: '',
      stock_condition: 'used',
      notes: '',
    })))
    setNotice('')
    setError('')
  }

  const updateReceiveLine = (index, key, value) => {
    setReceiveLines((current) => current.map((line, i) => i === index ? { ...line, [key]: value } : line))
  }

  const submitReceipt = async (event) => {
    event.preventDefault()
    const order = purchaseOrders.find((item) => item.id === receivingOrderId)
    if (!order) {
      setError('Select a purchase order first.')
      return
    }
    const payload = receiveLines.map((line) => ({
      ...line,
      quantity_accepted: Number(line.quantity_accepted || 0),
      quantity_damaged: Number(line.quantity_damaged || 0),
      quantity_incomplete: Number(line.quantity_incomplete || 0),
      serial_numbers: line.serial_numbers.split(/\r?\n|,/).map((serial) => serial.trim()).filter(Boolean),
    })).filter((line) => line.quantity_accepted + line.quantity_damaged + line.quantity_incomplete > 0)
    if (!payload.length) {
      setError('Enter a received, damaged or incomplete quantity for at least one order line.')
      return
    }
    const invalid = payload.some((line) =>
      ![line.quantity_accepted, line.quantity_damaged, line.quantity_incomplete].every((qty) => Number.isSafeInteger(qty) && qty >= 0)
    )
    if (invalid) {
      setError('All received quantities must be whole non-negative numbers.')
      return
    }
    for (const line of payload) {
      const orderLine = orderItems.find((item) => item.id === line.purchase_order_item_id)
      const product = products.find((item) => item.id === orderLine?.product_id)
      if (product?.is_serialized && line.quantity_accepted > 0 && line.serial_numbers.length !== line.quantity_accepted) {
        setError(`Enter exactly ${line.quantity_accepted} serial number(s) for ${product.title}.`)
        return
      }
      if (product?.is_serialized && new Set(line.serial_numbers.map((serial) => serial.toUpperCase())).size !== line.serial_numbers.length) {
        setError('A serial number appears more than once in the same receipt.')
        return
      }
    }
    await perform('goods-receive', async () => {
      const result = await supabase.rpc('process_purchase_receipt', {
        p_shop_id: shopId,
        p_purchase_order_id: order.id,
        p_received_date: receiveForm.received_date || today(),
        p_notes: receiveForm.notes.trim() || null,
        p_items: payload,
      })
      if (result.error) throw result.error
      if (!result.data?.success) throw new Error('The goods receipt was not confirmed.')
      setReceivingOrderId('')
      setReceiveLines([])
      onInventoryChanged?.()
    }, `Goods receipt for ${order.order_number} confirmed and stock updated.`)
  }

  const linkedOrderOptions = purchaseOrders
    .filter((order) => order.supplier_id === invoiceForm.supplier_id && ['sent','partially_received','received'].includes(order.status))
    .map((order) => ({ value: order.id, label: `${order.order_number} · ${formatUGX(order.total)} · ${order.status.replaceAll('_',' ')}` }))

  const goodsReceiptOptions = goodsReceipts
    .filter((receipt) => receipt.purchase_order_id === invoiceForm.purchase_order_id && receipt.status === 'confirmed')
    .map((receipt) => ({ value: receipt.id, label: `${receipt.received_number} · ${receipt.received_date}` }))

  const saveSupplierInvoice = async (event) => {
    event.preventDefault()
    const subtotal = Number(invoiceForm.subtotal)
    const tax = Number(invoiceForm.tax_amount || 0)
    const discount = Number(invoiceForm.discount || 0)
    const total = subtotal + tax - discount
    if (!invoiceForm.supplier_id || !invoiceForm.invoice_number.trim()) {
      setError('Select a supplier and enter the supplier invoice number.')
      return
    }
    if (![subtotal, tax, discount, total].every((value) => Number.isSafeInteger(value) && value >= 0) || total <= 0 || discount > subtotal + tax) {
      setError('Enter valid whole-number UGX amounts. The invoice total must be greater than zero.')
      return
    }
    await perform('invoice-save', async () => {
      const result = await supabase.from('supplier_invoices').insert({
        shop_id: shopId,
        supplier_id: invoiceForm.supplier_id,
        purchase_order_id: invoiceForm.purchase_order_id || null,
        goods_received_id: invoiceForm.goods_received_id || null,
        invoice_number: invoiceForm.invoice_number.trim(),
        invoice_date: invoiceForm.invoice_date || today(),
        due_date: invoiceForm.due_date || null,
        subtotal,
        tax_amount: tax,
        discount,
        total_amount: total,
        amount_paid: 0,
        status: 'unpaid',
        notes: invoiceForm.notes.trim() || null,
        created_by: staff.userId,
      })
      if (result.error) throw result.error
      setInvoiceForm({
        supplier_id: '', purchase_order_id: '', goods_received_id: '',
        invoice_number: '', invoice_date: today(), due_date: '',
        subtotal: '', tax_amount: '0', discount: '0', notes: '',
      })
    }, 'Supplier invoice saved.')
  }

  const recordSupplierPayment = async (event) => {
    event.preventDefault()
    const invoice = supplierInvoices.find((item) => item.id === paymentInvoiceId)
    const paymentAmount = Number(supplierPayForm.amount)
    if (!invoice) {
      setError('Select a supplier invoice.')
      return
    }
    if (!Number.isSafeInteger(paymentAmount) || paymentAmount <= 0 || paymentAmount > Number(invoice.total_amount) - Number(invoice.amount_paid)) {
      setError('Payment must be a whole UGX amount within the outstanding invoice balance.')
      return
    }
    await perform('supplier-payment', async () => {
      const result = await supabase.rpc('record_supplier_payment', {
        p_shop_id: shopId,
        p_supplier_invoice_id: invoice.id,
        p_payment_number: documentRef(),
        p_amount: paymentAmount,
        p_payment_method: supplierPayForm.payment_method,
        p_reference_number: supplierPayForm.reference_number.trim() || null,
        p_notes: supplierPayForm.notes.trim() || null,
      })
      if (result.error) throw result.error
      setPaymentInvoiceId('')
      setSupplierPayForm({ amount: '', payment_method: 'cash', reference_number: '', notes: '' })
    }, 'Supplier payment recorded.')
  }

  const createExpense = async (event) => {
    event.preventDefault()
    const expenseAmount = Number(expenseForm.amount)
    if (!expenseForm.description.trim() || !Number.isSafeInteger(expenseAmount) || expenseAmount <= 0) {
      setError('Enter an expense description and a whole-number UGX amount greater than zero.')
      return
    }
    await perform('expense-save', async () => {
      const result = await supabase.from('business_expenses').insert({
        shop_id: shopId,
        expense_number: documentRef(),
        category: expenseForm.category,
        description: expenseForm.description.trim(),
        amount: expenseAmount,
        expense_date: expenseForm.expense_date || today(),
        paid_to: expenseForm.paid_to.trim() || null,
        reference_number: expenseForm.reference_number.trim() || null,
        receipt_url: expenseForm.receipt_url.trim() || null,
        status: 'pending_approval',
        created_by: staff.userId,
      })
      if (result.error) throw result.error
      setExpenseForm({
        category: 'Rent', description: '', amount: '', expense_date: today(),
        paid_to: '', reference_number: '', receipt_url: '',
      })
    }, 'Expense submitted for approval.')
  }

  const reviewExpense = async (expense, decision) => {
    await perform(`expense-review-${expense.id}`, async () => {
      const result = await supabase.rpc('review_business_expense', {
        p_shop_id: shopId,
        p_expense_id: expense.id,
        p_decision: decision,
        p_notes: expenseReviewNotes.trim() || null,
      })
      if (result.error) throw result.error
    }, `Expense ${decision}.`)
  }

  const payExpense = async (expense) => {
    await perform(`expense-pay-${expense.id}`, async () => {
      const result = await supabase.rpc('pay_business_expense', {
        p_shop_id: shopId,
        p_expense_id: expense.id,
        p_payment_method: expensePayForm.payment_method,
        p_reference_number: expensePayForm.reference_number.trim() || null,
      })
      if (result.error) throw result.error
      setExpensePayId('')
      setExpensePayForm({ payment_method: 'cash', reference_number: '' })
    }, 'Expense payment recorded.')
  }

  const createPayroll = async (event) => {
    event.preventDefault()
    const basic = Number(payrollForm.basic_salary)
    const allowances = Number(payrollForm.allowances || 0)
    const deductions = Number(payrollForm.deductions || 0)
    const advance = Number(payrollForm.salary_advance || 0)
    const gross = basic + allowances
    const net = gross - deductions - advance
    if (!payrollForm.employee_user_id || !payrollForm.pay_period_start || !payrollForm.pay_period_end || payrollForm.pay_period_end < payrollForm.pay_period_start) {
      setError('Select an employee and a valid pay period.')
      return
    }
    if (![basic, allowances, deductions, advance].every((value) => Number.isSafeInteger(value) && value >= 0) || basic <= 0 || net < 0) {
      setError('Enter valid whole-number UGX salary amounts. Net salary cannot be negative.')
      return
    }
    await perform('payroll-save', async () => {
      const result = await supabase.from('payroll_records').insert({
        shop_id: shopId,
        employee_user_id: payrollForm.employee_user_id,
        payroll_number: documentRef(),
        pay_period_start: payrollForm.pay_period_start,
        pay_period_end: payrollForm.pay_period_end,
        basic_salary: basic,
        allowances,
        deductions,
        salary_advance: advance,
        status: 'pending_approval',
        notes: payrollForm.notes.trim() || null,
        created_by: staff.userId,
      })
      if (result.error) throw result.error
      setPayrollForm({
        employee_user_id: '', pay_period_start: today().slice(0, 8) + '01',
        pay_period_end: today(), basic_salary: '', allowances: '0', deductions: '0',
        salary_advance: '0', notes: '',
      })
    }, 'Payroll record submitted for approval.')
  }

  const reviewPayroll = async (record, decision) => {
    await perform(`payroll-review-${record.id}`, async () => {
      const result = await supabase.rpc('review_payroll_record', {
        p_shop_id: shopId,
        p_payroll_record_id: record.id,
        p_decision: decision,
        p_notes: payrollReviewNotes.trim() || null,
      })
      if (result.error) throw result.error
    }, `Payroll record ${decision}.`)
  }

  const recordPayrollPayment = async (event) => {
    event.preventDefault()
    const record = payrollRecords.find((item) => item.id === payrollPayId)
    const paymentAmount = Number(payrollPayForm.amount)
    const totalPaid = payrollPayments.filter((payment) =>
      payment.payroll_record_id === record?.id && payment.status === 'completed'
    ).reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
    const balance = Number(record?.net_salary || 0) - totalPaid
    if (!record || !Number.isSafeInteger(paymentAmount) || paymentAmount <= 0 || paymentAmount > balance) {
      setError('Enter a whole UGX payment within the outstanding salary balance.')
      return
    }
    await perform('payroll-payment', async () => {
      const result = await supabase.rpc('record_payroll_payment', {
        p_shop_id: shopId,
        p_payroll_record_id: record.id,
        p_payment_number: documentRef(),
        p_amount: paymentAmount,
        p_payment_method: payrollPayForm.payment_method,
        p_reference_number: payrollPayForm.reference_number.trim() || null,
        p_notes: payrollPayForm.notes.trim() || null,
      })
      if (result.error) throw result.error
      setPayrollPayId('')
      setPayrollPayForm({ amount: '', payment_method: 'cash', reference_number: '', notes: '' })
    }, 'Payroll payment recorded.')
  }

  const expenseTotal = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  const pendingExpenseTotal = expenses.filter((item) => item.status === 'pending_approval').reduce((sum, item) => sum + Number(item.amount || 0), 0)
  const unpaidSupplierTotal = supplierInvoices.reduce((sum, item) => sum + Math.max(0, Number(item.total_amount || 0) - Number(item.amount_paid || 0)), 0)

  if (!allowed) return null

  return (
    <section className="erp-module-page">
      <div className="erp-module-intro panel-card">
        <div>
          <span className="welcome-label">STAGYON OPERATIONS</span>
          <h2>{activeTab}</h2>
          <p>
            {activeTab === 'Suppliers' && 'Register suppliers, update contacts and keep purchasing partners in one place.'}
            {activeTab === 'Purchase Orders' && 'Prepare purchase orders, send them to suppliers and record deliveries into stock.'}
            {activeTab === 'Supplier Accounts' && 'Record supplier invoices, track outstanding balances and register payments.'}
            {activeTab === 'Expenses' && 'Submit business expenses, review approvals and record completed payments.'}
            {activeTab === 'Payroll' && 'Prepare salary records, review payroll and record full or part salary payments.'}
          </p>
        </div>
        <button type="button" className="refresh-button" onClick={loadModule} disabled={loading || Boolean(busy)}>{loading ? 'Refreshing...' : 'Refresh data'}</button>
      </div>

      {error && <div className="inventory-error erp-alert" role="alert">{error}</div>}
      {notice && <div className="erp-success" role="status">{notice}</div>}
      {loading ? <div className="inventory-state">Loading {activeTab.toLowerCase()}...</div> : (
        <>
          {activeTab === 'Suppliers' && (
            <>
              <div className="erp-workspace">
                <form className="panel-card erp-form-panel" onSubmit={saveSupplier}>
                  <div className="panel-heading"><div><h2>{editingSupplierId ? 'Edit supplier' : 'Register supplier'}</h2><p>Keep the supplier's contact and payment details current.</p></div></div>
                  <div className="erp-form-grid">
                    <ModuleField label="Company name" value={supplierForm.company_name} onChange={(value) => setSupplierForm((f) => ({ ...f, company_name: value }))} required />
                    <ModuleField label="Contact person" value={supplierForm.contact_person} onChange={(value) => setSupplierForm((f) => ({ ...f, contact_person: value }))} />
                    <ModuleField label="Phone" value={supplierForm.phone} onChange={(value) => setSupplierForm((f) => ({ ...f, phone: value }))} />
                    <ModuleField label="Email" value={supplierForm.email} onChange={(value) => setSupplierForm((f) => ({ ...f, email: value }))} type="email" />
                    <ModuleField label="Payment terms" value={supplierForm.payment_terms} onChange={(value) => setSupplierForm((f) => ({ ...f, payment_terms: value }))} placeholder="e.g. 30 days" />
                    <ModuleField label="Products supplied" value={supplierForm.products_supplied} onChange={(value) => setSupplierForm((f) => ({ ...f, products_supplied: value }))} />
                    <ModuleText label="Address" value={supplierForm.address} onChange={(value) => setSupplierForm((f) => ({ ...f, address: value }))} />
                    <ModuleText label="Internal notes" value={supplierForm.notes} onChange={(value) => setSupplierForm((f) => ({ ...f, notes: value }))} />
                  </div>
                  <div className="erp-form-actions"><button type="submit" className="primary-action" disabled={busy === 'supplier-save'}>{busy === 'supplier-save' ? 'Saving...' : editingSupplierId ? 'Save supplier' : 'Register supplier'}</button>{editingSupplierId && <button type="button" className="refresh-button" onClick={resetSupplierForm}>Cancel edit</button>}</div>
                </form>
                <section className="panel-card erp-list-panel">
                  <div className="panel-heading"><div><h2>Supplier directory</h2><p>{suppliers.length} registered supplier(s).</p></div></div>
                  <div className="inventory-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search suppliers..." /></div>
                  {filteredSuppliers.length ? <div className="erp-record-list">
                    {filteredSuppliers.map((supplier) => (
                      <article className="erp-record-card" key={supplier.id}>
                        <div className="erp-record-heading"><div><strong>{supplier.company_name}</strong><small>{supplier.contact_person || 'No contact person'} · {supplier.phone || 'No phone'}</small></div><span>{supplier.payment_terms || 'Terms not set'}</span></div>
                        <p>{supplier.products_supplied || 'Products supplied not recorded'}{supplier.email ? ` · ${supplier.email}` : ''}</p>
                        <div className="erp-row-actions"><button type="button" className="refresh-button" onClick={() => editSupplier(supplier)}>Edit details</button>{isOwnerOrManager && <button type="button" className="erp-text-danger" onClick={() => deleteSupplier(supplier)} disabled={busy === `supplier-delete-${supplier.id}`}>Delete</button>}</div>
                      </article>
                    ))}
                  </div> : <div className="inventory-state">No suppliers match your search.</div>}
                </section>
              </div>
            </>
          )}

          {activeTab === 'Purchase Orders' && (
            <>
              <div className="erp-summary-grid">
                <article><span>Total purchase orders</span><strong>{purchaseOrders.length}</strong></article>
                <article><span>Awaiting delivery</span><strong>{purchaseOrders.filter((order) => ['sent','partially_received'].includes(order.status)).length}</strong></article>
                <article><span>Goods received</span><strong>{goodsReceipts.filter((receipt) => receipt.status === 'confirmed').length}</strong></article>
              </div>
              <div className="erp-workspace">
                <form className="panel-card erp-form-panel" onSubmit={savePurchaseOrder}>
                  <div className="panel-heading"><div><h2>Create purchase order</h2><p>Save a draft, then mark the order as sent when shared with the supplier.</p></div></div>
                  <p className="erp-form-hint">The supplier's own invoice number is kept for reference. Stagyon assigns a separate internal reference automatically.</p>
                  <div className="erp-form-grid">
                    <ModuleSelect label="Supplier" value={orderForm.supplier_id} onChange={(value) => setOrderForm((f) => ({ ...f, supplier_id: value }))} options={suppliers.map((s) => ({ value: s.id, label: s.company_name }))} required />
                    <ModuleField label="Expected delivery" value={orderForm.expected_delivery_date} onChange={(value) => setOrderForm((f) => ({ ...f, expected_delivery_date: value }))} type="date" />
                  </div>
                  <div className="erp-lines-heading"><h3>Order items</h3><button type="button" className="refresh-button" onClick={() => setPurchaseLines((lines) => [...lines, { product_id: '', description: '', quantity: '1', unit_cost: '' }])}>Add line</button></div>
                  {purchaseLines.map((line, index) => (
                    <div className="erp-line-editor" key={index}>
                      <ModuleSelect label="Product (optional for custom lines)" value={line.product_id} onChange={(value) => updatePurchaseLine(index, 'product_id', value)} options={productOptions} placeholder="Custom line" />
                      <ModuleField label="Description" value={line.description} onChange={(value) => updatePurchaseLine(index, 'description', value)} required />
                      <div className="erp-form-grid">
                        <ModuleField label="Quantity" value={line.quantity} onChange={(value) => updatePurchaseLine(index, 'quantity', value)} type="number" min="1" step="1" required />
                        <ModuleField label="Unit cost (UGX)" value={line.unit_cost} onChange={(value) => updatePurchaseLine(index, 'unit_cost', value)} type="number" min="0" step="1" required />
                      </div>
                      <div className="erp-line-total">{formatUGX(amount(line.quantity) * amount(line.unit_cost))}</div>
                      {purchaseLines.length > 1 && <button type="button" className="erp-text-danger" onClick={() => setPurchaseLines((lines) => lines.filter((_, i) => i !== index))}>Remove line</button>}
                    </div>
                  ))}
                  <div className="erp-form-grid">
                    <ModuleField label="Discount (UGX)" value={orderForm.discount} onChange={(value) => setOrderForm((f) => ({ ...f, discount: value }))} type="number" min="0" step="1" />
                    <div className="erp-total-preview"><span>Order total</span><strong>{formatUGX(Math.max(0, purchaseLines.reduce((sum, line) => sum + amount(line.quantity) * amount(line.unit_cost), 0) - amount(orderForm.discount)) )}</strong></div>
                  </div>
                  <ModuleText label="Order notes" value={orderForm.notes} onChange={(value) => setOrderForm((f) => ({ ...f, notes: value }))} />
                  <button type="submit" className="primary-action" disabled={busy === 'order-save'}>{busy === 'order-save' ? 'Saving...' : 'Save purchase order'}</button>
                </form>

                <section className="panel-card erp-list-panel">
                  <div className="panel-heading"><div><h2>Purchase orders</h2><p>Draft, sent, partially received and completed orders.</p></div></div>
                  <div className="inventory-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search order number or supplier..." /></div>
                  <div className="erp-record-list">
                    {purchaseOrders.filter((order) => [order.order_number, getSupplierName(order.supplier_id)].some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))).map((order) => {
                      const lines = orderItems.filter((item) => item.purchase_order_id === order.id)
                      const received = lines.reduce((sum, line) => sum + Number(line.received_quantity || 0), 0)
                      const ordered = lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0)
                      return (
                        <article className="erp-record-card" key={order.id}>
                          <div className="erp-record-heading"><div><strong>{order.order_number}</strong><small>{getSupplierName(order.supplier_id)} · {order.order_date}</small></div><StateLabel value={order.status} /></div>
                          <p>{lines.length} line(s) · {received}/{ordered} units received · {formatUGX(order.total)}</p>
                          <div className="erp-row-actions">
                            {order.status === 'draft' && <button type="button" className="refresh-button" onClick={() => markOrderSent(order)} disabled={busy === `order-send-${order.id}`}>Mark sent</button>}
                            {['sent','partially_received'].includes(order.status) && <button type="button" className="primary-action" onClick={() => startReceiving(order)}>Receive goods</button>}
                            <button type="button" className="refresh-button" onClick={() => setReceivingOrderId(receivingOrderId === order.id ? '' : order.id)}>View lines</button>
                          </div>
                          {receivingOrderId === order.id && !receiveLines.length && <div className="erp-order-lines">{lines.map((line) => <p key={line.id}>{line.description} · {line.received_quantity}/{line.quantity} received · {formatUGX(line.line_total)}</p>)}</div>}
                        </article>
                      )
                    })}
                    {!purchaseOrders.length && <div className="inventory-state">No purchase orders recorded yet.</div>}
                  </div>
                </section>
              </div>

              {receivingOrderId && receiveLines.length > 0 && (
                <form className="panel-card erp-receive-panel" onSubmit={submitReceipt}>
                  <div className="panel-heading"><div><h2>Receive goods</h2><p>Accepted units increase stock. Damaged and incomplete units are recorded without entering available stock.</p></div><button type="button" className="refresh-button" onClick={() => { setReceivingOrderId(''); setReceiveLines([]) }}>Close</button></div>
                  <div className="erp-form-grid">
                    <ModuleField label="Date received" value={receiveForm.received_date} onChange={(value) => setReceiveForm((f) => ({ ...f, received_date: value }))} type="date" required />
                    <ModuleText label="Receipt notes" value={receiveForm.notes} onChange={(value) => setReceiveForm((f) => ({ ...f, notes: value }))} />
                  </div>
                  {receiveLines.map((line, index) => {
                    const orderLine = orderItems.find((item) => item.id === line.purchase_order_item_id)
                    const product = products.find((item) => item.id === orderLine?.product_id)
                    const left = Number(orderLine?.quantity || 0) - Number(orderLine?.received_quantity || 0)
                    return (
                      <div className="erp-receive-line" key={line.purchase_order_item_id}>
                        <div className="erp-record-heading"><div><strong>{orderLine?.description || 'Purchase line'}</strong><small>{left} unit(s) remaining{product?.is_serialized ? ' · Serialized' : ''}</small></div><span>{formatUGX(orderLine?.unit_cost || 0)} each</span></div>
                        <div className="erp-form-grid erp-three-cols">
                          <ModuleField label="Accepted" value={line.quantity_accepted} onChange={(value) => updateReceiveLine(index, 'quantity_accepted', value)} type="number" min="0" step="1" />
                          <ModuleField label="Damaged" value={line.quantity_damaged} onChange={(value) => updateReceiveLine(index, 'quantity_damaged', value)} type="number" min="0" step="1" />
                          <ModuleField label="Incomplete" value={line.quantity_incomplete} onChange={(value) => updateReceiveLine(index, 'quantity_incomplete', value)} type="number" min="0" step="1" />
                        </div>
                        {product?.is_serialized && <div className="erp-form-grid">
                          <ModuleSelect label="Accepted device condition" value={line.stock_condition} onChange={(value) => updateReceiveLine(index, 'stock_condition', value)} options={['new','used','refurbished','open_box'].map((value) => ({ value, label: value.replaceAll('_',' ') }))} />
                          <ModuleText label="Accepted serial numbers, one per line" value={line.serial_numbers} onChange={(value) => updateReceiveLine(index, 'serial_numbers', value)} rows={3} placeholder="Enter actual serial numbers" />
                        </div>}
                        <ModuleText label="Line notes" value={line.notes} onChange={(value) => updateReceiveLine(index, 'notes', value)} rows={2} />
                      </div>
                    )
                  })}
                  <button type="submit" className="primary-action" disabled={busy === 'goods-receive'}>{busy === 'goods-receive' ? 'Confirming receipt...' : 'Confirm goods receipt and update stock'}</button>
                </form>
              )}

              <section className="panel-card erp-history-panel">
                <div className="panel-heading"><div><h2>Goods received history</h2><p>Confirmed receipts are linked to the purchase order and inventory movements.</p></div></div>
                <ModuleTable columns={['Receipt', 'Purchase order', 'Date', 'Status']}>
                  {goodsReceipts.map((receipt) => (
                    <tr key={receipt.id}><td>{receipt.received_number}</td><td>{purchaseOrders.find((order) => order.id === receipt.purchase_order_id)?.order_number || 'Purchase order'}</td><td>{receipt.received_date}</td><td><StateLabel value={receipt.status} /></td></tr>
                  ))}
                </ModuleTable>
              </section>
            </>
          )}

          {activeTab === 'Supplier Accounts' && (
            <>
              <div className="erp-summary-grid">
                <article><span>Supplier invoices</span><strong>{supplierInvoices.length}</strong></article>
                <article><span>Outstanding supplier balances</span><strong>{formatUGX(unpaidSupplierTotal)}</strong></article>
                <article><span>Recorded payments</span><strong>{supplierPayments.filter((payment) => payment.status === 'completed').length}</strong></article>
              </div>
              <div className="erp-workspace">
                <form className="panel-card erp-form-panel" onSubmit={saveSupplierInvoice}>
                  <div className="panel-heading"><div><h2>Record supplier invoice</h2><p>Attach an invoice to its purchase order or goods receipt where available.</p></div></div>
                  <div className="erp-form-grid">
                    <ModuleSelect label="Supplier" value={invoiceForm.supplier_id} onChange={(value) => setInvoiceForm((f) => ({ ...f, supplier_id: value, purchase_order_id: '', goods_received_id: '' }))} options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.company_name }))} required />
                    <ModuleField label="Supplier's original invoice number" value={invoiceForm.invoice_number} onChange={(value) => setInvoiceForm((f) => ({ ...f, invoice_number: value }))} required />
                    <ModuleSelect label="Related purchase order (optional)" value={invoiceForm.purchase_order_id} onChange={(value) => setInvoiceForm((f) => ({ ...f, purchase_order_id: value, goods_received_id: '' }))} options={linkedOrderOptions} />
                    <ModuleSelect label="Goods received note (optional)" value={invoiceForm.goods_received_id} onChange={(value) => setInvoiceForm((f) => ({ ...f, goods_received_id: value }))} options={goodsReceiptOptions} />
                    <ModuleField label="Invoice date" value={invoiceForm.invoice_date} onChange={(value) => setInvoiceForm((f) => ({ ...f, invoice_date: value }))} type="date" required />
                    <ModuleField label="Due date" value={invoiceForm.due_date} onChange={(value) => setInvoiceForm((f) => ({ ...f, due_date: value }))} type="date" />
                    <ModuleField label="Subtotal (UGX)" value={invoiceForm.subtotal} onChange={(value) => setInvoiceForm((f) => ({ ...f, subtotal: value }))} type="number" min="0" step="1" required />
                    <ModuleField label="Tax (UGX)" value={invoiceForm.tax_amount} onChange={(value) => setInvoiceForm((f) => ({ ...f, tax_amount: value }))} type="number" min="0" step="1" />
                    <ModuleField label="Discount (UGX)" value={invoiceForm.discount} onChange={(value) => setInvoiceForm((f) => ({ ...f, discount: value }))} type="number" min="0" step="1" />
                    <div className="erp-total-preview"><span>Invoice total</span><strong>{formatUGX(amount(invoiceForm.subtotal) + amount(invoiceForm.tax_amount) - amount(invoiceForm.discount))}</strong></div>
                    <ModuleText label="Notes" value={invoiceForm.notes} onChange={(value) => setInvoiceForm((f) => ({ ...f, notes: value }))} />
                  </div>
                  <button type="submit" className="primary-action" disabled={busy === 'invoice-save'}>{busy === 'invoice-save' ? 'Saving...' : 'Save supplier invoice'}</button>
                </form>
                <section className="panel-card erp-list-panel">
                  <div className="panel-heading"><div><h2>Supplier invoices</h2><p>Track paid, unpaid and part-paid supplier balances.</p></div></div>
                  <div className="inventory-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search invoice or supplier..." /></div>
                  <div className="erp-record-list">
                    {supplierInvoices.filter((invoice) => [invoice.record_number, invoice.invoice_number, getSupplierName(invoice.supplier_id)].some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))).map((invoice) => (
                      <article className="erp-record-card" key={invoice.id}>
                        <div className="erp-record-heading"><div><strong>{invoice.record_number || invoice.invoice_number}</strong><small>Supplier invoice {invoice.invoice_number} · {getSupplierName(invoice.supplier_id)} · {invoice.invoice_date}</small></div><StateLabel value={invoice.status} /></div>
                        <div className="erp-financial-row"><span>Invoice {formatUGX(invoice.total_amount)}</span><span>Paid {formatUGX(invoice.amount_paid)}</span><strong>Due {formatUGX(Math.max(0, Number(invoice.total_amount) - Number(invoice.amount_paid)))}</strong></div>
                        {invoice.due_date && <p>Due date: {invoice.due_date}</p>}
                        {Number(invoice.total_amount) > Number(invoice.amount_paid) && invoice.status !== 'cancelled' && (
                          <button type="button" className="primary-action" onClick={() => setPaymentInvoiceId(paymentInvoiceId === invoice.id ? '' : invoice.id)}>Record payment</button>
                        )}
                        {paymentInvoiceId === invoice.id && (
                          <form className="erp-inline-form" onSubmit={recordSupplierPayment}>
                            <div className="erp-form-grid">
                              <ModuleField label="Payment amount (UGX)" value={supplierPayForm.amount} onChange={(value) => setSupplierPayForm((f) => ({ ...f, amount: value }))} type="number" min="1" step="1" required />
                              <ModuleSelect label="Payment method" value={supplierPayForm.payment_method} onChange={(value) => setSupplierPayForm((f) => ({ ...f, payment_method: value }))} options={paymentMethods} required />
                              <ModuleField label="Reference number" value={supplierPayForm.reference_number} onChange={(value) => setSupplierPayForm((f) => ({ ...f, reference_number: value }))} />
                              <ModuleField label="Notes" value={supplierPayForm.notes} onChange={(value) => setSupplierPayForm((f) => ({ ...f, notes: value }))} />
                            </div>
                            <button type="submit" className="primary-action" disabled={busy === 'supplier-payment'}>{busy === 'supplier-payment' ? 'Recording...' : 'Confirm supplier payment'}</button>
                          </form>
                        )}
                      </article>
                    ))}
                    {!supplierInvoices.length && <div className="inventory-state">No supplier invoices recorded.</div>}
                  </div>
                </section>
              </div>
              <section className="panel-card erp-history-panel">
                <div className="panel-heading"><div><h2>Supplier payment history</h2><p>Completed and reversed supplier payments.</p></div></div>
                <ModuleTable columns={['Payment', 'Supplier', 'Invoice', 'Date', 'Method', 'Amount', 'Status']}>
                  {supplierPayments.map((payment) => (
                    <tr key={payment.id}><td>{payment.payment_number}</td><td>{getSupplierName(payment.supplier_id)}</td><td>{supplierInvoices.find((invoice) => invoice.id === payment.supplier_invoice_id)?.invoice_number || 'Invoice'}</td><td>{payment.payment_date}</td><td>{String(payment.payment_method).replaceAll('_',' ')}</td><td>{formatUGX(payment.amount)}</td><td><StateLabel value={payment.status} /></td></tr>
                  ))}
                </ModuleTable>
              </section>
            </>
          )}

          {activeTab === 'Expenses' && (
            <>
              <div className="erp-summary-grid">
                <article><span>Expenses in register</span><strong>{expenses.length}</strong></article>
                <article><span>Total recorded expenses</span><strong>{formatUGX(expenseTotal)}</strong></article>
                <article><span>Awaiting approval</span><strong>{formatUGX(pendingExpenseTotal)}</strong></article>
              </div>
              <div className="erp-workspace">
                <form className="panel-card erp-form-panel" onSubmit={createExpense}>
                  <div className="panel-heading"><div><h2>Submit business expense</h2><p>New expenses enter the approval queue before payment.</p></div></div>
                  <div className="erp-form-grid">
                    <ModuleSelect label="Category" value={expenseForm.category} onChange={(value) => setExpenseForm((f) => ({ ...f, category: value }))} options={categories.map((value) => ({ value, label: value }))} required />
                    <ModuleField label="Amount (UGX)" value={expenseForm.amount} onChange={(value) => setExpenseForm((f) => ({ ...f, amount: value }))} type="number" min="1" step="1" required />
                    <ModuleField label="Expense date" value={expenseForm.expense_date} onChange={(value) => setExpenseForm((f) => ({ ...f, expense_date: value }))} type="date" required />
                    <ModuleField label="Paid to / Vendor" value={expenseForm.paid_to} onChange={(value) => setExpenseForm((f) => ({ ...f, paid_to: value }))} />
                    <ModuleField label="Reference number" value={expenseForm.reference_number} onChange={(value) => setExpenseForm((f) => ({ ...f, reference_number: value }))} />
                    <ModuleField label="Receipt URL or file reference" value={expenseForm.receipt_url} onChange={(value) => setExpenseForm((f) => ({ ...f, receipt_url: value }))} />
                    <ModuleText label="Description" value={expenseForm.description} onChange={(value) => setExpenseForm((f) => ({ ...f, description: value }))} rows={3} required />
                  </div>
                  <button type="submit" className="primary-action" disabled={busy === 'expense-save'}>{busy === 'expense-save' ? 'Submitting...' : 'Submit for approval'}</button>
                </form>
                <section className="panel-card erp-list-panel">
                  <div className="panel-heading"><div><h2>Expense register</h2><p>Review submissions and follow their approval status.</p></div></div>
                  <div className="inventory-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search expense or payee..." /></div>
                  {isOwnerOrManager && <div className="erp-review-note"><ModuleField label="Approval note (optional)" value={expenseReviewNotes} onChange={setExpenseReviewNotes} placeholder="Add a reason for approval or rejection" /></div>}
                  <div className="erp-record-list">
                    {expenses.filter((expense) => [expense.expense_number, expense.category, expense.description, expense.paid_to].some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))).map((expense) => (
                      <article className="erp-record-card" key={expense.id}>
                        <div className="erp-record-heading"><div><strong>{expense.expense_number} · {expense.category}</strong><small>{expense.description} · {expense.expense_date}</small></div><StateLabel value={expense.status} /></div>
                        <div className="erp-financial-row"><strong>{formatUGX(expense.amount)}</strong><span>{expense.paid_to || 'Payee not listed'}</span></div>
                        {expense.approval_notes && <p>Review note: {expense.approval_notes}</p>}
                        {expense.status === 'pending_approval' && isOwnerOrManager && expense.created_by !== staff.userId && (
                          <div className="erp-row-actions">
                            <button type="button" className="primary-action" onClick={() => reviewExpense(expense, 'approved')} disabled={busy === `expense-review-${expense.id}`}>Approve</button>
                            <button type="button" className="refresh-button erp-reject" onClick={() => reviewExpense(expense, 'rejected')} disabled={busy === `expense-review-${expense.id}`}>Reject</button>
                          </div>
                        )}
                        {expense.status === 'pending_approval' && isOwnerOrManager && expense.created_by === staff.userId && <p className="erp-muted">You submitted this expense. Another Owner or Manager must review it.</p>}
                        {expense.status === 'approved' && (
                          <div className="erp-inline-form">
                            {expensePayId === expense.id ? (
                              <>
                                <div className="erp-form-grid">
                                  <ModuleSelect label="Payment method" value={expensePayForm.payment_method} onChange={(value) => setExpensePayForm((f) => ({ ...f, payment_method: value }))} options={paymentMethods} required />
                                  <ModuleField label="Reference number" value={expensePayForm.reference_number} onChange={(value) => setExpensePayForm((f) => ({ ...f, reference_number: value }))} />
                                </div>
                                <div className="erp-row-actions"><button type="button" className="primary-action" onClick={() => payExpense(expense)} disabled={busy === `expense-pay-${expense.id}`}>Confirm payment</button><button type="button" className="refresh-button" onClick={() => setExpensePayId('')}>Cancel</button></div>
                              </>
                            ) : <button type="button" className="primary-action" onClick={() => setExpensePayId(expense.id)}>Record payment</button>}
                          </div>
                        )}
                      </article>
                    ))}
                    {!expenses.length && <div className="inventory-state">No business expenses have been recorded.</div>}
                  </div>
                </section>
              </div>
              <section className="panel-card erp-history-panel">
                <div className="panel-heading"><div><h2>Approval history</h2><p>Actions recorded for submitted expenses.</p></div></div>
                <ModuleTable columns={['Expense', 'Action', 'Previous status', 'New status', 'Date', 'Notes']}>
                  {expenseHistory.map((entry) => (
                    <tr key={entry.id}><td>{expenses.find((expense) => expense.id === entry.expense_id)?.expense_number || 'Expense'}</td><td>{String(entry.action).replaceAll('_',' ')}</td><td>{entry.previous_status || '—'}</td><td>{entry.new_status}</td><td>{new Date(entry.created_at).toLocaleString()}</td><td>{entry.notes || '—'}</td></tr>
                  ))}
                </ModuleTable>
              </section>
            </>
          )}

          {activeTab === 'Payroll' && (
            <>
              <div className="erp-summary-grid">
                <article><span>Payroll records</span><strong>{payrollRecords.length}</strong></article>
                <article><span>Awaiting approval</span><strong>{payrollRecords.filter((record) => record.status === 'pending_approval').length}</strong></article>
                <article><span>Salary paid</span><strong>{formatUGX(payrollPayments.filter((payment) => payment.status === 'completed').reduce((sum, payment) => sum + Number(payment.amount || 0), 0))}</strong></article>
              </div>
              <div className="erp-workspace">
                <form className="panel-card erp-form-panel" onSubmit={createPayroll}>
                  <div className="panel-heading"><div><h2>Prepare payroll record</h2><p>Enter each employee's salary components for the selected pay period.</p></div></div>
                  <div className="erp-form-grid">
                    <ModuleSelect label="Employee" value={payrollForm.employee_user_id} onChange={(value) => setPayrollForm((f) => ({ ...f, employee_user_id: value }))} options={employees.map((employee) => ({ value: employee.user_id, label: `${employee.full_name} · ${employee.role}` }))} required />
                    <ModuleField label="Pay period start" value={payrollForm.pay_period_start} onChange={(value) => setPayrollForm((f) => ({ ...f, pay_period_start: value }))} type="date" required />
                    <ModuleField label="Pay period end" value={payrollForm.pay_period_end} onChange={(value) => setPayrollForm((f) => ({ ...f, pay_period_end: value }))} type="date" required />
                    <ModuleField label="Basic salary (UGX)" value={payrollForm.basic_salary} onChange={(value) => setPayrollForm((f) => ({ ...f, basic_salary: value }))} type="number" min="0" step="1" required />
                    <ModuleField label="Allowances (UGX)" value={payrollForm.allowances} onChange={(value) => setPayrollForm((f) => ({ ...f, allowances: value }))} type="number" min="0" step="1" />
                    <ModuleField label="Deductions (UGX)" value={payrollForm.deductions} onChange={(value) => setPayrollForm((f) => ({ ...f, deductions: value }))} type="number" min="0" step="1" />
                    <ModuleField label="Salary advance (UGX)" value={payrollForm.salary_advance} onChange={(value) => setPayrollForm((f) => ({ ...f, salary_advance: value }))} type="number" min="0" step="1" />
                    <div className="erp-total-preview"><span>Estimated net salary</span><strong>{formatUGX(amount(payrollForm.basic_salary) + amount(payrollForm.allowances) - amount(payrollForm.deductions) - amount(payrollForm.salary_advance))}</strong></div>
                    <ModuleText label="Payroll notes" value={payrollForm.notes} onChange={(value) => setPayrollForm((f) => ({ ...f, notes: value }))} />
                  </div>
                  <button type="submit" className="primary-action" disabled={busy === 'payroll-save'}>{busy === 'payroll-save' ? 'Submitting...' : 'Submit payroll for approval'}</button>
                </form>
                <section className="panel-card erp-list-panel">
                  <div className="panel-heading"><div><h2>Payroll register</h2><p>Approved payroll is available for full or partial payment.</p></div></div>
                  <div className="inventory-search"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search payroll or employee..." /></div>
                  <div className="erp-review-note"><ModuleField label="Payroll review note (optional)" value={payrollReviewNotes} onChange={setPayrollReviewNotes} placeholder="Add a note for the approval history" /></div>
                  <div className="erp-record-list">
                    {payrollRecords.filter((record) => {
                      const employee = employees.find((item) => item.user_id === record.employee_user_id)
                      return [record.payroll_number, employee?.full_name].some((value) => String(value || '').toLowerCase().includes(search.trim().toLowerCase()))
                    }).map((record) => {
                      const employee = employees.find((item) => item.user_id === record.employee_user_id)
                      const paid = payrollPayments.filter((payment) => payment.payroll_record_id === record.id && payment.status === 'completed').reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
                      const balance = Math.max(0, Number(record.net_salary || 0) - paid)
                      return (
                        <article className="erp-record-card" key={record.id}>
                          <div className="erp-record-heading"><div><strong>{record.payroll_number}</strong><small>{employee?.full_name || 'Employee'} · {record.pay_period_start} to {record.pay_period_end}</small></div><StateLabel value={record.status} /></div>
                          <div className="erp-financial-row"><span>Gross {formatUGX(record.gross_salary)}</span><span>Deducted {formatUGX(Number(record.deductions || 0) + Number(record.salary_advance || 0))}</span><strong>Net {formatUGX(record.net_salary)}</strong></div>
                          <div className="erp-financial-row"><span>Paid {formatUGX(paid)}</span><strong>Outstanding {formatUGX(balance)}</strong></div>
                          {record.status === 'pending_approval' && <div className="erp-row-actions"><button type="button" className="primary-action" onClick={() => reviewPayroll(record, 'approved')} disabled={busy === `payroll-review-${record.id}`}>Approve payroll</button><button type="button" className="refresh-button erp-reject" onClick={() => reviewPayroll(record, 'cancelled')} disabled={busy === `payroll-review-${record.id}`}>Cancel record</button></div>}
                          {['approved','partially_paid'].includes(record.status) && balance > 0 && (
                            <div className="erp-inline-form">
                              {payrollPayId === record.id ? (
                                <form onSubmit={recordPayrollPayment}>
                                  <div className="erp-form-grid">
                                    <ModuleField label="Payment amount (UGX)" value={payrollPayForm.amount} onChange={(value) => setPayrollPayForm((f) => ({ ...f, amount: value }))} type="number" min="1" step="1" required />
                                    <ModuleSelect label="Payment method" value={payrollPayForm.payment_method} onChange={(value) => setPayrollPayForm((f) => ({ ...f, payment_method: value }))} options={paymentMethods} required />
                                    <ModuleField label="Reference number" value={payrollPayForm.reference_number} onChange={(value) => setPayrollPayForm((f) => ({ ...f, reference_number: value }))} />
                                    <ModuleField label="Notes" value={payrollPayForm.notes} onChange={(value) => setPayrollPayForm((f) => ({ ...f, notes: value }))} />
                                  </div>
                                  <div className="erp-row-actions"><button type="submit" className="primary-action" disabled={busy === 'payroll-payment'}>{busy === 'payroll-payment' ? 'Recording...' : 'Confirm salary payment'}</button><button type="button" className="refresh-button" onClick={() => setPayrollPayId('')}>Cancel</button></div>
                                </form>
                              ) : <button type="button" className="primary-action" onClick={() => setPayrollPayId(record.id)}>Record salary payment</button>}
                            </div>
                          )}
                        </article>
                      )
                    })}
                    {!payrollRecords.length && <div className="inventory-state">No payroll records have been prepared.</div>}
                  </div>
                </section>
              </div>
              <section className="panel-card erp-history-panel">
                <div className="panel-heading"><div><h2>Salary payment history</h2><p>Payments recorded against approved payroll.</p></div></div>
                <ModuleTable columns={['Payment', 'Payroll', 'Employee', 'Date', 'Method', 'Amount', 'Status']}>
                  {payrollPayments.map((payment) => (
                    <tr key={payment.id}><td>{payment.payment_number}</td><td>{payrollRecords.find((record) => record.id === payment.payroll_record_id)?.payroll_number || 'Payroll'}</td><td>{employees.find((employee) => employee.user_id === payrollRecords.find((record) => record.id === payment.payroll_record_id)?.employee_user_id)?.full_name || 'Employee'}</td><td>{payment.payment_date}</td><td>{String(payment.payment_method).replaceAll('_',' ')}</td><td>{formatUGX(payment.amount)}</td><td><StateLabel value={payment.status} /></td></tr>
                  ))}
                </ModuleTable>
              </section>
            </>
          )}
        </>
      )}
    </section>
  )
}
