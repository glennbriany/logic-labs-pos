
import React, { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'
import ErpModules from './ErpModules'
import FinancialDashboard from './FinancialDashboard'
import FinanceWorkspace from './FinanceWorkspace'
import ShopAdminWorkspace from './ShopAdminWorkspace'
import StocktakeWorkspace from './StocktakeWorkspace'
import DesktopUpdatePanel from './DesktopUpdatePanel'
import './App.css'

const formatUGX = (amount) => {
  const value = Number(amount || 0)

  return new Intl.NumberFormat('en-UG', {
    style: 'currency',
    currency: 'UGX',
    maximumFractionDigits: 0,
  }).format(value)
}

console.log('Supabase client:', supabase)
window.supabase = supabase

function getLocalDateInputValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export default function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [staff, setStaff] = useState(null)
  const [returnSerialSearch, setReturnSerialSearch] = useState('')
  const [returnUnit, setReturnUnit] = useState(null)
  const [returnSale, setReturnSale] = useState(null)
  const [returnMaxRefund, setReturnMaxRefund] = useState(0)
  const [returnOutcome, setReturnOutcome] = useState('return_to_stock')
  const [returnRefundMethod, setReturnRefundMethod] = useState('cash')
  const [returnRefundAmount, setReturnRefundAmount] = useState('')
  const [returnReason, setReturnReason] = useState('')
  const [returnNotes, setReturnNotes] = useState('')
  const [returnLoading, setReturnLoading] = useState(false)
  const [returnError, setReturnError] = useState('')
  const [returnMessage, setReturnMessage] = useState('')
  const [returnRows, setReturnRows] = useState([])

  const [repairSerialSearch, setRepairSerialSearch] = useState('')
  const [repairUnit, setRepairUnit] = useState(null)
  const [repairIssue, setRepairIssue] = useState('')
  const [repairNotes, setRepairNotes] = useState('')
  const [repairLoading, setRepairLoading] = useState(false)
  const [repairError, setRepairError] = useState('')
  const [repairMessage, setRepairMessage] = useState('')
  const [repairRows, setRepairRows] = useState([])
  const [repairTechnicians, setRepairTechnicians] = useState([])
  const [repairTechnicianId, setRepairTechnicianId] = useState('')
  const [selectedRepair, setSelectedRepair] = useState(null)
  const [repairStatus, setRepairStatus] = useState('diagnosing')
  const [repairDiagnosis, setRepairDiagnosis] = useState('')
  const [repairWork, setRepairWork] = useState('')
  const [repairCost, setRepairCost] = useState('0')
  const [repairFinalCondition, setRepairFinalCondition] = useState('good')
  const [repairFinalStatus, setRepairFinalStatus] = useState('available')

  const [historySerialSearch, setHistorySerialSearch] = useState('')
  const [laptopHistory, setLaptopHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [resetMode, setResetMode] = useState(
    ['/reset-password', '/accept-invite'].includes(window.location.pathname)
  )
  const [recoveryReady, setRecoveryReady] = useState(false)
  const [activeTab, setActiveTab] = useState('Overview')
  const [navSearch, setNavSearch] = useState('')
  const [expandedNavGroup, setExpandedNavGroup] = useState('Overview')
  const [auditRows, setAuditRows] = useState([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [auditRefresh, setAuditRefresh] = useState(0)
  const [documentType, setDocumentType] = useState('Quotation')
  const [documentSales, setDocumentSales] = useState([])
  const [documentRepairs, setDocumentRepairs] = useState([])
  const [documentReturns, setDocumentReturns] = useState([])
  const [documentQuotations, setDocumentQuotations] = useState([])
  const [documentProducts, setDocumentProducts] = useState([])
  const [documentCustomers, setDocumentCustomers] = useState([])
  const [documentShop, setDocumentShop] = useState(null)
  const [documentsLoading, setDocumentsLoading] = useState(false)
  const [documentsError, setDocumentsError] = useState('')
  const [documentSearch, setDocumentSearch] = useState('')
  const [selectedDocumentRepair, setSelectedDocumentRepair] = useState(null)
  const [selectedDocumentReturn, setSelectedDocumentReturn] = useState(null)
  const [selectedDocumentQuotation, setSelectedDocumentQuotation] = useState(null)
  const [quotationCustomerId, setQuotationCustomerId] = useState('')
  const [quotationForm, setQuotationForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    customer_address: '',
    valid_until: '',
    discount: '0',
    tax_amount: '0',
    terms_and_conditions: 'Prices are valid until the date shown. Goods remain subject to availability.',
    notes: '',
  })
  const [quotationItems, setQuotationItems] = useState([
    { product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' },
  ])
  const [quotationSaving, setQuotationSaving] = useState(false)
  const [quotationError, setQuotationError] = useState('')
  const [quotationMessage, setQuotationMessage] = useState('')

  const role = staff?.role || ''
  const isOwnerOrManager = ['owner', 'manager'].includes(role)
  const isTechnician = role === 'technician'
  const isAccountant = role === 'accountant'
  const canProcessReturns = isOwnerOrManager
  const canManageRepairs = isOwnerOrManager || isTechnician
  const canViewHistory = isOwnerOrManager || isTechnician || isAccountant
  const canManagePayments = ['owner', 'manager'].includes(role) || isAccountant
  const [inventory, setInventory] = useState([])
  const [inventoryLoading, setInventoryLoading] = useState(false)
  const [inventoryError, setInventoryError] = useState('')
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(false)
  const [productsError, setProductsError] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [serialNumbersText, setSerialNumbersText] = useState('')
  const [stockCondition, setStockCondition] = useState('used')
  const [unitCost, setUnitCost] = useState('')
  const [stockNotes, setStockNotes] = useState('')
  const [receiveMode, setReceiveMode] = useState('serialized')
  const [quantityProductName, setQuantityProductName] = useState('')
  const [quantitySellingPrice, setQuantitySellingPrice] = useState('')
  const [quantityReceived, setQuantityReceived] = useState('')
  const [quantityUnitCost, setQuantityUnitCost] = useState('')
  const [quantityReason, setQuantityReason] = useState('')
  const [quantityReceiving, setQuantityReceiving] = useState(false)
  const [quantityReceiveError, setQuantityReceiveError] = useState('')
  const [quantityReceiveMessage, setQuantityReceiveMessage] = useState('')
  const [receiving, setReceiving] = useState(false)
  const [receiveError, setReceiveError] = useState('')
  const [receiveMessage, setReceiveMessage] = useState('')
  const [inventoryRefresh, setInventoryRefresh] = useState(0)
  const [stockUnits, setStockUnits] = useState([])
  const [stockMovements, setStockMovements] = useState([])
  const [stockLoading, setStockLoading] = useState(false)
  const [stockError, setStockError] = useState('')
  const [transferLocations, setTransferLocations] = useState([])
  const [transferRows, setTransferRows] = useState([])
  const [transferUnits, setTransferUnits] = useState([])
  const [transferLoading, setTransferLoading] = useState(false)
  const [transferSaving, setTransferSaving] = useState(false)
  const [transferError, setTransferError] = useState('')
  const [transferMessage, setTransferMessage] = useState('')
  const [transferSourceId, setTransferSourceId] = useState('')
  const [transferDestinationId, setTransferDestinationId] = useState('')
  const [transferSearch, setTransferSearch] = useState('')
  const [transferSelectedIds, setTransferSelectedIds] = useState([])
  const [transferNotes, setTransferNotes] = useState('')
  const [transferActionId, setTransferActionId] = useState('')
  const [transferDisputeId, setTransferDisputeId] = useState('')
  const [transferDisputeReason, setTransferDisputeReason] = useState('')
  const [transferCancelId, setTransferCancelId] = useState('')
  const [transferCancelReason, setTransferCancelReason] = useState('')
  const [stockSearch, setStockSearch] = useState('')
  const [stockStatusFilter, setStockStatusFilter] = useState('all')
  const [selectedStockUnit, setSelectedStockUnit] = useState(null)
  const [adjustmentStatus, setAdjustmentStatus] = useState('')
  const [adjustmentReason, setAdjustmentReason] = useState('')
  const [adjustmentSaving, setAdjustmentSaving] = useState(false)
  const [adjustmentError, setAdjustmentError] = useState('')
  const [adjustmentMessage, setAdjustmentMessage] = useState('')
  const [quantityAdjustmentProduct, setQuantityAdjustmentProduct] = useState('')
  const [quantityAdjustmentDirection, setQuantityAdjustmentDirection] = useState('reduce')
  const [quantityAdjustmentAmount, setQuantityAdjustmentAmount] = useState('')
  const [quantityAdjustmentReason, setQuantityAdjustmentReason] = useState('damaged')
  const [quantityAdjustmentDetails, setQuantityAdjustmentDetails] = useState('')
  const [quantityAdjustmentReference, setQuantityAdjustmentReference] = useState('')
  const [quantityAdjustmentSaving, setQuantityAdjustmentSaving] = useState(false)
  const [quantityAdjustmentError, setQuantityAdjustmentError] = useState('')
  const [quantityAdjustmentMessage, setQuantityAdjustmentMessage] = useState('')
  const [showNewProduct, setShowNewProduct] = useState(false)
  const [creatingProduct, setCreatingProduct] = useState(false)
  const [newProductError, setNewProductError] = useState('')
  const [newProductMessage, setNewProductMessage] = useState('')
  const [newProduct, setNewProduct] = useState({
    brand: '', model: '', category: 'Laptop', trackingType: 'serialized', cpu: '', ram: '', storage: '',
    screen: '', gpu: '', sellingPrice: '', purchaseCost: '', description: ''
  })
  const [posProducts, setPosProducts] = useState([])
  const [posUnits, setPosUnits] = useState([])
  const [posLoading, setPosLoading] = useState(false)
  const [posError, setPosError] = useState('')
  const [posSearch, setPosSearch] = useState('')
  const [posAddQuantity, setPosAddQuantity] = useState('1')
  const [cart, setCart] = useState([])
  const [taxRate, setTaxRate] = useState('0')
  const [saleDiscount, setSaleDiscount] = useState('0')
  const [paymentMethod, setPaymentMethod] = useState('cash')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [saleNotes, setSaleNotes] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [customers, setCustomers] = useState([])
  const [customersLoading, setCustomersLoading] = useState(false)
  const [customersError, setCustomersError] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerFormOpen, setCustomerFormOpen] = useState(false)
  const [customerSaving, setCustomerSaving] = useState(false)
  const [customerFormError, setCustomerFormError] = useState('')
  const [editingCustomerId, setEditingCustomerId] = useState(null)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [customerSales, setCustomerSales] = useState([])
  const [customerSalesLoading, setCustomerSalesLoading] = useState(false)
  const [employeeRows, setEmployeeRows] = useState([])
  const [employeeLoading, setEmployeeLoading] = useState(false)
  const [employeeError, setEmployeeError] = useState('')
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [employeeRefresh, setEmployeeRefresh] = useState(0)
  const [employeeActionLoading, setEmployeeActionLoading] = useState('')
  const [employeeActionError, setEmployeeActionError] = useState('')
  const [employeeActionMessage, setEmployeeActionMessage] = useState('')
  const [showInviteForm, setShowInviteForm] = useState(false)
  const [inviteName, setInviteName] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [invitePhone, setInvitePhone] = useState('')
  const [inviteRole, setInviteRole] = useState('accountant')
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteMessage, setInviteMessage] = useState('')
  const [customerForm, setCustomerForm] = useState({ full_name: '', phone: '', email: '', address: '', notes: '' })
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutMessage, setCheckoutMessage] = useState('')
  const [sales, setSales] = useState([])
  const [salesLoading, setSalesLoading] = useState(false)
  const [salesError, setSalesError] = useState('')
  const [reportSales, setReportSales] = useState([])
  const [reportItems, setReportItems] = useState([])
  const [reportPayments, setReportPayments] = useState([])
  const [reportsLoading, setReportsLoading] = useState(false)
  const [reportsError, setReportsError] = useState('')
  const [reportPeriod, setReportPeriod] = useState('month')
  const [reportDate, setReportDate] = useState(() => getLocalDateInputValue())
  const [salesSearch, setSalesSearch] = useState('')
  const [selectedSale, setSelectedSale] = useState(null)
  const [saleDetails, setSaleDetails] = useState([])
  const [salePayments, setSalePayments] = useState([])
  const [saleDetailsLoading, setSaleDetailsLoading] = useState(false)
  const [saleDetailsError, setSaleDetailsError] = useState('')
  const [paymentActionLoading, setPaymentActionLoading] = useState('')
  const [paymentActionError, setPaymentActionError] = useState('')
  const [paymentActionMessage, setPaymentActionMessage] = useState('')
  const [paymentVerificationNotes, setPaymentVerificationNotes] = useState({})
  const [additionalPaymentAmount, setAdditionalPaymentAmount] = useState('')
  const [additionalPaymentMethod, setAdditionalPaymentMethod] = useState('cash')
  const [additionalPaymentReference, setAdditionalPaymentReference] = useState('')
  const [additionalPaymentNotes, setAdditionalPaymentNotes] = useState('')
  const [paymentCorrectionId, setPaymentCorrectionId] = useState('')
  const [paymentCorrectionAmount, setPaymentCorrectionAmount] = useState('')
  const [paymentCorrectionReason, setPaymentCorrectionReason] = useState('')
  const [paymentReversalId, setPaymentReversalId] = useState('')
  const [paymentReversalReason, setPaymentReversalReason] = useState('')
  const [dashboardSales, setDashboardSales] = useState([])
  const [dashboardRepairs, setDashboardRepairs] = useState([])
  const [dashboardSummary, setDashboardSummary] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState('')


  useEffect(() => {
    let mounted = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return

      const isInvitePage = window.location.pathname === '/accept-invite'

      if (
        session &&
        (
          event === 'PASSWORD_RECOVERY' ||
          (event === 'SIGNED_IN' && isInvitePage)
        )
      ) {
        setResetMode(true)
        setRecoveryReady(true)
        setError('')
        setMessage('')
      }
    })

    // Also handle a recovery session restored after the page loads.
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return

      if (sessionError) {
        setError('Unable to verify the reset session. Request a new link.')
        return
      }

      if (
        ['/reset-password', '/accept-invite'].includes(window.location.pathname) &&
        data.session
      ) {
        setResetMode(true)
        setRecoveryReady(true)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  async function verifyStagyonMembership(user) {
    const { data: shop, error: shopError } = await supabase
      .from('shops')
      .select('id, name, code')
      .eq('code', 'STAGYON')
      .maybeSingle()

    if (shopError) throw shopError

    if (!shop) {
      throw new Error('The Stagyon shop could not be found.')
    }

    const { data: membership, error: membershipError } =
      await supabase
        .from('shop_memberships')
        .select('id, role, is_active')
        .eq('user_id', user.id)
        .eq('shop_id', shop.id)
        .eq('is_active', true)
        .maybeSingle()

    if (membershipError) throw membershipError

    if (!membership) {
      await supabase.auth.signOut()
      throw new Error(
        'Your account does not have active access to Stagyon. Contact your administrator.'
      )
    }

    setStaff({
      userId: user.id,
      email: user.email,
      role: membership.role,
      shopName: shop.name,
      shopId: shop.id,
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

      if (loginError) throw loginError

      await verifyStagyonMembership(data.user)
    } catch (err) {
      setError(err.message || 'Sign in failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleForgotPassword() {
    setError('')
    setMessage('')

    if (!email.trim()) {
      setError('Enter your email address first.')
      return
    }

    setLoading(true)

    try {
      const { error: resetError } =
        await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        })

      if (resetError) throw resetError

      setMessage(
        'If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.'
      )
    } catch (err) {
      setError(err.message || 'Could not send the reset email.')
    } finally {
      setLoading(false)
    }
  }

  async function handleUpdatePassword(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    if (newPassword.length < 8) {
      setError('Your new password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('The passwords do not match.')
      return
    }

    setLoading(true)

    try {
      if (!recoveryReady) {
        throw new Error(
          'Your secure email session is not active. Open the latest email link again.'
        )
      }

      const { data: updateData, error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      })

      if (updateError) throw updateError

      const isInviteAcceptance = window.location.pathname === '/accept-invite'

      setPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setRecoveryReady(false)
      setResetMode(false)
      window.history.replaceState({}, '', '/')

      if (isInviteAcceptance) {
        const user = updateData.user
        if (!user) {
          throw new Error('Your account was updated, but your login session could not be verified.')
        }

        await verifyStagyonMembership(user)
        setMessage('Your account is active. Welcome to Stagyon.')
      } else {
        await supabase.auth.signOut()
        setMessage('Password updated successfully. Sign in with your new password.')
      }
    } catch (err) {
      setError(err.message || 'Could not update your password.')
    } finally {
      setLoading(false)
    }
  }

  async function findSerializedUnit(serialNumber, setUnit, setError) {
    const serial = String(serialNumber || '').trim()
    if (!serial) {
      setError('Enter a serial number.')
      return null
    }
    setError('')
    const { data, error } = await supabase
      .from('inventory_units')
      .select('id, shop_id, product_id, serial_number, asset_tag, condition, status, products(title, brand, model, sku)')
      .eq('shop_id', staff.shopId)
      .ilike('serial_number', serial)
      .maybeSingle()
    if (error) {
      setError(error.message)
      return null
    }
    if (!data) {
      setError('No laptop was found with that serial number.')
      return null
    }
    setUnit(data)
    return data
  }

  async function handleFindReturnLaptop(event) {
    event.preventDefault()
    setReturnMessage('')
    const unit = await findSerializedUnit(returnSerialSearch, setReturnUnit, setReturnError)
    if (!unit) return
    if (unit.status !== 'sold') {
      setReturnError(`This laptop is currently marked as ${String(unit.status || 'unknown').replaceAll('_', ' ')}. Only sold laptops can be processed as returns.`)
      setReturnSale(null)
      return
    }
    const { data: movements, error } = await supabase
      .from('stock_movements')
      .select('sale_id, reference, created_at')
      .eq('inventory_unit_id', unit.id)
      .not('sale_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
    if (error || !movements?.length) {
      setReturnError(error?.message || 'The original sale for this laptop was not found.')
      setReturnSale(null)
      return
    }
    const { data: sale, error: saleError } = await supabase
      .from('sales')
      .select('id, sale_number, total_ugx, amount_paid_ugx, customer_name, customer_phone, completed_at, status')
      .eq('id', movements[0].sale_id)
      .maybeSingle()
    if (saleError || !sale) {
      setReturnError(saleError?.message || 'The original sale details were not found.')
      setReturnSale(null)
      return
    }
    const { data: saleLine, error: saleLineError } = await supabase
      .from('sale_items')
      .select('line_total_ugx, unit_price_ugx, quantity')
      .eq('sale_id', sale.id)
      .eq('inventory_unit_id', unit.id)
      .maybeSingle()
    if (saleLineError || !saleLine) {
      setReturnError(saleLineError?.message || 'The original sale line for this laptop was not found.')
      setReturnSale(null)
      return
    }
    const { data: priorReturnItems, error: priorReturnsError } = await supabase
      .from('return_items')
      .select('inventory_unit_id, refund_amount_ugx, returns!inner(sale_id)')
      .eq('returns.sale_id', sale.id)
    if (priorReturnsError) {
      setReturnError(priorReturnsError.message || 'Could not verify previous refunds for this sale.')
      setReturnSale(null)
      return
    }
    const returnedForUnit = (priorReturnItems || [])
      .filter((item) => item.inventory_unit_id === unit.id)
      .reduce((sum, item) => sum + Number(item.refund_amount_ugx || 0), 0)
    const returnedForSale = (priorReturnItems || [])
      .reduce((sum, item) => sum + Number(item.refund_amount_ugx || 0), 0)
    const remainingLineValue = Math.max(0, Number(saleLine.line_total_ugx || 0) - returnedForUnit)
    const remainingPaidValue = Math.max(0, Number(sale.amount_paid_ugx || 0) - returnedForSale)
    const maximumRefund = Math.min(remainingLineValue, remainingPaidValue)
    setReturnSale(sale)
    setReturnMaxRefund(maximumRefund)
    setReturnRefundAmount(String(maximumRefund))
    setReturnMessage('Laptop and original sale found. The refund limit reflects this laptop’s sale value and payments already refunded.')
  }

  async function handleProcessReturn(event) {
    event.preventDefault()
    if (!returnUnit || !returnSale) {
      setReturnError('Find the sold laptop first.')
      return
    }
    if (!returnReason.trim()) {
      setReturnError('Enter the reason for the return.')
      return
    }
    const amount = Number(returnRefundAmount || 0)
    if (!Number.isFinite(amount) || amount < 0) {
      setReturnError('Enter a valid refund amount.')
      return
    }
    if (amount > returnMaxRefund) {
      setReturnError(`The maximum refundable amount for this laptop is UGX ${returnMaxRefund.toLocaleString()}.`)
      return
    }
    setReturnLoading(true)
    setReturnError('')
    setReturnMessage('')
    const { data, error } = await supabase.rpc('process_serialized_return', {
      p_shop_id: staff.shopId,
      p_sale_id: returnSale.id,
      p_inventory_unit_id: returnUnit.id,
      p_outcome: returnOutcome,
      p_refund_method: amount > 0 ? returnRefundMethod : null,
      p_refund_amount_ugx: Math.round(amount),
      p_reason: returnReason.trim(),
      p_notes: returnNotes.trim() || null,
    })
    setReturnLoading(false)
    if (error) {
      setReturnError(error.message)
      return
    }
    setReturnMessage(`Return processed successfully. Reference: ${data?.return_number || 'recorded'}.`)
    setReturnUnit(null)
    setReturnSale(null)
    setReturnMaxRefund(0)
    setReturnReason('')
    setReturnNotes('')
    setReturnSerialSearch('')
  }

  async function loadReturns() {
    if (!staff?.shopId) return
    const { data, error } = await supabase
      .from('returns')
      .select('id, return_number, status, refund_method, refund_amount_ugx, reason, processed_at, created_at, return_items(outcome, inventory_units(serial_number, products(title, brand, model)))')
      .eq('shop_id', staff.shopId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (!error) setReturnRows(data || [])
  }

  async function loadRepairs() {
    if (!staff?.shopId) return
    const { data, error } = await supabase
      .from('repairs')
      .select('id, repair_number, status, issue_description, diagnosis, repair_work, repair_cost_ugx, final_condition, opened_at, completed_at, inventory_unit_id, technician_user_id, inventory_status_before_repair, inventory_units(serial_number, products(title, brand, model))')
      .eq('shop_id', staff.shopId)
      .order('created_at', { ascending: false })
      .limit(100)
    if (!error) setRepairRows(data || [])
  }

  async function handleFindRepairLaptop(event) {
    event.preventDefault()
    setRepairMessage('')
    const unit = await findSerializedUnit(repairSerialSearch, setRepairUnit, setRepairError)
    if (!unit) return
    if (!['in_stock', 'returned'].includes(unit.status)) {
      setRepairUnit(null)
      setRepairError(unit.status === 'under_repair'
        ? 'This laptop is already under repair. Select the existing repair below to update it.'
        : 'Only laptops marked in stock or returned can be sent to the Workshop.')
      return
    }
    setRepairMessage('Laptop found. Describe the issue and open a repair case.')
  }

  async function handleOpenRepair(event) {
    event.preventDefault()
    if (!repairUnit) {
      setRepairError('Find the laptop by serial number first.')
      return
    }
    if (!repairIssue.trim()) {
      setRepairError('Describe the issue before opening the repair.')
      return
    }
    setRepairLoading(true)
    setRepairError('')
    const { data, error } = await supabase.rpc('open_repair', {
      p_shop_id: staff.shopId,
      p_inventory_unit_id: repairUnit.id,
      p_issue_description: repairIssue.trim(),
      p_technician_user_id: isTechnician ? staff.userId : (repairTechnicianId || null),
      p_notes: repairNotes.trim() || null,
    })
    setRepairLoading(false)
    if (error) {
      setRepairError(error.message)
      return
    }
    setRepairMessage(`Repair opened successfully. Reference: ${data?.repair_number || 'recorded'}.`)
    setRepairUnit(null)
    setRepairTechnicianId('')
    setRepairIssue('')
    setRepairNotes('')
    setRepairSerialSearch('')
    loadRepairs()
  }

  async function handleUpdateRepair(event) {
    event.preventDefault()
    if (!selectedRepair) return
    setRepairLoading(true)
    setRepairError('')
    const { error } = await supabase.rpc('update_repair_status', {
      p_shop_id: staff.shopId,
      p_repair_id: selectedRepair.id,
      p_new_status: repairStatus,
      p_diagnosis: repairDiagnosis.trim() || null,
      p_repair_work: repairWork.trim() || null,
      p_notes: null,
    })
    setRepairLoading(false)
    if (error) {
      setRepairError(error.message)
      return
    }
    setRepairMessage('Repair progress updated successfully.')
    loadRepairs()
  }

  async function handleCompleteRepair(event) {
    event.preventDefault()
    if (!selectedRepair) return
    if (!repairWork.trim()) {
      setRepairError('Describe the repair work completed.')
      return
    }
    setRepairLoading(true)
    setRepairError('')
    const { data, error } = await supabase.rpc('complete_repair', {
      p_shop_id: staff.shopId,
      p_repair_id: selectedRepair.id,
      p_repair_cost_ugx: Math.max(0, Math.round(Number(repairCost || 0))),
      p_final_condition: repairFinalCondition.trim(),
      p_repair_work: repairWork.trim(),
      p_final_status: repairFinalStatus,
      p_notes: null,
    })
    setRepairLoading(false)
    if (error) {
      setRepairError(error.message)
      return
    }
    setRepairMessage(`Repair ${data?.repair_number || ''} completed successfully.`)
    setSelectedRepair(null)
    setRepairWork('')
    setRepairDiagnosis('')
    loadRepairs()
  }

  async function handleAssignRepairTechnician() {
    if (!selectedRepair || !repairTechnicianId) {
      setRepairError('Select an active Technician before assigning this repair.')
      return
    }
    setRepairLoading(true)
    setRepairError('')
    const { error } = await supabase.rpc('assign_repair_technician', {
      p_shop_id: staff.shopId,
      p_repair_id: selectedRepair.id,
      p_technician_user_id: repairTechnicianId,
    })
    setRepairLoading(false)
    if (error) {
      setRepairError(error.message)
      return
    }
    setRepairMessage('Technician assigned successfully.')
    setSelectedRepair(null)
    loadRepairs()
  }

  async function handleCancelRepair() {
    if (!selectedRepair || !isOwnerOrManager) return
    const reason = window.prompt('Enter the reason for cancelling this repair:')
    if (reason === null) return
    if (reason.trim().length < 3) {
      setRepairError('Enter a cancellation reason with at least 3 characters.')
      return
    }
    setRepairLoading(true)
    setRepairError('')
    const { error } = await supabase.rpc('cancel_repair', {
      p_shop_id: staff.shopId,
      p_repair_id: selectedRepair.id,
      p_reason: reason.trim(),
    })
    setRepairLoading(false)
    if (error) {
      setRepairError(error.message)
      return
    }
    setRepairMessage('Repair cancelled. The previous laptop status has been restored.')
    setSelectedRepair(null)
    loadRepairs()
  }

  async function handleSearchLaptopHistory(event) {
    event.preventDefault()
    if (!historySerialSearch.trim()) {
      setHistoryError('Enter a serial number.')
      return
    }
    setHistoryLoading(true)
    setHistoryError('')
    setLaptopHistory(null)
    const { data, error } = await supabase.rpc('get_laptop_history', {
      p_shop_id: staff.shopId,
      p_serial_number: historySerialSearch.trim(),
    })
    setHistoryLoading(false)
    if (error) {
      setHistoryError(error.message)
      return
    }
    setLaptopHistory(data)
  }

  async function loadAuditActivity() {
    if (!staff?.shopId) return
    setAuditLoading(true)
    setAuditError('')
    const { data, error } = await supabase.rpc('get_audit_activity', {
      p_shop_id: staff.shopId,
      p_limit: 100,
      p_before: null,
    })
    setAuditLoading(false)
    if (error) {
      setAuditError(error.message || 'Could not load audit activity.')
      return
    }
    setAuditRows(Array.isArray(data) ? data : [])
  }

  useEffect(() => {
    if (activeTab === 'Audit Activity' && staff?.shopId) loadAuditActivity()
  }, [staff?.shopId, activeTab, auditRefresh])

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Documents') return
    let cancelled = false

    async function loadDocumentSources() {
      setDocumentsLoading(true)
      setDocumentsError('')
      try {
        const commercialAccess = ['owner', 'manager', 'accountant'].includes(staff.role)
        const workshopAccess = ['owner', 'manager', 'technician'].includes(staff.role)
        const requests = [
          supabase.from('shops')
            .select('name, legal_name, phone, email, address, city, country, currency')
            .eq('id', staff.shopId).maybeSingle(),
          supabase.from('quotations')
            .select('id, quotation_number, customer_name, customer_phone, customer_email, customer_address, quotation_date, valid_until, subtotal, discount, tax_amount, total_amount, status, terms_and_conditions, notes, created_at')
            .eq('shop_id', staff.shopId)
            .order('created_at', { ascending: false }).limit(100),
          commercialAccess
            ? supabase.from('sales')
                .select('id, sale_number, status, subtotal_ugx, discount_ugx, tax_ugx, total_ugx, amount_paid_ugx, created_at, completed_at, customer_name, customer_phone, payments(receipt_number, method, status, amount_ugx, reference, received_at)')
                .eq('shop_id', staff.shopId)
                .order('created_at', { ascending: false }).limit(100)
            : Promise.resolve({ data: [], error: null }),
          workshopAccess
            ? supabase.from('repairs')
                .select('id, repair_number, status, issue_description, diagnosis, repair_work, repair_cost_ugx, final_condition, notes, opened_at, completed_at, created_at, technician_user_id, inventory_units(serial_number, products(title, brand, model, sku))')
                .eq('shop_id', staff.shopId)
                .order('created_at', { ascending: false }).limit(100)
            : Promise.resolve({ data: [], error: null }),
          commercialAccess
            ? supabase.from('returns')
                .select('id, return_number, status, refund_method, refund_amount_ugx, reason, processed_at, created_at, return_items(outcome, quantity, unit_price_ugx, refund_amount_ugx, reason, inventory_units(serial_number, products(title, brand, model)))')
                .eq('shop_id', staff.shopId)
                .order('created_at', { ascending: false }).limit(100)
            : Promise.resolve({ data: [], error: null }),
          commercialAccess
            ? supabase.from('products')
                .select('id, sku, brand, model, title, selling_price_ugx, is_active')
                .eq('is_active', true).order('title', { ascending: true })
            : Promise.resolve({ data: [], error: null }),
          commercialAccess
            ? supabase.from('customers')
                .select('id, full_name, phone, email, address')
                .eq('shop_id', staff.shopId).order('full_name', { ascending: true })
            : Promise.resolve({ data: [], error: null }),
        ]
        const [shopResult, quoteResult, salesResult, repairResult, returnResult, productResult, customerResult] = await Promise.all(requests)
        const firstError = [shopResult, quoteResult, salesResult, repairResult, returnResult, productResult, customerResult].find((result) => result.error)
        if (firstError) throw firstError.error
        if (!cancelled) {
          setDocumentShop(shopResult.data || null)
          setDocumentQuotations(quoteResult.data || [])
          setDocumentSales(salesResult.data || [])
          setDocumentRepairs(repairResult.data || [])
          setDocumentReturns(returnResult.data || [])
          setDocumentProducts(productResult.data || [])
          setDocumentCustomers(customerResult.data || [])
        }
      } catch (err) {
        if (!cancelled) setDocumentsError(err.message || 'Could not load document records.')
      } finally {
        if (!cancelled) setDocumentsLoading(false)
      }
    }

    loadDocumentSources()
    return () => { cancelled = true }
  }, [staff?.shopId, staff?.role, activeTab])

  function resetDocumentPreview() {
    setSelectedDocumentQuotation(null)
    setSelectedDocumentRepair(null)
    setSelectedDocumentReturn(null)
    setSelectedSale(null)
    setSaleDetails([])
    setSalePayments([])
    setSaleDetailsError('')
  }

  function startNewQuotation() {
    resetDocumentPreview()
    setDocumentType('Quotation')
    setQuotationCustomerId('')
    setQuotationForm({
      customer_name: '',
      customer_phone: '',
      customer_email: '',
      customer_address: '',
      valid_until: '',
      discount: '0',
      tax_amount: '0',
      terms_and_conditions: 'Prices are valid until the date shown. Goods remain subject to availability.',
      notes: '',
    })
    setQuotationItems([{ product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' }])
    setQuotationError('')
    setQuotationMessage('')
  }

  function selectQuotationCustomer(customerId) {
    setQuotationCustomerId(customerId)
    const customer = documentCustomers.find((row) => row.id === customerId)
    if (!customer) return
    setQuotationForm((current) => ({
      ...current,
      customer_name: customer.full_name || '',
      customer_phone: customer.phone || '',
      customer_email: customer.email || '',
      customer_address: customer.address || '',
    }))
  }

  function updateQuotationItem(index, field, value) {
    setQuotationItems((current) => current.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item
    ))
  }

  function selectQuotationProduct(index, productId) {
    const product = documentProducts.find((row) => row.id === productId)
    setQuotationItems((current) => current.map((item, itemIndex) =>
      itemIndex === index
        ? {
            ...item,
            product_id: productId,
            description: product ? [product.brand, product.model].filter(Boolean).join(' ') || product.title : item.description,
            unit_price: product ? String(product.selling_price_ugx || 0) : item.unit_price,
          }
        : item
    ))
  }

  async function handleCreateQuotation(event) {
    event.preventDefault()
    setQuotationError('')
    setQuotationMessage('')
    if (!quotationForm.customer_name.trim()) {
      setQuotationError('Enter the customer name before creating the quotation.')
      return
    }
    const cleanItems = quotationItems.map((item) => ({
      product_id: item.product_id || null,
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unit_price: Math.round(Number(item.unit_price)),
      discount: Math.round(Number(item.discount || 0)),
    }))
    if (!cleanItems.length || cleanItems.some((item) =>
      !item.description || !Number.isFinite(item.quantity) || item.quantity <= 0 ||
      !Number.isFinite(item.unit_price) || item.unit_price < 0 ||
      !Number.isFinite(item.discount) || item.discount < 0
    )) {
      setQuotationError('Check each line description, quantity, price and discount.')
      return
    }
    setQuotationSaving(true)
    try {
      const { data, error } = await supabase.rpc('create_quotation_document', {
        p_shop_id: staff.shopId,
        p_customer_id: quotationCustomerId || null,
        p_customer_name: quotationForm.customer_name.trim(),
        p_customer_phone: quotationForm.customer_phone.trim() || null,
        p_customer_email: quotationForm.customer_email.trim() || null,
        p_customer_address: quotationForm.customer_address.trim() || null,
        p_valid_until: quotationForm.valid_until || null,
        p_discount: Math.round(Number(quotationForm.discount || 0)),
        p_tax_amount: Math.round(Number(quotationForm.tax_amount || 0)),
        p_terms_and_conditions: quotationForm.terms_and_conditions.trim() || null,
        p_notes: quotationForm.notes.trim() || null,
        p_items: cleanItems,
      })
      if (error) throw error
      const quotation = { ...data, items: cleanItems }
      setSelectedDocumentQuotation(quotation)
      setDocumentQuotations((current) => [quotation, ...current.filter((row) => row.id !== quotation.id)])
      setQuotationMessage('Quotation saved. Review the preview, then print or save as PDF.')
    } catch (err) {
      setQuotationError(err.message || 'Could not save the quotation.')
    } finally {
      setQuotationSaving(false)
    }
  }

  async function openDocumentQuotation(quotation) {
    setQuotationError('')
    setSelectedDocumentQuotation(null)
    const { data, error } = await supabase
      .from('quotation_items')
      .select('id, product_id, description, quantity, unit_price, discount, line_total')
      .eq('quotation_id', quotation.id)
      .eq('shop_id', staff.shopId)
      .order('created_at', { ascending: true })
    if (error) {
      setDocumentsError(error.message || 'Could not load quotation items.')
      return
    }
    setSelectedDocumentQuotation({ ...quotation, items: data || [] })
  }

  async function openDocumentSale(sale, type) {
    resetDocumentPreview()
    setDocumentType(type)
    setDocumentsError('')
    await openSaleDetails(sale)
  }

  function openDocumentRepair(repair, type) {
    resetDocumentPreview()
    setDocumentType(type)
    setSelectedDocumentRepair(repair)
  }

  function openDocumentReturn(returnRecord) {
    resetDocumentPreview()
    setDocumentType('Credit Note')
    setSelectedDocumentReturn(returnRecord)
  }

  function printCurrentDocument() {
    window.print()
  }

  async function loadRepairTechnicians() {
    if (!staff?.shopId || !isOwnerOrManager) {
      setRepairTechnicians([])
      return
    }
    const { data, error } = await supabase.rpc('get_shop_employees', {
      target_shop_id: staff.shopId,
    })
    if (error) {
      setRepairError(error.message || 'Could not load active Technicians.')
      return
    }
    setRepairTechnicians((data || []).filter((member) =>
      member.role === 'technician' && member.is_active !== false
    ))
  }

  useEffect(() => {
    if (!staff?.shopId) return
    if (activeTab === 'Repairs') {
      loadRepairs()
      if (isOwnerOrManager) loadRepairTechnicians()
    }
    if (activeTab === 'Returns') loadReturns()
  }, [staff?.shopId, activeTab, role])

  async function handleSignOut() {
    await supabase.auth.signOut()
    setStaff(null)
    setPassword('')
    setError('')
    setMessage('')
  }

  function returnToLogin() {
    setResetMode(false)
    setRecoveryReady(false)
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setMessage('')
    window.history.replaceState({}, '', '/')
  }

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Point of sale') return

    let cancelled = false

    async function loadPOSData() {
      setPosLoading(true)
      setPosError('')

      try {
        const [inventoryResult, unitsResult, productsResult] =
          await Promise.all([
            supabase
              .from('inventory')
              .select('id, product_id, quantity_on_hand, quantity_reserved')
              .eq('shop_id', staff.shopId),

            supabase
              .from('inventory_units')
              .select('id, product_id, serial_number, status')
              .eq('shop_id', staff.shopId)
              .eq('status', 'in_stock')
              .order('serial_number', { ascending: true }),

            supabase
              .from('products')
              .select(`
                id, sku, brand, model, title, category,
                selling_price_ugx, is_serialized, warranty_days
              `)
              .eq('is_active', true)
              .order('title', { ascending: true }),
          ])

        if (inventoryResult.error) throw inventoryResult.error
        if (unitsResult.error) throw unitsResult.error
        if (productsResult.error) throw productsResult.error

        const inventoryRows = inventoryResult.data || []
        const availableUnits = unitsResult.data || []
        const allProducts = productsResult.data || []

        const quantityMap = new Map()

        inventoryRows.forEach((entry) => {
          const current = quantityMap.get(entry.product_id) || {
            quantity_on_hand: 0,
            quantity_reserved: 0,
          }

          current.quantity_on_hand += Number(entry.quantity_on_hand || 0)
          current.quantity_reserved += Number(entry.quantity_reserved || 0)

          quantityMap.set(entry.product_id, current)
        })

        const completeProductList = allProducts.map((product) => {
          if (product.is_serialized) {
            const availableCount = availableUnits.filter(
              (unit) => unit.product_id === product.id
            ).length

            return {
              id: `serialized-${product.id}`,
              quantity_on_hand: availableCount,
              quantity_reserved: 0,
              products: product,
            }
          }

          const stock = quantityMap.get(product.id) || {
            quantity_on_hand: 0,
            quantity_reserved: 0,
          }

          return {
            id: `quantity-${product.id}`,
            quantity_on_hand: stock.quantity_on_hand,
            quantity_reserved: stock.quantity_reserved,
            products: product,
          }
        })

        if (!cancelled) {
          setPosProducts(completeProductList)
          setPosUnits(availableUnits)
        }
      } catch (err) {
        if (!cancelled) {
          setPosError(err.message || 'Could not load products for checkout.')
        }
      } finally {
        if (!cancelled) setPosLoading(false)
      }
    }

    loadPOSData()

    return () => {
      cancelled = true
    }
  }, [staff?.shopId, activeTab, inventoryRefresh])

  useEffect(() => {
    if (!staff?.shopId) return
    let active = true
    supabase.from('shops').select('default_tax_rate').eq('id', staff.shopId).maybeSingle()
      .then(({ data, error }) => {
        if (!active || error || !data) return
        setTaxRate(String(data.default_tax_rate ?? 0))
      })
    return () => { active = false }
  }, [staff?.shopId])

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Overview') return

    let cancelled = false
    const financialRoles = ['owner', 'manager', 'accountant']
    const workshopRoles = ['owner', 'manager', 'technician']
    const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Kampala',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date()).map((part) => [part.type, part.value]))
    const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`
    const monthStart = `${dateParts.year}-${dateParts.month}-01`

    async function loadDashboard() {
      setDashboardLoading(true)
      setDashboardError('')

      try {
        const requests = [
          supabase.rpc('get_dashboard_summary', {
            p_shop_id: staff.shopId,
            p_from: monthStart,
            p_to: today,
          }),
          financialRoles.includes(staff.role)
            ? supabase.from('sales')
                .select('id, sale_number, status, total_ugx, amount_paid_ugx, created_at, completed_at, customer_name')
                .eq('shop_id', staff.shopId)
                .order('created_at', { ascending: false })
                .limit(12)
            : Promise.resolve({ data: [], error: null }),
          workshopRoles.includes(staff.role)
            ? supabase.from('repairs')
                .select('id, repair_number, status, issue_description, opened_at, created_at, technician_user_id')
                .eq('shop_id', staff.shopId)
                .order('created_at', { ascending: false })
                .limit(100)
            : Promise.resolve({ data: [], error: null }),
        ]
        const [summaryResult, salesResult, repairsResult] = await Promise.all(requests)
        if (summaryResult.error) throw summaryResult.error
        if (salesResult.error) throw salesResult.error
        if (repairsResult.error) throw repairsResult.error

        if (!cancelled) {
          setDashboardSummary(summaryResult.data || null)
          setDashboardSales(salesResult.data || [])
          setDashboardRepairs(repairsResult.data || [])
        }
      } catch (err) {
        if (!cancelled) setDashboardError(err.message || 'Could not load the overview.')
      } finally {
        if (!cancelled) setDashboardLoading(false)
      }
    }

    loadDashboard()
    return () => { cancelled = true }
  }, [staff?.shopId, staff?.role, activeTab])

  useEffect(() => {
    if (!staff?.shopId || !['Sales history', 'Payments'].includes(activeTab)) return

    let cancelled = false

    async function loadSales() {
      setSalesLoading(true)
      setSalesError('')

      try {
        const { data, error } = await supabase
          .from('sales')
          .select(`
            id, sale_number, status, subtotal_ugx, discount_ugx,
            tax_ugx, total_ugx, amount_paid_ugx, created_at,
            completed_at, customer_name, customer_phone,
            payments (receipt_number, method, status, amount_ugx)
          `)
          .eq('shop_id', staff.shopId)
          .order('created_at', { ascending: false })
          .limit(200)

        if (error) throw error
        if (!cancelled) setSales(data || [])
      } catch (err) {
        if (!cancelled) {
          setSalesError(err.message || 'Could not load sales history.')
        }
      } finally {
        if (!cancelled) setSalesLoading(false)
      }
    }

    loadSales()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab])

  useEffect(() => {
    if (!staff?.shopId || !['Customers', 'Point of sale'].includes(activeTab)) return
    let cancelled = false
    async function loadCustomers() {
      setCustomersLoading(true)
      setCustomersError('')
      try {
        const { data, error } = await supabase
          .from('customers')
          .select('id, full_name, phone, email, address, notes, created_at')
          .eq('shop_id', staff.shopId)
          .order('full_name', { ascending: true })
        if (error) throw error
        const rows = data || []
        const ids = rows.map((customer) => customer.id)
        let salesRows = []
        if (ids.length) {
          const salesResult = await supabase
            .from('sales')
            .select('id, customer_id, sale_number, status, total_ugx, created_at')
            .eq('shop_id', staff.shopId)
            .in('customer_id', ids)
            .order('created_at', { ascending: false })
          if (salesResult.error) throw salesResult.error
          salesRows = salesResult.data || []
        }
        if (!cancelled) {
          const salesByCustomer = new Map()
          salesRows.forEach((sale) => {
            const current = salesByCustomer.get(sale.customer_id) || []
            current.push(sale)
            salesByCustomer.set(sale.customer_id, current)
          })
          setCustomers(rows.map((customer) => {
            const customerSalesRows = salesByCustomer.get(customer.id) || []
            const completed = customerSalesRows.filter((sale) => sale.status === 'completed')
            return {
              ...customer,
              purchase_count: customerSalesRows.length,
              total_spent: completed.reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0),
              recent_sales: customerSalesRows,
            }
          }))
        }
      } catch (err) {
        if (!cancelled) setCustomersError(err.message || 'Could not load customers.')
      } finally {
        if (!cancelled) setCustomersLoading(false)
      }
    }
    loadCustomers()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab, inventoryRefresh])

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Reports') return
    let cancelled = false
    async function loadReports() {
      setReportsLoading(true)
      setReportsError('')
      try {
        const since = new Date()
        since.setFullYear(since.getFullYear() - 1)
        since.setHours(0, 0, 0, 0)
        const salesResult = await supabase
          .from('sales')
          .select('id, sale_number, status, total_ugx, amount_paid_ugx, created_at, completed_at')
          .eq('shop_id', staff.shopId)
          .gte('created_at', since.toISOString())
          .order('created_at', { ascending: false })
          .limit(1000)

        if (salesResult.error) throw salesResult.error
        const rows = salesResult.data || []
        const ids = rows.map((sale) => sale.id)
        let items = []
        let payments = []

        if (ids.length) {
          const [itemsResult, paymentsResult] = await Promise.all([
            supabase.from('sale_items').select('sale_id, product_title_snapshot, sku_snapshot, quantity, line_total_ugx').in('sale_id', ids),
            supabase.from('payments').select('sale_id, method, status, amount_ugx, received_at').in('sale_id', ids),
          ])
          if (itemsResult.error) throw itemsResult.error
          if (paymentsResult.error) throw paymentsResult.error
          items = itemsResult.data || []
          payments = paymentsResult.data || []
        }

        if (!cancelled) {
          setReportSales(rows)
          setReportItems(items)
          setReportPayments(payments)
        }
      } catch (err) {
        if (!cancelled) setReportsError(err.message || 'Could not load sales reports.')
      } finally {
        if (!cancelled) setReportsLoading(false)
      }
    }
    loadReports()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab])

  function addToCart(product, requestedQuantity = 1) {
    const item = product.products
    if (!item) return

    const quantity = Math.floor(Number(requestedQuantity))

    if (!Number.isInteger(quantity) || quantity < 1) {
      setPosError('Enter a valid quantity.')
      return
    }

    if (item.is_serialized) {
      const alreadySelected = cart
        .filter((row) => row.serialized && row.productId === item.id)
        .map((row) => row.inventoryUnitId)

      const availableUnits = posUnits.filter(
        (unit) =>
          unit.product_id === item.id &&
          unit.status === 'in_stock' &&
          !alreadySelected.includes(unit.id)
      )

      if (availableUnits.length < quantity) {
        setPosError(`Only ${availableUnits.length} units of ${item.title} are available.`)
        return
      }

      const newRows = availableUnits.slice(0, quantity).map((unit) => ({
          key: `${item.id}-${unit.id}`,
          productId: item.id,
          title: item.title,
          sku: item.sku,
          price: Number(item.selling_price_ugx || 0),
          serialized: true,
          inventoryUnitId: unit.id,
          serialNumber: unit.serial_number,
          quantity: 1,
          available: availableUnits.length,
          warrantyDays: Number(item.warranty_days || 0),
        }))

      setCart((current) => [...current, ...newRows])
    } else {
      const available = Math.max(
        0,
        Number(product.quantity_on_hand || 0) -
        Number(product.quantity_reserved || 0)
      )

      const existing = cart.find(
        (row) => row.productId === item.id && !row.serialized
      )

      const currentQuantity = existing?.quantity || 0

      if (currentQuantity + quantity > available) {
        setPosError(`Only ${available - currentQuantity} units are available.`)
        return
      }

      setCart((current) => {
        const existingRow = current.find(
          (row) => row.productId === item.id && !row.serialized
        )

        if (existingRow) {
          return current.map((row) =>
            row.key === existingRow.key
              ? { ...row, quantity: row.quantity + quantity }
              : row
          )
        }

        return [...current, {
          key: `${item.id}-${Date.now()}`,
          productId: item.id,
          title: item.title,
          sku: item.sku,
          price: Number(item.selling_price_ugx || 0),
          serialized: false,
          available,
          quantity,
          warrantyDays: Number(item.warranty_days || 0),
        }]
      })
    }

    setPosError('')
  }

  function updateCartItem(key, field, value) {
    setCart((current) =>
      current.map((row) => {
        if (row.key !== key) return row

        if (field === 'quantity') {
          const quantity = Math.max(
            1,
            Math.min(Number(value) || 1, row.available)
          )
          return { ...row, quantity }
        }

        if (field === 'inventoryUnitId') {
          const unit = posUnits.find((entry) => entry.id === value)
          return {
            ...row,
            inventoryUnitId: value,
            serialNumber: unit?.serial_number || '',
          }
        }

        return { ...row, [field]: value }
      })
    )
  }

  function removeCartItem(key) {
    setCart((current) => current.filter((row) => row.key !== key))
  }

  const cartSubtotal = cart.reduce(
    (sum, row) => sum + row.price * row.quantity,
    0
  )

  const safeDiscount = Math.min(
    cartSubtotal,
    Math.max(0, Number(saleDiscount) || 0)
  )

  const safeTaxRate = Math.min(100, Math.max(0, Number(taxRate) || 0))

  const cartTax = Math.round(
    (cartSubtotal - safeDiscount) * safeTaxRate / 100
  )

  const cartTotal = cartSubtotal - safeDiscount + cartTax

  async function openSaleDetails(sale) {
    setSelectedSale(sale)
    setSaleDetails([])
    setSalePayments([])
    setSaleDetailsError('')
    setSaleDetailsLoading(true)

    try {
      const [itemsResult, paymentsResult] = await Promise.all([
        supabase
          .from('sale_items')
          .select(`
            id,
            product_title_snapshot,
            sku_snapshot,
            quantity,
            unit_price_ugx,
            discount_ugx,
            line_total_ugx,
            serial_number_snapshot,
            warranty_days_snapshot
          `)
          .eq('sale_id', sale.id),

        supabase
          .from('payments')
          .select(`
            id,
            method,
            status,
            amount_ugx,
            reference,
            provider_transaction_id,
            received_at,
            notes,
            updated_at
          `)
          .eq('sale_id', sale.id),
      ])

      if (itemsResult.error) throw itemsResult.error
      if (paymentsResult.error) throw paymentsResult.error

      setSaleDetails(itemsResult.data || [])
      setSalePayments(paymentsResult.data || [])
    } catch (err) {
      setSaleDetailsError(err.message || 'Could not load sale details.')
    } finally {
      setSaleDetailsLoading(false)
    }
  }

  async function refreshSelectedSale() {
    if (!selectedSale) return
    const { data, error } = await supabase
      .from('sales')
      .select('id, sale_number, status, subtotal_ugx, discount_ugx, tax_ugx, total_ugx, amount_paid_ugx, created_at, completed_at, customer_name, customer_phone')
      .eq('id', selectedSale.id)
      .maybeSingle()
    if (error) throw error
    if (data) setSelectedSale(data)
    await openSaleDetails(data || selectedSale)
    const { data: rows, error: rowsError } = await supabase
      .from('sales')
      .select('id, sale_number, status, subtotal_ugx, discount_ugx, tax_ugx, total_ugx, amount_paid_ugx, created_at, completed_at, customer_name, customer_phone, payments (receipt_number, method, status, amount_ugx)')
      .eq('shop_id', staff.shopId)
      .order('created_at', { ascending: false })
      .limit(200)
    if (!rowsError) setSales(rows || [])
  }

  async function handleRecordAdditionalPayment(event) {
    event.preventDefault()
    if (!selectedSale) return
    setPaymentActionError('')
    setPaymentActionMessage('')
    const amount = Math.round(Number(additionalPaymentAmount))
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentActionError('Enter a valid payment amount.')
      return
    }
    setPaymentActionLoading('record')
    try {
      const method = additionalPaymentMethod === 'bank_transfer' ? 'bank' : additionalPaymentMethod
      const { data, error } = await supabase.rpc('record_sale_payment', {
        p_shop_id: staff.shopId,
        p_sale_id: selectedSale.id,
        p_method: method,
        p_amount_ugx: amount,
        p_reference: additionalPaymentReference || null,
        p_notes: additionalPaymentNotes || null,
        p_provider: null,
        p_provider_transaction_id: null,
      })
      if (error) throw error
      setPaymentActionMessage(`Payment recorded. Balance: ${formatUGX(data?.balance_ugx || 0)}.`)
      setAdditionalPaymentAmount('')
      setAdditionalPaymentReference('')
      setAdditionalPaymentNotes('')
      await refreshSelectedSale()
    } catch (err) {
      setPaymentActionError(err.message || 'Could not record the payment.')
    } finally {
      setPaymentActionLoading('')
    }
  }

  async function handleVerifyPayment(payment) {
    if (!selectedSale || !payment?.id) return
    const verificationNote = String(paymentVerificationNotes[payment.id] || '').trim()
    if (verificationNote.length < 3) {
      setPaymentActionError('Enter a verification note of at least 3 characters.')
      return
    }

    setPaymentActionError('')
    setPaymentActionMessage('')
    setPaymentActionLoading(`verify-${payment.id}`)
    try {
      const { data, error } = await supabase.rpc('verify_sale_payment', {
        p_shop_id: staff.shopId,
        p_payment_id: payment.id,
        p_verification_note: verificationNote,
      })
      if (error) throw error
      setPaymentActionMessage(`Payment verified. New balance: ${formatUGX(data?.balance_ugx || 0)}.`)
      setPaymentVerificationNotes((current) => ({ ...current, [payment.id]: '' }))
      await refreshSelectedSale()
    } catch (err) {
      setPaymentActionError(err.message || 'Could not verify the payment.')
    } finally {
      setPaymentActionLoading('')
    }
  }

  async function handleCorrectPayment(event) {
    event.preventDefault()
    if (!paymentCorrectionId) return
    setPaymentActionError('')
    setPaymentActionMessage('')
    const amount = Math.round(Number(paymentCorrectionAmount))
    if (!Number.isFinite(amount) || amount <= 0 || !paymentCorrectionReason.trim()) {
      setPaymentActionError('Enter the corrected amount and reason.')
      return
    }
    setPaymentActionLoading(`correct-${paymentCorrectionId}`)
    try {
      const { data, error } = await supabase.rpc('correct_sale_payment', {
        p_shop_id: staff.shopId,
        p_payment_id: paymentCorrectionId,
        p_new_amount_ugx: amount,
        p_reason: paymentCorrectionReason.trim(),
      })
      if (error) throw error
      setPaymentActionMessage(`Payment corrected. New balance: ${formatUGX(data?.balance_ugx || 0)}.`)
      setPaymentCorrectionId('')
      setPaymentCorrectionAmount('')
      setPaymentCorrectionReason('')
      await refreshSelectedSale()
    } catch (err) {
      setPaymentActionError(err.message || 'Could not correct the payment.')
    } finally {
      setPaymentActionLoading('')
    }
  }

  async function handleReversePayment(event) {
    event.preventDefault()
    if (!paymentReversalId || !paymentReversalReason.trim()) {
      setPaymentActionError('Select a payment and enter the reason for reversal.')
      return
    }
    setPaymentActionError('')
    setPaymentActionMessage('')
    setPaymentActionLoading(`reverse-${paymentReversalId}`)
    try {
      const { data, error } = await supabase.rpc('reverse_sale_payment', {
        p_shop_id: staff.shopId,
        p_payment_id: paymentReversalId,
        p_reason: paymentReversalReason.trim(),
      })
      if (error) throw error
      setPaymentActionMessage(`Payment reversed. New balance: ${formatUGX(data?.balance_ugx || 0)}.`)
      setPaymentReversalId('')
      setPaymentReversalReason('')
      await refreshSelectedSale()
    } catch (err) {
      setPaymentActionError(err.message || 'Could not reverse the payment.')
    } finally {
      setPaymentActionLoading('')
    }
  }

  function closeSaleDetails() {
    setSelectedSale(null)
    setSaleDetails([])
    setSalePayments([])
    setSaleDetailsError('')
  }

  async function handleCheckout(event) {
    event.preventDefault()
    setCheckoutError('')
    setCheckoutMessage('')

    if (!cart.length) {
      setCheckoutError('Add at least one product to the cart.')
      return
    }

    if (cart.some((row) => !Number.isSafeInteger(row.price) || row.price < 0)) {
      setCheckoutError('One or more products have an invalid selling price.')
      return
    }

    const amount = Number(paymentAmount)

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setCheckoutError('Enter a valid payment amount in UGX.')
      return
    }

    if (amount > cartTotal) {
      setCheckoutError('Payment amount cannot exceed the sale total.')
      return
    }

    setCheckoutLoading(true)

    try {
      const items = cart.map((row) => ({
        product_id: row.productId,
        inventory_unit_id: row.serialized ? row.inventoryUnitId : null,
        quantity: row.quantity,
        unit_price_ugx: row.price,
        discount_ugx: 0,
        warranty_days: row.warrantyDays,
      }))

      const { data, error } = await supabase.rpc('checkout_stagyon_sale', {
        p_items: items,
        p_payment_method: paymentMethod,
        p_payment_amount_ugx: amount,
        p_tax_rate: safeTaxRate,
        p_discount_ugx: safeDiscount,
        p_customer_id: selectedCustomerId || null,
        p_notes: saleNotes.trim() || null,
        p_customer_name: customerName.trim() || null,
        p_customer_phone: customerPhone.trim() || null,
      })

      if (error) throw error
      if (!data?.success) {
        throw new Error(data?.message || 'The checkout did not complete.')
      }

      setCheckoutMessage(
        `Sale ${data.sale_number || ''} saved successfully. Total: ${formatSaleAmount(data.total_ugx ?? cartTotal)}.`
      )
      setCart([])
      setTaxRate('0')
      setSaleDiscount('0')
      setPaymentAmount('')
      setSaleNotes('')
      setCustomerName('')
      setCustomerPhone('')
      setSelectedCustomerId('')
      setInventoryRefresh((value) => value + 1)
    } catch (err) {
      setCheckoutError(err.message || 'Checkout failed. No sale was recorded.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  function startNewCustomer() {
    setEditingCustomerId(null)
    setCustomerForm({ full_name: '', phone: '', email: '', address: '', notes: '' })
    setCustomerFormError('')
    setCustomerFormOpen(true)
  }

  function startEditCustomer(customer) {
    setEditingCustomerId(customer.id)
    setCustomerForm({
      full_name: customer.full_name || '',
      phone: customer.phone || '',
      email: customer.email || '',
      address: customer.address || '',
      notes: customer.notes || '',
    })
    setCustomerFormError('')
    setCustomerFormOpen(true)
  }

  async function saveCustomer(event) {
    event.preventDefault()
    setCustomerFormError('')
    if (!customerForm.full_name.trim()) {
      setCustomerFormError('Enter the customer name.')
      return
    }
    setCustomerSaving(true)
    try {
      const payload = {
        shop_id: staff.shopId,
        full_name: customerForm.full_name.trim(),
        phone: customerForm.phone.trim() || null,
        email: customerForm.email.trim() || null,
        address: customerForm.address.trim() || null,
        notes: customerForm.notes.trim() || null,
        updated_at: new Date().toISOString(),
      }
      let result
      if (editingCustomerId) {
        result = await supabase.from('customers').update(payload)
          .eq('id', editingCustomerId).eq('shop_id', staff.shopId).select().single()
      } else {
        result = await supabase.from('customers').insert(payload).select().single()
      }
      if (result.error) throw result.error
      const saved = result.data
      setCustomers((current) => {
        const exists = current.some((row) => row.id === saved.id)
        return exists
          ? current.map((row) => row.id === saved.id ? { ...row, ...saved } : row)
          : [...current, { ...saved, purchase_count: 0, total_spent: 0, recent_sales: [] }]
      })
      setCustomerFormOpen(false)
      setEditingCustomerId(null)
      setCustomerForm({ full_name: '', phone: '', email: '', address: '', notes: '' })
    } catch (err) {
      setCustomerFormError(err.message || 'Could not save the customer.')
    } finally {
      setCustomerSaving(false)
    }
  }

  async function openCustomerDetails(customer) {
    setSelectedCustomer(customer)
    setCustomerSalesLoading(true)
    setCustomerSales([])
    try {
      const { data, error } = await supabase
        .from('sales')
        .select('id, sale_number, status, total_ugx, amount_paid_ugx, created_at')
        .eq('shop_id', staff.shopId)
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      setCustomerSales(data || [])
    } catch (err) {
      setCustomersError(err.message || 'Could not load customer purchase history.')
    } finally {
      setCustomerSalesLoading(false)
    }
  }

  function formatSaleAmount(value) {
    return new Intl.NumberFormat('en-UG', {
      style: 'currency',
      currency: 'UGX',
      maximumFractionDigits: 0,
    }).format(Number(value || 0))
  }

  useEffect(() => {
    if (
      !staff?.shopId ||
      !['Inventory', 'Stock Adjustments'].includes(activeTab)
    ) return

    let cancelled = false

    async function loadInventory() {
      setInventoryLoading(true)
      setInventoryError('')

      try {
        const { data, error } = await supabase
          .from('inventory')
          .select(`
            id,
            quantity_on_hand,
            quantity_reserved,
            reorder_level,
            updated_at,
            products (
              id,
              sku,
              brand,
              model,
              title,
              category,
              selling_price_ugx,
              is_serialized
            )
          `)
          .eq('shop_id', staff.shopId)
          .order('updated_at', { ascending: false })

        if (error) throw error

        if (!cancelled) setInventory(data || [])
      } catch (err) {
        if (!cancelled) {
          setInventoryError(err.message || 'Could not load inventory.')
        }
      } finally {
        if (!cancelled) setInventoryLoading(false)
      }
    }

    loadInventory()

    return () => {
      cancelled = true
    }
  }, [staff?.shopId, activeTab, inventoryRefresh])

  useEffect(() => {
    if (!staff || activeTab !== 'Receive Stock') return
    let cancelled = false

    async function loadProducts() {
      setProductsLoading(true)
      setProductsError('')
      try {
        const { data, error } = await supabase
          .from('products')
          .select('id, sku, brand, model, title, category, selling_price_ugx, is_serialized')
          .eq('is_active', true)
          .order('title', { ascending: true })
        if (error) throw error
        if (!cancelled) setProducts(data || [])
      } catch (err) {
        if (!cancelled) setProductsError(err.message || 'Could not load products.')
      } finally {
        if (!cancelled) setProductsLoading(false)
      }
    }

    loadProducts()
    return () => { cancelled = true }
  }, [staff, activeTab])

  useEffect(() => {
    if (!staff?.shopId || !['Stock Management', 'Stock Adjustments'].includes(activeTab)) return
    let cancelled = false
    async function loadStockManagement() {
      setStockLoading(true)
      setStockError('')
      try {
        const [unitsResult, movementsResult] = await Promise.all([
          supabase.from('inventory_units').select(`
            id, serial_number, asset_tag, condition, status,
            purchase_cost_ugx, received_at, notes, created_at, updated_at,
            products (id, sku, brand, model, title, category)
          `).eq('shop_id', staff.shopId).order('created_at', { ascending: false }),
          supabase.from('stock_movements').select(`
            id, movement_type, quantity_delta, reference, reason,
            performed_by_user_id, created_at, products (title, sku)
          `).eq('shop_id', staff.shopId).order('created_at', { ascending: false }).limit(100)
        ])
        if (unitsResult.error) throw unitsResult.error
        if (movementsResult.error) throw movementsResult.error
        if (!cancelled) {
          setStockUnits(unitsResult.data || [])
          setStockMovements(movementsResult.data || [])
        }
      } catch (err) {
        if (!cancelled) setStockError(err.message || 'Could not load stock management records.')
      } finally {
        if (!cancelled) setStockLoading(false)
      }
    }
    loadStockManagement()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab, inventoryRefresh])

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Stock Transfers') return
    let cancelled = false
    async function loadTransfers() {
      setTransferLoading(true)
      setTransferError('')
      try {
        const [locationsResult, transfersResult, unitsResult] = await Promise.all([
          supabase.from('shop_locations').select('id, name').eq('shop_id', staff.shopId).order('name'),
          supabase.from('stock_transfers').select(`
            id, shop_id, source_location_id, destination_location_id,
            requested_by_user_id, received_by_user_id, status, notes,
            dispute_reason, requested_at, confirmed_at, updated_at,
            stock_transfer_items (
              id, inventory_unit_id,
              inventory_units (id, serial_number, asset_tag, products (title, brand, model))
            )
          `).eq('shop_id', staff.shopId).order('requested_at', { ascending: false }),
          supabase.from('inventory_units').select('id, serial_number, asset_tag, status, location_id, products (title, brand, model)').eq('shop_id', staff.shopId).eq('status', 'in_stock').order('created_at', { ascending: false })
        ])
        if (locationsResult.error) throw locationsResult.error
        if (transfersResult.error) throw transfersResult.error
        if (unitsResult.error) throw unitsResult.error
        if (!cancelled) {
          setTransferLocations(locationsResult.data || [])
          setTransferRows(transfersResult.data || [])
          setTransferUnits(unitsResult.data || [])
          if (!transferSourceId && locationsResult.data?.length) setTransferSourceId(locationsResult.data[0].id)
        }
      } catch (err) {
        if (!cancelled) setTransferError(err.message || 'Could not load stock transfers.')
      } finally {
        if (!cancelled) setTransferLoading(false)
      }
    }
    loadTransfers()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab, inventoryRefresh])

  async function refreshTransfers(messageText = '') {
    setInventoryRefresh((v) => v + 1)
    setTransferSelectedIds([])
    if (messageText) setTransferMessage(messageText)
  }

  async function handleRequestTransfer(event) {
    event.preventDefault()
    setTransferSaving(true)
    setTransferError('')
    setTransferMessage('')
    try {
      const { data, error: rpcError } = await supabase.rpc('request_stock_transfer', {
        p_shop_id: staff.shopId,
        p_source_location_id: transferSourceId,
        p_destination_location_id: transferDestinationId,
        p_inventory_unit_ids: transferSelectedIds,
        p_notes: transferNotes.trim() || null,
      })
      if (rpcError) throw rpcError
      setTransferNotes('')
      setTransferSearch('')
      setTransferSelectedIds([])
      await refreshTransfers(`Transfer request created. Reference: ${data}`)
    } catch (err) {
      setTransferError(err.message || 'Could not create the transfer request.')
    } finally {
      setTransferSaving(false)
    }
  }

  async function handleTransferAction(action, transferId, extra = {}) {
    setTransferActionId(transferId)
    setTransferError('')
    setTransferMessage('')
    try {
      const rpcName = action === 'confirm' ? 'confirm_stock_transfer' : action === 'dispute' ? 'dispute_stock_transfer' : 'cancel_stock_transfer'
      const args = action === 'confirm'
        ? { p_transfer_id: transferId }
        : action === 'dispute'
          ? { p_transfer_id: transferId, p_dispute_reason: extra.reason }
          : { p_transfer_id: transferId, p_reason: extra.reason || null }
      const { error: rpcError } = await supabase.rpc(rpcName, args)
      if (rpcError) throw rpcError
      setTransferDisputeId('')
      setTransferDisputeReason('')
      setTransferCancelId('')
      setTransferCancelReason('')
      await refreshTransfers(action === 'confirm' ? 'Transfer confirmed and stock location updated.' : action === 'dispute' ? 'Transfer marked as disputed.' : 'Transfer cancelled.')
    } catch (err) {
      setTransferError(err.message || `Could not ${action} the transfer.`)
    } finally {
      setTransferActionId('')
    }
  }

  function openStockAdjustment(unit) {
    const options = unit.status === 'in_stock'
      ? ['quarantined', 'under_repair', 'written_off']
      : ['in_stock', 'quarantined', 'under_repair', 'written_off'].filter((status) => status !== unit.status)

    setSelectedStockUnit(unit)
    setAdjustmentStatus(options[0] || '')
    setAdjustmentReason('')
    setAdjustmentError('')
    setAdjustmentMessage('')
  }

  async function handleStockAdjustment(event) {
    event.preventDefault()
    setAdjustmentError('')
    setAdjustmentMessage('')

    if (!selectedStockUnit || !adjustmentStatus) {
      setAdjustmentError('Select a new status.')
      return
    }

    if (adjustmentReason.trim().length < 3) {
      setAdjustmentError('Enter a reason with at least 3 characters.')
      return
    }

    const confirmed = window.confirm(
      `Change ${selectedStockUnit.serial_number} from ${selectedStockUnit.status.replaceAll('_', ' ')} to ${adjustmentStatus.replaceAll('_', ' ')}?`
    )
    if (!confirmed) return

    setAdjustmentSaving(true)
    try {
      const { data, error } = await supabase.rpc('adjust_serialized_stock_status', {
        p_shop_id: staff.shopId,
        p_inventory_unit_id: selectedStockUnit.id,
        p_new_status: adjustmentStatus,
        p_reason: adjustmentReason.trim(),
      })

      if (error) throw error
      if (!data?.success) throw new Error('The stock adjustment did not complete.')

      setAdjustmentMessage(`Serial ${data.serial_number} updated to ${data.new_status.replaceAll('_', ' ')}.`)
      setSelectedStockUnit(null)
      setAdjustmentReason('')
      setAdjustmentStatus('')
      setInventoryRefresh((value) => value + 1)
    } catch (err) {
      setAdjustmentError(err.message || 'Could not update the stock status.')
    } finally {
      setAdjustmentSaving(false)
    }
  }

  function updateNewProduct(field, value) {
    setNewProduct((current) => ({ ...current, [field]: value }))
  }

  async function handleCreateProduct(event) {
    event.preventDefault()
    setNewProductError('')
    setNewProductMessage('')

    const brand = newProduct.brand.trim()
    const model = newProduct.model.trim()
    const sellingPrice = Number(newProduct.sellingPrice)
    const purchaseCost = newProduct.purchaseCost === '' ? null : Number(newProduct.purchaseCost)

    if (!brand || !model || !newProduct.category.trim()) {
      setNewProductError('Enter the brand, model and category.')
      return
    }
    if (!Number.isSafeInteger(sellingPrice) || sellingPrice < 0) {
      setNewProductError('Enter a valid selling price in UGX.')
      return
    }
    if (purchaseCost !== null && (!Number.isSafeInteger(purchaseCost) || purchaseCost < 0)) {
      setNewProductError('Enter a valid purchase cost in UGX.')
      return
    }

    setCreatingProduct(true)
    try {
      const title = `${brand} ${model}`.trim()
      const sku = `LL-${Date.now().toString(36).toUpperCase()}`
      const payload = {
        sku,
        brand,
        model,
        title,
        category: newProduct.category.trim(),
        cpu: newProduct.cpu.trim() || null,
        ram: newProduct.ram.trim() || null,
        storage: newProduct.storage.trim() || null,
        screen: newProduct.screen.trim() || null,
        gpu: newProduct.gpu.trim() || null,
        description: newProduct.description.trim() || null,
        selling_price_ugx: sellingPrice,
        cost_price_ugx: purchaseCost,
        is_serialized: newProduct.trackingType === 'serialized',
        is_published: false,
        is_active: true,
      }

      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select('id, sku, brand, model, title, category, selling_price_ugx, is_serialized')
        .single()

      if (error) throw error
      setProducts((current) => [...current, data].sort((a, b) => a.title.localeCompare(b.title)))
      setSelectedProductId(data.id)
      setQuantityProductName(data.is_serialized ? '' : data.title)
      setQuantitySellingPrice('')
      setReceiveMode(data.is_serialized ? 'serialized' : 'quantity')
      setShowNewProduct(false)
      setNewProductMessage(data.is_serialized ? `${title} added to the catalogue. Enter serial numbers below to receive the laptops.` : `${title} added to the catalogue. Enter the quantity below to receive stock.`)
      setNewProduct({ brand: '', model: '', category: 'Laptop', trackingType: 'serialized', cpu: '', ram: '', storage: '', screen: '', gpu: '', sellingPrice: '', purchaseCost: '', description: '' })
    } catch (err) {
      setNewProductError(err.message || 'Could not create the product.')
    } finally {
      setCreatingProduct(false)
    }
  }

  async function handleReceiveSerializedStock(event) {
    event.preventDefault()
    setReceiveError('')
    setReceiveMessage('')

    const serials = serialNumbersText
      .split(/[\n,;]+/)
      .map((value) => value.trim())
      .filter(Boolean)
    const normalized = serials.map((value) => value.toUpperCase())
    const selectedProduct = products.find((product) => product.id === selectedProductId)

    if (!selectedProduct || !selectedProduct.is_serialized) {
      setReceiveError('Select a serialized product first.')
      return
    }
    if (serials.length === 0) {
      setReceiveError('Enter at least one serial number.')
      return
    }
    if (new Set(normalized).size !== normalized.length) {
      setReceiveError('Your list contains duplicate serial numbers. Remove duplicates and try again.')
      return
    }
    if (unitCost !== '' && (!Number.isInteger(Number(unitCost)) || Number(unitCost) < 0)) {
      setReceiveError('Enter a valid whole-number purchase cost in UGX.')
      return
    }

    setReceiving(true)
    try {
      const { data, error } = await supabase.rpc('receive_serialized_stock', {
        p_shop_code: 'STAGYON',
        p_product_id: selectedProductId,
        p_serial_numbers: serials,
        p_condition: stockCondition,
        p_unit_cost_ugx: unitCost === '' ? null : Number(unitCost),
        p_notes: stockNotes.trim() || null,
      })
      if (error) throw error
      if (!data?.success) throw new Error('Stock receiving did not complete successfully.')

      setReceiveMessage(`${data.quantity_received} unit(s) of ${data.product_title || selectedProduct.title} received successfully.`)
      setSerialNumbersText('')
      setUnitCost('')
      setStockNotes('')
      setSelectedProductId('')
      setInventoryRefresh((value) => value + 1)
    } catch (err) {
      setReceiveError(err.message || 'Could not receive stock.')
    } finally {
      setReceiving(false)
    }
  }


  async function handleReceiveQuantityStock(event) {
    event.preventDefault()
    setQuantityReceiveError('')
    setQuantityReceiveMessage('')

    const accessoryName = quantityProductName.trim()
    const quantity = Number(quantityReceived)
    const sellingPrice = quantitySellingPrice === ''
      ? null
      : Number(quantitySellingPrice)
    const cost = quantityUnitCost === '' ? null : Number(quantityUnitCost)

    if (!accessoryName) {
      setQuantityReceiveError('Enter the accessory name.')
      return
    }
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      setQuantityReceiveError('Enter a whole quantity greater than zero.')
      return
    }
    if (sellingPrice !== null &&
        (!Number.isSafeInteger(sellingPrice) || sellingPrice < 0)) {
      setQuantityReceiveError('Enter a valid selling price.')
      return
    }
    if (cost !== null && (!Number.isSafeInteger(cost) || cost < 0)) {
      setQuantityReceiveError('Enter a valid purchase cost.')
      return
    }
    if (quantityReason.trim().length < 3) {
      setQuantityReceiveError('Enter a supplier reference or receipt note.')
      return
    }

    setQuantityReceiving(true)
    try {
      const { data: matchingProduct, error: lookupError } = await supabase
        .from('products')
        .select('id, sku, brand, model, title, category, selling_price_ugx, is_serialized')
        .ilike('title', accessoryName)
        .eq('is_serialized', false)
        .eq('is_active', true)
        .maybeSingle()

      if (lookupError) throw lookupError

      let product = matchingProduct

      if (!product) {
        if (sellingPrice === null) {
          throw new Error('Enter a selling price for this new accessory.')
        }

        const sku = `ACC-${Date.now().toString(36).toUpperCase()}`

        const { data: createdProduct, error: createError } = await supabase
          .from('products')
          .insert({
            sku,
            brand: 'Accessory',
            model: accessoryName,
            title: accessoryName,
            category: 'Accessories',
            selling_price_ugx: sellingPrice,
            cost_price_ugx: cost,
            is_serialized: false,
            is_published: false,
            is_active: true,
          })
          .select('id, sku, brand, model, title, category, selling_price_ugx, is_serialized')
          .single()

        if (createError) throw createError

        product = createdProduct

        setProducts((current) =>
          [...current, createdProduct].sort(
            (a, b) => a.title.localeCompare(b.title)
          )
        )
      }

      const { data, error } = await supabase.rpc(
        'receive_quantity_stock',
        {
          p_shop_id: staff.shopId,
          p_product_id: product.id,
          p_quantity: quantity,
          p_unit_cost_ugx: cost,
          p_reason: quantityReason.trim(),
        }
      )

      if (error) throw error

      if (!data?.success) {
        throw new Error('Stock receiving did not complete.')
      }

      setQuantityReceiveMessage(
        `${data.quantity_received} units of ${product.title} received. New stock balance: ${data.quantity_on_hand}.`
      )

      setQuantityProductName('')
      setQuantitySellingPrice('')
      setQuantityReceived('')
      setQuantityUnitCost('')
      setQuantityReason('')

      setInventoryRefresh((value) => value + 1)
    } catch (err) {
      setQuantityReceiveError(
        err.message || 'Could not receive quantity stock.'
      )
    } finally {
      setQuantityReceiving(false)
    }
  }

  async function handleQuantityStockAdjustment(event) {
    event.preventDefault()
    setQuantityAdjustmentError('')
    setQuantityAdjustmentMessage('')
    const quantity = Number(quantityAdjustmentAmount)
    const selectedItem = inventory.find((item) => item.products?.id === quantityAdjustmentProduct)

    if (!selectedItem) {
      setQuantityAdjustmentError('Select a quantity-tracked product.')
      return
    }
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      setQuantityAdjustmentError('Enter a valid whole quantity.')
      return
    }

    const available = Number(selectedItem.quantity_on_hand || 0) - Number(selectedItem.quantity_reserved || 0)
    if (quantityAdjustmentDirection === 'reduce' && quantity > available) {
      setQuantityAdjustmentError(`Only ${Math.max(0, available)} units are available for deduction.`)
      return
    }
    if (quantityAdjustmentDetails.trim().length < 3) {
      setQuantityAdjustmentError('Enter an explanation with at least 3 characters.')
      return
    }

    const reason = `${quantityAdjustmentReason.replaceAll('_', ' ')}: ${quantityAdjustmentDetails.trim()}`
    const actionLabel = quantityAdjustmentDirection === 'add' ? 'Add' : 'Reduce'
    if (!window.confirm(`${actionLabel} ${quantity} pieces of ${selectedItem.products.title}?`)) return

    setQuantityAdjustmentSaving(true)
    try {
      const result = quantityAdjustmentDirection === 'add'
        ? await supabase.rpc('receive_quantity_stock', {
            p_shop_id: staff.shopId,
            p_product_id: selectedItem.products.id,
            p_quantity: quantity,
            p_unit_cost_ugx: null,
            p_reason: `Stock adjustment: ${reason}`,
          })
        : await supabase.rpc('deduct_quantity_stock', {
            p_shop_id: staff.shopId,
            p_product_id: selectedItem.products.id,
            p_quantity: quantity,
            p_reason: reason,
            p_reference: quantityAdjustmentReference.trim() || null,
          })

      if (result.error) throw result.error
      if (!result.data?.success) throw new Error('The stock adjustment did not complete.')

      const data = result.data
      setQuantityAdjustmentMessage(
        quantityAdjustmentDirection === 'add'
          ? `${data.quantity_received} pieces added successfully. New stock balance: ${data.quantity_on_hand}.`
          : `${data.quantity_deducted} pieces reduced successfully. New stock balance: ${data.quantity_on_hand}.`
      )
      setQuantityAdjustmentProduct('')
      setQuantityAdjustmentAmount('')
      setQuantityAdjustmentDirection('reduce')
      setQuantityAdjustmentReason('damaged')
      setQuantityAdjustmentDetails('')
      setQuantityAdjustmentReference('')
      setInventoryRefresh((value) => value + 1)
    } catch (err) {
      setQuantityAdjustmentError(err.message || 'Could not complete the stock adjustment.')
    } finally {
      setQuantityAdjustmentSaving(false)
    }
  }

  async function handleInviteEmployee(event) {
    event.preventDefault()
    setInviteLoading(true)
    setInviteError('')
    setInviteMessage('')

    try {
      const { data, error } = await supabase.functions.invoke('invite-shop-member', {
        body: {
          shop_id: staff.shopId,
          full_name: inviteName.trim(),
          email: inviteEmail.trim().toLowerCase(),
          phone: invitePhone.trim(),
          role: inviteRole,
        },
      })

      if (error) {
        let message = error.message || 'Invitation failed.'
        try {
          const body = await error.context?.json()
          if (body?.error) message = body.error
        } catch (_) {}
        throw new Error(message)
      }
      if (data?.error) throw new Error(data.error)

      setInviteMessage(`Invitation sent to ${inviteEmail.trim()}.`)
      setInviteName('')
      setInviteEmail('')
      setInvitePhone('')
      setInviteRole(staff.role === 'manager' ? 'accountant' : 'accountant')
      setShowInviteForm(false)
      setEmployeeRefresh((value) => value + 1)
    } catch (err) {
      setInviteError(err.message || 'Could not send the invitation.')
    } finally {
      setInviteLoading(false)
    }
  }

  async function handleEmployeeAccountAction(employee, action) {
    setEmployeeActionError('')
    setEmployeeActionMessage('')

    if (staff?.role !== 'owner') {
      setEmployeeActionError('Only the Owner can freeze, restore or delete employee accounts.')
      return
    }
    if (!employee?.user_id || employee.user_id === staff.userId) {
      setEmployeeActionError('You cannot change your own account here.')
      return
    }

    const actionLabel = action === 'freeze'
      ? 'freeze'
      : action === 'restore'
        ? 'restore'
        : 'permanently delete'
    const reason = window.prompt(`Enter the reason to ${actionLabel} ${employee.full_name || 'this employee'}'s account:`)
    if (reason === null) return
    if (reason.trim().length < 3) {
      setEmployeeActionError('Enter a reason with at least 3 characters.')
      return
    }

    if (action === 'delete') {
      const confirmation = window.prompt(
        `This permanently deletes ${employee.full_name || 'this employee'}'s login account. Historical sales, payments, receipts, stock movements and audit records will be retained. Type DELETE to continue.`
      )
      if (confirmation !== 'DELETE') return
    } else if (!window.confirm(`Are you sure you want to ${actionLabel} ${employee.full_name || 'this employee'}'s Stagyon access?`)) {
      return
    }

    setEmployeeActionLoading(`${employee.user_id}:${action}`)
    try {
      const { data, error } = await supabase.functions.invoke('manage-shop-account', {
        body: {
          shop_id: staff.shopId,
          target_user_id: employee.user_id,
          action,
          reason: reason.trim(),
        },
      })
      if (error) {
        let detail = error.message || 'The account action failed.'
        try {
          const body = await error.context?.json()
          if (body?.error) detail = body.error
        } catch (_) {}
        throw new Error(detail)
      }
      if (data?.error || !data?.success) throw new Error(data?.error || 'The account action did not complete.')

      setEmployeeActionMessage(
        action === 'freeze' ? 'Employee account frozen.' :
        action === 'restore' ? 'Employee account restored.' :
        'Employee login account permanently deleted. Historical records retained.'
      )
      setEmployeeRefresh((value) => value + 1)
    } catch (err) {
      setEmployeeActionError(err.message || 'Could not update the employee account.')
    } finally {
      setEmployeeActionLoading('')
    }
  }

  useEffect(() => {
    if (!staff?.shopId || activeTab !== 'Employee Management') return

    let cancelled = false

    async function loadEmployees() {
      setEmployeeLoading(true)
      setEmployeeError('')

      try {
        const { data, error } = await supabase.rpc('get_shop_employees', {
          target_shop_id: staff.shopId,
        })

        if (error) throw error
        if (!cancelled) setEmployeeRows(data || [])
      } catch (err) {
        if (!cancelled) {
          setEmployeeError(err.message || 'Could not load employees.')
        }
      } finally {
        if (!cancelled) setEmployeeLoading(false)
      }
    }

    loadEmployees()
    return () => { cancelled = true }
  }, [staff?.shopId, activeTab, employeeRefresh])

  if (resetMode) {
    return (
      <main className="login-page">
        <DesktopUpdatePanel />
        <section className="brand-panel">
          <div className="brand">
            <div className="brand-icon">S</div>
            <span>STAGYON</span>
          </div>

          <div className="brand-message">
            <span className="eyebrow">{window.location.pathname === '/accept-invite' ? 'EMPLOYEE INVITATION' : 'ACCOUNT RECOVERY'}</span>
            <h1>{window.location.pathname === '/accept-invite' ? <>Welcome to Stagyon.<br />Set up your account.</> : <>Secure access.<br />Fresh start.</>}</h1>
            <p>
              {window.location.pathname === '/accept-invite' ? 'Your invitation is ready. Set a password to activate your Stagyon account.' : 'Create a new password to regain access to your Stagyon account.'}
            </p>
          </div>

          <div className="brand-footer">
            <span className="status-dot" />
            Account security matters
          </div>
        </section>

        <section className="form-panel">
          <div className="login-card">
            <div className="welcome-label">{window.location.pathname === '/accept-invite' ? 'ACCEPT INVITATION' : 'PASSWORD RESET'}</div>
            <h2>{window.location.pathname === '/accept-invite' ? 'Create your password' : 'Set a new password'}</h2>
            <p className="subtitle">Choose a strong password with at least 8 characters.</p>

            {!recoveryReady && (
              <p className="login-error" role="alert">
                {window.location.pathname === '/accept-invite' ? 'Your invitation link has not been verified. Open the latest invitation email link to continue.' : 'Your reset link has not been verified. Open the latest reset email link to continue.'}
              </p>
            )}

            <form onSubmit={handleUpdatePassword}>
              <label htmlFor="new-password">New password</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />

              <div className="password-heading">
                <label htmlFor="confirm-password">
                  Confirm new password
                </label>
              </div>

              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your new password again"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />

              {error && (
                <p className="login-error" role="alert">{error}</p>
              )}

              {message && (
                <p className="reset-success" role="status">{message}</p>
              )}

              <button
                className="sign-in-button"
                type="submit"
                disabled={loading || !recoveryReady}
              >
                {loading ? 'Updating password...' : 'Update password'}
              </button>
            </form>

            <button
              type="button"
              className="back-login-button"
              onClick={returnToLogin}
            >
              Back to sign in
            </button>
          </div>
        </section>
      </main>
    )
  }

  if (staff) {
    const filteredInventory = inventory.filter((item) => {
      const product = item.products
      const query = search.trim().toLowerCase()
      if (!query) return true

      return [
        product?.title,
        product?.brand,
        product?.model,
        product?.sku,
        product?.category,
      ].some((value) => String(value || '').toLowerCase().includes(query))
    })

    const totalUnits = inventory.reduce(
      (sum, item) => sum + Number(item.quantity_on_hand || 0), 0
    )
    const availableUnits = inventory.reduce(
      (sum, item) => sum + Math.max(
        0,
        Number(item.quantity_on_hand || 0) -
          Number(item.quantity_reserved || 0)
      ), 0
    )
    const lowStockCount = inventory.filter(
      (item) => Number(item.quantity_on_hand || 0) <=
        Number(item.reorder_level || 0)
    ).length

    const financialRoles = ['owner', 'manager', 'accountant']
    const canViewFinancialOverview = financialRoles.includes(role)
    const todayParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Kampala',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date()).map((part) => [part.type, part.value]))
    const todayKey = `${todayParts.year}-${todayParts.month}-${todayParts.day}`
    const monthKey = `${todayParts.year}-${todayParts.month}`
    const salesToday = dashboardSales.filter((sale) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala' }).format(new Date(sale.created_at)) === todayKey)
    const salesThisMonth = dashboardSales.filter((sale) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kampala' }).format(new Date(sale.created_at)).startsWith(monthKey))
    const completedDashboardSales = dashboardSales.filter((sale) => sale.status === 'completed')
    const partiallyPaidDashboardSales = dashboardSales.filter((sale) => sale.status === 'partially_paid')
    const todaySummary = dashboardSummary?.sales?.daily?.find((item) => item.day === todayKey)
    const outstandingBalance = Number(dashboardSummary?.sales?.outstanding_ugx ?? dashboardSales.reduce(
      (sum, sale) => sum + Math.max(0, Number(sale.total_ugx || 0) - Number(sale.amount_paid_ugx || 0)),
      0
    ))
    const salesTodayTotal = Number(todaySummary?.revenue_ugx ?? salesToday.reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0))
    const salesTodayCount = Number(todaySummary?.sales_count ?? salesToday.length)
    const monthSalesTotal = Number(dashboardSummary?.sales?.revenue_ugx ?? salesThisMonth.reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0))
    const monthSalesCount = Number(dashboardSummary?.sales?.sales_count ?? salesThisMonth.length)
    const paymentsReceivedTotal = Number(dashboardSummary?.finance?.confirmed_payments_ugx ?? dashboardSummary?.sales?.collected_ugx ?? dashboardSales.reduce((sum, sale) => sum + Number(sale.amount_paid_ugx || 0), 0))

    const repairStatusText = (repair) => String(repair.status || '').toLowerCase()
    const repairsWaiting = Number(dashboardSummary?.workshop?.open_repairs ?? dashboardRepairs.filter((repair) => ['pending', 'received', 'open'].includes(repairStatusText(repair))).length)
    const repairsInProgress = Number(dashboardSummary?.workshop?.assigned_to_me ?? dashboardRepairs.filter((repair) => repair.technician_user_id === staff?.userId && !['completed', 'cancelled'].includes(repairStatusText(repair))).length)
    const repairsCompleted = Number(dashboardSummary?.workshop?.completed_repairs ?? dashboardRepairs.filter((repair) => ['completed', 'repaired', 'ready'].includes(repairStatusText(repair))).length)
    const repairRecordsTotal = Number(dashboardSummary?.workshop?.total_repair_records ?? dashboardRepairs.length)

    const selectedReportDate = new Date(`${reportDate}T00:00:00`)
    const reportStart = new Date(selectedReportDate)
    const reportEnd = new Date(selectedReportDate)

    if (reportPeriod === 'day') {
      // One calendar day.
    } else if (reportPeriod === 'week') {
      const dayOfWeek = (reportStart.getDay() + 6) % 7
      reportStart.setDate(reportStart.getDate() - dayOfWeek)
      reportEnd.setTime(reportStart.getTime())
      reportEnd.setDate(reportStart.getDate() + 6)
    } else {
      reportStart.setDate(1)
      reportEnd.setMonth(reportEnd.getMonth() + 1, 0)
    }

    reportStart.setHours(0, 0, 0, 0)
    reportEnd.setHours(23, 59, 59, 999)

    const toLocalDateKey = (value) => {
      const date = new Date(value)
      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }

    const periodSales = reportSales.filter((sale) => {
      const saleDate = new Date(sale.completed_at || sale.created_at)
      return saleDate >= reportStart && saleDate <= reportEnd
    })
    const completedSales = periodSales.filter((sale) => sale.status === 'completed')
    const reportRevenue = completedSales.reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0)
    const averageSale = completedSales.length ? reportRevenue / completedSales.length : 0
    const periodSaleIds = new Set(completedSales.map((sale) => sale.id))
    const confirmedPayments = reportPayments.filter((payment) => periodSaleIds.has(payment.sale_id) && ['confirmed', 'completed', 'paid', 'succeeded'].includes(String(payment.status || '').toLowerCase()))
    const paymentTotals = confirmedPayments.reduce((totals, payment) => {
      const method = String(payment.method || 'other').toLowerCase()
      totals[method] = (totals[method] || 0) + Number(payment.amount_ugx || 0)
      return totals
    }, {})
    const productTotals = reportItems.filter((item) => periodSaleIds.has(item.sale_id)).reduce((totals, item) => {
      const name = item.product_title_snapshot || item.sku_snapshot || 'Unknown product'
      totals[name] = (totals[name] || 0) + Number(item.quantity || 0)
      return totals
    }, {})
    const topProducts = Object.entries(productTotals).sort((a, b) => b[1] - a[1]).slice(0, 5)
    const reportDays = Math.round((new Date(reportEnd.getFullYear(), reportEnd.getMonth(), reportEnd.getDate()) - new Date(reportStart.getFullYear(), reportStart.getMonth(), reportStart.getDate())) / 86400000) + 1
    const dailyTotals = Array.from({ length: reportDays }, (_, index) => {
      const day = new Date(reportStart)
      day.setDate(reportStart.getDate() + index)
      const key = toLocalDateKey(day)
      const amount = completedSales.filter((sale) => toLocalDateKey(sale.completed_at || sale.created_at) === key).reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0)
      return { key, label: day.toLocaleDateString('en-UG', { day: 'numeric', month: 'short' }), amount }
    })
    const maxDailyRevenue = Math.max(1, ...dailyTotals.map((day) => day.amount))

    function exportReportsPDF() {
      const periodLabel = reportPeriod === 'day' ? 'Daily' : reportPeriod === 'week' ? 'Weekly' : 'Monthly'
      const dateRange = `${toLocalDateKey(reportStart)} to ${toLocalDateKey(reportEnd)}`
      const generatedAt = new Date().toLocaleString('en-UG', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
      const totalConfirmed = confirmedPayments.reduce(
        (sum, payment) => sum + Number(payment.amount_ugx || 0),
        0
      )
      const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[character]))
      const money = (value) => formatUGX(value)
      const paymentRows = [
        ['Cash', paymentTotals.cash || 0],
        ['Mobile Money', paymentTotals.mobile_money || 0],
        ['Bank Transfer', paymentTotals.bank_transfer || 0],
      ]
      const salesRows = completedSales.map((sale) => `
        <tr>
          <td>${escapeHTML(sale.sale_number || sale.id)}</td>
          <td>${escapeHTML(toLocalDateKey(sale.completed_at || sale.created_at))}</td>
          <td>${escapeHTML(sale.status)}</td>
          <td class="number">${escapeHTML(money(sale.total_ugx))}</td>
          <td class="number">${escapeHTML(money(sale.amount_paid_ugx))}</td>
        </tr>
      `).join('')
      const dailyRows = dailyTotals.map((day) => `
        <tr><td>${escapeHTML(day.key)}</td><td class="number">${escapeHTML(money(day.amount))}</td></tr>
      `).join('')
      const productRows = topProducts.map(([name, quantity]) => `
        <tr><td>${escapeHTML(name)}</td><td class="number">${escapeHTML(quantity)}</td></tr>
      `).join('')
      const paymentTableRows = paymentRows.map(([method, amount]) => `
        <tr><td>${escapeHTML(method)}</td><td class="number">${escapeHTML(money(amount))}</td></tr>
      `).join('')

      const printWindow = window.open('', '_blank', 'width=1000,height=800')
      if (!printWindow) {
        setReportsError('Your browser blocked the PDF report window. Allow pop-ups for this POS and try again.')
        return
      }

      printWindow.document.open()
      printWindow.document.write(`<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>Stagyon ${escapeHTML(periodLabel)} Sales Report</title>
            <style>
              * { box-sizing: border-box; }
              body { margin: 0; padding: 34px; color: #172033; font-family: Arial, sans-serif; font-size: 12px; }
              .report { max-width: 1000px; margin: 0 auto; }
              .brand { display: flex; align-items: center; gap: 12px; padding-bottom: 18px; border-bottom: 3px solid #1769c2; }
              .brand-mark { display: grid; place-items: center; width: 42px; height: 42px; border-radius: 10px; background: #1769c2; color: #fff; font-size: 23px; font-weight: 800; }
              .brand-name { margin: 0; color: #102a56; font-size: 20px; letter-spacing: 2px; }
              .brand-subtitle { margin: 4px 0 0; color: #748197; font-size: 10px; letter-spacing: 1px; }
              h1 { margin: 25px 0 7px; font-size: 25px; }
              .meta { display: flex; justify-content: space-between; gap: 15px; color: #65738a; line-height: 1.7; }
              h2 { margin: 25px 0 10px; color: #102a56; font-size: 15px; }
              .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 18px; }
              .metric { padding: 13px; border: 1px solid #dfe6f0; border-radius: 8px; }
              .metric span { display: block; color: #748197; font-size: 10px; }
              .metric strong { display: block; margin-top: 8px; font-size: 17px; }
              table { width: 100%; border-collapse: collapse; }
              th, td { padding: 9px 10px; border-bottom: 1px solid #e7ecf3; text-align: left; }
              th { background: #f2f6fb; color: #526078; font-size: 10px; text-transform: uppercase; letter-spacing: .4px; }
              td { font-size: 11px; }
              .number { text-align: right; white-space: nowrap; }
              .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; }
              .empty { color: #8792a5; font-style: italic; }
              .footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #dfe6f0; color: #8792a5; font-size: 10px; text-align: center; }
              @media print { body { padding: 12mm; } .no-print { display: none; } }
              @page { size: A4; margin: 12mm; }
            </style>
          </head>
          <body>
            <main class="report">
              <header class="brand">
                <div class="brand-mark">S</div>
                <div><p class="brand-name">STAGYON</p><p class="brand-subtitle">POINT OF SALE REPORT</p></div>
              </header>
              <h1>${escapeHTML(periodLabel)} Sales Report</h1>
              <div class="meta"><span>Reporting period: ${escapeHTML(dateRange)}</span><span>Generated: ${escapeHTML(generatedAt)}</span></div>
              <section class="metrics">
                <div class="metric"><span>Total revenue</span><strong>${escapeHTML(money(reportRevenue))}</strong></div>
                <div class="metric"><span>Completed sales</span><strong>${completedSales.length}</strong></div>
                <div class="metric"><span>Average sale</span><strong>${escapeHTML(money(averageSale))}</strong></div>
                <div class="metric"><span>Confirmed payments</span><strong>${escapeHTML(money(totalConfirmed))}</strong></div>
              </section>
              <div class="two-col">
                <section><h2>Payment Breakdown</h2><table><thead><tr><th>Payment method</th><th class="number">Collected</th></tr></thead><tbody>${paymentTableRows}</tbody></table></section>
                <section><h2>Best-selling Products</h2><table><thead><tr><th>Product</th><th class="number">Units sold</th></tr></thead><tbody>${productRows || '<tr><td colspan="2" class="empty">No product sales in this period.</td></tr>'}</tbody></table></section>
              </div>
              <section><h2>Daily Revenue</h2><table><thead><tr><th>Date</th><th class="number">Revenue</th></tr></thead><tbody>${dailyRows}</tbody></table></section>
              <section><h2>Completed Sales</h2><table><thead><tr><th>Sale number</th><th>Date</th><th>Status</th><th class="number">Total</th><th class="number">Amount paid</th></tr></thead><tbody>${salesRows || '<tr><td colspan="5" class="empty">No completed sales in this period.</td></tr>'}</tbody></table></section>
              <footer class="footer">Stagyon POS · Confidential business report · Generated ${escapeHTML(generatedAt)}</footer>
            </main>
            <script>window.addEventListener('load', () => { window.focus(); window.print(); });</script>
          </body>
        </html>`)
      printWindow.document.close()
    }

    function exportReportsCSV() {
      const periodLabel = reportPeriod === 'day' ? 'Daily' : reportPeriod === 'week' ? 'Weekly' : 'Monthly'
      const dateRange = `${toLocalDateKey(reportStart)} to ${toLocalDateKey(reportEnd)}`
      const csvRows = [
        ['STAGYON POS SALES REPORT'],
        ['Report type', periodLabel],
        ['Date range', dateRange],
        [],
        ['SUMMARY'],
        ['Total revenue (UGX)', reportRevenue],
        ['Completed sales', completedSales.length],
        ['Average sale (UGX)', Math.round(averageSale)],
        ['Confirmed payments (UGX)', confirmedPayments.reduce((sum, payment) => sum + Number(payment.amount_ugx || 0), 0)],
        [],
        ['PAYMENT BREAKDOWN'],
        ['Payment method', 'Collected (UGX)'],
        ['Cash', paymentTotals.cash || 0],
        ['Mobile Money', paymentTotals.mobile_money || 0],
        ['Bank Transfer', paymentTotals.bank_transfer || 0],
        [],
        ['DAILY REVENUE'],
        ['Date', 'Revenue (UGX)'],
        ...dailyTotals.map((day) => [day.key, day.amount]),
        [],
        ['BEST-SELLING PRODUCTS'],
        ['Product', 'Units sold'],
        ...topProducts.map(([name, quantity]) => [name, quantity]),
        [],
        ['COMPLETED SALES'],
        ['Sale number', 'Date', 'Status', 'Total (UGX)', 'Amount paid (UGX)'],
        ...completedSales.map((sale) => [
          sale.sale_number || sale.id,
          toLocalDateKey(sale.completed_at || sale.created_at),
          sale.status,
          Number(sale.total_ugx || 0),
          Number(sale.amount_paid_ugx || 0),
        ]),
      ]

      const escapeCSV = (value) => {
        const text = String(value ?? '')
        return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
      }
      const csvContent = '\uFEFF' + csvRows.map((row) => row.map(escapeCSV).join(',')).join('\r\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `stagyon-${reportPeriod}-sales-${reportDate}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    }

    return (
      <main className="pos-app">
        <DesktopUpdatePanel />
        <aside className="pos-sidebar">
          <div className="pos-brand">
            <div className="brand-icon">S</div>
            <span>STAGYON</span>
          </div>

          <div className="sidebar-shop">
            <span className="sidebar-caption">ACTIVE SHOP</span>
            <strong>{staff.shopName}</strong>
            <span className="shop-status"><span className="status-dot" /> Connected</span>
          </div>

          <nav className="pos-nav" aria-label="Main navigation">
            <div className="nav-search-wrap">
              <input className="nav-search" value={navSearch} onChange={(event) => setNavSearch(event.target.value)} placeholder="Search features..." aria-label="Search features" />
            </div>
            {[
              { title: 'Overview', items: [['Overview', '▦', true]] },
              { title: 'Retail', items: [['Point of sale', '＋', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Sales history', '↗', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Customers', '○', ['owner', 'manager'].includes(staff.role)]] },
              { title: 'Inventory', items: [['Inventory', '▤', true], ['Stock Management', '▣', true], ['Receive Stock', '+', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Stock Adjustments', '−', ['owner', 'manager'].includes(staff.role)], ['Stock Transfers', '⇄', ['owner', 'manager', 'accountant', 'technician'].includes(staff.role)], ['Repairs', '⌕', canManageRepairs], ['Returns', '↩', canProcessReturns || isAccountant], ['Laptop History', '◷', canViewHistory], ['Product Editor', '✎', ['owner','manager'].includes(staff.role)], ['Cost Reconciliation', '¤', ['owner','manager','accountant'].includes(staff.role)], ['Stock Taking', '▦', ['owner','manager','accountant','technician'].includes(staff.role)]] },
              { title: 'Procurement', items: [['Suppliers', '♧', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Purchase Orders', '▣', ['owner', 'manager', 'accountant'].includes(staff.role)]] },
              { title: 'Finance', items: [['Payments', '¤', canManagePayments], ['Supplier Accounts', '▤', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Expenses', '−', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Payroll', '▦', isOwnerOrManager], ['Finance Centre', '◈', ['owner', 'manager', 'accountant'].includes(staff.role)]] },
              { title: 'Documents', items: [['Documents', '▧', ['owner', 'manager', 'accountant', 'technician'].includes(staff.role)]] },
              { title: 'People', items: [['Employee Management', '♙', isOwnerOrManager]] },
              { title: 'Analytics & Reports', items: [['Reports', '▥', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Financial Analysis', '◉', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Audit Activity', '◷', ['owner', 'manager', 'accountant'].includes(staff.role)]] },
              { title: 'Settings', items: [['Settings', '⚙', true]] },
            ].map((group) => {
              const visibleItems = group.items.filter(([label, symbol, allowed]) => allowed && label.toLowerCase().includes(navSearch.trim().toLowerCase()))
              if (!visibleItems.length) return null
              const isExpanded = navSearch.trim()
                ? true
                : expandedNavGroup === group.title
              return (
                <div className={`nav-group ${isExpanded ? 'expanded' : ''}`} key={group.title}>
                  <button
                    type="button"
                    className="nav-group-toggle"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      if (navSearch.trim()) setNavSearch('')
                      setExpandedNavGroup((current) => current === group.title ? '' : group.title)
                    }}
                  >
                    <span className="nav-group-title">{group.title}</span>
                    <span className={`nav-group-chevron ${isExpanded ? 'open' : ''}`} aria-hidden="true">⌄</span>
                  </button>
                  {isExpanded && visibleItems.map(([label, symbol]) => (
                    <button key={label} className={`nav-item ${activeTab === label ? 'active' : ''}`} onClick={() => {
                      if (label === 'Customers') { setSelectedCustomer(null); setCustomerFormOpen(false) }
                      if (label === 'Documents') { resetDocumentPreview(); setDocumentType('Quotation'); setDocumentSearch('') }
                      setExpandedNavGroup(group.title)
                      setActiveTab(label)
                    }}>
                      <span className="nav-symbol">{symbol}</span>{label}
                      {label === 'Inventory' && <span className="nav-count">{inventory.length}</span>}
                      {label === 'Customers' && <span className="nav-count">{customers.length}</span>}
                      {label === 'Employee Management' && <span className="nav-count">{employeeRows.length}</span>}
                    </button>
                  ))}
                </div>
              )
            })}
            {navSearch.trim() && ![
              ['Overview', true], ['Documents', ['owner', 'manager', 'accountant', 'technician'].includes(staff.role)], ['Point of sale', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Sales history', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Customers', ['owner', 'manager'].includes(staff.role)], ['Inventory', true], ['Stock Management', true], ['Receive Stock', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Stock Adjustments', ['owner', 'manager'].includes(staff.role)], ['Stock Transfers', ['owner', 'manager', 'accountant', 'technician'].includes(staff.role)], ['Repairs', canManageRepairs], ['Returns', canProcessReturns || isAccountant], ['Laptop History', canViewHistory], ['Product Editor', ['owner','manager'].includes(staff.role)], ['Cost Reconciliation', ['owner','manager','accountant'].includes(staff.role)], ['Stock Taking', ['owner','manager','accountant','technician'].includes(staff.role)], ['Suppliers', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Purchase Orders', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Payments', canManagePayments], ['Supplier Accounts', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Expenses', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Payroll', isOwnerOrManager], ['Employee Management', isOwnerOrManager], ['Reports', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Audit Activity', ['owner', 'manager', 'accountant'].includes(staff.role)], ['Settings', true],
            ].some(([label, allowed]) => allowed && label.toLowerCase().includes(navSearch.trim().toLowerCase())) && <p className="nav-no-results">No matching features</p>}
          </nav>

          <div className="sidebar-user">
            <div className="user-avatar">
              {(staff.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="user-details">
              <strong>{staff.role.replaceAll('_', ' ')}</strong>
              <span>{staff.email}</span>
            </div>
            <button
              className="sidebar-logout"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
            >↗</button>
          </div>
        </aside>

        <section className="pos-main">
          <header className="pos-topbar">
            <div>
              <span className="breadcrumb">Stagyon /</span>
              <strong>{activeTab}</strong>
            </div>
            <div className="topbar-right">
              <span className="connection-indicator">
                <span className="status-dot" /> Supabase connected
              </span>
              <div className="topbar-avatar">
                {(staff.email || 'U').charAt(0).toUpperCase()}
              </div>
            </div>
          </header>

          <div className="pos-content">
            <div className="page-heading">
              <div>
                <span className="welcome-label">STAGYON POS</span>
                <h1>{activeTab}</h1>
                <p>
                  {activeTab === 'Overview'
                    ? 'Here is your shop at a glance.'
                    : activeTab === 'Inventory'
                      ? 'Browse your catalogue and check recorded stock.'
                      : activeTab === 'Stock Management'
                        ? 'Track individual devices, serial numbers and stock movement history.'
                        : activeTab === 'Stock Transfers'
                        ? 'Move serialized laptops between Front Store and Workshop with receiver confirmation.'
                      : activeTab === 'Receive Stock'
                          ? 'Register laptops and receive quantity-tracked accessories.'
                          : activeTab === 'Point of sale'
                            ? 'Select products, record payments and complete customer sales.'
                            : activeTab === 'Sales history'
                              ? 'Review previous sales and payment records.'
                              : activeTab === 'Payments'
                                ? 'Record deposits, correct payment entries and reverse mistakes.'
                              : activeTab === 'Suppliers'
                                ? 'Register suppliers and maintain their business contact details.'
                              : activeTab === 'Purchase Orders'
                                ? 'Create purchase orders, track delivery and receive goods into stock.'
                              : activeTab === 'Supplier Accounts'
                                ? 'Record supplier invoices, payments and outstanding balances.'
                              : activeTab === 'Expenses'
                                ? 'Submit expenses for approval and record approved payments.'
                              : activeTab === 'Payroll'
                                ? 'Prepare employee payroll, review salary records and record payments.'
                              : activeTab === 'Financial Analysis'
                                ? 'Analyse cash received, payouts, payroll, supplier balances and operating costs.'
                              : activeTab === 'Finance Centre'
                                ? 'Manage the accounting ledger, opening balances, cash sessions, financial statements and corrections.'
                              : activeTab === 'Reports'
                                ? 'Track revenue, sales performance and payment collections.'
                                : activeTab === 'Employee Management'
                                  ? 'View staff accounts, assigned roles and account status.'
                                  : activeTab === 'Documents'
                                ? 'Generate and print quotations, invoices, receipts and Workshop documents.'
                              : activeTab === 'Audit Activity'
                                    ? 'Review who changed important shop records and when.'
                                    : activeTab === 'Settings'
                                      ? 'Review your active shop, account and access role.'
                                      : 'Record damaged, missing, returned or internally used stock.'}
                </p>
              </div>

            </div>

            {activeTab === 'Overview' && (
              <>
                {dashboardError && <div className="inventory-error" role="alert">{dashboardError}</div>}

                {canViewFinancialOverview ? (
                  <>
                    <div className="stats-grid">
                      <article className="stat-card">
                        <div className="stat-top"><span>Sales today</span><span className="stat-icon green">¤</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : formatUGX(salesTodayTotal)}</strong>
                        <span className="stat-description">{salesTodayCount} sale{salesTodayCount === 1 ? '' : 's'} recorded today</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Sales this month</span><span className="stat-icon blue">▥</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : formatUGX(monthSalesTotal)}</strong>
                        <span className="stat-description">{monthSalesCount} sale{monthSalesCount === 1 ? '' : 's'} this month</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Payments received</span><span className="stat-icon purple">✓</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : formatUGX(paymentsReceivedTotal)}</strong>
                        <span className="stat-description">Confirmed collections this month</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Outstanding balance</span><span className="stat-icon orange">!</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : formatUGX(outstandingBalance)}</strong>
                        <span className="stat-description">{partiallyPaidDashboardSales.length} partially paid sale{partiallyPaidDashboardSales.length === 1 ? '' : 's'}</span>
                      </article>
                    </div>

                    <section className="panel-card quick-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Recent sales</h2>
                          <p>The latest recorded transactions for this shop.</p>
                        </div>
                      </div>
                      <div className="table-scroll">
                        <table className="inventory-table">
                          <thead><tr><th>Sale</th><th>Customer</th><th>Status</th><th>Total</th><th>Paid</th><th>Balance</th></tr></thead>
                          <tbody>
                            {dashboardSales.slice(0, 8).map((sale) => (
                              <tr key={sale.id}>
                                <td>{sale.sale_number}</td>
                                <td>{sale.customer_name || 'Walk-in customer'}</td>
                                <td>{String(sale.status || '').replaceAll('_', ' ')}</td>
                                <td>{formatUGX(sale.total_ugx)}</td>
                                <td>{formatUGX(sale.amount_paid_ugx)}</td>
                                <td>{formatUGX(Math.max(0, Number(sale.total_ugx || 0) - Number(sale.amount_paid_ugx || 0)))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {!dashboardLoading && dashboardSales.length === 0 && <div className="inventory-state">No sales have been recorded yet.</div>}
                      </div>
                    </section>
                    <FinancialDashboard shopId={staff.shopId} mode="overview" showPayroll={isOwnerOrManager} onOpenAnalysis={() => setActiveTab('Financial Analysis')} />
                  </>
                ) : isTechnician ? (
                  <>
                    <div className="stats-grid">
                      <article className="stat-card">
                        <div className="stat-top"><span>Active repairs</span><span className="stat-icon orange">!</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : repairsWaiting}</strong>
                        <span className="stat-description">Cases not yet completed or cancelled</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Assigned to me</span><span className="stat-icon blue">⌕</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : repairsInProgress}</strong>
                        <span className="stat-description">Assigned to your account</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Completed repairs</span><span className="stat-icon green">✓</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : repairsCompleted}</strong>
                        <span className="stat-description">Finished repair records</span>
                      </article>
                      <article className="stat-card">
                        <div className="stat-top"><span>Total repair records</span><span className="stat-icon purple">▤</span></div>
                        <strong className="stat-number">{dashboardLoading ? 'Loading...' : repairRecordsTotal}</strong>
                        <span className="stat-description">Operational repair history</span>
                      </article>
                    </div>

                    <section className="panel-card quick-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Repair activity</h2>
                          <p>{isTechnician ? 'Recent repair work assigned to you.' : 'Recent repair work for this shop.'}</p>
                        </div>
                      </div>
                      <div className="table-scroll">
                        <table className="inventory-table">
                          <thead><tr><th>Repair</th><th>Status</th><th>Issue</th><th>Received</th></tr></thead>
                          <tbody>
                            {dashboardRepairs.slice(0, 8).map((repair) => (
                              <tr key={repair.id}>
                                <td>{repair.repair_number || repair.id}</td>
                                <td>{String(repair.status || '').replaceAll('_', ' ')}</td>
                                <td>{repair.issue_description || 'No issue recorded'}</td>
                                <td>{repair.created_at ? new Date(repair.created_at).toLocaleString() : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {!dashboardLoading && dashboardRepairs.length === 0 && <div className="inventory-state">No repair records are available.</div>}
                      </div>
                    </section>
                  </>
                ) : (
                  <div className="dashboard-note"><span className="note-icon">i</span><p>Your overview is limited to your assigned role.</p></div>
                )}
                {dashboardSummary?.inventory && (
                  <section className="panel-card dashboard-inventory-summary">
                    <div className="panel-heading"><div><h2>Inventory overview</h2><p>Current stock position across tracked products and serialized units.</p></div></div>
                    <div className="stats-grid">
                      <article className="stat-card"><div className="stat-top"><span>Tracked products</span><span className="stat-icon blue">▤</span></div><strong className="stat-number">{dashboardSummary.inventory.tracked_products}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Available serialized units</span><span className="stat-icon green">✓</span></div><strong className="stat-number">{dashboardSummary.inventory.serialized_units_available}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Low stock</span><span className="stat-icon orange">!</span></div><strong className="stat-number">{dashboardSummary.inventory.low_stock_products}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Out of stock</span><span className="stat-icon purple">−</span></div><strong className="stat-number">{dashboardSummary.inventory.out_of_stock_products}</strong></article>
                      {dashboardSummary.people && <article className="stat-card"><div className="stat-top"><span>Active employees</span><span className="stat-icon blue">♙</span></div><strong className="stat-number">{dashboardSummary.people.active_employees}</strong></article>}
                    </div>
                  </section>
                )}
                {dashboardSummary?.workshop && (
                  <section className="panel-card dashboard-workshop-summary">
                    <div className="panel-heading"><div><h2>Workshop overview</h2><p>Current active workload, assignments and completed repair records.</p></div></div>
                    <div className="stats-grid">
                      <article className="stat-card"><div className="stat-top"><span>Active repairs</span><span className="stat-icon orange">!</span></div><strong className="stat-number">{dashboardSummary.workshop.open_repairs}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Assigned to me</span><span className="stat-icon blue">⌕</span></div><strong className="stat-number">{dashboardSummary.workshop.assigned_to_me}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Waiting for parts</span><span className="stat-icon purple">…</span></div><strong className="stat-number">{dashboardSummary.workshop.waiting_for_parts}</strong></article>
                      <article className="stat-card"><div className="stat-top"><span>Completed repairs</span><span className="stat-icon green">✓</span></div><strong className="stat-number">{dashboardSummary.workshop.completed_repairs}</strong></article>
                    </div>
                  </section>
                )}

              </>
            )}

            {activeTab === 'Receive Stock' && (
              <section className="panel-card receive-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Receive stock</h2>
                    <p>Receive serialized laptops or quantity-tracked accessories.</p>
                  </div>
                  <span className="record-count">{products.length} active products</span>
                </div>

                <div className="receive-guidance">
                  <strong>Choose the correct tracking type</strong>
                  <span>Serialized devices require one serial number per physical unit. Accessories and other quantity-tracked products use a whole-number quantity. Creating a catalogue product alone does not increase stock.</span>
                </div>

                <div className="receive-mode-actions">
                  <button className={!showNewProduct ? 'mode-button selected' : 'mode-button'} type="button" onClick={() => { setShowNewProduct(false); setNewProductError('') }}>Select existing product</button>
                  <button className={showNewProduct ? 'mode-button selected' : 'mode-button'} type="button" onClick={() => { setShowNewProduct(true); setNewProductError(''); setReceiveError('') }}>+ Add new product</button>
                </div>

                {productsLoading && <div className="inventory-state">Loading products...</div>}
                {productsError && <div className="inventory-error" role="alert">{productsError}</div>}
                {newProductMessage && <div className="receive-success" role="status">{newProductMessage}</div>}

                {showNewProduct && (
                  <form className="receive-form new-product-form" onSubmit={handleCreateProduct}>
                    <div className="full-field form-section-title"><strong>New product details</strong><span>This creates a catalogue record. Stock is added in the next step.</span></div>
                    <div className="form-field"><label htmlFor="new-brand">Brand *</label><input id="new-brand" value={newProduct.brand} onChange={(e) => updateNewProduct('brand', e.target.value)} placeholder="e.g. Lenovo" required /></div>
                    <div className="form-field"><label htmlFor="new-model">Model *</label><input id="new-model" value={newProduct.model} onChange={(e) => updateNewProduct('model', e.target.value)} placeholder="e.g. ThinkPad X1 Carbon Gen 12" required /></div>
                    <div className="form-field"><label htmlFor="new-category">Category *</label><input id="new-category" value={newProduct.category} onChange={(e) => updateNewProduct('category', e.target.value)} placeholder="Laptop" required /></div>
                    <div className="form-field"><label htmlFor="new-tracking-type">Stock tracking *</label><select id="new-tracking-type" value={newProduct.trackingType} onChange={(e) => updateNewProduct('trackingType', e.target.value)}><option value="serialized">Serialized device, one record per unit</option><option value="quantity">Quantity tracked, accessories</option></select><small>Choose quantity tracking for chargers, mice, bags and similar items.</small></div>
                    <div className="form-field"><label htmlFor="new-cpu">Processor</label><input id="new-cpu" value={newProduct.cpu} onChange={(e) => updateNewProduct('cpu', e.target.value)} placeholder="e.g. Core Ultra 7" /></div>
                    <div className="form-field"><label htmlFor="new-ram">RAM</label><input id="new-ram" value={newProduct.ram} onChange={(e) => updateNewProduct('ram', e.target.value)} placeholder="e.g. 32GB" /></div>
                    <div className="form-field"><label htmlFor="new-storage">Storage</label><input id="new-storage" value={newProduct.storage} onChange={(e) => updateNewProduct('storage', e.target.value)} placeholder="e.g. 1TB SSD" /></div>
                    <div className="form-field"><label htmlFor="new-screen">Display</label><input id="new-screen" value={newProduct.screen} onChange={(e) => updateNewProduct('screen', e.target.value)} placeholder="e.g. 14-inch" /></div>
                    <div className="form-field"><label htmlFor="new-gpu">Graphics</label><input id="new-gpu" value={newProduct.gpu} onChange={(e) => updateNewProduct('gpu', e.target.value)} placeholder="e.g. Intel Arc" /></div>
                    <div className="form-field"><label htmlFor="new-selling-price">Selling price (UGX) *</label><input id="new-selling-price" type="number" min="0" step="1" value={newProduct.sellingPrice} onChange={(e) => updateNewProduct('sellingPrice', e.target.value)} placeholder="4500000" required /></div>
                    <div className="form-field"><label htmlFor="new-purchase-cost">Default purchase cost (UGX)</label><input id="new-purchase-cost" type="number" min="0" step="1" value={newProduct.purchaseCost} onChange={(e) => updateNewProduct('purchaseCost', e.target.value)} placeholder="Optional" /></div>
                    <div className="form-field full-field"><label htmlFor="new-description">Description / notes</label><textarea id="new-description" rows="3" value={newProduct.description} onChange={(e) => updateNewProduct('description', e.target.value)} placeholder="Optional product description" /></div>
                    {newProductError && <div className="inventory-error full-field" role="alert">{newProductError}</div>}
                    <div className="receive-actions full-field">
                      <button className="primary-action" type="submit" disabled={creatingProduct}>{creatingProduct ? 'Saving product...' : 'Save product and continue'}</button>
                      <button className="refresh-button" type="button" onClick={() => setShowNewProduct(false)}>Cancel</button>
                    </div>
                  </form>
                )}

                {!showNewProduct && !productsLoading && (
                  <>
                    <div className="receive-mode-actions">
                      <button className={receiveMode === 'serialized' ? 'mode-button selected' : 'mode-button'} type="button" onClick={() => { setReceiveMode('serialized'); setReceiveError(''); setQuantityReceiveError('') }}>Serialized devices</button>
                      <button className={receiveMode === 'quantity' ? 'mode-button selected' : 'mode-button'} type="button" onClick={() => { setReceiveMode('quantity'); setReceiveError(''); setQuantityReceiveError('') }}>Quantity stock</button>
                    </div>

                    {receiveMode === 'serialized' && (
                      <form className="receive-form" onSubmit={handleReceiveSerializedStock}>
                        <div className="form-field full-field">
                          <label htmlFor="receive-product">Serialized product</label>
                          <select id="receive-product" value={selectedProductId} onChange={(e) => setSelectedProductId(e.target.value)} required>
                            <option value="">Select a serialized product</option>
                            {products.filter((product) => product.is_serialized).map((product) => <option key={product.id} value={product.id}>{[product.title, product.sku ? `(${product.sku})` : ''].filter(Boolean).join(' ')}</option>)}
                          </select>
                          {selectedProductId && (() => { const product = products.find((item) => item.id === selectedProductId); return product?.is_serialized ? <small>Current selling price: {new Intl.NumberFormat('en-UG').format(Number(product.selling_price_ugx || 0))} UGX</small> : null })()}
                        </div>
                        <div className="form-field full-field">
                          <label htmlFor="receive-serials">Serial numbers</label>
                          <textarea id="receive-serials" rows="6" value={serialNumbersText} onChange={(e) => setSerialNumbersText(e.target.value)} placeholder={'Enter one serial number per line\nExample: PF3ABC123\nExample: PF3ABC124'} required />
                          <small>{serialNumbersText.split(/[\n,;]+/).map((value) => value.trim()).filter(Boolean).length} serial number(s) entered</small>
                        </div>
                        <div className="form-field"><label htmlFor="receive-condition">Condition</label><select id="receive-condition" value={stockCondition} onChange={(e) => setStockCondition(e.target.value)}><option value="new">New</option><option value="used">Used</option><option value="refurbished">Refurbished</option><option value="open_box">Open box</option></select></div>
                        <div className="form-field"><label htmlFor="receive-cost">Purchase cost per unit (UGX)</label><input id="receive-cost" type="number" min="0" step="1" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Optional" /></div>
                        <div className="form-field full-field"><label htmlFor="receive-notes">Notes</label><textarea id="receive-notes" rows="3" value={stockNotes} onChange={(e) => setStockNotes(e.target.value)} placeholder="Optional notes about this stock receipt" /></div>
                        {receiveError && <div className="inventory-error full-field" role="alert">{receiveError}</div>}
                        {receiveMessage && <div className="receive-success full-field" role="status">{receiveMessage}</div>}
                        <div className="receive-actions full-field">
                          <button className="primary-action" type="submit" disabled={receiving || !selectedProductId || !serialNumbersText.trim()}>{receiving ? 'Receiving stock...' : 'Confirm stock received'}</button>
                          <button className="refresh-button" type="button" onClick={() => { setSerialNumbersText(''); setUnitCost(''); setStockNotes(''); setReceiveError(''); setReceiveMessage('') }}>Clear form</button>
                        </div>
                      </form>
                    )}

                    {receiveMode === 'quantity' && (
                      <form
                        className="receive-form"
                        onSubmit={handleReceiveQuantityStock}
                      >
                        <div className="form-field full-field">
                          <label htmlFor="quantity-product-name">
                            Accessory Name *
                          </label>

                          <input
                            id="quantity-product-name"
                            type="text"
                            value={quantityProductName}
                            onChange={(e) => {
                              setQuantityProductName(e.target.value)
                              setQuantityReceiveError('')
                            }}
                            placeholder="e.g. USB-C Charger, Mouse, Hub, OTG Adapter"
                            autoComplete="off"
                            required
                          />

                          <small>
                            Type any accessory name. New accessories are added to your catalogue automatically.
                          </small>
                        </div>

                        {quantityProductName.trim() &&
                          !products.some((product) =>
                            !product.is_serialized &&
                            product.title.trim().toLowerCase() ===
                              quantityProductName.trim().toLowerCase()
                          ) && (
                            <div className="form-field full-field">
                              <label htmlFor="quantity-selling-price">
                                Selling Price Per Unit (UGX) *
                              </label>

                              <input
                                id="quantity-selling-price"
                                type="number"
                                min="0"
                                step="1"
                                value={quantitySellingPrice}
                                onChange={(e) =>
                                  setQuantitySellingPrice(e.target.value)
                                }
                                placeholder="e.g. 25000"
                                required
                              />
                            </div>
                          )}

                        <div className="form-field">
                          <label htmlFor="quantity-received">
                            Quantity Received *
                          </label>

                          <input
                            id="quantity-received"
                            type="number"
                            min="1"
                            step="1"
                            value={quantityReceived}
                            onChange={(e) =>
                              setQuantityReceived(e.target.value)
                            }
                            placeholder="e.g. 10"
                            required
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="quantity-unit-cost">
                            Purchase Cost Per Unit (UGX)
                          </label>

                          <input
                            id="quantity-unit-cost"
                            type="number"
                            min="0"
                            step="1"
                            value={quantityUnitCost}
                            onChange={(e) =>
                              setQuantityUnitCost(e.target.value)
                            }
                            placeholder="Optional"
                          />
                        </div>

                        <div className="form-field full-field">
                          <label htmlFor="quantity-reason">
                            Supplier / Receipt Reference *
                          </label>

                          <textarea
                            id="quantity-reason"
                            rows="3"
                            value={quantityReason}
                            onChange={(e) => setQuantityReason(e.target.value)}
                            placeholder="e.g. Supplier invoice INV-104"
                            required
                          />
                        </div>

                        {quantityReceiveError && (
                          <div className="inventory-error full-field" role="alert">
                            {quantityReceiveError}
                          </div>
                        )}

                        {quantityReceiveMessage && (
                          <div className="receive-success full-field" role="status">
                            {quantityReceiveMessage}
                          </div>
                        )}

                        <div className="receive-actions full-field">
                          <button
                            className="primary-action"
                            type="submit"
                            disabled={
                              quantityReceiving ||
                              !quantityProductName.trim() ||
                              !quantityReceived ||
                              !quantityReason.trim()
                            }
                          >
                            {quantityReceiving
                              ? 'Receiving stock...'
                              : 'Confirm quantity received'}
                          </button>

                          <button
                            className="refresh-button"
                            type="button"
                            onClick={() => {
                              setQuantityProductName('')
                              setQuantitySellingPrice('')
                              setQuantityReceived('')
                              setQuantityUnitCost('')
                              setQuantityReason('')
                              setQuantityReceiveError('')
                              setQuantityReceiveMessage('')
                            }}
                          >
                            Clear Form
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </section>
            )}

            {activeTab === 'Stock Management' && (
              <>
                <section className="panel-card stock-management-panel">
                  {adjustmentMessage && <div className="receive-success stock-adjust-message" role="status">{adjustmentMessage}</div>}
                  <div className="panel-heading inventory-heading">
                    <div><h2>Individual stock units</h2><p>Each serialized laptop appears as a separate physical device record.</p></div>
                    <span className="record-count">{stockUnits.length} devices</span>
                  </div>
                  <div className="stock-management-toolbar">
                    <div className="inventory-search stock-search">
                      <span>⌕</span>
                      <input value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} placeholder="Search serial number, asset tag, model or SKU..." aria-label="Search individual stock" />
                    </div>
                    <select className="stock-filter" value={stockStatusFilter} onChange={(e) => setStockStatusFilter(e.target.value)} aria-label="Filter by stock status">
                      <option value="all">All statuses</option>
                      <option value="in_stock">In stock</option>
                      <option value="reserved">Reserved</option>
                      <option value="sold">Sold</option>
                      <option value="under_repair">Under repair</option>
                      <option value="quarantined">Quarantined</option>
                      <option value="returned">Returned</option>
                      <option value="written_off">Written off</option>
                    </select>
                    <button className="refresh-button" type="button" onClick={() => setInventoryRefresh((v) => v + 1)}>↻ Refresh</button>
                  </div>
                  {stockLoading && <div className="inventory-state">Loading individual devices and stock history...</div>}
                  {stockError && <div className="inventory-error" role="alert"><strong>Could not load stock management</strong><p>{stockError}</p><p>Check SELECT permissions and row-level security for inventory_units and stock_movements.</p></div>}
                  {!stockLoading && !stockError && (
                    <>
                      <div className="stock-summary-row">
                        <div><span>Total registered devices</span><strong>{stockUnits.length}</strong></div>
                        <div><span>In stock</span><strong>{stockUnits.filter((u) => u.status === 'in_stock').length}</strong></div>
                        <div><span>Sold</span><strong>{stockUnits.filter((u) => u.status === 'sold').length}</strong></div>
                        <div><span>Other statuses</span><strong>{stockUnits.filter((u) => !['in_stock', 'sold'].includes(u.status)).length}</strong></div>
                      </div>
                      <div className="table-scroll">
                        <table className="inventory-table">
                          <thead><tr><th>Product</th><th>Serial number</th><th>Asset tag</th><th>Condition</th><th>Status</th><th>Purchase cost</th><th>Received</th><th>Action</th></tr></thead>
                          <tbody>
                            {stockUnits.filter((unit) => stockStatusFilter === 'all' || unit.status === stockStatusFilter).filter((unit) => {
                              const q = stockSearch.trim().toLowerCase()
                              return !q || [unit.serial_number, unit.asset_tag, unit.products?.title, unit.products?.sku, unit.products?.brand, unit.products?.model].some((value) => String(value || '').toLowerCase().includes(q))
                            }).map((unit) => (
                              <tr key={unit.id}>
                                <td><div className="product-name"><strong>{unit.products?.title || 'Unknown product'}</strong><span>{unit.products?.sku || 'No SKU'}</span></div></td>
                                <td className="sku-cell">{unit.serial_number}</td><td>{unit.asset_tag || '—'}</td>
                                <td>{String(unit.condition || '—').replaceAll('_', ' ')}</td>
                                <td><span className={`stock-badge ${unit.status === 'in_stock' ? 'in-stock' : unit.status === 'sold' ? 'sold-status' : 'other-status'}`}>{String(unit.status || 'unknown').replaceAll('_', ' ')}</span></td>
                                <td className="price-cell">{formatUGX(unit.purchase_cost_ugx)}</td>
                                <td>{unit.received_at ? new Date(unit.received_at).toLocaleDateString() : '—'}</td>
                                <td>
                                  {['owner', 'manager', 'accountant'].includes(staff.role) && !['sold', 'reserved', 'written_off'].includes(unit.status) ? (
                                    <button className="stock-adjust-button" type="button" onClick={() => openStockAdjustment(unit)}>Adjust</button>
                                  ) : <span className="muted-action">No action</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {stockUnits.length === 0 && <div className="inventory-state empty-state"><h3>No serialized devices recorded yet</h3><p>Receive laptop stock first. Every serial number will appear here as an individual device.</p><button className="primary-action" onClick={() => setActiveTab('Receive Stock')}>Receive stock</button></div>}
                        {stockUnits.length > 0 && stockUnits.filter((unit) => (stockStatusFilter === 'all' || unit.status === stockStatusFilter) && (!stockSearch.trim() || [unit.serial_number, unit.asset_tag, unit.products?.title, unit.products?.sku, unit.products?.brand, unit.products?.model].some((value) => String(value || '').toLowerCase().includes(stockSearch.trim().toLowerCase())))).length === 0 && <div className="inventory-state">No devices match your search or status filter.</div>}
                      </div>
                    </>
                  )}
                </section>
                <section className="panel-card stock-history-panel">
                  <div className="panel-heading inventory-heading"><div><h2>Recent stock movements</h2><p>Latest recorded stock activity for Stagyon.</p></div><span className="record-count">Latest {stockMovements.length}</span></div>
                  {stockLoading ? <div className="inventory-state">Loading stock movements...</div> : stockError ? null : stockMovements.length === 0 ? <div className="inventory-state">No stock movements have been recorded yet.</div> : (
                    <div className="table-scroll">
                      <table className="inventory-table">
                        <thead><tr><th>Date</th><th>Product</th><th>Movement</th><th>Quantity change</th><th>Reference</th><th>Reason</th><th>Staff user ID</th></tr></thead>
                        <tbody>{stockMovements.map((movement) => <tr key={movement.id}>
                          <td>{new Date(movement.created_at).toLocaleString()}</td><td>{movement.products?.title || 'Unknown product'}</td>
                          <td>{String(movement.movement_type || '').replaceAll('_', ' ')}</td><td>{Number(movement.quantity_delta) > 0 ? '+' : ''}{movement.quantity_delta}</td>
                          <td className="sku-cell">{movement.reference || '—'}</td><td>{movement.reason || '—'}</td><td className="sku-cell">{movement.performed_by_user_id || '—'}</td>
                        </tr>)}</tbody>
                      </table>
                    </div>
                  )}
                </section>

                {selectedStockUnit && (
                  <div className="stock-modal-backdrop" role="presentation">
                    <section className="stock-adjust-modal" role="dialog" aria-modal="true" aria-labelledby="stock-adjust-title">
                      <div className="panel-heading">
                        <div>
                          <h2 id="stock-adjust-title">Adjust device status</h2>
                          <p>{selectedStockUnit.products?.title || 'Laptop'} · Serial {selectedStockUnit.serial_number}</p>
                        </div>
                        <button className="modal-close" type="button" onClick={() => setSelectedStockUnit(null)} aria-label="Close">×</button>
                      </div>
                      <form className="stock-adjust-form" onSubmit={handleStockAdjustment}>
                        <div className="form-field">
                          <label htmlFor="adjustment-status">New status</label>
                          <select id="adjustment-status" value={adjustmentStatus} onChange={(e) => setAdjustmentStatus(e.target.value)} required>
                            {(selectedStockUnit.status === 'in_stock'
                              ? ['quarantined', 'under_repair', 'written_off']
                              : ['in_stock', 'quarantined', 'under_repair', 'written_off'].filter((status) => status !== selectedStockUnit.status)
                            ).map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}
                          </select>
                        </div>
                        <div className="form-field">
                          <label htmlFor="adjustment-reason">Reason for adjustment</label>
                          <textarea id="adjustment-reason" rows="4" value={adjustmentReason} onChange={(e) => setAdjustmentReason(e.target.value)} placeholder="Explain why this status is changing..." required />
                          <small>At least 3 characters. Your reason is saved in the audit log.</small>
                        </div>
                        {adjustmentError && <div className="inventory-error" role="alert">{adjustmentError}</div>}
                        <div className="receive-actions">
                          <button className="primary-action" type="submit" disabled={adjustmentSaving || !adjustmentStatus || adjustmentReason.trim().length < 3}>
                            {adjustmentSaving ? 'Saving adjustment...' : 'Confirm adjustment'}
                          </button>
                          <button className="refresh-button" type="button" disabled={adjustmentSaving} onClick={() => setSelectedStockUnit(null)}>Cancel</button>
                        </div>
                      </form>
                    </section>
                  </div>
                )}
              </>
            )}

            {activeTab === 'Stock Transfers' && (
              <div className="inventory-layout">
                <section className="panel-card receive-panel">
                  <div className="panel-heading inventory-heading">
                    <div><h2>Request a stock transfer</h2><p>Select laptops at the sending location. Stock moves only after the receiver confirms.</p></div>
                    <button className="refresh-button" type="button" onClick={() => setInventoryRefresh((v) => v + 1)}>↻ Refresh</button>
                  </div>
                  {transferError && <div className="inventory-error" role="alert">{transferError}</div>}
                  {transferMessage && <div className="inventory-success" role="status">{transferMessage}</div>}
                  {transferLoading ? <div className="inventory-state">Loading locations and transfers...</div> : (
                    <form className="stock-adjust-form" onSubmit={handleRequestTransfer}>
                      <div className="form-grid">
                        <div className="form-field"><label htmlFor="transfer-source">Send from</label><select id="transfer-source" value={transferSourceId} onChange={(e) => { setTransferSourceId(e.target.value); setTransferSelectedIds([]) }} required><option value="">Choose source location</option>{transferLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></div>
                        <div className="form-field"><label htmlFor="transfer-destination">Send to</label><select id="transfer-destination" value={transferDestinationId} onChange={(e) => setTransferDestinationId(e.target.value)} required><option value="">Choose destination</option>{transferLocations.filter((location) => location.id !== transferSourceId).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></div>
                      </div>
                      <div className="form-field"><label htmlFor="transfer-search">Find laptops at source location</label><input id="transfer-search" value={transferSearch} onChange={(e) => setTransferSearch(e.target.value)} placeholder="Search serial number, asset tag or model" /></div>
                      <div className="transfer-unit-picker">
                        {transferUnits.filter((unit) => unit.location_id === transferSourceId).filter((unit) => {
                          const q = transferSearch.trim().toLowerCase()
                          return !q || [unit.serial_number, unit.asset_tag, unit.products?.title, unit.products?.brand, unit.products?.model].some((value) => String(value || '').toLowerCase().includes(q))
                        }).map((unit) => (
                          <label className="transfer-unit-option" key={unit.id}>
                            <input type="checkbox" checked={transferSelectedIds.includes(unit.id)} onChange={(e) => setTransferSelectedIds((current) => e.target.checked ? [...current, unit.id] : current.filter((id) => id !== unit.id))} />
                            <span><strong>{unit.products?.title || 'Laptop'}</strong><small>{unit.serial_number}{unit.asset_tag ? ` · ${unit.asset_tag}` : ''}</small></span>
                          </label>
                        ))}
                        {transferSourceId && transferUnits.filter((unit) => unit.location_id === transferSourceId).length === 0 && <p className="inventory-state">No available laptops at this location.</p>}
                      </div>
                      <p className="muted-action">{transferSelectedIds.length} laptop(s) selected</p>
                      <div className="form-field"><label htmlFor="transfer-notes">Notes (optional)</label><textarea id="transfer-notes" rows="2" value={transferNotes} onChange={(e) => setTransferNotes(e.target.value)} placeholder="Add a short note for the receiving employee" /></div>
                      <div className="receive-actions"><button className="primary-action" type="submit" disabled={transferSaving || !transferSourceId || !transferDestinationId || transferSourceId === transferDestinationId || transferSelectedIds.length === 0}>{transferSaving ? 'Sending request...' : 'Request transfer'}</button></div>
                    </form>
                  )}
                </section>

                <section className="panel-card stock-history-panel">
                  <div className="panel-heading inventory-heading"><div><h2>Transfer records</h2><p>Pending transfers need confirmation by a different employee at the destination.</p></div><span className="record-count">{transferRows.length} records</span></div>
                  {transferRows.length === 0 && !transferLoading ? <div className="inventory-state">No stock transfers recorded yet.</div> : (
                    <div className="transfer-record-list">
                      {transferRows.map((transfer) => {
                        const sourceName = transferLocations.find((location) => location.id === transfer.source_location_id)?.name || 'Unknown location'
                        const destinationName = transferLocations.find((location) => location.id === transfer.destination_location_id)?.name || 'Unknown location'
                        const items = transfer.stock_transfer_items || []
                        const isSender = transfer.requested_by_user_id === staff.userId
                        const isReceiver = transfer.received_by_user_id === staff.userId
                        const canCancelTransfer = transfer.status === 'pending' && (isSender || isOwnerOrManager)
                        return (
                          <article className="transfer-record" key={transfer.id}>
                            <div className="transfer-record-head"><div><strong>{sourceName} → {destinationName}</strong><small>{new Date(transfer.requested_at).toLocaleString()} · {items.length} laptop(s)</small></div><span className={`stock-badge ${transfer.status === 'confirmed' ? 'in-stock' : transfer.status === 'pending' ? 'other-status' : 'sold-status'}`}>{transfer.status}</span></div>
                            <div className="transfer-record-items">{items.map((item) => <span key={item.id}>{item.inventory_units?.products?.title || 'Laptop'} · {item.inventory_units?.serial_number || item.inventory_unit_id}</span>)}</div>
                            {transfer.notes && <p className="transfer-record-note">{transfer.notes}</p>}
                            {transfer.dispute_reason && <p className="inventory-error">Dispute: {transfer.dispute_reason}</p>}
                            <div className="receive-actions">
                              {transfer.status === 'pending' && !isSender && <>
                                <button className="primary-action" type="button" disabled={!!transferActionId} onClick={() => handleTransferAction('confirm', transfer.id)}>{transferActionId === transfer.id ? 'Processing...' : 'Confirm receipt'}</button>
                                <button className="refresh-button" type="button" disabled={!!transferActionId} onClick={() => { setTransferDisputeId(transfer.id); setTransferDisputeReason('') }}>Dispute</button>
                              </>}
                              {canCancelTransfer && <button className="refresh-button" type="button" onClick={() => { setTransferCancelId(transfer.id); setTransferCancelReason('') }}>Cancel request</button>}
                            </div>
                            {transferDisputeId === transfer.id && <form className="transfer-action-form" onSubmit={(e) => { e.preventDefault(); handleTransferAction('dispute', transfer.id, { reason: transferDisputeReason }) }}><label>Reason for dispute</label><textarea rows="2" value={transferDisputeReason} onChange={(e) => setTransferDisputeReason(e.target.value)} minLength={5} required placeholder="Explain what does not match" /><div className="receive-actions"><button className="primary-action" type="submit" disabled={transferDisputeReason.trim().length < 5 || !!transferActionId}>Submit dispute</button><button className="refresh-button" type="button" onClick={() => setTransferDisputeId('')}>Close</button></div></form>}
                            {transferCancelId === transfer.id && <form className="transfer-action-form" onSubmit={(e) => { e.preventDefault(); handleTransferAction('cancel', transfer.id, { reason: transferCancelReason }) }}><label>Cancellation reason (optional)</label><textarea rows="2" value={transferCancelReason} onChange={(e) => setTransferCancelReason(e.target.value)} placeholder="Enter a reason" /><div className="receive-actions"><button className="primary-action" type="submit" disabled={!!transferActionId}>Confirm cancellation</button><button className="refresh-button" type="button" onClick={() => setTransferCancelId('')}>Close</button></div></form>}
                            <small className="transfer-record-meta">Requested by user {transfer.requested_by_user_id}{transfer.received_by_user_id ? ` · Received by ${transfer.received_by_user_id}` : ''}</small>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'Stock Adjustments' && (
              <section className="panel-card receive-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Quantity stock adjustments</h2>
                    <p>
                      Add or reduce pieces for quantity-tracked products. Serialized laptops keep their serial-number workflow.
                    </p>
                  </div>
                  <span className="record-count">
                    {inventory.filter((item) => item.products && !item.products.is_serialized).length} accessories
                  </span>
                </div>

                <div className="receive-guidance">
                  <strong>Add or reduce stock</strong>
                  <span>
                    Add Stock increases the piece count. Reduce Stock records damaged, missing, returned or internally used pieces.
                  </span>
                </div>

                {inventoryLoading && (
                  <div className="inventory-state">Loading inventory from Supabase...</div>
                )}
                {inventoryError && (
                  <div className="inventory-error" role="alert">
                    <strong>Could not load inventory</strong>
                    <p>{inventoryError}</p>
                  </div>
                )}

                {!inventoryLoading && !inventoryError &&
                  !inventory.some((item) => item.products && !item.products.is_serialized) && (
                    <div className="inventory-state empty-state">
                      <h3>No quantity-tracked accessories in stock</h3>
                      <p>Receive accessory stock before recording a deduction.</p>
                      <button
                        className="primary-action"
                        type="button"
                        onClick={() => setActiveTab('Receive Stock')}
                      >
                        Receive stock
                      </button>
                    </div>
                  )}

                {!inventoryLoading && !inventoryError && (
                  inventory.some((item) => item.products && !item.products.is_serialized) &&
                  <form
                    className="receive-form"
                    onSubmit={handleQuantityStockAdjustment}
                  >
                    <div className="form-field full-field">
                      <label htmlFor="adjustment-direction">Adjustment Type *</label>
                      <select
                        id="adjustment-direction"
                        value={quantityAdjustmentDirection}
                        onChange={(e) => {
                          setQuantityAdjustmentDirection(e.target.value)
                          setQuantityAdjustmentError('')
                          setQuantityAdjustmentReason(e.target.value === 'add' ? 'stock_count' : 'damaged')
                        }}
                      >
                        <option value="add">Add Stock</option>
                        <option value="reduce">Reduce Stock</option>
                      </select>
                    </div>

                    <div className="form-field full-field">
                      <label htmlFor="adjustment-product">
                        Select Quantity-Tracked Product *
                      </label>

                      <select
                        id="adjustment-product"
                        value={quantityAdjustmentProduct}
                        onChange={(e) => {
                          setQuantityAdjustmentProduct(e.target.value)
                          setQuantityAdjustmentError('')
                        }}
                        required
                      >
                        <option value="">Choose a product</option>

                        {inventory
                          .filter((item) => item.products && !item.products.is_serialized)
                          .map((item) => (
                            <option
                              key={item.products.id}
                              value={item.products.id}
                            >
                              {item.products.title} | Available: {
                                Math.max(
                                  0,
                                  Number(item.quantity_on_hand || 0) -
                                  Number(item.quantity_reserved || 0)
                                )
                              }
                            </option>
                          ))}
                      </select>
                    </div>

                    {quantityAdjustmentProduct && (() => {
                      const item = inventory.find(
                        (row) => row.products?.id === quantityAdjustmentProduct
                      )

                      if (!item) return null

                      return (
                        <div className="dashboard-note full-field">
                          <p>
                            Stock on hand: {item.quantity_on_hand}.
                            Reserved: {item.quantity_reserved}.
                            Available: {
                              Math.max(
                                0,
                                Number(item.quantity_on_hand || 0) -
                                Number(item.quantity_reserved || 0)
                              )
                            }.
                          </p>
                        </div>
                      )
                    })()}

                    <div className="form-field">
                      <label htmlFor="adjustment-quantity">
                        Pieces to {quantityAdjustmentDirection === 'add' ? 'Add' : 'Reduce'} *
                      </label>

                      <input
                        id="adjustment-quantity"
                        type="number"
                        min="1"
                        step="1"
                        value={quantityAdjustmentAmount}
                        onChange={(e) => setQuantityAdjustmentAmount(e.target.value)}
                        placeholder="e.g. 2"
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="adjustment-reason-type">
                        Reason *
                      </label>

                      <select
                        id="adjustment-reason-type"
                        value={quantityAdjustmentReason}
                        onChange={(e) => setQuantityAdjustmentReason(e.target.value)}
                      >
                        {quantityAdjustmentDirection === 'add' ? (
                          <>
                            <option value="stock_count">Stock count correction</option>
                            <option value="returned_stock">Returned stock</option>
                            <option value="opening_balance">Opening balance correction</option>
                            <option value="other">Other</option>
                          </>
                        ) : (
                          <>
                            <option value="damaged">Damaged stock</option>
                            <option value="missing">Missing stock</option>
                            <option value="internal_use">Internal use</option>
                            <option value="supplier_return">Supplier return</option>
                            <option value="other">Other</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div className="form-field full-field">
                      <label htmlFor="adjustment-details">
                        Explanation *
                      </label>

                      <textarea
                        id="adjustment-details"
                        rows="3"
                        value={quantityAdjustmentDetails}
                        onChange={(e) => setQuantityAdjustmentDetails(e.target.value)}
                        placeholder={quantityAdjustmentDirection === 'add'
                          ? 'Explain why pieces are being added...'
                          : 'Explain why pieces are being reduced...'}
                        required
                      />
                    </div>

                    <div className="form-field full-field">
                      <label htmlFor="adjustment-reference">
                        Reference Number
                      </label>

                      <input
                        id="adjustment-reference"
                        type="text"
                        value={quantityAdjustmentReference}
                        onChange={(e) => setQuantityAdjustmentReference(e.target.value)}
                        placeholder="Optional reference or document number"
                      />
                    </div>

                    {quantityAdjustmentError && (
                      <div className="inventory-error full-field" role="alert">
                        {quantityAdjustmentError}
                      </div>
                    )}

                    {quantityAdjustmentMessage && (
                      <div className="receive-success full-field" role="status">
                        {quantityAdjustmentMessage}
                      </div>
                    )}

                    <div className="receive-actions full-field">
                      <button
                        className="primary-action"
                        type="submit"
                        disabled={
                          quantityAdjustmentSaving ||
                          !quantityAdjustmentProduct ||
                          !quantityAdjustmentAmount ||
                          !quantityAdjustmentDetails.trim()
                        }
                      >
                        {quantityAdjustmentSaving
                          ? 'Saving adjustment...'
                          : quantityAdjustmentDirection === 'add'
                            ? 'Add pieces to stock'
                            : 'Reduce pieces from stock'}
                      </button>

                      <button
                        className="refresh-button"
                        type="button"
                        onClick={() => {
                          setQuantityAdjustmentProduct('')
                          setQuantityAdjustmentAmount('')
                          setQuantityAdjustmentDirection('reduce')
                          setQuantityAdjustmentReason('damaged')
                          setQuantityAdjustmentDetails('')
                          setQuantityAdjustmentReference('')
                          setQuantityAdjustmentError('')
                          setQuantityAdjustmentMessage('')
                        }}
                      >
                        Clear Form
                      </button>
                    </div>
                  </form>
                )}

                <div className="receive-guidance" style={{ marginTop: '24px' }}>
                  <strong>Serialized device adjustments</strong>
                  <span>
                    Select an individual laptop or serialized device, then change its stock status. Every change requires a reason.
                  </span>
                </div>

                {stockLoading && (
                  <div className="inventory-state">Loading serialized devices...</div>
                )}

                {stockError && (
                  <div className="inventory-error" role="alert">
                    <strong>Could not load serialized devices</strong>
                    <p>{stockError}</p>
                  </div>
                )}

                {!stockLoading && !stockError && stockUnits.length === 0 && (
                  <div className="inventory-state empty-state">
                    <h3>No serialized devices found</h3>
                    <p>Receive serialized stock before making an adjustment.</p>
                  </div>
                )}

                {!stockLoading && !stockError && stockUnits.length > 0 && (
                  <div className="inventory-table-wrap" style={{ marginTop: '16px' }}>
                    <table className="inventory-table">
                      <thead>
                        <tr>
                          <th>Device</th>
                          <th>Serial Number</th>
                          <th>Condition</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stockUnits.map((unit) => (
                          <tr key={unit.id}>
                            <td>{unit.products?.title || 'Serialized device'}</td>
                            <td>{unit.serial_number || 'No serial recorded'}</td>
                            <td>{unit.condition || 'Not specified'}</td>
                            <td>{String(unit.status || '').replaceAll('_', ' ')}</td>
                            <td>
                              <button
                                className="refresh-button"
                                type="button"
                                onClick={() => openStockAdjustment(unit)}
                              >
                                Adjust
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {selectedStockUnit && (
                  <div className="modal-backdrop" role="presentation">
                    <section className="modal-card stock-adjust-modal" role="dialog" aria-modal="true">
                      <div className="modal-header">
                        <div>
                          <h2>Adjust serialized device</h2>
                          <p>
                            {selectedStockUnit.products?.title || 'Laptop'} · Serial {selectedStockUnit.serial_number}
                          </p>
                        </div>
                        <button
                          className="modal-close"
                          type="button"
                          onClick={() => setSelectedStockUnit(null)}
                          aria-label="Close"
                        >
                          ×
                        </button>
                      </div>

                      <form className="stock-adjust-form" onSubmit={handleStockAdjustment}>
                        <div className="form-field">
                          <label htmlFor="adjustment-status">New status</label>
                          <select
                            id="adjustment-status"
                            value={adjustmentStatus}
                            onChange={(e) => setAdjustmentStatus(e.target.value)}
                            required
                          >
                            {(selectedStockUnit.status === 'in_stock'
                              ? ['quarantined', 'under_repair', 'written_off']
                              : ['in_stock', 'quarantined', 'under_repair', 'written_off']
                                  .filter((status) => status !== selectedStockUnit.status)
                            ).map((status) => (
                              <option key={status} value={status}>
                                {status.replaceAll('_', ' ')}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="form-field">
                          <label htmlFor="serialized-adjustment-reason">
                            Reason for adjustment
                          </label>
                          <textarea
                            id="serialized-adjustment-reason"
                            rows="4"
                            value={adjustmentReason}
                            onChange={(e) => setAdjustmentReason(e.target.value)}
                            placeholder="Explain why this status is changing..."
                            required
                          />
                          <small>At least 3 characters. Your reason is saved in the audit log.</small>
                        </div>

                        {adjustmentError && (
                          <div className="inventory-error" role="alert">
                            {adjustmentError}
                          </div>
                        )}

                        {adjustmentMessage && (
                          <div className="receive-success" role="status">
                            {adjustmentMessage}
                          </div>
                        )}

                        <div className="receive-actions">
                          <button
                            className="primary-action"
                            type="submit"
                            disabled={
                              adjustmentSaving ||
                              !adjustmentStatus ||
                              adjustmentReason.trim().length < 3
                            }
                          >
                            {adjustmentSaving ? 'Saving adjustment...' : 'Confirm adjustment'}
                          </button>

                          <button
                            className="refresh-button"
                            type="button"
                            disabled={adjustmentSaving}
                            onClick={() => setSelectedStockUnit(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </section>
                  </div>
                )}
              </section>
            )}

            {activeTab === 'Point of sale' && (
              <div className="pos-checkout-layout">
                <section className="panel-card pos-products-panel">
                  <div className="panel-heading inventory-heading">
                    <div>
                      <h2>Select products</h2>
                      <p>Choose a product to add to the current sale.</p>
                    </div>
                    <span className="record-count">
                      {posProducts.length} products
                    </span>
                  </div>

                  <div className="inventory-search">
                    <span>⌕</span>
                    <input
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      placeholder="Search product, model or SKU..."
                      aria-label="Search products for checkout"
                    />
                  </div>

                  {posLoading && (
                    <div className="inventory-state">Loading available stock...</div>
                  )}

                  {posError && (
                    <div className="inventory-error" role="alert">{posError}</div>
                  )}

                  {!posLoading && (
                    <>
                      <div className="form-field">
                        <label htmlFor="pos-add-quantity">Quantity to add</label>
                        <input
                          id="pos-add-quantity"
                          type="number"
                          min="1"
                          step="1"
                          value={posAddQuantity}
                          onChange={(e) => setPosAddQuantity(e.target.value)}
                        />
                      </div>
                    <div className="pos-product-list">
                          {posProducts
                            .filter((entry) => {
                              const product = entry.products
                              const query = posSearch.trim().toLowerCase()
                              if (!product || !query) return Boolean(product)

                              return [
                                product.title,
                                product.brand,
                                product.model,
                                product.sku,
                              ].some((value) =>
                                String(value || '').toLowerCase().includes(query)
                              )
                            })
                            .map((entry) => {
                              const product = entry.products
                              const available = Math.max(
                                0,
                                Number(entry.quantity_on_hand || 0) -
                                Number(entry.quantity_reserved || 0)
                              )

                              return (
                                <article className="pos-product-row" key={entry.id}>
                                  <div>
                                    <strong>{product.title}</strong>
                                    <span>
                                      {product.sku} · {product.is_serialized ? 'Serialized' : 'Quantity tracked'}
                                    </span>
                                    <small>
                                      {available} available · {formatUGX(product.selling_price_ugx)}
                                    </small>
                                  </div>
                                  <button
                                    type="button"
                                    className="primary-action"
                                    disabled={available < 1}
                                    onClick={() => addToCart(entry, posAddQuantity)}
                                  >
                                    Add
                                  </button>
                                </article>
                              )
                            })}
                          {posProducts.length === 0 && (
                            <div className="inventory-state">
                              No products with inventory are available for sale.
                            </div>
                          )}
                          {posProducts.length > 0 &&
                            posProducts.filter((entry) => {
                              const product = entry.products
                              const query = posSearch.trim().toLowerCase()
                              return product && (!query || [
                                product.title,
                                product.brand,
                                product.model,
                                product.sku,
                              ].some((value) =>
                                String(value || '').toLowerCase().includes(query)
                              ))
                            }).length === 0 && (
                              <div className="inventory-state">
                                No products match “{posSearch}”.
                              </div>
                            )}
                    </div>
                    </>
                  )}
                </section>

                <section className="panel-card pos-cart-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Current sale</h2>
                      <p>{cart.length} cart line(s)</p>
                    </div>
                    <button
                      type="button"
                      className="refresh-button"
                      onClick={() => {
                        setCart([])
                        setCheckoutError('')
                        setCheckoutMessage('')
                      }}
                    >
                      Clear cart
                    </button>
                  </div>

                  {cart.length === 0 ? (
                    <div className="inventory-state empty-state">
                      <h3>Your cart is empty</h3>
                      <p>Add products from the list to begin checkout.</p>
                    </div>
                  ) : (
                    <div className="pos-cart-items">
                      {cart.map((row) => (
                        <article className="pos-cart-item" key={row.key}>
                            <div className="pos-cart-item-heading">
                              <div>
                                <strong>{row.title}</strong>
                                <small>{row.sku}</small>
                              </div>
                              <button
                                type="button"
                                className="remove-cart-item"
                                onClick={() => removeCartItem(row.key)}
                                aria-label={`Remove ${row.title} from cart`}
                              >
                                Remove
                              </button>
                            </div>

                            {row.serialized ? (
                              <small>Serial assigned: {row.serialNumber}</small>
                            ) : (
                              <div className="form-field">
                                <label htmlFor={`quantity-${row.key}`}>Quantity</label>
                                <input
                                  id={`quantity-${row.key}`}
                                  type="number"
                                  min="1"
                                  max={row.available}
                                  value={row.quantity}
                                  onChange={(e) =>
                                    updateCartItem(row.key, 'quantity', e.target.value)
                                  }
                                />
                                <small>{row.available} available</small>
                              </div>
                            )}

                            <div className="pos-cart-line-total">
                              <span>{formatUGX(row.price)} each</span>
                              <strong>{formatUGX(row.price * row.quantity)}</strong>
                            </div>
                        </article>
                      ))}
                    </div>
                  )}

                  <form className="pos-payment-form" onSubmit={handleCheckout}>
                    <div className="form-field">
                      <label htmlFor="checkout-customer">Customer</label>
                      <select
                        id="checkout-customer"
                        value={selectedCustomerId}
                        onChange={(event) => {
                          const customer = customers.find((row) => row.id === event.target.value)
                          setSelectedCustomerId(event.target.value)
                          setCustomerName(customer?.full_name || '')
                          setCustomerPhone(customer?.phone || '')
                        }}
                      >
                        <option value="">Walk-in customer</option>
                        {customers.map((customer) => (
                          <option key={customer.id} value={customer.id}>
                            {customer.full_name}{customer.phone ? ` · ${customer.phone}` : ''}
                          </option>
                        ))}
                      </select>
                      <small>Select a saved customer, or add one from Customers.</small>
                    </div>

                    <div className="pos-summary-row">
                      <span>Subtotal</span>
                      <strong>{formatUGX(cartSubtotal)}</strong>
                    </div>

                    <div className="form-field">
                      <label htmlFor="sale-discount">Discount (UGX)</label>
                      <input
                        id="sale-discount"
                        type="number"
                        min="0"
                        max={cartSubtotal}
                        step="1"
                        value={saleDiscount}
                        onChange={(e) => setSaleDiscount(e.target.value)}
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="sale-tax">Tax rate (%)</label>
                      <input
                        id="sale-tax"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={taxRate}
                        onChange={(e) => setTaxRate(e.target.value)}
                      />
                    </div>

                    <div className="pos-summary-row">
                      <span>Tax</span>
                      <strong>{formatUGX(cartTax)}</strong>
                    </div>

                    <div className="pos-summary-total">
                      <span>Total due</span>
                      <strong>{formatUGX(cartTotal)}</strong>
                    </div>

                    <div className="form-field">
                      <label htmlFor="payment-method">Payment method</label>
                      <select
                        id="payment-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      >
                        <option value="cash">Cash</option>
                        <option value="mobile_money">Mobile Money</option>
                        <option value="bank_transfer">Bank transfer</option>
                      </select>
                    </div>

                    <div className="form-field">
                      <label htmlFor="payment-amount">Amount received (UGX)</label>
                      <input
                        id="payment-amount"
                        type="number"
                        min="1"
                        step="1"
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        placeholder="Enter amount"
                        required
                      />
                    </div>

                    <div className="form-field">
                      <label htmlFor="sale-notes">Sale notes</label>
                      <textarea
                        id="sale-notes"
                        rows="2"
                        value={saleNotes}
                        onChange={(e) => setSaleNotes(e.target.value)}
                        placeholder="Optional notes"
                      />
                    </div>

                    {paymentMethod !== 'cash' && (
                      <div className="receive-guidance">
                        Mobile Money and bank transfer payments stay pending until you verify receipt.
                      </div>
                    )}

                    {checkoutError && (
                      <div className="inventory-error" role="alert">{checkoutError}</div>
                    )}

                    {checkoutMessage && (
                      <div className="receive-success" role="status">{checkoutMessage}</div>
                    )}

                    <button
                      className="primary-action pos-checkout-button"
                      type="submit"
                      disabled={checkoutLoading || cart.length === 0}
                    >
                      {checkoutLoading ? 'Processing sale...' : 'Complete checkout'}
                    </button>
                  </form>
                </section>
              </div>
            )}

            {activeTab === 'Customers' && (
              <section className="customers-page">
                <div className="panel-card">
                  <div className="panel-heading customer-toolbar">
                    <div>
                      <h2>Customer directory</h2>
                      <p>Save customer contact details and follow their purchases.</p>
                    </div>
                    <button type="button" className="primary-action" onClick={startNewCustomer}>+ Add customer</button>
                  </div>

                  <div className="customer-summary-grid">
                    <div><span>Total customers</span><strong>{customers.length}</strong></div>
                    <div><span>Customers with purchases</span><strong>{customers.filter((customer) => customer.purchase_count > 0).length}</strong></div>
                    <div><span>Recorded customer revenue</span><strong>{formatUGX(customers.reduce((sum, customer) => sum + Number(customer.total_spent || 0), 0))}</strong></div>
                  </div>

                  {customerFormOpen && (
                    <form className="customer-form" onSubmit={saveCustomer}>
                      <div className="panel-heading">
                        <div><h2>{editingCustomerId ? 'Edit customer' : 'Register customer'}</h2><p>Customer name is required. Other fields are optional.</p></div>
                        <button type="button" className="refresh-button" onClick={() => setCustomerFormOpen(false)}>Close</button>
                      </div>
                      <div className="customer-form-grid">
                        <div className="form-field"><label htmlFor="customer-full-name">Full name</label><input id="customer-full-name" value={customerForm.full_name} onChange={(e) => setCustomerForm((current) => ({ ...current, full_name: e.target.value }))} required /></div>
                        <div className="form-field"><label htmlFor="customer-phone-entry">Phone</label><input id="customer-phone-entry" type="tel" value={customerForm.phone} onChange={(e) => setCustomerForm((current) => ({ ...current, phone: e.target.value }))} placeholder="07XXXXXXXX" /></div>
                        <div className="form-field"><label htmlFor="customer-email-entry">Email</label><input id="customer-email-entry" type="email" value={customerForm.email} onChange={(e) => setCustomerForm((current) => ({ ...current, email: e.target.value }))} /></div>
                        <div className="form-field"><label htmlFor="customer-address-entry">Address</label><input id="customer-address-entry" value={customerForm.address} onChange={(e) => setCustomerForm((current) => ({ ...current, address: e.target.value }))} /></div>
                        <div className="form-field full-field"><label htmlFor="customer-notes-entry">Notes</label><textarea id="customer-notes-entry" rows="2" value={customerForm.notes} onChange={(e) => setCustomerForm((current) => ({ ...current, notes: e.target.value }))} /></div>
                      </div>
                      {customerFormError && <div className="inventory-error" role="alert">{customerFormError}</div>}
                      <div className="receive-actions"><button className="primary-action" type="submit" disabled={customerSaving}>{customerSaving ? 'Saving...' : 'Save customer'}</button><button className="refresh-button" type="button" onClick={() => setCustomerFormOpen(false)}>Cancel</button></div>
                    </form>
                  )}

                  <div className="inventory-search customer-search"><span>⌕</span><input value={customerSearch} onChange={(event) => setCustomerSearch(event.target.value)} placeholder="Search name, phone or email..." aria-label="Search customers" /></div>
                  {customersLoading && <div className="inventory-state">Loading customers...</div>}
                  {customersError && <div className="inventory-error" role="alert">{customersError}</div>}
                  {!customersLoading && !customersError && (
                    <div className="table-scroll">
                      <table className="inventory-table">
                        <thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Purchases</th><th>Total spent</th><th>Actions</th></tr></thead>
                        <tbody>
                          {customers.filter((customer) => {
                            const query = customerSearch.trim().toLowerCase()
                            return !query || [customer.full_name, customer.phone, customer.email].some((value) => String(value || '').toLowerCase().includes(query))
                          }).map((customer) => (
                            <tr key={customer.id}>
                              <td><strong>{customer.full_name}</strong></td><td>{customer.phone || '—'}</td><td>{customer.email || '—'}</td><td>{customer.purchase_count || 0}</td><td className="price-cell">{formatUGX(customer.total_spent || 0)}</td>
                              <td><div className="customer-row-actions"><button type="button" className="sale-number-link" onClick={() => openCustomerDetails(customer)}>History</button><button type="button" className="sale-number-link" onClick={() => startEditCustomer(customer)}>Edit</button></div></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {customers.length === 0 && <div className="inventory-state">No customers registered yet. Select Add customer to register the first customer.</div>}
                      {customers.length > 0 && !customers.some((customer) => {
                        const query = customerSearch.trim().toLowerCase()
                        return !query || [customer.full_name, customer.phone, customer.email].some((value) => String(value || '').toLowerCase().includes(query))
                      }) && <div className="inventory-state">No customers match your search.</div>}
                    </div>
                  )}
                </div>

                {selectedCustomer && (
                  <section className="panel-card customer-history-panel">
                    <div className="panel-heading">
                      <div><h2>{selectedCustomer.full_name}</h2><p>{selectedCustomer.phone || 'No phone'} · {selectedCustomer.email || 'No email'}</p></div>
                      <button type="button" className="refresh-button" onClick={() => setSelectedCustomer(null)}>Close history</button>
                    </div>
                    <div className="customer-summary-grid customer-history-summary">
                      <div><span>Completed purchases</span><strong>{customerSales.filter((sale) => sale.status === 'completed').length}</strong></div>
                      <div><span>Total spent</span><strong>{formatUGX(customerSales.filter((sale) => sale.status === 'completed').reduce((sum, sale) => sum + Number(sale.total_ugx || 0), 0))}</strong></div>
                    </div>
                    {customerSalesLoading ? <div className="inventory-state">Loading purchase history...</div> : (
                      <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Sale number</th><th>Date</th><th>Status</th><th>Total</th><th>Paid</th></tr></thead><tbody>
                        {customerSales.map((sale) => <tr key={sale.id}><td>{sale.sale_number}</td><td>{new Date(sale.created_at).toLocaleString()}</td><td>{String(sale.status || '').replaceAll('_', ' ')}</td><td>{formatUGX(sale.total_ugx)}</td><td>{formatUGX(sale.amount_paid_ugx)}</td></tr>)}
                      </tbody></table>{customerSales.length === 0 && <div className="inventory-state">No purchases are linked to this customer.</div>}</div>
                    )}
                  </section>
                )}
              </section>
            )}

            {activeTab === 'Employee Management' && (
              <section className="panel-card inventory-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Shop employees</h2>
                    <p>Review staff accounts and their current access to Stagyon.</p>
                  </div>
                  <div className="employee-actions">
                    <button
                      type="button"
                      className="report-export-button"
                      onClick={() => { setShowInviteForm((value) => !value); setInviteError(''); setInviteMessage('') }}
                    >
                      + Add member
                    </button>
                    <button
                    type="button"
                    className="refresh-button"
                    onClick={() => setEmployeeRefresh((value) => value + 1)}
                    disabled={employeeLoading}
                  >
                    {employeeLoading ? 'Loading...' : 'Refresh employees'}
                    </button>
                  </div>
                </div>

                {inviteMessage && <div className="inventory-success" role="status">{inviteMessage}</div>}
                {employeeActionMessage && <div className="inventory-success" role="status">{employeeActionMessage}</div>}
                {employeeActionError && <div className="inventory-error" role="alert">{employeeActionError}</div>}
                {showInviteForm && (
                  <form className="employee-invite-form" onSubmit={handleInviteEmployee}>
                    <div className="employee-invite-heading">
                      <div><h3>Invite a new member</h3><p>They will receive an email link to set their password.</p></div>
                      <button type="button" className="refresh-button" onClick={() => setShowInviteForm(false)}>Close</button>
                    </div>
                    <div className="employee-invite-grid">
                      <label>Full name<input value={inviteName} onChange={(event) => setInviteName(event.target.value)} required maxLength={120} placeholder="Employee full name" /></label>
                      <label>Email address<input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required maxLength={320} placeholder="employee@example.com" /></label>
                      <label>Phone number<input type="tel" value={invitePhone} onChange={(event) => setInvitePhone(event.target.value)} maxLength={30} placeholder="e.g. 07..." /></label>
                      <label>Role<select value={inviteRole} onChange={(event) => setInviteRole(event.target.value)}>
                        {(staff.role === 'owner' ? ['manager', 'accountant', 'technician'] : ['accountant', 'technician']).map((role) => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}
                      </select></label>
                    </div>
                    {inviteError && <div className="inventory-error" role="alert">{inviteError}</div>}
                    <div className="employee-invite-footer">
                      <button type="button" className="refresh-button" onClick={() => setShowInviteForm(false)}>Cancel</button>
                      <button type="submit" className="report-export-button" disabled={inviteLoading}>{inviteLoading ? 'Sending invitation...' : 'Send email invitation'}</button>
                    </div>
                  </form>
                )}

                <div className="customer-summary-grid">
                  <div>
                    <span>Total employees</span>
                    <strong>{employeeRows.length}</strong>
                  </div>
                  <div>
                    <span>Active accounts</span>
                    <strong>{employeeRows.filter((row) => row.is_active).length}</strong>
                  </div>
                  <div>
                    <span>Inactive accounts</span>
                    <strong>{employeeRows.filter((row) => !row.is_active).length}</strong>
                  </div>
                </div>

                <div className="inventory-search customer-search">
                  <span>⌕</span>
                  <input
                    value={employeeSearch}
                    onChange={(event) => setEmployeeSearch(event.target.value)}
                    placeholder="Search employee name, phone or role..."
                    aria-label="Search employees"
                  />
                </div>

                {employeeLoading && (
                  <div className="inventory-state">Loading employee records...</div>
                )}

                {employeeError && (
                  <div className="inventory-error" role="alert">
                    <strong>Could not load employees</strong>
                    <p>{employeeError}</p>
                  </div>
                )}

                {!employeeLoading && !employeeError && (
                  <div className="table-scroll">
                    <table className="inventory-table">
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Phone</th>
                          <th>Role</th>
                          <th>Account status</th>
                          <th>Joined</th>
                          {staff.role === 'owner' && <th>Account controls</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {employeeRows
                          .filter((row) => {
                            const query = employeeSearch.trim().toLowerCase()
                            return !query || [
                              row.full_name,
                              row.phone,
                              row.role,
                            ].some((value) =>
                              String(value || '').toLowerCase().includes(query)
                            )
                          })
                          .map((row) => (
                            <tr key={row.user_id}>
                              <td><strong>{row.full_name || 'Name not provided'}</strong></td>
                              <td>{row.phone || 'Not provided'}</td>
                              <td>
                                <span className="stock-badge in-stock">
                                  {String(row.role || '').replaceAll('_', ' ')}
                                </span>
                              </td>
                              <td>
                                <span className={`stock-badge ${row.is_active ? 'in-stock' : 'low-stock'}`}>
                                  {row.is_active ? 'Active' : 'Inactive'}
                                </span>
                              </td>
                              <td>{row.joined_at ? new Date(row.joined_at).toLocaleDateString() : '—'}</td>
                              {staff.role === 'owner' && (
                                <td>
                                  <div className="employee-actions">
                                    {row.is_active ? (
                                      <button
                                        type="button"
                                        className="refresh-button"
                                        disabled={!!employeeActionLoading || row.user_id === staff.userId || row.role === 'owner'}
                                        onClick={() => handleEmployeeAccountAction(row, 'freeze')}
                                      >
                                        {employeeActionLoading === `${row.user_id}:freeze` ? 'Freezing...' : 'Freeze'}
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="refresh-button"
                                        disabled={!!employeeActionLoading || row.user_id === staff.userId || row.role === 'owner'}
                                        onClick={() => handleEmployeeAccountAction(row, 'restore')}
                                      >
                                        {employeeActionLoading === `${row.user_id}:restore` ? 'Restoring...' : 'Restore'}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="refresh-button"
                                      disabled={!!employeeActionLoading || row.user_id === staff.userId || row.role === 'owner'}
                                      onClick={() => handleEmployeeAccountAction(row, 'delete')}
                                    >
                                      {employeeActionLoading === `${row.user_id}:delete` ? 'Deleting...' : 'Delete'}
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                      </tbody>
                    </table>

                    {employeeRows.length === 0 && (
                      <div className="inventory-state">
                        No employee accounts were found for this shop.
                      </div>
                    )}

                    {employeeRows.length > 0 && !employeeRows.some((row) => {
                      const query = employeeSearch.trim().toLowerCase()
                      return !query || [
                        row.full_name,
                        row.phone,
                        row.role,
                      ].some((value) => String(value || '').toLowerCase().includes(query))
                    }) && (
                      <div className="inventory-state">No employees match your search.</div>
                    )}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'Returns' && (
              <section className="panel-card">
                <div className="panel-heading"><div><h2>Process laptop return</h2><p>Search the exact serial number. The same laptop record stays in the database.</p></div></div>
                {returnError && <p className="login-error">{returnError}</p>}
                {returnMessage && <p className="reset-success">{returnMessage}</p>}
                {canProcessReturns && <>
                  <form className="stock-adjust-form" onSubmit={handleFindReturnLaptop}>
                    <div className="form-field"><label>Serial number</label><input value={returnSerialSearch} onChange={(e) => setReturnSerialSearch(e.target.value)} placeholder="Enter exact serial number" /></div>
                    <button className="primary-action" type="submit">Find laptop</button>
                  </form>
                  {returnUnit && returnSale && (
                    <form className="stock-adjust-form" onSubmit={handleProcessReturn}>
                    <div className="panel-card"><strong>{returnUnit.products?.title || 'Laptop'}</strong><p>Serial: {returnUnit.serial_number} · Sale: {returnSale.sale_number || returnSale.id}</p></div>
                    <div className="form-field"><label>Return outcome</label><select value={returnOutcome} onChange={(e) => setReturnOutcome(e.target.value)}><option value="return_to_stock">Return to stock</option><option value="under_repair">Send for repair</option><option value="damaged">Mark as damaged</option></select></div>
                    <div className="form-field"><label>Refund method</label><select value={returnRefundMethod} onChange={(e) => setReturnRefundMethod(e.target.value)}><option value="cash">Cash</option><option value="mobile_money">Mobile Money</option><option value="bank">Bank</option></select></div>
                    <div className="form-field"><label>Refund amount (maximum UGX {returnMaxRefund.toLocaleString()})</label><input type="number" min="0" max={returnMaxRefund} value={returnRefundAmount} onChange={(e) => setReturnRefundAmount(e.target.value)} /></div>
                    <div className="form-field"><label>Reason</label><textarea rows="3" value={returnReason} onChange={(e) => setReturnReason(e.target.value)} required /></div>
                    <div className="form-field"><label>Notes</label><textarea rows="3" value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} /></div>
                    <button className="primary-action" disabled={returnLoading}>{returnLoading ? 'Processing...' : 'Process return'}</button>
                    </form>
                  )}
                </>}
                <section className="stock-history-panel">
                  <div className="panel-heading"><div><h2>Return records</h2><p>{isAccountant ? 'View completed returns and refund records.' : 'Recent returns processed by the shop.'}</p></div></div>
                  <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Return</th><th>Laptop</th><th>Serial</th><th>Outcome</th><th>Refund</th><th>Date</th></tr></thead><tbody>{returnRows.map((item) => { const ri = item.return_items?.[0]; return <tr key={item.id}><td>{item.return_number}</td><td>{ri?.inventory_units?.products?.title || 'Laptop'}</td><td>{ri?.inventory_units?.serial_number || '—'}</td><td>{ri?.outcome || '—'}</td><td>{Number(item.refund_amount_ugx || 0).toLocaleString()} {item.refund_method ? `(${String(item.refund_method).replaceAll('_', ' ')})` : ''}</td><td>{item.processed_at ? new Date(item.processed_at).toLocaleString() : '—'}</td></tr> })}</tbody></table></div>
                </section>
              </section>
            )}

            {activeTab === 'Repairs' && (
              <>
                {canManageRepairs && <section className="panel-card">
                  <div className="panel-heading"><div><h2>Open repair</h2><p>Every repair stays linked to the exact laptop serial number.</p></div></div>
                  {repairError && <p className="login-error">{repairError}</p>}
                  {repairMessage && <p className="reset-success">{repairMessage}</p>}
                  <form className="stock-adjust-form" onSubmit={handleFindRepairLaptop}>
                    <div className="form-field"><label>Serial number</label><input value={repairSerialSearch} onChange={(e) => setRepairSerialSearch(e.target.value)} placeholder="Enter exact serial number" /></div>
                    <button className="primary-action" type="submit">Find laptop</button>
                  </form>
                  {repairUnit && (
                    <form className="stock-adjust-form" onSubmit={handleOpenRepair}>
                      <div className="panel-card"><strong>{repairUnit.products?.title || 'Laptop'}</strong><p>Serial: {repairUnit.serial_number} · Current status: {String(repairUnit.status).replaceAll('_', ' ')}</p></div>
                      {isOwnerOrManager && <div className="form-field"><label>Assign Technician</label><select value={repairTechnicianId} onChange={(e) => setRepairTechnicianId(e.target.value)}><option value="">Leave unassigned</option>{repairTechnicians.map((technician) => <option key={technician.user_id} value={technician.user_id}>{technician.full_name || technician.email || 'Technician'}</option>)}</select></div>}
                      <div className="form-field"><label>Issue description</label><textarea rows="4" value={repairIssue} onChange={(e) => setRepairIssue(e.target.value)} required /></div>
                      <div className="form-field"><label>Notes</label><textarea rows="3" value={repairNotes} onChange={(e) => setRepairNotes(e.target.value)} /></div>
                      <button className="primary-action" disabled={repairLoading}>{repairLoading ? 'Opening...' : 'Open repair'}</button>
                    </form>
                  )}
                </section>}
                <section className="panel-card stock-history-panel">
                  <div className="panel-heading"><div><h2>Repair cases</h2><p>{canManageRepairs ? 'Select a case to update progress or complete the repair.' : 'View repair records and repair costs.'}</p></div><button className="refresh-button" onClick={loadRepairs}>Refresh</button></div>
                  <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Repair</th><th>Laptop</th><th>Serial</th><th>Technician</th><th>Status</th><th>Opened</th><th>Action</th></tr></thead><tbody>{repairRows.map((repair) => <tr key={repair.id}><td>{repair.repair_number}</td><td>{repair.inventory_units?.products?.title || 'Laptop'}</td><td>{repair.inventory_units?.serial_number || '—'}</td><td>{repairTechnicians.find((technician) => technician.user_id === repair.technician_user_id)?.full_name || (repair.technician_user_id ? 'Assigned Technician' : 'Unassigned')}</td><td>{String(repair.status).replaceAll('_', ' ')}</td><td>{repair.opened_at ? new Date(repair.opened_at).toLocaleString() : '—'}</td><td>{canManageRepairs ? <button className="stock-adjust-button" onClick={() => { setSelectedRepair(repair); setRepairStatus(repair.status === 'open' ? 'diagnosing' : repair.status); setRepairDiagnosis(repair.diagnosis || ''); setRepairWork(repair.repair_work || ''); setRepairCost(String(repair.repair_cost_ugx || 0)); setRepairTechnicianId(repair.technician_user_id || ''); }}>Manage</button> : 'View only'}</td></tr>)}</tbody></table></div>
                  {canManageRepairs && selectedRepair && (
                    <div className="stock-adjust-modal" style={{ marginTop: 20 }}>
                      <div className="panel-heading"><div><h2>{selectedRepair.repair_number}</h2><p>{selectedRepair.inventory_units?.serial_number}</p></div><button className="modal-close" onClick={() => setSelectedRepair(null)}>×</button></div>
                      {isOwnerOrManager && <form className="stock-adjust-form" onSubmit={(event) => { event.preventDefault(); handleAssignRepairTechnician(); }}>
                        <div className="form-field"><label>Assigned Technician</label><select value={repairTechnicianId} onChange={(e) => setRepairTechnicianId(e.target.value)}><option value="">Select Technician</option>{repairTechnicians.map((technician) => <option key={technician.user_id} value={technician.user_id}>{technician.full_name || technician.email || 'Technician'}</option>)}</select></div>
                        <button className="stock-adjust-button" disabled={repairLoading || !repairTechnicianId}>Save assignment</button>
                      </form>}
                      <form className="stock-adjust-form" onSubmit={handleUpdateRepair}>
                        <div className="form-field"><label>Repair status</label><select value={repairStatus} onChange={(e) => setRepairStatus(e.target.value)}><option value="diagnosing">Diagnosing</option><option value="in_progress">In progress</option><option value="waiting_for_parts">Waiting for parts</option></select></div>
                        <div className="form-field"><label>Diagnosis</label><textarea rows="3" value={repairDiagnosis} onChange={(e) => setRepairDiagnosis(e.target.value)} /></div>
                        <div className="form-field"><label>Work completed so far</label><textarea rows="3" value={repairWork} onChange={(e) => setRepairWork(e.target.value)} /></div>
                        <button className="primary-action" disabled={repairLoading}>Update repair</button>
                      </form>
                      <form className="stock-adjust-form" onSubmit={handleCompleteRepair}>
                        <h3>Complete repair</h3>
                        <div className="form-field"><label>Repair cost</label><input type="number" min="0" value={repairCost} onChange={(e) => setRepairCost(e.target.value)} /></div>
                        <div className="form-field"><label>Final condition</label><input value={repairFinalCondition} onChange={(e) => setRepairFinalCondition(e.target.value)} /></div>
                        <div className="form-field"><label>Final laptop status</label><select value={repairFinalStatus} onChange={(e) => setRepairFinalStatus(e.target.value)}><option value="available">Available</option><option value="damaged">Damaged</option><option value="retired">Retired</option></select></div>
                        <div className="form-field"><label>Repair work completed</label><textarea rows="4" value={repairWork} onChange={(e) => setRepairWork(e.target.value)} required /></div>
                        <button className="primary-action" disabled={repairLoading}>{repairLoading ? 'Completing...' : 'Complete repair'}</button>
                      </form>
                      {isOwnerOrManager && <button type="button" className="refresh-button" onClick={handleCancelRepair} disabled={repairLoading}>Cancel repair</button>}
                    </div>
                  )}
                </section>
              </>
            )}

            {activeTab === 'Laptop History' && (
              <section className="panel-card">
                <div className="panel-heading"><div><h2>Laptop history</h2><p>Search a serial number to view its permanent paper trail.</p></div></div>
                {historyError && <p className="login-error">{historyError}</p>}
                <form className="stock-adjust-form" onSubmit={handleSearchLaptopHistory}><div className="form-field"><label>Serial number</label><input value={historySerialSearch} onChange={(e) => setHistorySerialSearch(e.target.value)} placeholder="Enter exact serial number" /></div><button className="primary-action" disabled={historyLoading}>{historyLoading ? 'Searching...' : 'Search history'}</button></form>
                {laptopHistory?.laptop && <>
                  <div className="stats-grid"><article className="stat-card"><span>Serial</span><strong className="stat-number">{laptopHistory.laptop.serial_number}</strong></article><article className="stat-card"><span>Current status</span><strong className="stat-number">{String(laptopHistory.laptop.status || '').replaceAll('_', ' ')}</strong></article><article className="stat-card"><span>Condition</span><strong className="stat-number">{laptopHistory.laptop.condition || '—'}</strong></article></div>
                  <section className="stock-history-panel"><h3>Returns</h3>{laptopHistory.returns?.length ? laptopHistory.returns.map((item) => <div className="panel-card" key={item.return_id}><strong>{item.return_number}</strong><p>{item.outcome} · {item.reason} · {item.processed_at ? new Date(item.processed_at).toLocaleString() : '—'}</p></div>) : <p>No returns recorded.</p>}</section>
                  <section className="stock-history-panel"><h3>Repairs</h3>{laptopHistory.repairs?.length ? laptopHistory.repairs.map((item) => <div className="panel-card" key={item.repair_id}><strong>{item.repair_number}</strong><p>{item.status} · {item.issue_description}</p><p>{item.repair_work || 'No completed work recorded yet.'}</p></div>) : <p>No repairs recorded.</p>}</section>
                  <section className="stock-history-panel"><h3>Stock movements</h3>{laptopHistory.stock_movements?.length ? laptopHistory.stock_movements.map((item) => <div className="panel-card" key={item.id}><strong>{String(item.movement_type).replaceAll('_', ' ')}</strong><p>{item.reference || 'No reference'} · {item.reason || 'No reason'} · {new Date(item.created_at).toLocaleString()}</p></div>) : <p>No stock movements recorded.</p>}</section>
                  <section className="stock-history-panel"><h3>Audit events</h3>{laptopHistory.audit_events?.length ? laptopHistory.audit_events.map((item, index) => <div className="panel-card" key={`${item.created_at}-${index}`}><strong>{String(item.action).replaceAll('_', ' ')}</strong><p>{new Date(item.created_at).toLocaleString()}</p></div>) : <p>No audit events recorded.</p>}</section>
                </>}
              </section>
            )}


            {activeTab === 'Documents' && (
              <section className="documents-page">
                <div className="documents-intro panel-card">
                  <div>
                    <span className="welcome-label">DOCUMENT CENTRE</span>
                    <h2>Business documents</h2>
                    <p>Generate professional documents from saved POS, payment, return and Workshop records.</p>
                  </div>
                  <span className="document-print-hint">Print or save as PDF</span>
                </div>

                <div className="document-type-grid no-print">
                  {(canManagePayments
                    ? [
                        ['Quotation', '▤', 'Prepare a priced offer for a customer'],
                        ['Invoice', '▧', 'Print a sales invoice with its balance'],
                        ['Receipt', '▣', 'Print confirmed payment details'],
                        ['Delivery Note', '⇧', 'List items issued to a customer'],
                        ['Credit Note', '↩', 'Document a processed customer return'],
                      ]
                    : []).concat(canManageRepairs
                      ? [
                          ['Job Card', '⌕', 'Record the device and reported fault'],
                          ['Service Report', '✓', 'Document diagnosis and repair work'],
                        ]
                      : []).map(([type, symbol, description]) => (
                        <button
                          type="button"
                          key={type}
                          className={`document-type-card ${documentType === type ? 'active' : ''}`}
                          onClick={() => {
                            resetDocumentPreview()
                            setDocumentType(type)
                            setDocumentSearch('')
                            setDocumentsError('')
                            setQuotationError('')
                            setQuotationMessage('')
                          }}
                        >
                          <span className="document-type-icon">{symbol}</span>
                          <strong>{type}</strong>
                          <small>{description}</small>
                        </button>
                      ))}
                </div>

                {documentsLoading && <div className="inventory-state no-print">Loading document records...</div>}
                {documentsError && <div className="inventory-error no-print" role="alert">{documentsError}</div>}

                <div className="documents-workspace">
                  <div className="documents-source-panel no-print">
                    {documentType === 'Quotation' && canManagePayments && (
                      <>
                        <div className="panel-heading"><div><h2>Create quotation</h2><p>Save the quotation and open a print-ready copy.</p></div><button type="button" className="refresh-button" onClick={startNewQuotation}>New quotation</button></div>
                        {quotationError && <div className="inventory-error" role="alert">{quotationError}</div>}
                        {quotationMessage && <div className="inventory-success" role="status">{quotationMessage}</div>}
                        <form className="document-form" onSubmit={handleCreateQuotation}>
                          <div className="form-field">
                            <label>Customer on file</label>
                            <select value={quotationCustomerId} onChange={(event) => selectQuotationCustomer(event.target.value)}>
                              <option value="">Enter customer details manually</option>
                              {documentCustomers.map((customer) => <option key={customer.id} value={customer.id}>{customer.full_name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}
                            </select>
                          </div>
                          <div className="document-form-grid">
                            <div className="form-field"><label>Customer name</label><input value={quotationForm.customer_name} onChange={(event) => setQuotationForm((current) => ({ ...current, customer_name: event.target.value }))} required /></div>
                            <div className="form-field"><label>Phone</label><input value={quotationForm.customer_phone} onChange={(event) => setQuotationForm((current) => ({ ...current, customer_phone: event.target.value }))} /></div>
                            <div className="form-field"><label>Email</label><input type="email" value={quotationForm.customer_email} onChange={(event) => setQuotationForm((current) => ({ ...current, customer_email: event.target.value }))} /></div>
                            <div className="form-field"><label>Address</label><input value={quotationForm.customer_address} onChange={(event) => setQuotationForm((current) => ({ ...current, customer_address: event.target.value }))} /></div>
                            <div className="form-field"><label>Valid until</label><input type="date" min={getLocalDateInputValue()} value={quotationForm.valid_until} onChange={(event) => setQuotationForm((current) => ({ ...current, valid_until: event.target.value }))} /></div>
                          </div>
                          <div className="document-lines-heading"><h3>Quotation items</h3><button type="button" className="refresh-button" onClick={() => setQuotationItems((current) => [...current, { product_id: '', description: '', quantity: '1', unit_price: '', discount: '0' }])}>+ Add line</button></div>
                          {quotationItems.map((item, index) => (
                            <div className="quotation-line-editor" key={index}>
                              <div className="form-field"><label>Catalogue item</label><select value={item.product_id} onChange={(event) => selectQuotationProduct(index, event.target.value)}><option value="">Custom description</option>{documentProducts.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}</select></div>
                              <div className="form-field"><label>Description</label><input value={item.description} onChange={(event) => updateQuotationItem(index, 'description', event.target.value)} required /></div>
                              <div className="document-line-numbers">
                                <div className="form-field"><label>Qty</label><input type="number" min="0.01" step="0.01" value={item.quantity} onChange={(event) => updateQuotationItem(index, 'quantity', event.target.value)} required /></div>
                                <div className="form-field"><label>Unit price</label><input type="number" min="0" step="1" value={item.unit_price} onChange={(event) => updateQuotationItem(index, 'unit_price', event.target.value)} required /></div>
                                <div className="form-field"><label>Discount</label><input type="number" min="0" step="1" value={item.discount} onChange={(event) => updateQuotationItem(index, 'discount', event.target.value)} /></div>
                              </div>
                              {quotationItems.length > 1 && <button type="button" className="document-remove-line" onClick={() => setQuotationItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove line</button>}
                            </div>
                          ))}
                          <div className="document-form-grid">
                            <div className="form-field"><label>Additional discount (UGX)</label><input type="number" min="0" value={quotationForm.discount} onChange={(event) => setQuotationForm((current) => ({ ...current, discount: event.target.value }))} /></div>
                            <div className="form-field"><label>Tax (UGX)</label><input type="number" min="0" value={quotationForm.tax_amount} onChange={(event) => setQuotationForm((current) => ({ ...current, tax_amount: event.target.value }))} /></div>
                          </div>
                          <div className="form-field"><label>Terms and conditions</label><textarea rows="3" value={quotationForm.terms_and_conditions} onChange={(event) => setQuotationForm((current) => ({ ...current, terms_and_conditions: event.target.value }))} /></div>
                          <div className="form-field"><label>Additional note for customer</label><textarea rows="2" value={quotationForm.notes} onChange={(event) => setQuotationForm((current) => ({ ...current, notes: event.target.value }))} /></div>
                          <button type="submit" className="primary-action" disabled={quotationSaving}>{quotationSaving ? 'Saving quotation...' : 'Save quotation'}</button>
                        </form>
                        <div className="document-record-list">
                          <div className="inventory-search"><span>⌕</span><input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search quotation number or customer..." aria-label="Search quotations" /></div>
                          <div className="document-lines-heading"><h3>Recent quotations</h3><span className="record-count">{documentQuotations.length} records</span></div>
                          {documentQuotations.filter((quote) => !documentSearch.trim() || [quote.quotation_number, quote.customer_name, quote.customer_phone].some((value) => String(value || '').toLowerCase().includes(documentSearch.trim().toLowerCase()))).slice(0, 30).map((quote) => (
                            <button type="button" key={quote.id} className={`document-record-row ${selectedDocumentQuotation?.id === quote.id ? 'selected' : ''}`} onClick={() => openDocumentQuotation(quote)}>
                              <span><strong>{quote.quotation_number}</strong><small>{quote.customer_name} · {quote.status}</small></span><b>{formatUGX(quote.total_amount)}</b>
                            </button>
                          ))}
                        </div>
                      </>
                    )}

                    {['Invoice', 'Receipt', 'Delivery Note'].includes(documentType) && canManagePayments && (
                      <>
                        <div className="panel-heading"><div><h2>{documentType}</h2><p>Select a saved sale to generate this document.</p></div><span className="record-count">{documentSales.length} sales</span></div>
                        <div className="inventory-search"><span>⌕</span><input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search sale number, customer or phone..." aria-label="Search sales for documents" /></div>
                        <div className="document-record-list">
                          {documentSales.filter((sale) => {
                            const validForType = documentType === 'Receipt'
                              ? Number(sale.amount_paid_ugx || 0) > 0
                              : documentType === 'Delivery Note'
                                ? sale.status === 'completed'
                                : !['draft', 'cancelled'].includes(String(sale.status || '').toLowerCase())
                            return validForType && [sale.sale_number, sale.customer_name, sale.customer_phone].some((value) => String(value || '').toLowerCase().includes(documentSearch.trim().toLowerCase()))
                          }).map((sale) => (
                            <button type="button" key={sale.id} className={`document-record-row ${selectedSale?.id === sale.id ? 'selected' : ''}`} onClick={() => openDocumentSale(sale, documentType)}>
                              <span><strong>{sale.sale_number}</strong><small>{sale.customer_name || sale.customer_phone || 'Walk-in customer'} · {new Date(sale.created_at).toLocaleDateString()}</small></span>
                              <b>{formatUGX(sale.total_ugx)}</b>
                            </button>
                          ))}
                          {!documentSales.length && <div className="inventory-state">No sales are available for document generation.</div>}
                        </div>
                      </>
                    )}

                    {documentType === 'Credit Note' && canManagePayments && (
                      <>
                        <div className="panel-heading"><div><h2>Credit note</h2><p>Select a processed return to print its refund record.</p></div></div>
                        <div className="inventory-search"><span>⌕</span><input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search return number or reason..." /></div>
                        <div className="document-record-list">
                          {documentReturns.filter((item) => item.processed_at && [item.return_number, item.reason].some((value) => String(value || '').toLowerCase().includes(documentSearch.trim().toLowerCase()))).map((item) => (
                            <button type="button" key={item.id} className={`document-record-row ${selectedDocumentReturn?.id === item.id ? 'selected' : ''}`} onClick={() => openDocumentReturn(item)}>
                              <span><strong>{item.return_number}</strong><small>{item.reason || 'Customer return'} · {item.status}</small></span><b>{formatUGX(item.refund_amount_ugx)}</b>
                            </button>
                          ))}
                          {!documentReturns.some((item) => item.processed_at) && <div className="inventory-state">No processed returns are available.</div>}
                        </div>
                      </>
                    )}

                    {['Job Card', 'Service Report'].includes(documentType) && canManageRepairs && (
                      <>
                        <div className="panel-heading"><div><h2>{documentType}</h2><p>Select a Workshop case to print its service paperwork.</p></div><span className="record-count">{documentRepairs.length} cases</span></div>
                        <div className="inventory-search"><span>⌕</span><input value={documentSearch} onChange={(event) => setDocumentSearch(event.target.value)} placeholder="Search repair number, serial or status..." /></div>
                        <div className="document-record-list">
                          {documentRepairs.filter((repair) => (documentType !== 'Service Report' || repair.status === 'completed') && [repair.repair_number, repair.inventory_units?.serial_number, repair.status].some((value) => String(value || '').toLowerCase().includes(documentSearch.trim().toLowerCase()))).map((repair) => (
                            <button type="button" key={repair.id} className={`document-record-row ${selectedDocumentRepair?.id === repair.id ? 'selected' : ''}`} onClick={() => openDocumentRepair(repair, documentType)}>
                              <span><strong>{repair.repair_number}</strong><small>{repair.inventory_units?.products?.title || 'Device'} · {repair.inventory_units?.serial_number || 'No serial'} · {String(repair.status).replaceAll('_', ' ')}</small></span><b>{repair.opened_at ? new Date(repair.opened_at).toLocaleDateString() : '—'}</b>
                            </button>
                          ))}
                          {!documentRepairs.filter((repair) => documentType !== 'Service Report' || repair.status === 'completed').length && <div className="inventory-state">No Workshop records are available for this document type.</div>}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="documents-preview-panel">
                    {selectedDocumentQuotation && documentType === 'Quotation' && (
                      <div className="document-preview-shell">
                        <div className="document-preview-actions no-print"><span>Quotation preview</span><button type="button" className="primary-action" onClick={printCurrentDocument}>Print quotation</button></div>
                        <article className="document-print-area">
                          <header className="document-print-header">
                            <div><div className="document-brand-mark">S</div><h1>{documentShop?.legal_name || documentShop?.name || staff.shopName || 'STAGYON'}</h1><p>{[documentShop?.address, documentShop?.city, documentShop?.country].filter(Boolean).join(', ')}</p><p>{[documentShop?.phone, documentShop?.email].filter(Boolean).join(' · ')}</p></div>
                            <div className="document-title-block"><span>SALES DOCUMENT</span><h2>QUOTATION</h2><strong>{selectedDocumentQuotation.quotation_number}</strong><small>{selectedDocumentQuotation.status || 'issued'}</small></div>
                          </header>
                          <div className="document-meta-grid"><div><span>Prepared for</span><strong>{selectedDocumentQuotation.customer_name}</strong><p>{selectedDocumentQuotation.customer_phone || ''}</p><p>{selectedDocumentQuotation.customer_email || ''}</p><p>{selectedDocumentQuotation.customer_address || ''}</p></div><div><span>Quotation date</span><strong>{selectedDocumentQuotation.quotation_date || '—'}</strong><span>Valid until</span><strong>{selectedDocumentQuotation.valid_until || 'Not specified'}</strong></div></div>
                          <table className="document-print-table"><thead><tr><th>Description</th><th>Qty</th><th>Unit price</th><th>Discount</th><th>Total</th></tr></thead><tbody>{(selectedDocumentQuotation.items || []).map((item, index) => <tr key={item.id || index}><td>{item.description}</td><td>{item.quantity}</td><td>{formatUGX(item.unit_price)}</td><td>{formatUGX(item.discount)}</td><td>{formatUGX(item.line_total ?? (Number(item.quantity) * Number(item.unit_price) - Number(item.discount || 0)))}</td></tr>)}</tbody></table>
                          <div className="document-totals"><div><span>Subtotal</span><strong>{formatUGX(selectedDocumentQuotation.subtotal)}</strong></div><div><span>Additional discount</span><strong>{formatUGX(selectedDocumentQuotation.discount)}</strong></div><div><span>Tax</span><strong>{formatUGX(selectedDocumentQuotation.tax_amount)}</strong></div><div className="grand-total"><span>Total quoted</span><strong>{formatUGX(selectedDocumentQuotation.total_amount)}</strong></div></div>
                          {selectedDocumentQuotation.terms_and_conditions && <div className="document-terms"><h3>Terms and conditions</h3><p>{selectedDocumentQuotation.terms_and_conditions}</p></div>}
                          {selectedDocumentQuotation.notes && <p className="document-notes">Notes: {selectedDocumentQuotation.notes}</p>}
                          <footer className="document-signatures"><div>Prepared by: __________________________</div><div>Customer acceptance: __________________________</div></footer>
                          <div className="document-footer">Thank you for considering {documentShop?.name || 'Stagyon'}.</div>
                        </article>
                      </div>
                    )}

                    {selectedSale && ['Invoice', 'Receipt', 'Delivery Note'].includes(documentType) && (
                      <div className="document-preview-shell">
                        <div className="document-preview-actions no-print"><span>{documentType} preview</span><button type="button" className="primary-action" onClick={printCurrentDocument} disabled={saleDetailsLoading || Boolean(saleDetailsError)}>Print {documentType.toLowerCase()}</button></div>
                        {saleDetailsLoading ? <div className="inventory-state">Loading sale items and payment records...</div> : saleDetailsError ? <div className="inventory-error">{saleDetailsError}</div> : (
                          <article className="document-print-area">
                            <header className="document-print-header">
                              <div><div className="document-brand-mark">S</div><h1>{documentShop?.legal_name || documentShop?.name || staff.shopName || 'STAGYON'}</h1><p>{[documentShop?.address, documentShop?.city, documentShop?.country].filter(Boolean).join(', ')}</p><p>{[documentShop?.phone, documentShop?.email].filter(Boolean).join(' · ')}</p></div>
                              <div className="document-title-block"><span>SALES DOCUMENT</span><h2>{documentType.toUpperCase()}</h2><strong>{selectedSale.sale_number}</strong><small>{selectedSale.status}</small></div>
                            </header>
                            <div className="document-meta-grid"><div><span>Customer</span><strong>{selectedSale.customer_name || 'Walk-in customer'}</strong><p>{selectedSale.customer_phone || ''}</p></div><div><span>Document date</span><strong>{new Date(selectedSale.created_at).toLocaleString()}</strong><span>Completed</span><strong>{selectedSale.completed_at ? new Date(selectedSale.completed_at).toLocaleString() : 'Not completed'}</strong></div></div>
                            {documentType === 'Receipt' ? (
                              <>
                                <div className="document-receipt-banner"><span>AMOUNT RECEIVED</span><strong>{formatUGX(selectedSale.amount_paid_ugx)}</strong><small>Against sale {selectedSale.sale_number}</small></div>
                                <table className="document-print-table"><thead><tr><th>Payment method</th><th>Reference</th><th>Date received</th><th>Status</th><th>Amount</th></tr></thead><tbody>{salePayments.filter((payment) => payment.status === 'confirmed').map((payment) => <tr key={payment.id}><td>{String(payment.method || '').replaceAll('_', ' ')}</td><td>{payment.reference || payment.provider_transaction_id || '—'}</td><td>{payment.received_at ? new Date(payment.received_at).toLocaleString() : '—'}</td><td>Confirmed</td><td>{formatUGX(payment.amount_ugx)}</td></tr>)}</tbody></table>
                                <div className="document-totals"><div><span>Sale total</span><strong>{formatUGX(selectedSale.total_ugx)}</strong></div><div><span>Confirmed payments</span><strong>{formatUGX(selectedSale.amount_paid_ugx)}</strong></div><div className="grand-total"><span>Balance remaining</span><strong>{formatUGX(Math.max(0, Number(selectedSale.total_ugx || 0) - Number(selectedSale.amount_paid_ugx || 0)))}</strong></div></div>
                                <div className="document-footer">Keep this receipt as proof of payment.</div>
                              </>
                            ) : (
                              <>
                                <table className="document-print-table"><thead><tr><th>Description</th><th>Serial / SKU</th><th>Qty</th>{documentType !== 'Delivery Note' && <><th>Unit price</th><th>Line total</th></>}</tr></thead><tbody>{saleDetails.map((item) => <tr key={item.id}><td>{item.product_title_snapshot}</td><td>{item.serial_number_snapshot || item.sku_snapshot || '—'}</td><td>{item.quantity}</td>{documentType !== 'Delivery Note' && <><td>{formatUGX(item.unit_price_ugx)}</td><td>{formatUGX(item.line_total_ugx)}</td></>}</tr>)}</tbody></table>
                                {documentType === 'Invoice' ? <div className="document-totals"><div><span>Subtotal</span><strong>{formatUGX(selectedSale.subtotal_ugx)}</strong></div><div><span>Discount</span><strong>{formatUGX(selectedSale.discount_ugx)}</strong></div><div><span>Tax</span><strong>{formatUGX(selectedSale.tax_ugx)}</strong></div><div><span>Paid</span><strong>{formatUGX(selectedSale.amount_paid_ugx)}</strong></div><div className="grand-total"><span>Invoice total / balance due</span><strong>{formatUGX(selectedSale.total_ugx)} / {formatUGX(Math.max(0, Number(selectedSale.total_ugx || 0) - Number(selectedSale.amount_paid_ugx || 0)))}</strong></div></div> : <div className="document-notes">Items listed above were issued to the customer. Please confirm receipt of the items and serial numbers.</div>}
                                <footer className="document-signatures"><div>Issued by: __________________________</div><div>Received by: __________________________</div></footer>
                              </>
                            )}
                          </article>
                        )}
                      </div>
                    )}

                    {selectedDocumentReturn && documentType === 'Credit Note' && (
                      <div className="document-preview-shell">
                        <div className="document-preview-actions no-print"><span>Credit note preview</span><button type="button" className="primary-action" onClick={printCurrentDocument}>Print credit note</button></div>
                        <article className="document-print-area">
                          <header className="document-print-header"><div><div className="document-brand-mark">S</div><h1>{documentShop?.legal_name || documentShop?.name || staff.shopName || 'STAGYON'}</h1><p>{[documentShop?.address, documentShop?.city, documentShop?.country].filter(Boolean).join(', ')}</p><p>{documentShop?.phone || ''}</p></div><div className="document-title-block"><span>SALES DOCUMENT</span><h2>CREDIT NOTE</h2><strong>{selectedDocumentReturn.return_number}</strong></div></header>
                          <div className="document-meta-grid"><div><span>Reason</span><strong>{selectedDocumentReturn.reason || 'Customer return'}</strong></div><div><span>Processed</span><strong>{selectedDocumentReturn.processed_at ? new Date(selectedDocumentReturn.processed_at).toLocaleString() : '—'}</strong><span>Refund method</span><strong>{String(selectedDocumentReturn.refund_method || '—').replaceAll('_', ' ')}</strong></div></div>
                          <table className="document-print-table"><thead><tr><th>Returned item</th><th>Serial number</th><th>Outcome</th><th>Refund</th></tr></thead><tbody>{(selectedDocumentReturn.return_items || []).map((item, index) => <tr key={index}><td>{item.inventory_units?.products?.title || 'Product'}</td><td>{item.inventory_units?.serial_number || '—'}</td><td>{String(item.outcome || '').replaceAll('_', ' ')}</td><td>{formatUGX(item.refund_amount_ugx)}</td></tr>)}</tbody></table>
                          <div className="document-totals"><div className="grand-total"><span>Total credit / refund</span><strong>{formatUGX(selectedDocumentReturn.refund_amount_ugx)}</strong></div></div>
                          <div className="document-footer">This credit note records the approved return and refund shown above.</div>
                        </article>
                      </div>
                    )}

                    {selectedDocumentRepair && ['Job Card', 'Service Report'].includes(documentType) && (
                      <div className="document-preview-shell">
                        <div className="document-preview-actions no-print"><span>{documentType} preview</span><button type="button" className="primary-action" onClick={printCurrentDocument}>Print {documentType.toLowerCase()}</button></div>
                        <article className="document-print-area">
                          <header className="document-print-header"><div><div className="document-brand-mark">S</div><h1>{documentShop?.legal_name || documentShop?.name || staff.shopName || 'STAGYON'}</h1><p>{[documentShop?.address, documentShop?.city, documentShop?.country].filter(Boolean).join(', ')}</p><p>{documentShop?.phone || ''}</p></div><div className="document-title-block"><span>WORKSHOP DOCUMENT</span><h2>{documentType.toUpperCase()}</h2><strong>{selectedDocumentRepair.repair_number}</strong><small>{String(selectedDocumentRepair.status || '').replaceAll('_', ' ')}</small></div></header>
                          <div className="document-meta-grid"><div><span>Device</span><strong>{selectedDocumentRepair.inventory_units?.products?.title || 'Device'}</strong><p>Brand / model: {[selectedDocumentRepair.inventory_units?.products?.brand, selectedDocumentRepair.inventory_units?.products?.model].filter(Boolean).join(' ')}</p><p>Serial number: {selectedDocumentRepair.inventory_units?.serial_number || '—'}</p></div><div><span>Opened</span><strong>{selectedDocumentRepair.opened_at ? new Date(selectedDocumentRepair.opened_at).toLocaleString() : '—'}</strong><span>Assigned technician</span><strong>{selectedDocumentRepair.technician_user_id ? (repairTechnicians.find((person) => person.user_id === selectedDocumentRepair.technician_user_id)?.full_name || 'Assigned Technician') : 'Unassigned'}</strong></div></div>
                          <div className="document-workshop-fields"><div><span>Customer name</span><b>________________________________________</b></div><div><span>Customer phone</span><b>________________________________________</b></div><div><span>Accessories received</span><b>________________________________________</b></div></div>
                          <div className="document-workshop-section"><h3>Reported issue</h3><p>{selectedDocumentRepair.issue_description || 'Not recorded'}</p></div>
                          {documentType === 'Service Report' && <><div className="document-workshop-section"><h3>Diagnosis</h3><p>{selectedDocumentRepair.diagnosis || 'Not recorded'}</p></div><div className="document-workshop-section"><h3>Work performed</h3><p>{selectedDocumentRepair.repair_work || 'Not recorded'}</p></div><div className="document-workshop-section"><h3>Final condition</h3><p>{selectedDocumentRepair.final_condition || 'Not recorded'}</p></div><div className="document-totals"><div className="grand-total"><span>Repair cost</span><strong>{formatUGX(selectedDocumentRepair.repair_cost_ugx)}</strong></div></div></>}
                          <div className="document-workshop-section"><h3>Additional workshop notes</h3><p>________________________________________________________________________________</p></div>
                          <footer className="document-signatures"><div>Customer signature: __________________________</div><div>Technician signature: __________________________</div></footer>
                          <div className="document-footer">{documentType === 'Job Card' ? 'Keep this job card for collection and service tracking.' : 'Device service report generated from the Workshop record.'}</div>
                        </article>
                      </div>
                    )}

                    {!selectedDocumentQuotation && !selectedSale && !selectedDocumentRepair && !selectedDocumentReturn && (
                      <div className="document-empty-state no-print"><div className="document-empty-icon">▤</div><h3>Choose a record to preview</h3><p>Select a saved record on the left. You can print the document or save it as a PDF from the print dialog.</p></div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {['Suppliers', 'Purchase Orders', 'Supplier Accounts', 'Expenses', 'Payroll'].includes(activeTab) && (
              <ErpModules
                activeTab={activeTab}
                staff={staff}
                onInventoryChanged={() => setInventoryRefresh((value) => value + 1)}
              />
            )}

            {activeTab === 'Settings' && (
              <section className="panel-card settings-page">
                <div className="panel-heading"><div><h2>Shop and account settings</h2><p>Current workspace details and access information.</p></div></div>
                <div className="settings-grid">
                  <div><span>Active shop</span><strong>{staff.shopName || 'Stagyon'}</strong></div>
                  <div><span>Signed-in account</span><strong>{staff.email}</strong></div>
                  <div><span>Access role</span><strong>{String(staff.role || '').replaceAll('_', ' ')}</strong></div>
                  <div><span>Database connection</span><strong>Connected</strong></div>
                </div>
                <div className="settings-help">
                  <h3>Access and security</h3>
                  <p>Your available pages and actions follow your assigned shop role. An Owner or Manager handles employee access and shop-wide operational settings.</p>
                  <p>For account security, use a unique password and sign out on shared devices.</p>
                </div>
                <div className="settings-admin-editor">
                  <ShopAdminWorkspace shopId={staff.shopId} role={staff.role} initialTab="settings" />
                </div>
              </section>
            )}

            {activeTab === 'Audit Activity' && (
              <section className="panel-card audit-page">
                <div className="panel-heading"><div><h2>Audit activity</h2><p>Recent changes to important shop records, with the user and time recorded.</p></div><button type="button" className="refresh-button" onClick={() => setAuditRefresh((value) => value + 1)} disabled={auditLoading}>{auditLoading ? 'Loading...' : 'Refresh activity'}</button></div>
                {auditError && <div className="inventory-error" role="alert">{auditError}</div>}
                {auditLoading ? <div className="inventory-state">Loading audit activity...</div> : auditRows.length ? (
                  <div className="table-scroll">
                    <table className="inventory-table">
                      <thead><tr><th>Action</th><th>Record</th><th>Changed by</th><th>Details</th><th>Date</th></tr></thead>
                      <tbody>{auditRows.map((item) => (
                        <tr key={item.id}>
                          <td>{String(item.action || '').replaceAll('_', ' ')}</td>
                          <td>{String(item.entity_type || 'Record').replaceAll('_', ' ')}</td>
                          <td>{item.actor_name || 'Team member'}</td>
                          <td className="audit-detail-cell">{item.details ? JSON.stringify(item.details) : 'No extra details'}</td>
                          <td>{item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : <div className="inventory-state">No audit activity is available for this period.</div>}
              </section>
            )}

            {activeTab === 'Financial Analysis' && (
              <FinancialDashboard shopId={staff.shopId} mode="analysis" showPayroll={isOwnerOrManager} />
            )}

            {activeTab === 'Product Editor' && (
              <ShopAdminWorkspace shopId={staff.shopId} role={staff.role} initialTab="products" />
            )}
            {activeTab === 'Cost Reconciliation' && (
              <ShopAdminWorkspace shopId={staff.shopId} role={staff.role} initialTab="costs" />
            )}
            {activeTab === 'Stock Taking' && (
              <StocktakeWorkspace shopId={staff.shopId} role={staff.role} />
            )}
            {activeTab === 'Finance Centre' && (
              <FinanceWorkspace shopId={staff.shopId} role={staff.role} />
            )}

            {activeTab === 'Reports' && (
              <section className="reports-page">
                <div className="reports-toolbar">
                  <div><h2>Sales performance</h2><p>Completed sales only. Payment figures include confirmed collections.</p></div>
                  <div className="report-filters">
                    <select value={reportPeriod} onChange={(event) => setReportPeriod(event.target.value)} aria-label="Report period">
                      <option value="day">Daily</option>
                      <option value="week">Weekly</option>
                      <option value="month">Monthly</option>
                    </select>
                    <input type="date" value={reportDate} max={getLocalDateInputValue()} onChange={(event) => setReportDate(event.target.value)} aria-label="Choose report date" />
                    <button type="button" className="report-export-button" onClick={exportReportsCSV} disabled={!completedSales.length}>
                      Export to Excel
                    </button>
                    <button type="button" className="report-export-button report-export-pdf" onClick={exportReportsPDF}>
                      Export PDF
                    </button>
                  </div>
                </div>
                {reportsLoading && <div className="inventory-state">Loading sales reports...</div>}
                {reportsError && <div className="inventory-error" role="alert">{reportsError}</div>}
                {!reportsLoading && !reportsError && <>
                  <div className="stats-grid reports-stats">
                    <article className="stat-card"><div className="stat-top"><span>Total revenue</span><span className="stat-icon blue">UGX</span></div><strong className="stat-number">{formatUGX(reportRevenue)}</strong><span className="stat-description">Completed sales in selected period</span></article>
                    <article className="stat-card"><div className="stat-top"><span>Completed sales</span><span className="stat-icon purple">↗</span></div><strong className="stat-number">{completedSales.length}</strong><span className="stat-description">Successful transactions</span></article>
                    <article className="stat-card"><div className="stat-top"><span>Average sale</span><span className="stat-icon green">÷</span></div><strong className="stat-number">{formatUGX(averageSale)}</strong><span className="stat-description">Average value per completed sale</span></article>
                    <article className="stat-card"><div className="stat-top"><span>Confirmed payments</span><span className="stat-icon orange">✓</span></div><strong className="stat-number">{formatUGX(confirmedPayments.reduce((sum, payment) => sum + Number(payment.amount_ugx || 0), 0))}</strong><span className="stat-description">Verified collections</span></article>
                  </div>
                  <div className="reports-grid">
                    <section className="panel-card report-chart-card"><div className="panel-heading"><div><h2>{reportPeriod === 'day' ? 'Revenue for the day' : reportPeriod === 'week' ? 'Weekly daily revenue' : 'Monthly daily revenue'}</h2><p>Completed sales by day. Highest day: {formatUGX(dailyTotals.reduce((best, day) => day.amount > best.amount ? day : best, { amount: 0 }).amount)}</p></div></div><div className="revenue-chart">
                      {dailyTotals.map((day) => <div className="revenue-bar-wrap" key={day.key} title={`${day.label}: ${formatUGX(day.amount)}`}><div className="revenue-bar-track"><div className="revenue-bar" style={{ height: `${Math.max(day.amount ? 4 : 0, day.amount / maxDailyRevenue * 100)}%` }} /></div><span className="revenue-bar-label">{day.label}</span></div>)}
                    </div></section>
                    <section className="panel-card"><div className="panel-heading"><div><h2>Payment breakdown</h2><p>Confirmed collections by method</p></div></div><div className="report-list">
                      {['cash', 'mobile_money', 'bank_transfer'].map((method) => <div className="report-list-row" key={method}><span>{method.replaceAll('_', ' ')}</span><strong>{formatUGX(paymentTotals[method] || 0)}</strong></div>)}
                      {!confirmedPayments.length && <p className="report-empty">No confirmed payments in this period.</p>}
                    </div></section>
                  </div>
                  <section className="panel-card"><div className="panel-heading"><div><h2>Best-selling products</h2><p>Ranked by units sold</p></div></div>
                    {topProducts.length ? <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Product</th><th>Units sold</th></tr></thead><tbody>{topProducts.map(([name, quantity]) => <tr key={name}><td>{name}</td><td>{quantity}</td></tr>)}</tbody></table></div> : <p className="report-empty">No completed sale items in this period.</p>}
                  </section>
                </>}
              </section>
            )}

            {activeTab === 'Payments' && canManagePayments && (
              <section className="panel-card inventory-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Payments</h2>
                    <p>Open a sale to record deposits, corrections or reversals.</p>
                  </div>
                  <span className="record-count">{sales.length} sales</span>
                </div>
                <div className="inventory-search">
                  <span>⌕</span>
                  <input value={salesSearch} onChange={(e) => setSalesSearch(e.target.value)} placeholder="Search sale number, customer or status..." />
                </div>
                {salesLoading && <div className="inventory-state">Loading sales...</div>}
                {salesError && <div className="inventory-error" role="alert">{salesError}</div>}
                {!salesLoading && !salesError && (
                  <div className="table-scroll"><table className="inventory-table"><thead><tr><th>Sale</th><th>Customer</th><th>Total</th><th>Paid</th><th>Balance</th><th>Status</th><th>Action</th></tr></thead><tbody>
                    {sales.filter((sale) => { const q = salesSearch.trim().toLowerCase(); return !q || [sale.sale_number, sale.customer_name, sale.customer_phone, sale.status].some((v) => String(v || '').toLowerCase().includes(q)) }).map((sale) => {
                      const balance = Math.max(0, Number(sale.total_ugx || 0) - Number(sale.amount_paid_ugx || 0))
                      return <tr key={sale.id}><td>{sale.sale_number}</td><td>{sale.customer_name || sale.customer_phone || 'Walk-in customer'}</td><td>{formatUGX(sale.total_ugx)}</td><td>{formatUGX(sale.amount_paid_ugx)}</td><td>{formatUGX(balance)}</td><td>{sale.status}</td><td><button className="stock-adjust-button" onClick={() => openSaleDetails(sale)}>Manage payments</button></td></tr>
                    })}
                  </tbody></table></div>
                )}
              </section>
            )}

            {activeTab === 'Sales history' && (
              <section className="panel-card inventory-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Sales history</h2>
                    <p>Review recorded sales and their payment status.</p>
                  </div>
                  <span className="record-count">{sales.length} sales</span>
                </div>

                <div className="inventory-search">
                  <span>⌕</span>
                  <input
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Search sale number or status..."
                    aria-label="Search sales history"
                  />
                </div>

                {salesLoading && (
                  <div className="inventory-state">Loading sales...</div>
                )}

                {salesError && (
                  <div className="inventory-error" role="alert">{salesError}</div>
                )}

                {!salesLoading && !salesError && (
                  <div className="table-scroll">
                    <table className="inventory-table">
                      <thead>
                        <tr>
                          <th>Sale number</th>
                          <th>Date</th>
                          <th>Payment method</th>
                          <th>Total</th>
                          <th>Paid</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sales
                          .filter((sale) => {
                            const query = salesSearch.trim().toLowerCase()
                            return !query ||
                              String(sale.sale_number || '').toLowerCase().includes(query) ||
                              String(sale.status || '').toLowerCase().includes(query)
                          })
                          .map((sale) => (
                            <tr
                              key={sale.id}
                              className="clickable-sale-row"
                              onClick={() => openSaleDetails(sale)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault()
                                  openSaleDetails(sale)
                                }
                              }}
                              tabIndex={0}
                              title="Open sale details and receipt"
                            >
                              <td className="sku-cell">
                                <button
                                  type="button"
                                  className="sale-number-link"
                                  onClick={(event) => {
                                    event.stopPropagation()
                                    openSaleDetails(sale)
                                  }}
                                >
                                  {sale.sale_number}
                                </button>
                              </td>
                              <td>{new Date(sale.created_at).toLocaleString()}</td>
                              <td>
                                <div>{[...new Set((sale.payments || [])
                                  .map((payment) => String(payment.method || '').replaceAll('_', ' '))
                                  .filter(Boolean))].join(', ') || '—'}</div>
                                {(sale.payments || []).some((payment) => payment.receipt_number && payment.status === 'confirmed') && <small>Receipts: {[...new Set((sale.payments || []).filter((payment) => payment.status === 'confirmed').map((payment) => payment.receipt_number).filter(Boolean))].join(', ')}</small>}
                              </td>
                              <td className="price-cell">{formatUGX(sale.total_ugx)}</td>
                              <td>{formatUGX(sale.amount_paid_ugx)}</td>
                              <td>
                                <span className={`stock-badge ${
                                  sale.status === 'completed'
                                    ? 'in-stock'
                                    : 'low-stock'
                                }`}>
                                  {String(sale.status || 'unknown').replaceAll('_', ' ')}
                                </span>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>

                    {sales.length === 0 && (
                      <div className="inventory-state">No sales have been recorded yet.</div>
                    )}

                    {sales.length > 0 &&
                      !sales.some((sale) => {
                        const query = salesSearch.trim().toLowerCase()
                        return !query ||
                          String(sale.sale_number || '').toLowerCase().includes(query) ||
                          String(sale.status || '').toLowerCase().includes(query)
                      }) && (
                        <div className="inventory-state">
                          No sales match “{salesSearch}”.
                        </div>
                      )}
                  </div>
                )}
              </section>
            )}

            {selectedSale && (
              <div
                className="sale-modal-backdrop"
                onClick={closeSaleDetails}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') closeSaleDetails()
                }}
              >
                <section
                  className="sale-details-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="sale-details-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="sale-modal-toolbar">
                    <div>
                      <h2 id="sale-details-title">Sale details</h2>
                      <p>{selectedSale.sale_number}</p>
                    </div>
                    <button
                      type="button"
                      className="modal-close"
                      onClick={closeSaleDetails}
                      aria-label="Close sale details"
                    >
                      ×
                    </button>
                  </div>

                  {saleDetailsLoading && (
                    <div className="inventory-state">Loading sale details...</div>
                  )}

                  {saleDetailsError && (
                    <div className="inventory-error" role="alert">
                      {saleDetailsError}
                    </div>
                  )}

                  {!saleDetailsLoading && !saleDetailsError && (
                    <>
                      <div className="receipt-print-area">
                        <div className="receipt-header">
                          <h1>STAGYON</h1>
                          <p>SALES RECEIPT</p>
                          <span>{selectedSale.sale_number}</span>
                        </div>

                        <div className="receipt-meta">
                          <div>
                            <span>Date</span>
                            <strong>
                              {new Date(selectedSale.created_at).toLocaleString()}
                            </strong>
                          </div>
                          <div>
                            <span>Sale status</span>
                            <strong>
                              {String(selectedSale.status || 'unknown').replaceAll('_', ' ')}
                            </strong>
                          </div>
                          <div>
                            <span>Cashier</span>
                            <strong>{staff.email}</strong>
                          </div>
                          <div>
                            <span>Customer</span>
                            <strong>{selectedSale.customer_name || 'Walk-in customer'}</strong>
                          </div>
                          <div>
                            <span>Customer phone</span>
                            <strong>{selectedSale.customer_phone || 'Not provided'}</strong>
                          </div>
                        </div>

                        <div className="receipt-items">
                          <h3>Items purchased</h3>

                          <table>
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Qty</th>
                                <th>Unit price</th>
                                <th>Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {saleDetails.map((item) => (
                                <tr key={item.id}>
                                  <td>
                                    <strong>{item.product_title_snapshot}</strong>
                                    <small>{item.sku_snapshot}</small>
                                    {item.serial_number_snapshot && (
                                      <small>
                                        Serial: {item.serial_number_snapshot}
                                      </small>
                                    )}
                                  </td>
                                  <td>{item.quantity}</td>
                                  <td>{formatUGX(item.unit_price_ugx)}</td>
                                  <td>{formatUGX(item.line_total_ugx)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          {saleDetails.length === 0 && (
                            <p className="receipt-empty">No sale items were found.</p>
                          )}
                        </div>

                        <div className="receipt-totals">
                          <div>
                            <span>Subtotal</span>
                            <strong>{formatUGX(selectedSale.subtotal_ugx)}</strong>
                          </div>
                          <div>
                            <span>Discount</span>
                            <strong>{formatUGX(selectedSale.discount_ugx)}</strong>
                          </div>
                          <div>
                            <span>Tax</span>
                            <strong>{formatUGX(selectedSale.tax_ugx)}</strong>
                          </div>
                          <div className="receipt-grand-total">
                            <span>Total</span>
                            <strong>{formatUGX(selectedSale.total_ugx)}</strong>
                          </div>
                          <div>
                            <span>Amount paid</span>
                            <strong>{formatUGX(selectedSale.amount_paid_ugx)}</strong>
                          </div>
                          <div>
                            <span>Balance</span>
                            <strong>
                              {formatUGX(
                                Number(selectedSale.total_ugx || 0) -
                                Number(selectedSale.amount_paid_ugx || 0)
                              )}
                            </strong>
                          </div>
                        </div>

                        <div className="receipt-payments">
                          <h3>Payment records</h3>
                          {salePayments.map((payment) => (
                            <div className="receipt-payment-row" key={payment.id}>
                              <span>
                                {String(payment.method || '').replaceAll('_', ' ')}
                                {' · '}
                                {payment.status}
                              </span>
                              <strong>{formatUGX(payment.amount_ugx)}</strong>
                              {canManagePayments && payment.status === 'pending' && (
                                <div className="form-grid" style={{ marginTop: 10 }}>
                                  <div className="form-field">
                                    <label htmlFor={`verify-note-${payment.id}`}>Verification note</label>
                                    <input
                                      id={`verify-note-${payment.id}`}
                                      value={paymentVerificationNotes[payment.id] || ''}
                                      onChange={(event) => setPaymentVerificationNotes((current) => ({
                                        ...current,
                                        [payment.id]: event.target.value,
                                      }))}
                                      placeholder="e.g. Confirmed in mobile money statement"
                                    />
                                  </div>
                                  <button
                                    className="primary-action"
                                    type="button"
                                    disabled={String(paymentVerificationNotes[payment.id] || '').trim().length < 3 || paymentActionLoading === `verify-${payment.id}`}
                                    onClick={() => handleVerifyPayment(payment)}
                                  >
                                    {paymentActionLoading === `verify-${payment.id}` ? 'Verifying...' : 'Verify payment'}
                                  </button>
                                </div>
                              )}
                              {payment.status === 'confirmed' && payment.received_at && (
                                <small>Confirmed {new Date(payment.received_at).toLocaleString()}</small>
                              )}
                            </div>
                          ))}
                          {salePayments.length === 0 && (
                            <p className="receipt-empty">No payment records were found.</p>
                          )}
                        </div>

                        {canManagePayments && (
                          <div className="receipt-payments" style={{ marginTop: 18 }}>
                            <h3>Manage payments</h3>
                            <form onSubmit={handleRecordAdditionalPayment} className="form-grid">
                              <div className="form-field"><label>Additional payment</label><input type="number" min="1" step="1" value={additionalPaymentAmount} onChange={(e) => setAdditionalPaymentAmount(e.target.value)} placeholder="Amount received" required /></div>
                              <div className="form-field"><label>Method</label><select value={additionalPaymentMethod} onChange={(e) => setAdditionalPaymentMethod(e.target.value)}><option value="cash">Cash</option><option value="mobile_money">Mobile Money</option><option value="bank_transfer">Bank transfer</option></select></div>
                              <div className="form-field"><label>Reference</label><input value={additionalPaymentReference} onChange={(e) => setAdditionalPaymentReference(e.target.value)} placeholder="Optional reference" /></div>
                              <div className="form-field"><label>Notes</label><input value={additionalPaymentNotes} onChange={(e) => setAdditionalPaymentNotes(e.target.value)} placeholder="Optional notes" /></div>
                              <button className="primary-action" type="submit" disabled={paymentActionLoading === 'record'}>{paymentActionLoading === 'record' ? 'Recording...' : 'Record payment'}</button>
                            </form>

                            <form onSubmit={handleCorrectPayment} className="form-grid" style={{ marginTop: 16 }}>
                              <div className="form-field"><label>Payment to correct</label><select value={paymentCorrectionId} onChange={(e) => { const id = e.target.value; setPaymentCorrectionId(id); const payment = salePayments.find((p) => p.id === id); setPaymentCorrectionAmount(payment ? String(payment.amount_ugx || '') : '') }} required><option value="">Select payment</option>{salePayments.filter((p) => p.status === 'confirmed').map((p) => <option key={p.id} value={p.id}>{formatUGX(p.amount_ugx)} · {String(p.method).replaceAll('_', ' ')}</option>)}</select></div>
                              <div className="form-field"><label>Corrected amount</label><input type="number" min="1" step="1" value={paymentCorrectionAmount} onChange={(e) => setPaymentCorrectionAmount(e.target.value)} required /></div>
                              <div className="form-field"><label>Reason</label><input value={paymentCorrectionReason} onChange={(e) => setPaymentCorrectionReason(e.target.value)} placeholder="Why is this being corrected?" required /></div>
                              <button className="stock-adjust-button" type="submit" disabled={!paymentCorrectionId || paymentActionLoading.startsWith('correct-')}>{paymentActionLoading.startsWith('correct-') ? 'Correcting...' : 'Correct payment'}</button>
                            </form>

                            <form onSubmit={handleReversePayment} className="form-grid" style={{ marginTop: 16 }}>
                              <div className="form-field"><label>Payment to reverse</label><select value={paymentReversalId} onChange={(e) => setPaymentReversalId(e.target.value)} required><option value="">Select payment</option>{salePayments.filter((p) => p.status === 'confirmed').map((p) => <option key={p.id} value={p.id}>{formatUGX(p.amount_ugx)} · {String(p.method).replaceAll('_', ' ')}</option>)}</select></div>
                              <div className="form-field"><label>Reason for reversal</label><input value={paymentReversalReason} onChange={(e) => setPaymentReversalReason(e.target.value)} placeholder="Why is this payment being reversed?" required /></div>
                              <button className="danger-button" type="submit" disabled={!paymentReversalId || paymentActionLoading.startsWith('reverse-')}>{paymentActionLoading.startsWith('reverse-') ? 'Reversing...' : 'Reverse payment'}</button>
                            </form>
                            {paymentActionError && <div className="inventory-error" role="alert">{paymentActionError}</div>}
                            {paymentActionMessage && <div className="receive-success" role="status">{paymentActionMessage}</div>}
                          </div>
                        )}

                        <div className="receipt-footer">
                          <p>Thank you for shopping with Stagyon.</p>
                          <span>Keep this receipt for your records.</span>
                        </div>
                      </div>

                      <div className="sale-modal-actions">
                        <button
                          type="button"
                          className="refresh-button"
                          onClick={closeSaleDetails}
                        >
                          Close
                        </button>
                        <button
                          type="button"
                          className="primary-action"
                          onClick={() => window.print()}
                        >
                          Print receipt
                        </button>
                      </div>
                    </>
                  )}
                </section>
              </div>
            )}

            {activeTab === 'Inventory' && (
              <section className="panel-card inventory-panel">
                <div className="panel-heading inventory-heading">
                  <div>
                    <h2>Shop inventory</h2>
                    <p>Stock comes from recorded inventory, not catalogue data.</p>
                  </div>
                  <span className="record-count">{filteredInventory.length} records</span>
                </div>

                <div className="inventory-search">
                  <span>⌕</span>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search product, model, SKU or category..."
                    aria-label="Search inventory"
                  />
                </div>

                {inventoryLoading && (
                  <div className="inventory-state">Loading inventory from Supabase...</div>
                )}

                {inventoryError && (
                  <div className="inventory-error" role="alert">
                    <strong>Could not load inventory</strong>
                    <p>{inventoryError}</p>
                    <p>Check the inventory table permissions and browser console.</p>
                  </div>
                )}

                {!inventoryLoading && !inventoryError && inventory.length === 0 && (
                  <div className="inventory-state empty-state">
                    <span className="empty-icon">▤</span>
                    <h3>No inventory records found</h3>
                    <p>
                      Your catalogue may exist, but stock has not yet been
                      received into this shop. This is not proof that products
                      are unavailable elsewhere.
                    </p>
                  </div>
                )}

                {!inventoryLoading && !inventoryError && inventory.length > 0 && (
                  <div className="table-scroll">
                    <table className="inventory-table">
                      <thead>
                        <tr>
                          <th>Product</th><th>SKU</th><th>Category</th>
                          <th>Price</th><th>On hand</th><th>Available</th><th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredInventory.map((item) => {
                          const product = item.products
                          const onHand = Number(item.quantity_on_hand || 0)
                          const reserved = Number(item.quantity_reserved || 0)
                          const available = Math.max(0, onHand - reserved)
                          const low = onHand <= Number(item.reorder_level || 0)

                          return (
                            <tr key={item.id}>
                              <td>
                                <div className="product-name">
                                  <strong>{product?.title || 'Unnamed product'}</strong>
                                  <span>{[product?.brand, product?.model].filter(Boolean).join(' ')}</span>
                                </div>
                              </td>
                              <td className="sku-cell">{product?.sku || '—'}</td>
                              <td>{product?.category || '—'}</td>
                              <td className="price-cell">{formatUGX(product?.selling_price_ugx)}</td>
                              <td>{onHand}</td>
                              <td>{available}</td>
                              <td>
                                <span className={`stock-badge ${low ? 'low-stock' : 'in-stock'}`}>
                                  {low ? 'Low stock' : 'Recorded'}
                                </span>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                    {filteredInventory.length === 0 && (
                      <div className="inventory-state">No products match “{search}”.</div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="login-page">
        <DesktopUpdatePanel />
      <section className="brand-panel">
        <div className="brand">
          <div className="brand-icon">S</div>
          <span>STAGYON</span>
        </div>

        <div className="brand-message">
          <span className="eyebrow">POINT OF SALE</span>
          <h1>Every sale.<br />Under control.</h1>
          <p>
            Manage inventory, process sales and keep your
            shop running smoothly from one place.
          </p>
        </div>

        <div className="brand-footer">
          <span className="status-dot" />
          Built for smarter retail
        </div>
      </section>

      <section className="form-panel">
        <div className="mobile-brand">
          <div className="brand-icon">S</div>
          <span>STAGYON</span>
        </div>

        <div className="login-card">
          <div className="welcome-label">WELCOME BACK</div>
          <h2>Sign in to your account</h2>
          <p className="subtitle">
            Enter your staff credentials to continue.
          </p>

          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />

            <div className="password-heading">
              <label htmlFor="password">Password</label>
            </div>

            <div className="password-field">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="show-password"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <button
              type="button"
              className="forgot-password-button"
              onClick={handleForgotPassword}
              disabled={loading}
            >
              Forgot password?
            </button>

            {error && (
              <p className="login-error" role="alert">{error}</p>
            )}

            {message && (
              <p className="reset-success" role="status">{message}</p>
            )}

            <button
              className="sign-in-button"
              type="submit"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign in'}
              {!loading && <span>→</span>}
            </button>
          </form>

          <div className="security-note">
            <span>🔒</span>
            Secure access for authorised staff
          </div>
        </div>

        <footer className="page-footer">
          © {new Date().getFullYear()} Stagyon
          <span>Retail management system</span>
        </footer>
      </section>
    </main>
  )
}