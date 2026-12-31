
import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line
} from 'recharts';

const BASE = 'http://localhost:8080/api';

const CHART_COLORS = ['#16a34a', '#f59e0b', '#ef4444'];

function token() {
  try {
    return JSON.parse(sessionStorage.getItem('pf_user') || 'null')?.token || '';
  } catch {
    return '';
  }
}

async function api(path, options = {}) {
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {})
  };

  if (options.body !== undefined && options.body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const authToken = token();

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers
  });

  const txt = await response.text();

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      response.status === 401
        ? 'Session expired. Please log in again.'
        : 'You do not have permission for this action.'
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;

    try {
      const result = txt ? JSON.parse(txt) : {};
      message =
        result.message ||
        result.detail ||
        result.error ||
        result.errors?.map(e => e.defaultMessage).join(', ') ||
        message;
    } catch {}

    throw new Error(`${path}: ${message}`);
  }

  if (response.status === 204 || !txt) return null;

  return JSON.parse(txt);
}

// ------------------------------------------------------------
// DIGITAL APPROVAL CERTIFICATES
// ------------------------------------------------------------
async function downloadApprovalCertificate(id) {
  const authToken = token();

  const response = await fetch(
    `${BASE}/approval-certificates/${id}/download`,
    {
      headers: authToken
        ? { Authorization: `Bearer ${authToken}` }
        : {}
    }
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Certificate download failed (${response.status})`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `ProcureFlow_Approval_Certificate_${id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function verifyApprovalCertificate(id) {
  const result = await api(`/approval-certificates/${id}/verify`);

  window.alert(
    `Certificate: ${result.certificateId}\n` +
    `Requisition: ${result.requisitionId}\n` +
    `Item: ${result.itemName}\n` +
    `Status: ${result.status}\n\n` +
    result.message
  );
}

const sections = [
  'Dashboard',
  'Notifications',
  'AI Procurement Insights',
  'Supplier Management',
  'Supplier Compliance',
  'Procurement Requests',
  'Create Request',
  'Approval Center',
  'Workflow History',
  'Audit Logs',
  'Purchase Order Management',
  'Document Management',
  'Supplier Performance',
  'Supplier Risk Prediction',
  'Approval Rules',
  'Departments',
  'Budget Management',
  'Inventory & Stock Management',
  'Procurement Forecasting',
  'Reports'
];

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('pf_user') || 'null');
    } catch {
      return null;
    }
  });

  const [page, setPage] = useState('Dashboard');
  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState('');
  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [forecastError, setForecastError] = useState('');

  async function loadInsights() {
    setInsightsLoading(true);
    setInsightsError('');
    try {
      const result = await api('/insights/overview');
      setInsights(result);
    } catch (e) {
      setInsightsError(e.message || 'Unable to load procurement insights.');
    } finally {
      setInsightsLoading(false);
    }
  }

  async function loadForecast() {
    setForecastLoading(true);
    setForecastError('');

    try {
      const result = await api('/forecasting/overview');
      setForecast(result);
    } catch (e) {
      setForecastError(
        e.message || 'Unable to load procurement forecast.'
      );
    } finally {
      setForecastLoading(false);
    }
  }

  const [data, setData] = useState({
    requisitions: [],
    suppliers: [],
    orders: [],
    departments: [],
    approvalRules: [],
    workflowHistory: [],
    performance: []
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({});
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [editingRule, setEditingRule] = useState(null);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [poDetails, setPoDetails] = useState(null);
  const [poEvents, setPoEvents] = useState([]);
  // Real-time notification state
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  async function loadNotifications() {
    if (!user?.token) return;

    setNotificationsLoading(true);

    try {
      const [rows, count] = await Promise.all([
        api('/notifications'),
        api('/notifications/unread-count')
      ]);

      setNotifications(Array.isArray(rows) ? rows : []);
      setUnreadCount(Number(count?.unreadCount || 0));
    } catch (e) {
      console.error('Notification loading failed:', e.message);
    } finally {
      setNotificationsLoading(false);
    }
  }

  async function markNotificationRead(id) {
    try {
      await api(`/notifications/${id}/read`, {
        method: 'PUT'
      });

      await loadNotifications();
    } catch (e) {
      setError(e.message);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await api('/notifications/read-all', {
        method: 'PUT'
      });

      await loadNotifications();
      setSuccess('All notifications marked as read.');
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    if (!user?.token) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    loadNotifications();

    const notificationTimer = window.setInterval(() => {
      loadNotifications();
    }, 30000);

    return () => window.clearInterval(notificationTimer);
  }, [user?.token]);
  const [login, setLogin] = useState({
    username: 'admin',
    password: 'Admin@123'
  });

  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
const [chatInput, setChatInput] = useState('');
const [chatBusy, setChatBusy] = useState(false);
const [chatMessages, setChatMessages] = useState([
  {
    role: 'assistant',
    text: 'Hello! I am ProcureFlow AI. How can I help you today?'
  }
]);

  const role = String(user?.role || '').toUpperCase();
  const canApprove = ['ADMIN', 'MANAGER', 'FINANCE_OFFICER'].includes(role);
  const canDelete = role === 'ADMIN';

  // Role-based navigation: each role sees only its intended workspace modules.
  const employeeSections = [
    'Dashboard',
    'Notifications',
    'Procurement Requests',
    'Create Request',
    'Document Management'
  ];

  const financeSections = [
    'Dashboard',
    'Notifications',
    'AI Procurement Insights',
    'Procurement Requests',
    'Approval Center',
    'Workflow History',
    'Budget Management',
    'Document Management',
    'Procurement Forecasting',
    'Reports'
  ];

  const managerSections = [
    'Dashboard',
    'Notifications',
    'AI Procurement Insights',
    'Supplier Management',
    'Supplier Compliance',
    'Procurement Requests',
    'Create Request',
    'Approval Center',
    'Workflow History',
    'Purchase Order Management',
    'Document Management',
    'Supplier Performance',
    'Supplier Risk Prediction',
    'Budget Management',
    'Inventory & Stock Management',
    'Procurement Forecasting',
    'Reports'
  ];

  // ADMIN receives every section, including Audit Logs and administration settings.
  const visibleSections = role === 'EMPLOYEE'
    ? employeeSections
    : role === 'FINANCE_OFFICER'
    ? financeSections
    : role === 'MANAGER'
    ? managerSections
    : role === 'ADMIN'
    ? sections
    : ['Dashboard', 'Notifications'];

  // Resolve supplier IDs and supplier names consistently.
  function resolveSupplierName(value, supplierId = null) {
    const lookupValue = supplierId ?? value;

    const supplier = data.suppliers.find(
      s => String(s.id) === String(lookupValue)
    );

    if (supplier) {
      return (
        supplier.supplierName ||
        supplier.companyName ||
        supplier.name ||
        String(supplier.id)
      );
    }

    return value || '—';
  }

  async function load() {
    if (!user) return;

    const results = {
      requisitions: [],
      suppliers: [],
      orders: [],
      departments: [],
      approvalRules: [],
      workflowHistory: [],
      performance: []
    };

    const endpoints = [
      ['requisitions', '/requisitions'],
      ['suppliers', '/suppliers'],
      ['orders', '/purchase-orders'],
      ['departments', '/departments'],
      ['approvalRules', '/approval-rules'],
      ['workflowHistory', '/workflow-history'],
      ['performance', '/supplier-performance']
    ];

    const failures = [];

    for (const [key, endpoint] of endpoints) {
      try {
        const result = await api(endpoint);
        results[key] = Array.isArray(result) ? result : [];
        console.log(`SUCCESS: ${endpoint}`, result);
      } catch (e) {
        failures.push(e.message);
        console.error(`FAILED: ${endpoint}`, e);
      }
    }

    setData(results);

    if (failures.length > 0) {
      setError('API ERROR: ' + failures.join(' | '));
    } else {
      setError('');
    }
  }

  useEffect(() => {
    if (user) load();
  }, [user]);

  useEffect(() => {
    if (user && page === 'AI Procurement Insights') {
      loadInsights();
    }
  }, [user, page]);

  useEffect(() => {
    if (user && page === 'Procurement Forecasting') {
      loadForecast();
    }
  }, [user, page]);

  async function signIn(e) {
    e.preventDefault();
    setError('');

    if (!selectedRole) {
      setError('Please select your role to continue.');
      return;
    }

    setBusy(true);

    try {
      const response = await fetch(`${BASE}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(login)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Login failed');
      }

      if (String(result.role || '').toUpperCase() !== selectedRole) {
        throw new Error(`This account does not belong to the ${selectedRole.replaceAll('_', ' ')} role. Please select the correct role.`);
      }

      sessionStorage.setItem('pf_user', JSON.stringify(result));
      setUser(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendChatMessage(e) {
    e.preventDefault();

    const message = chatInput.trim();
    if (!message || chatBusy) return;

    setChatMessages(current => [
      ...current,
      { role: 'user', text: message }
    ]);
    setChatInput('');
    setChatBusy(true);

    try {
      const result = await api('/chatbot/chat', {
        method: 'POST',
        body: JSON.stringify({ message })
      });

      setChatMessages(current => [
        ...current,
        {
          role: 'assistant',
          text: result?.reply || 'Sorry, I could not generate a response.'
        }
      ]);
    } catch (error) {
      setChatMessages(current => [
        ...current,
        {
          role: 'assistant',
          text: `Sorry, something went wrong: ${error.message}`
        }
      ]);
    } finally {
      setChatBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem('pf_user');
    setUser(null);

    setData({
      requisitions: [],
      suppliers: [],
      orders: [],
      departments: [],
      approvalRules: [],
      workflowHistory: [],
      performance: []
    });

    setPage('Dashboard');
    setForm({});
    setEditingSupplier(null);
    setEditingRule(null);
    setEditingDepartment(null);
    setPoDetails(null);
    setPoEvents([]);
    setNotifications([]);
    setUnreadCount(0);
    setError('');
    setSuccess('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      if (page === 'Requisitions' || page === 'Create Request') {
        await api('/requisitions', {
          method: 'POST',
          body: JSON.stringify({
            itemName: form.itemName,
            quantity: Number(form.quantity || 1),
            departmentName: form.departmentName,
            description: form.description,
            amount: Number(form.amount || 0)
          })
        });

        setSuccess('Requisition added successfully!');
      }

      if (page === 'Approval Rules') {
        const ruleData = {
          department: {
            id: Number(form.departmentId)
          },
          approver: {
            id: Number(form.approverId)
          },
          approvalLevel: Number(form.approvalLevel),
          minimumAmount:
            form.minimumAmount === '' || form.minimumAmount == null
              ? null
              : Number(form.minimumAmount),
          maximumAmount:
            form.maximumAmount === '' || form.maximumAmount == null
              ? null
              : Number(form.maximumAmount),
          status: form.status || 'ACTIVE'
        };

        if (!ruleData.department.id || !ruleData.approver.id) {
          throw new Error('Please select a department and an approver.');
        }

        if (!ruleData.approvalLevel || ruleData.approvalLevel < 1) {
          throw new Error('Approval level must be at least 1.');
        }

        if (
          ruleData.minimumAmount != null &&
          ruleData.maximumAmount != null &&
          ruleData.minimumAmount > ruleData.maximumAmount
        ) {
          throw new Error('Minimum amount cannot exceed maximum amount.');
        }

        if (editingRule) {
          await api(`/approval-rules/${editingRule.id}`, {
            method: 'PUT',
            body: JSON.stringify(ruleData)
          });

          setSuccess('Approval rule updated successfully!');
          setEditingRule(null);
        } else {
          await api('/approval-rules', {
            method: 'POST',
            body: JSON.stringify(ruleData)
          });

          setSuccess('Approval rule added successfully!');
        }
      }

      if (page === 'Suppliers') {
        const supplierData = {
          supplierName: form.supplierName?.trim(),
          companyName: form.companyName?.trim(),
          email: form.email?.trim(),
          phone: form.phone?.trim(),
          address: form.address?.trim(),
          status: form.status || 'ACTIVE'
        };

        if (editingSupplier) {
          await api(`/suppliers/${editingSupplier.id}`, {
            method: 'PUT',
            body: JSON.stringify(supplierData)
          });

          setSuccess('Supplier updated successfully!');
          setEditingSupplier(null);
        } else {
          await api('/suppliers', {
            method: 'POST',
            body: JSON.stringify(supplierData)
          });

          setSuccess('Supplier added successfully!');
        }
      }

      if (page === 'Departments') {
        const departmentData = {
          name: form.name?.trim(),
          description: form.description?.trim()
        };

        if (!departmentData.name) {
          throw new Error('Please enter a department name.');
        }

        if (editingDepartment) {
          await api(`/departments/${editingDepartment.id}`, {
            method: 'PUT',
            body: JSON.stringify(departmentData)
          });

          setSuccess('Department updated successfully!');
          setEditingDepartment(null);
        } else {
          await api('/departments', {
            method: 'POST',
            body: JSON.stringify(departmentData)
          });

          setSuccess('Department added successfully!');
        }
      }

      if (page === 'Purchase Orders') {
        if (!form.supplierId || !form.supplierName) {
          throw new Error('Please select a supplier.');
        }

        if (form.requisitionId) {
          await api(`/purchase-orders/from-requisition/${form.requisitionId}`, {
            method: 'POST',
            body: JSON.stringify({
              supplierName: form.supplierName,
              supplierId: Number(form.supplierId),
              expectedDeliveryDate: form.expectedDeliveryDate || null
            })
          });
        } else {
          if (!form.itemName?.trim()) {
            throw new Error('Please enter an item name.');
          }

          if (Number(form.quantity) < 1) {
            throw new Error('Quantity must be at least 1.');
          }

          if (Number(form.totalAmount) <= 0) {
            throw new Error('Total amount must be greater than zero.');
          }

          await api('/purchase-orders', {
            method: 'POST',
            body: JSON.stringify({
              orderNumber: form.orderNumber || `PO-${Date.now()}`,
              supplierName: form.supplierName,
              supplierId: Number(form.supplierId),
              itemName: form.itemName.trim(),
              quantity: Number(form.quantity || 1),
              totalAmount: Number(form.totalAmount || 0),
              expectedDeliveryDate: form.expectedDeliveryDate || null,
              status: 'APPROVED'
            })
          });
        }

        setSuccess('Purchase order created successfully!');
      }

      setForm({});
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function action(path, method = 'PUT', body) {
    setError('');
    setSuccess('');

    try {
      await api(path, {
        method,
        body: body ? JSON.stringify(body) : undefined
      });

      await load();
      setSuccess('Action completed successfully!');
    } catch (e) {
      setError(e.message);
    }
  }

  async function viewPOHistory(row) {
    try {
      const events = await api(`/purchase-orders/${row.id}/history`);
      setPoEvents(Array.isArray(events) ? events : []);
      setPoDetails(row);
    } catch (e) {
      setError(e.message);
    }
  }

  async function updateDelivery(row) {
    const remaining =
      Number(row.quantity || 0) - Number(row.deliveredQuantity || 0);

    if (remaining <= 0) {
      setError('This purchase order is already fully delivered.');
      return;
    }

    const trackingNumber = window.prompt(
      'Enter shipment tracking number:',
      row.trackingNumber || ''
    );

    if (trackingNumber === null) return;

    const expectedDeliveryDate = window.prompt(
      'Expected delivery date (YYYY-MM-DD), leave blank to clear:',
      row.expectedDeliveryDate || ''
    );

    if (expectedDeliveryDate === null) return;

    const receivedQuantity = window.prompt(
      `Enter quantity received in this delivery (1-${remaining}):`,
      String(remaining)
    );

    if (receivedQuantity === null) return;

    const received = Number(receivedQuantity);

    if (
      !Number.isInteger(received) ||
      received < 1 ||
      received > remaining
    ) {
      setError(`Enter a quantity between 1 and ${remaining}.`);
      return;
    }

    const notes = window.prompt(
      'Delivery notes:',
      row.deliveryNotes || ''
    );

    if (notes === null) return;

    await action(
      `/purchase-orders/${row.id}/delivery`,
      'PUT',
      {
        trackingNumber,
        expectedDeliveryDate: expectedDeliveryDate || null,
        receivedQuantity: received,
        notes
      }
    );
  }

  async function deletePurchaseOrder(id) {
    const confirmed = window.confirm(
      `Are you sure you want to delete purchase order #${id}? This action cannot be undone.`
    );

    if (!confirmed) return;

    await action(`/purchase-orders/${id}`, 'DELETE');

    if (poDetails?.id === id) {
      setPoDetails(null);
      setPoEvents([]);
    }
  }

  function editSupplier(supplier) {
    setEditingSupplier(supplier);

    setForm({
      supplierName: supplier.supplierName || '',
      companyName: supplier.companyName || '',
      email: supplier.email || '',
      phone: supplier.phone || '',
      address: supplier.address || '',
      status: supplier.status || 'ACTIVE'
    });

    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelSupplierEdit() {
    setEditingSupplier(null);
    setForm({});
    setError('');
    setSuccess('');
  }

  function editRule(rule) {
    setEditingRule(rule);

    setForm({
      departmentId: rule.department?.id ?? rule.departmentId ?? '',
      approverId: rule.approver?.id ?? rule.approverId ?? '',
      approvalLevel: rule.approvalLevel ?? 1,
      minimumAmount: rule.minimumAmount ?? '',
      maximumAmount: rule.maximumAmount ?? '',
      status: rule.status || 'ACTIVE'
    });

    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelRuleEdit() {
    setEditingRule(null);
    setForm({});
    setError('');
    setSuccess('');
  }

  function editDepartment(department) {
    setEditingDepartment(department);

    setForm({
      name: department.name || '',
      description: department.description || ''
    });

    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelDepartmentEdit() {
    setEditingDepartment(null);
    setForm({});
    setError('');
    setSuccess('');
  }

  async function deleteRule(id) {
    const confirmed = window.confirm(
      `Are you sure you want to delete approval rule #${id}?`
    );

    if (!confirmed) return;

    await action(`/approval-rules/${id}`, 'DELETE');

    if (editingRule?.id === id) {
      cancelRuleEdit();
    }
  }

  async function deleteSupplier(id) {
    const confirmed = window.confirm(
      `Are you sure you want to delete supplier #${id}? This action cannot be undone.`
    );

    if (!confirmed) return;

    await action(`/suppliers/${id}`, 'DELETE');

    if (editingSupplier?.id === id) {
      cancelSupplierEdit();
    }
  }

  async function deleteDepartment(id) {
    const confirmed = window.confirm(
      `Are you sure you want to delete department #${id}? This action cannot be undone.`
    );

    if (!confirmed) return;

    await action(`/departments/${id}`, 'DELETE');

    if (editingDepartment?.id === id) {
      cancelDepartmentEdit();
    }
  }

  async function deleteRequisition(id) {
    const confirmed = window.confirm(
      `Are you sure you want to delete requisition #${id}?`
    );

    if (!confirmed) return;

    await action(`/requisitions/${id}`, 'DELETE');
  }

  function getReportRows() {
    return data.requisitions.map(row => ({
      'Request ID': row.id ?? '',
      'Item': row.itemName ?? '',
      'Quantity': Number(row.quantity || 0),
      'Amount (INR)': Number(row.amount || 0),
      'Department': row.departmentName ?? '',
      'Status': row.status ?? '',
      'Approval Level': row.currentApprovalLevel ?? '',
      'Workflow Status': row.workflowStatus ?? '',
      'Requested By': row.requestedBy ?? ''
    }));
  }

  function downloadExcelReport() {
    const requestRows = getReportRows();
    const supplierRows = data.suppliers.map(row => ({
      'Supplier ID': row.id ?? '',
      'Supplier Name': row.supplierName || row.companyName || row.name || '',
      'Email': row.email ?? '',
      'Phone': row.phone ?? '',
      'Status': row.status ?? ''
    }));
    const orderRows = data.orders.map(row => ({
      'PO ID': row.id ?? '',
      'PO Number': row.orderNumber ?? '',
      'Supplier': resolveSupplierName(row.supplierName, row.supplierId),
      'Item': row.itemName ?? '',
      'Quantity': Number(row.quantity || 0),
      'Total Amount (INR)': Number(row.totalAmount || 0),
      'Status': row.status ?? ''
    }));

    const workbook = XLSX.utils.book_new();
    const addSheet = (name, rows, headers) => {
      const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [Object.fromEntries(headers.map(h => [h, '']))]);
      XLSX.utils.book_append_sheet(workbook, worksheet, name);
    };
    addSheet('Summary', [{
      'Total Requests': stats.total,
      'Pending Requests': stats.pending,
      'Approved Requests': stats.approved,
      'Rejected Requests': stats.rejected,
      'Total Suppliers': data.suppliers.length,
      'Total Purchase Orders': data.orders.length
    }], ['Total Requests', 'Pending Requests', 'Approved Requests', 'Rejected Requests', 'Total Suppliers', 'Total Purchase Orders']);
    addSheet('Requisitions', requestRows, ['Request ID', 'Item', 'Quantity', 'Amount (INR)', 'Department', 'Status', 'Approval Level', 'Workflow Status', 'Requested By']);
    addSheet('Suppliers', supplierRows, ['Supplier ID', 'Supplier Name', 'Email', 'Phone', 'Status']);
    addSheet('Purchase Orders', orderRows, ['PO ID', 'PO Number', 'Supplier', 'Item', 'Quantity', 'Total Amount (INR)', 'Status']);
    XLSX.writeFile(workbook, 'procureflow-report.xlsx');
    setSuccess('Excel report downloaded successfully.');
  }

  function downloadPdfReport() {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(18);
    doc.text('ProcureFlow - Procurement Report', 14, 16);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 23);
    doc.text(`Requests: ${stats.total} | Pending: ${stats.pending} | Approved: ${stats.approved} | Rejected: ${stats.rejected}`, 14, 30);
    autoTable(doc, {
      startY: 36,
      head: [['ID', 'Item', 'Qty', 'Amount (INR)', 'Department', 'Status', 'Workflow', 'Requested By']],
      body: data.requisitions.map(row => [
        row.id ?? '', row.itemName ?? '', row.quantity ?? '', row.amount ?? '',
        row.departmentName ?? '', row.status ?? '', row.workflowStatus ?? '', row.requestedBy ?? ''
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [22, 101, 52] }
    });
    doc.save('procureflow-report.pdf');
    setSuccess('PDF report downloaded successfully.');
  }

  const stats = useMemo(() => ({
    total: data.requisitions.length,

    pending: data.requisitions.filter(
      item => item.status === 'PENDING'
    ).length,

    approved: data.requisitions.filter(
      item => item.status === 'APPROVED'
    ).length,

    rejected: data.requisitions.filter(
      item => item.status === 'REJECTED'
    ).length
  }), [data.requisitions]);

  const statusChart = [
    { name: 'Approved', value: stats.approved },
    { name: 'Pending', value: stats.pending },
    { name: 'Rejected', value: stats.rejected }
  ].filter(item => item.value > 0);

  const departmentChart = Object.values(
    data.requisitions.reduce((acc, item) => {
      const name = item.departmentName || 'Other';

      if (!acc[name]) {
        acc[name] = {
          department: name,
          requests: 0
        };
      }

      acc[name].requests += 1;
      return acc;
    }, {})
  );

  const spendChart = Object.values(
    data.orders.reduce((acc, item) => {
      const name = resolveSupplierName(
        item.supplierName,
        item.supplierId
      );

      if (!acc[name]) {
        acc[name] = {
          supplier: name,
          spend: 0
        };
      }

      acc[name].spend += Number(item.totalAmount || 0);

      return acc;
    }, {})
  );

  const quantityChart = data.requisitions.map(item => ({
    item: item.itemName || `Request ${item.id}`,
    quantity: Number(item.quantity || 0)
  }));

  if (!user) {
    return (
      <main className="login">
        <form className="login-card" onSubmit={signIn}>
          <div className="login-brand">
            <h1>ProcureFlow</h1>
            <p>Smarter Purchasing.<br />Better Management.</p>
            <small>Enterprise Procurement Suite</small>
          </div>

          <div className="login-form-content">
            <div className="logo">PF</div>
            <h2>Welcome Back!</h2>
            <p>Sign in to access your procurement workspace.</p>

            <label>
              Username
              <input
                autoComplete="username"
                value={login.username}
                onChange={e =>
                  setLogin({ ...login, username: e.target.value })
                }
              />
            </label>

            <div className="password-field" style={{ width: '100%', marginBottom: '16px' }}>
              <label htmlFor="procureflow-login-password" style={{ display: 'block', marginBottom: '8px' }}>
                Password
              </label>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'stretch',
                  gap: '8px',
                  width: '100%'
                }}
              >
                <input
                  id="procureflow-login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={login.password}
                  onChange={e =>
                    setLogin({ ...login, password: e.target.value })
                  }
                  style={{
                    flex: '1 1 auto',
                    width: '0',
                    minWidth: '0',
                    boxSizing: 'border-box'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(current => !current)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: '0 0 76px',
                    width: '76px',
                    minWidth: '76px',
                    padding: '10px 12px',
                    margin: '0',
                    border: '1px solid #243b80',
                    borderRadius: '6px',
                    backgroundColor: '#243b80',
                    color: '#ffffff',
                    fontWeight: '600',
                    cursor: 'pointer',
                    visibility: 'visible',
                    opacity: '1',
                    position: 'static'
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div style={{
              margin: '4px 0 16px',
              padding: '12px',
              border: '1px solid #e1e8ef',
              borderRadius: '10px',
              background: '#f8fafc'
            }}>
              <div style={{
                fontSize: '14px',
                fontWeight: 700,
                color: '#243b55',
                marginBottom: '9px'
              }}>
                Select Your Role
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '8px',
                width: '100%'
              }}>
                {[
                  { value: 'EMPLOYEE', label: 'Employee', username: 'employee', symbol: '👤' },
                  { value: 'MANAGER', label: 'Manager', username: 'manager', symbol: '👥' },
                  { value: 'FINANCE_OFFICER', label: 'Finance Officer', username: 'finance', symbol: '₹' },
                  { value: 'ADMIN', label: 'Admin', username: 'admin', symbol: '⚙' }
                ].map(option => {
                  const active = selectedRole === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedRole(option.value);
                        setLogin({ username: option.username, password: 'Procure@123' });
                        setError('');
                      }}
                      style={{
                        appearance: 'none',
                        WebkitAppearance: 'none',
                        display: 'flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'flex-start',
                        gap: '9px',
                        width: '100%',
                        minWidth: 0,
                        minHeight: '48px',
                        margin: 0,
                        padding: '8px 10px',
                        border: active ? '1.5px solid #197887' : '1px solid #d9e1e8',
                        borderRadius: '8px',
                        background: active ? '#edf8f9' : '#ffffff',
                        color: '#243b55',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        fontSize: '13px',
                        fontWeight: 600,
                        lineHeight: 1.25,
                        textAlign: 'left',
                        boxSizing: 'border-box',
                        boxShadow: active ? '0 0 0 1px rgba(25,120,135,0.08)' : 'none'
                      }}
                    >
                      <span aria-hidden="true" style={{ fontSize: '17px', lineHeight: 1, flex: '0 0 auto' }}>{option.symbol}</span>
                      <span style={{ minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{option.label}</span>
                      <span aria-hidden="true" style={{
                        marginLeft: 'auto',
                        flex: '0 0 15px',
                        width: '15px',
                        height: '15px',
                        borderRadius: '50%',
                        border: active ? '5px solid #197887' : '1.5px solid #9aa7b4',
                        boxSizing: 'border-box'
                      }} />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <p className="error">{error}</p>}

            <button disabled={busy}>
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </div>
        </form>
      </main>
    );
  }

  const rows =
    page === 'Requisitions'
      ? data.requisitions
      : page === 'Suppliers'
      ? data.suppliers
      : page === 'Departments'
      ? data.departments
      : page === 'Approval Rules'
      ? data.approvalRules
      : data.orders;

  const columns =
    page === 'Requisitions'
      ? [
          'id',
          'itemName',
          'quantity',
          'amount',
          'departmentName',
          'status',
          'currentApprovalLevel',
          'workflowStatus',
          'currentApprover',
          'requestedBy'
        ]
      : page === 'Suppliers'
      ? ['id', 'supplierName', 'companyName', 'email', 'phone', 'status']
      : page === 'Departments'
      ? ['id', 'name', 'description']
      : page === 'Approval Rules'
      ? [
          'id',
          'department',
          'approver',
          'approvalLevel',
          'minimumAmount',
          'maximumAmount',
          'status'
        ]
      : [
          'id',
          'orderNumber',
          'supplierName',
          'itemName',
          'quantity',
          'deliveredQuantity',
          'totalAmount',
          'requisitionId',
          'expectedDeliveryDate',
          'trackingNumber',
          'status'
        ];

  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span>PF</span>
          <div>
            <b>ProcureFlow</b>
            <small>Enterprise Suite</small>
          </div>
        </div>

        <nav>
          {visibleSections.map(section => (
            <button
              key={section}
              className={
                (
                  page === section ||
                  (section === 'Supplier Management' && page === 'Suppliers') ||
                  (section === 'Procurement Requests' && page === 'Requisitions') ||
                  (section === 'Purchase Order Management' && page === 'Purchase Orders')
                ) ? 'active' : ''
              }
              onClick={() => {
                setPage(
                  section === 'Supplier Management'
                    ? 'Suppliers'
                    : section === 'Procurement Requests'
                    ? 'Requisitions'
                    : section === 'Purchase Order Management'
                    ? 'Purchase Orders'
                    : section
                );

                setForm({});
                setEditingSupplier(null);
                setEditingRule(null);
                setEditingDepartment(null);
                setError('');
                setSuccess('');
              }}
            >
              {section}
            </button>
          ))}
        </nav>

        <div className="sidebottom">
          <b>{user.username}</b>
          <small>{role}</small>
          <button className="logout" onClick={logout}>
            Log out
          </button>
        </div>
      </aside>

      <main className="main">
        <header>
          <div>
            <small>WORKSPACE / {page.toUpperCase()}</small>
            <h1>
              {
                page === 'Dashboard'
                  ? 'Procurement Overview'
                  : page === 'Suppliers'
                  ? 'Supplier Management'
                  : page === 'Requisitions'
                  ? 'Procurement Requests'
                  : page === 'Purchase Orders'
                  ? 'Purchase Order Management'
                  : page
              }
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="light" onClick={load}>
              ↻ Refresh
            </button>
            <button
              className="light"
              onClick={() => {
                setPage('Notifications');
                loadNotifications();
              }}
            >
              🔔 Notifications
              {unreadCount > 0 && (
                <span style={{
                  marginLeft: 8,
                  background: '#dc2626',
                  color: '#fff',
                  borderRadius: 999,
                  padding: '2px 7px',
                  fontSize: 11
                }}>
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {error && <div className="alert">{error}</div>}

        {success && (
          <div className="alert" style={{ color: '#15803d' }}>
            {success}
          </div>
        )}

        {page === 'Approval Center' && (
          <section className="video-page">
            <div className="welcome-banner">
              <div>
                <h2>Approval Center</h2>
                <p>Review requests assigned to you and move procurement forward.</p>
              </div>
              <span className="pill-count">
                {
                  data.requisitions.filter(
                    r => r.status === 'PENDING' &&
                    r.currentApprover === user.username
                  ).length
                } awaiting
              </span>
            </div>

            <div className="panel">
              <h3>Requests Awaiting My Approval</h3>
              <Table
                rows={data.requisitions.filter(
                  r => r.status === 'PENDING' &&
                  r.currentApprover === user.username
                )}
                columns={[
                  'id',
                  'itemName',
                  'departmentName',
                  'amount',
                  'currentApprovalLevel',
                  'requestedBy'
                ]}
                page="Approval Center"
                canApprove={canApprove}
                onApprove={(row, status) =>
                  action(
                    `/requisitions/${row.id}/${status === 'APPROVED' ? 'approve' : 'reject'}`
                  )
                }
              />
            </div>
          
            <div className="panel">
              <h3>Approved Requests — Digital Certificates</h3>
              <p className="muted">
                Download approval certificates and verify completed approvals.
              </p>
              <Table
                rows={data.requisitions.filter(
                  r => r.status === 'APPROVED'
                )}
                columns={[
                  'id',
                  'itemName',
                  'departmentName',
                  'amount',
                  'requestedBy',
                  'processedBy'
                ]}
                page="Approval Certificates"
                onDownloadCertificate={async row => {
                  try {
                    await downloadApprovalCertificate(row.id);
                  } catch (error) {
                    window.alert(error.message || 'Certificate download failed.');
                  }
                }}
                onVerifyCertificate={async row => {
                  try {
                    await verifyApprovalCertificate(row.id);
                  } catch (error) {
                    window.alert(error.message || 'Certificate verification failed.');
                  }
                }}
              />
            </div>
          </section>
        )}

        {page === 'Workflow History' && (
          <section className="video-page">
            <div className="welcome-banner">
              <div>
                <h2>Workflow History</h2>
                <p>Track all approval and requisition events in chronological order.</p>
              </div>
            </div>

            <div className="panel">
              <h3>Recent Workflow Activity</h3>

              {!data.workflowHistory.length ? (
                <p className="muted">
                  No workflow events yet. Submit a requisition to begin tracking its history.
                </p>
              ) : (
                <div className="history-list">
                  {data.workflowHistory.map(event => (
                    <article className="history-item" key={event.id}>
                      <span className="history-dot" />
                      <div>
                        <b>{event.action?.replaceAll('_', ' ')}</b>
                        <p>
                          Requisition #{event.requisitionId} · {event.itemName || 'Request'}
                        </p>
                        <small>
                          {event.actor || 'System'} ·{' '}
                          {event.createdAt
                            ? new Date(event.createdAt).toLocaleString()
                            : '—'}
                        </small>
                        {event.comments && (
                          <small className="history-note">{event.comments}</small>
                        )}
                      </div>
                      <span className="status-chip">{event.toStatus || '—'}</span>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {page === 'Notifications' && (
          <section className="video-page">
            <div className="welcome-banner">
              <div>
                <h2>Notifications</h2>
                <p>Stay updated on approvals, purchase orders and supplier activity.</p>
              </div>
              <span className="pill-count">{unreadCount} unread</span>
            </div>

            <div className="panel">
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap'
              }}>
                <h3>Notification History</h3>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="light" onClick={loadNotifications}>
                    ↻ Refresh
                  </button>
                  <button
                    className="light"
                    onClick={markAllNotificationsRead}
                    disabled={unreadCount === 0}
                  >
                    Mark all as read
                  </button>
                </div>
              </div>

              {notificationsLoading && notifications.length === 0 ? (
                <p>Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="muted">No notifications yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {notifications.map(notification => (
                    <article
                      key={notification.id}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: 10,
                        padding: 14,
                        background: notification.read ? '#fff' : '#f0f9ff'
                      }}
                    >
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                        flexWrap: 'wrap'
                      }}>
                        <div>
                          <h3 style={{ margin: '0 0 6px' }}>
                            {notification.title}
                          </h3>
                          <p style={{ margin: '0 0 8px' }}>
                            {notification.message}
                          </p>
                          <small>
                            {notification.type || 'GENERAL'}
                            {' · '}
                            {notification.createdAt
                              ? new Date(notification.createdAt).toLocaleString()
                              : ''}
                          </small>
                        </div>

                        {!notification.read && (
                          <button
                            className="light"
                            onClick={() => markNotificationRead(notification.id)}
                          >
                            Mark as read
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {page === 'Supplier Performance' && (() => {
          const grouped = Object.values(
            data.orders.reduce((acc, po) => {
              const key = resolveSupplierName(
                po.supplierName,
                po.supplierId
              );

              if (!acc[key]) {
                acc[key] = {
                  supplier: key,
                  orders: 0,
                  delivered: 0,
                  pending: 0,
                  spend: 0
                };
              }

              acc[key].orders++;

              if (po.status === 'DELIVERED') {
                acc[key].delivered++;
              } else if (po.status !== 'CANCELLED') {
                acc[key].pending++;
              }

              acc[key].spend += Number(po.totalAmount || 0);

              return acc;
            }, {})
          ).map(x => ({
            ...x,
            fulfillment: x.orders
              ? Math.round((x.delivered / x.orders) * 100)
              : 0
          }));

          const delivered = data.orders.filter(
            p => p.status === 'DELIVERED'
          ).length;

          const avg = grouped.length
            ? Math.round(
                grouped.reduce((a, b) => a + b.fulfillment, 0) / grouped.length
              )
            : 0;

          return (
            <section className="video-page">
              <div className="welcome-banner">
                <div>
                  <h2>Supplier Delivery Performance</h2>
                  <p>Monitor fulfillment progress and supplier spend.</p>
                </div>
                <button className="light" onClick={load}>
                  Refresh Data
                </button>
              </div>

              <div className="cards performance-cards">
                {[
                  ['Total Suppliers', data.suppliers.length],
                  ['Purchase Orders', data.orders.length],
                  ['Delivered Orders', delivered],
                  ['Average Fulfillment', `${avg}%`]
                ].map(([label, value]) => (
                  <div className="stat" key={label}>
                    <small>{label}</small>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>

              <div className="panel chart-panel">
                <h3>Supplier Performance Comparison</h3>

                {grouped.length ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={grouped}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="supplier" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip formatter={v => `${v}%`} />
                      <Legend />
                      <Bar
                        dataKey="fulfillment"
                        name="Fulfillment %"
                        fill="#243b80"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="muted">
                    Purchase orders will populate supplier performance automatically.
                  </p>
                )}
              </div>

              <div className="panel">
                <h3>Supplier Delivery Summary</h3>
                <Table
                  rows={grouped}
                  columns={[
                    'supplier',
                    'orders',
                    'delivered',
                    'pending',
                    'fulfillment',
                    'spend'
                  ]}
                  page="Supplier Performance"
                />
              </div>
            </section>
          );
        })()}

        {page === 'Dashboard' && (
          <>
            <div className="welcome-banner">
              <div>
                <h2>Welcome back, {user.username}!</h2>
                <p>
                  Manage your suppliers, procurement requests and approval workflows from one place.
                </p>
              </div>
              {role !== 'FINANCE_OFFICER' && (
                <button
                  onClick={() => {
                    setPage('Create Request');
                    setForm({});
                  }}
                >
                  + Create New Request
                </button>
              )}
            </div>

            <h3 className="section-heading">Procurement Overview</h3>

            <div className="cards dashboard-kpis">
              {[
                ['Total Requests', stats.total],
                ['Pending Approvals', stats.pending],
                ['Approved Requests', stats.approved],
                ['Rejected Requests', stats.rejected],
                [
                  'Active Suppliers',
                  data.suppliers.filter(s => s.status !== 'INACTIVE').length
                ],
                [
                  'Approved Procurement Value',
                  `₹${data.orders
                    .filter(o => o.status !== 'CANCELLED')
                    .reduce((sum, o) => sum + Number(o.totalAmount || 0), 0)
                    .toLocaleString('en-IN')}`
                ]
              ].map(([label, value]) => (
                <div className="stat" key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            <div className="chart-grid">
              <div className="panel chart-panel">
                <h3>Requisition Status</h3>

                {statusChart.length === 0 ? (
                  <p className="muted">No requisition data available yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <PieChart>
                      <Pie
                        data={statusChart}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={90}
                        label
                      >
                        {statusChart.map(entry => (
                          <Cell
                            key={entry.name}
                            fill={
                              CHART_COLORS[
                                ['Approved', 'Pending', 'Rejected'].indexOf(entry.name)
                              ]
                            }
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="panel chart-panel">
                <h3>Department-wise Requests</h3>

                {departmentChart.length === 0 ? (
                  <p className="muted">No department request data available yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={departmentChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar
                        dataKey="requests"
                        name="Requests"
                        fill="#6366f1"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="panel chart-panel">
                <h3>Purchase Order Spend by Supplier</h3>

                {spendChart.length === 0 ? (
                  <p className="muted">No purchase order spend data available yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={spendChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="supplier" />
                      <YAxis />
                      <Tooltip
                        formatter={value =>
                          `₹${Number(value).toLocaleString('en-IN')}`
                        }
                      />
                      <Bar
                        dataKey="spend"
                        name="Spend"
                        fill="#0ea5e9"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>

              <div className="panel chart-panel">
                <h3>Requested Item Quantities</h3>

                {quantityChart.length === 0 ? (
                  <p className="muted">No item quantity data available yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={quantityChart}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="item" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="quantity"
                        name="Quantity"
                        stroke="#8b5cf6"
                        strokeWidth={3}
                        activeDot={{ r: 7 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="panel modules-panel">
              <h3>Procurement Modules</h3>
              <div className="module-grid">
                {[
                  ['Supplier Management', 'Manage suppliers and supplier records', 'Suppliers'],
                  ['Procurement Requests', 'Create and monitor requests', 'Requisitions'],
                  ['Approval Center', 'Review assigned approvals', 'Approval Center'],
                  ['Workflow History', 'View request audit trail', 'Workflow History'],
                  ['Purchase Order Management', 'Track PO lifecycle and delivery', 'Purchase Orders'],
                  ['Supplier Performance', 'Compare supplier fulfillment', 'Supplier Performance'],
                  ['Supplier Risk Prediction', 'Assess supplier delivery, quality and compliance risks', 'Supplier Risk Prediction'],
                  ['Budget Management', 'Allocate and monitor departmental budgets', 'Budget Management'],
                  ['Inventory & Stock Management', 'Manage items, stock levels and movements', 'Inventory & Stock Management'],
                  ['Document Management', 'Upload, download and manage purchase order documents', 'Document Management'],
                  ['Procurement Forecasting', 'Predict upcoming procurement demand and spending', 'Procurement Forecasting']
                ].filter(([name]) => visibleSections.includes(name)).map(([name, desc, target]) => (
                  <button
                    key={name}
                    className="module-tile"
                    onClick={() => setPage(target)}
                  >
                    <b>{name}</b>
                    <small>{desc}</small>
                    <span>Open module →</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3>Recent Requisitions</h3>
              <Table
                rows={data.requisitions.slice(-5).reverse()}
                columns={['id', 'itemName', 'departmentName', 'quantity', 'status']}
              />
            </div>
          </>
        )}

        {page !== 'Dashboard' &&
          page !== 'AI Procurement Insights' &&
          page !== 'Reports' &&
          page !== 'Approval Center' &&
          page !== 'Workflow History' &&
          page !== 'Supplier Performance' &&
          page !== 'Supplier Compliance' &&
          page !== 'Supplier Risk Prediction' &&
          page !== 'Budget Management' &&
          page !== 'Inventory & Stock Management' &&
          page !== 'Audit Logs' &&
          page !== 'Notifications' &&
          page !== 'Document Management' &&
          page !== 'Procurement Forecasting' && (
            <>
              <div className="panel">
                <h3>
                  {
                    page === 'Suppliers' && editingSupplier
                      ? 'Edit Supplier'
                      : page === 'Approval Rules' && editingRule
                      ? 'Edit Approval Rule'
                      : page === 'Departments' && editingDepartment
                      ? 'Edit Department'
                      : `Add ${
                          page === 'Create Request'
                            ? 'Requisition'
                            : page === 'Purchase Orders'
                            ? 'Purchase Order'
                            : page === 'Approval Rules'
                            ? 'Approval Rule'
                            : page.slice(0, -1)
                        }`
                  }
                </h3>

                <form className="entry" onSubmit={submit}>
                  {(page === 'Requisitions' || page === 'Create Request') && (
                    <>
                      <input
                        required
                        placeholder="Item name"
                        value={form.itemName || ''}
                        onChange={e =>
                          setForm({ ...form, itemName: e.target.value })
                        }
                      />

                      <input
                        required
                        type="number"
                        min="1"
                        placeholder="Quantity"
                        value={form.quantity || ''}
                        onChange={e =>
                          setForm({ ...form, quantity: e.target.value })
                        }
                      />

                      <input
                        required
                        placeholder="Department"
                        value={form.departmentName || ''}
                        onChange={e =>
                          setForm({ ...form, departmentName: e.target.value })
                        }
                      />

                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Total purchase amount (₹)"
                        value={form.amount || ''}
                        onChange={e =>
                          setForm({ ...form, amount: e.target.value })
                        }
                      />

                      <input
                        placeholder="Description"
                        value={form.description || ''}
                        onChange={e =>
                          setForm({ ...form, description: e.target.value })
                        }
                      />
                    </>
                  )}

                  {page === 'Approval Rules' && (
                    <>
                      <label>
                        Department
                        <select
                          required
                          value={form.departmentId || ''}
                          onChange={e =>
                            setForm({ ...form, departmentId: e.target.value })
                          }
                        >
                          <option value="">Select Department</option>
                          {data.departments.map(department => (
                            <option key={department.id} value={department.id}>
                              {department.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Select Approver
                        <select
                          required
                          value={form.approverId || ''}
                          onChange={e =>
                            setForm({ ...form, approverId: e.target.value })
                          }
                        >
                          <option value="">Select an approver</option>
                          <option value="1">Admin (ID: 1)</option>
                          <option value="2">Manager (ID: 2)</option>
                          <option value="3">Employee (ID: 3)</option>
                        </select>
                      </label>

                      <label>
                        Approval Level
                        <input
                          required
                          type="number"
                          min="1"
                          placeholder="Example: 1"
                          value={form.approvalLevel || ''}
                          onChange={e =>
                            setForm({ ...form, approvalLevel: e.target.value })
                          }
                        />
                      </label>

                      <label>
                        Minimum Amount (₹)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={form.minimumAmount ?? ''}
                          onChange={e =>
                            setForm({ ...form, minimumAmount: e.target.value })
                          }
                        />
                      </label>

                      <label>
                        Maximum Amount (₹)
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="50000"
                          value={form.maximumAmount ?? ''}
                          onChange={e =>
                            setForm({ ...form, maximumAmount: e.target.value })
                          }
                        />
                      </label>

                      <label>
                        Status
                        <select
                          value={form.status || 'ACTIVE'}
                          onChange={e =>
                            setForm({ ...form, status: e.target.value })
                          }
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="INACTIVE">INACTIVE</option>
                        </select>
                      </label>
                    </>
                  )}

                  {page === 'Suppliers' && (
                    <>
                      <input
                        required
                        placeholder="Supplier name"
                        value={form.supplierName || ''}
                        onChange={e =>
                          setForm({ ...form, supplierName: e.target.value })
                        }
                      />

                      <input
                        placeholder="Company"
                        value={form.companyName || ''}
                        onChange={e =>
                          setForm({ ...form, companyName: e.target.value })
                        }
                      />

                      <input
                        required
                        type="email"
                        placeholder="Email"
                        value={form.email || ''}
                        onChange={e =>
                          setForm({ ...form, email: e.target.value })
                        }
                      />

                      <input
                        type="tel"
                        placeholder="Phone"
                        value={form.phone || ''}
                        onChange={e =>
                          setForm({ ...form, phone: e.target.value })
                        }
                      />

                      <input
                        placeholder="Address"
                        value={form.address || ''}
                        onChange={e =>
                          setForm({ ...form, address: e.target.value })
                        }
                      />
                    </>
                  )}

                  {page === 'Departments' && (
                    <>
                      <input
                        required
                        placeholder="Department name"
                        value={form.name || ''}
                        onChange={e =>
                          setForm({ ...form, name: e.target.value })
                        }
                      />

                      <input
                        placeholder="Description"
                        value={form.description || ''}
                        onChange={e =>
                          setForm({ ...form, description: e.target.value })
                        }
                      />
                    </>
                  )}

                  {page === 'Purchase Orders' && (
                    <>
                      <label>
                        Approved Requisition (optional)
                        <select
                          value={form.requisitionId || ''}
                          onChange={e => {
                            const req = data.requisitions.find(
                              r => String(r.id) === e.target.value
                            );

                            setForm({
                              ...form,
                              requisitionId: e.target.value,
                              itemName: req?.itemName || '',
                              quantity: req?.quantity || '',
                              totalAmount: req?.amount || ''
                            });
                          }}
                        >
                          <option value="">Create manual PO</option>
                          {data.requisitions
                            .filter(
                              r =>
                                r.status === 'APPROVED' &&
                                !data.orders.some(
                                  o => Number(o.requisitionId) === Number(r.id)
                                )
                            )
                            .map(r => (
                              <option key={r.id} value={r.id}>
                                REQ-{r.id} · {r.itemName} · ₹
                                {Number(r.amount || 0).toLocaleString('en-IN')}
                              </option>
                            ))}
                        </select>
                      </label>

                      <label>
                        Supplier
                        <select
                          required
                          value={form.supplierId || ''}
                          onChange={e => {
                            const sup = data.suppliers.find(
                              x => String(x.id) === e.target.value
                            );

                            setForm({
                              ...form,
                              supplierId: e.target.value,
                              supplierName:
                                sup?.supplierName ||
                                sup?.companyName ||
                                sup?.name ||
                                ''
                            });
                          }}
                        >
                          <option value="">Select Supplier</option>
                          {data.suppliers.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.supplierName ||
                                s.companyName ||
                                s.name ||
                                `Supplier ${s.id}`}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label>
                        Expected Delivery Date
                        <input
                          type="date"
                          value={form.expectedDeliveryDate || ''}
                          onChange={e =>
                            setForm({
                              ...form,
                              expectedDeliveryDate: e.target.value
                            })
                          }
                        />
                      </label>

                      {!form.requisitionId && (
                        <>
                          <input
                            placeholder="PO number (auto if blank)"
                            value={form.orderNumber || ''}
                            onChange={e =>
                              setForm({ ...form, orderNumber: e.target.value })
                            }
                          />

                          <input
                            required
                            placeholder="Item"
                            value={form.itemName || ''}
                            onChange={e =>
                              setForm({ ...form, itemName: e.target.value })
                            }
                          />

                          <input
                            required
                            type="number"
                            min="1"
                            placeholder="Quantity"
                            value={form.quantity || ''}
                            onChange={e =>
                              setForm({ ...form, quantity: e.target.value })
                            }
                          />

                          <input
                            required
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="Total amount"
                            value={form.totalAmount || ''}
                            onChange={e =>
                              setForm({ ...form, totalAmount: e.target.value })
                            }
                          />
                        </>
                      )}
                    </>
                  )}

                  <button disabled={busy}>
                    {
                      busy
                        ? 'Saving...'
                        : editingSupplier || editingRule || editingDepartment
                        ? 'Save Changes'
                        : 'Save'
                    }
                  </button>

                  {page === 'Suppliers' && editingSupplier && (
                    <button
                      type="button"
                      className="light"
                      onClick={cancelSupplierEdit}
                    >
                      Cancel
                    </button>
                  )}

                  {page === 'Approval Rules' && editingRule && (
                    <button
                      type="button"
                      className="light"
                      onClick={cancelRuleEdit}
                    >
                      Cancel
                    </button>
                  )}

                  {page === 'Departments' && editingDepartment && (
                    <button
                      type="button"
                      className="light"
                      onClick={cancelDepartmentEdit}
                    >
                      Cancel
                    </button>
                  )}
                </form>
              </div>

              {page !== 'Create Request' && (
                <div className="panel">
                  <h3>{page} List</h3>

                  <Table
                    rows={rows}
                    columns={columns}
                    page={page}
                    suppliers={data.suppliers}
                    canApprove={page === 'Requisitions' && canApprove}
                    canDelete={page === 'Requisitions' && canDelete}
                    canDeletePO={page === 'Purchase Orders' && canDelete}
                    onDeletePO={deletePurchaseOrder}
                    onEditSupplier={editSupplier}
                    onDeleteSupplier={deleteSupplier}
                    onEditRule={editRule}
                    onDeleteRule={deleteRule}
                    onEditDepartment={editDepartment}
                    onDeleteDepartment={deleteDepartment}
                    onApprove={(row, status) =>
                      action(
                        `/requisitions/${row.id}/${status === 'APPROVED' ? 'approve' : 'reject'}`
                      )
                    }
                    onDelete={deleteRequisition}
                    onUpdateDelivery={updateDelivery}
                    onViewPOHistory={viewPOHistory}
                    action={
                      page === 'Purchase Orders' && canApprove
                        ? (row, status) =>
                            action(
                              `/purchase-orders/${row.id}/status`,
                              'PUT',
                              { status }
                            )
                        : null
                    }
                  />
                </div>
              )}
            </>
          )}

        {page === 'AI Procurement Insights' && (
          <section className="video-page">
            <div className="welcome-banner">
              <div>
                <h2>AI Procurement Insights</h2>
                <p>Data-driven procurement monitoring, risk indicators and recommendations.</p>
              </div>
              <button type="button" onClick={loadInsights} disabled={insightsLoading}>
                {insightsLoading ? 'Analyzing...' : '↻ Refresh Insights'}
              </button>
            </div>

            {insightsLoading && !insights && (
              <div className="panel"><p>Analyzing procurement records...</p></div>
            )}

            {insightsError && <div className="alert">{insightsError}</div>}

            {insights && (
              <>
                <div className="cards dashboard-kpis">
                  {[
                    ['Total Spend', `₹${Number(insights.totalSpend || 0).toLocaleString('en-IN')}`],
                    ['Purchase Orders', Number(insights.totalPurchaseOrders || 0)],
                    ['Requisitions', Number(insights.totalRequisitions || 0)],
                    ['Suppliers', Number(insights.totalSuppliers || 0)],
                    ['Pending Requests', Number(insights.pendingRequests || 0)],
                    ['Requested Amount', `₹${Number(insights.requestedAmount || 0).toLocaleString('en-IN')}`]
                  ].map(([label, value]) => (
                    <div className="stat" key={label}>
                      <small>{label}</small>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>

                <div className="panel chart-panel">
                  <h3>Monthly Procurement Spending</h3>
                  {insights.monthlySpend?.length ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={insights.monthlySpend}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip formatter={value => `₹${Number(value).toLocaleString('en-IN')}`} />
                        <Legend />
                        <Line type="monotone" dataKey="amount" name="Spending" stroke="#243b80" strokeWidth={3} activeDot={{ r: 7 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : <p className="muted">No monthly spending data available.</p>}
                </div>

                <div className="panel chart-panel">
                  <h3>Purchase Order Status</h3>
                  {Object.keys(insights.orderStatuses || {}).length ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie
                          data={Object.entries(insights.orderStatuses).map(([name, value]) => ({ name, value }))}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={95}
                          label
                        >
                          {Object.keys(insights.orderStatuses).map((status, index) => (
                            <Cell key={status} fill={['#16a34a', '#f59e0b', '#ef4444', '#3b82f6'][index % 4]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <p className="muted">No purchase orders available.</p>}
                </div>

                <div className="panel">
                  <h3>Procurement Alerts</h3>
                  {insights.alerts?.length ? (
                    <div className="history-list">
                      {insights.alerts.map((alert, index) => (
                        <article className="history-item" key={`${alert.type || 'alert'}-${index}`}>
                          <span className="history-dot" />
                          <div>
                            <b>{alert.title}</b>
                            <p>{alert.message}</p>
                            <small>Severity: {alert.severity}</small>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : <p className="muted">No procurement alerts detected.</p>}
                </div>

                <div className="panel">
                  <h3>Supplier Risk Indicators</h3>
                  {insights.supplierRisks?.length ? (
                    <div className="tablewrap">
                      <table>
                        <thead><tr><th>Supplier</th><th>Delivery Score</th><th>Quality Score</th><th>Overall Score</th><th>Risk Level</th></tr></thead>
                        <tbody>
                          {insights.supplierRisks.map(supplier => (
                            <tr key={supplier.supplierId}>
                              <td>{supplier.supplierName}</td>
                              <td>{supplier.deliveryScore}%</td>
                              <td>{supplier.qualityScore}%</td>
                              <td>{supplier.overallScore}%</td>
                              <td><span className="status-chip">{supplier.riskLevel}</span></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="muted">No high-risk suppliers identified from available performance scores.</p>}
                </div>

                <div className="panel">
                  <h3>Automatic Recommendations</h3>
                  {insights.recommendations?.length ? insights.recommendations.map((recommendation, index) => (
                    <article className="history-item" key={index}>
                      <span className="history-dot" />
                      <p>{recommendation}</p>
                    </article>
                  )) : <p className="muted">No recommendations available.</p>}
                </div>

                <p className="muted">
                  Last analyzed: {insights.generatedAt ? new Date(insights.generatedAt).toLocaleString() : '—'}
                </p>
              </>
            )}
          </section>
        )}

        {page === 'Procurement Forecasting' && (
          <section className="video-page">
            <div className="welcome-banner">
              <div>
                <h2>Procurement Forecasting</h2>
                <p>
                  Analyze historical procurement demand and estimate
                  spending for the next three months.
                </p>
              </div>

              <button
                type="button"
                onClick={loadForecast}
                disabled={forecastLoading}
              >
                {forecastLoading ? 'Analyzing...' : '↻ Refresh Forecast'}
              </button>
            </div>

            {forecastLoading && !forecast && (
              <div className="panel">
                Loading procurement forecast...
              </div>
            )}

            {forecastError && (
              <div className="panel">
                <p style={{ color: '#dc2626' }}>{forecastError}</p>
                <button type="button" onClick={loadForecast}>
                  Try Again
                </button>
              </div>
            )}

            {forecast && (() => {
              const currency = value =>
                new Intl.NumberFormat('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  maximumFractionDigits: 0
                }).format(Number(value || 0));

              const history = forecast.monthlyHistory || [];
              const predictions =
                forecast.nextThreeMonthsForecast || [];
              const departments = forecast.departmentForecast || [];

              const historyMax = Math.max(
                1,
                ...history.map(x => Number(x.amount || 0))
              );

              const departmentMax = Math.max(
                1,
                ...departments.map(x => Number(x.totalAmount || 0))
              );

              return (
                <>
                  <div className="cards">
                    <div className="stat">
                      <small>Total Procurement Demand</small>
                      <strong>{currency(forecast.totalDemand)}</strong>
                    </div>

                    <div className="stat">
                      <small>Valid Requests</small>
                      <strong>{forecast.validRequests ?? 0}</strong>
                    </div>

                    <div className="stat">
                      <small>Average Monthly Demand</small>
                      <strong>
                        {currency(forecast.averageMonthlyDemand)}
                      </strong>
                    </div>
                  </div>

                  <div className="panel">
                    <h3>Monthly Procurement History</h3>
                    <p className="muted">
                      Actual submitted procurement demand over the
                      previous six months.
                    </p>

                    {history.length === 0 ? (
                      <p className="muted">No monthly history available.</p>
                    ) : history.map((item, index) => (
                      <div key={item.month || index}
                        style={{ marginBottom: 18 }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 12,
                          marginBottom: 6
                        }}>
                          <b>{item.month}</b>
                          <span>{currency(item.amount)}</span>
                        </div>

                        <div style={{
                          height: 12,
                          background: '#e5e7eb',
                          borderRadius: 20,
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            width: `${Number(item.amount || 0) / historyMax * 100}%`,
                            height: '100%',
                            background: '#2563eb',
                            borderRadius: 20
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="panel">
                    <h3>Next Three Months Forecast</h3>
                    <p className="muted">
                      Estimated demand calculated using a three-month
                      moving average.
                    </p>

                    <div className="cards">
                      {predictions.map((item, index) => (
                        <div className="stat" key={item.month || index}>
                          <small>{item.month}</small>
                          <strong>
                            {currency(item.forecastAmount)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="panel">
                    <h3>Department-wise Procurement Demand</h3>

                    {departments.length === 0 ? (
                      <p className="muted">
                        No department demand data available.
                      </p>
                    ) : departments.map((item, index) => (
                      <div key={item.department || index}
                        style={{ marginBottom: 18 }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 12,
                          marginBottom: 6
                        }}>
                          <b>{item.department}</b>
                          <span>{currency(item.totalAmount)}</span>
                        </div>

                        <div style={{
                          height: 12,
                          background: '#e5e7eb',
                          borderRadius: 20,
                          overflow: 'hidden'
                        }}>
                          <div style={{
                            width: `${Number(item.totalAmount || 0) / departmentMax * 100}%`,
                            height: '100%',
                            background: '#0d9488',
                            borderRadius: 20
                          }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="muted">
                    Forecasting method: {forecast.method}
                  </p>
                </>
              );
            })()}
          </section>
        )}

        {page === 'Budget Management' && (
          <BudgetManagementPage
            departments={data.departments}
            role={role}
          />
        )}

        {page === 'Inventory & Stock Management' && (
          <InventoryManagementPage role={role} />
        )}

        {page === 'Document Management' && (
          <DocumentManagementPage orders={data.orders} role={role} />
        )}

        {page === 'Supplier Compliance' && (
          <SupplierCompliancePage suppliers={data.suppliers} role={role} />
        )}

        {page === 'Supplier Risk Prediction' && (
          <SupplierRiskPage />
        )}

        {page === 'Audit Logs' && role === 'ADMIN' && (
          <AuditLogsPage />
        )}

        {page === 'Reports' && (
          <div className="panel">
            <h3>Procurement Summary</h3>

            <div className="cards">
              {[
                ['Requests', stats.total],
                ['Pending', stats.pending],
                ['Approved', stats.approved],
                ['Rejected', stats.rejected],
                ['Suppliers', data.suppliers.length],
                ['Purchase Orders', data.orders.length]
              ].map(([label, value]) => (
                <div className="stat" key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            <div className="report-actions" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
              <button type="button" onClick={downloadPdfReport}>Download PDF Report</button>
              <button type="button" onClick={downloadExcelReport}>Download Excel Report</button>
              <button
                type="button"
                onClick={() => {
                  const csv = [
                    'ID,Item,Quantity,Amount,Department,Status',
                    ...data.requisitions.map(row =>
                      [row.id, row.itemName, row.quantity, row.amount, row.departmentName, row.status]
                        .map(value => `"${String(value ?? '').replace(/"/g, '""')}"`)
                        .join(',')
                    )
                  ].join('\n');
                  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = 'procureflow-report.csv';
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download CSV Report
              </button>
            </div>
          </div>
        )}

        {poDetails && (
          <div
            className="modal-backdrop"
            role="presentation"
            onClick={() => setPoDetails(null)}
          >
            <section
              className="po-detail-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Purchase order details"
              onClick={e => e.stopPropagation()}
            >
              <div className="modal-heading">
                <div>
                  <small>Purchase Order Details</small>
                  <h2>{poDetails.orderNumber}</h2>
                </div>
                <button
                  className="light"
                  onClick={() => setPoDetails(null)}
                >
                  Close
                </button>
              </div>

              <div className="po-detail-grid">
                <div>
                  <small>Supplier</small>
                  <b>
                    {resolveSupplierName(
                      poDetails.supplierName,
                      poDetails.supplierId
                    )}
                  </b>
                </div>

                <div>
                  <small>Requisition</small>
                  <b>
                    {poDetails.requisitionId
                      ? `REQ-${poDetails.requisitionId}`
                      : 'Manual PO'}
                  </b>
                </div>

                <div>
                  <small>Item</small>
                  <b>{poDetails.itemName || '—'}</b>
                </div>

                <div>
                  <small>Quantity</small>
                  <b>{poDetails.quantity || '—'}</b>
                </div>

                <div>
                  <small>Total Amount</small>
                  <b>
                    ₹{Number(poDetails.totalAmount || 0).toLocaleString('en-IN')}
                  </b>
                </div>

                <div>
                  <small>Current Status</small>
                  <b className="status-chip">{poDetails.status}</b>
                </div>

                <div>
                  <small>Expected Delivery</small>
                  <b>{poDetails.expectedDeliveryDate || 'Not scheduled'}</b>
                </div>

                <div>
                  <small>Tracking Number</small>
                  <b>{poDetails.trackingNumber || 'Not entered'}</b>
                </div>

                <div>
                  <small>Delivered Quantity</small>
                  <b>
                    {poDetails.deliveredQuantity || 0} / {poDetails.quantity || 0}
                  </b>
                </div>
              </div>

              <h3>Delivery Progress Timeline</h3>

              {poEvents.length ? (
                <div className="history-list">
                  {poEvents.map(ev => (
                    <article className="history-item" key={ev.id}>
                      <span className="history-dot" />
                      <div>
                        <b>
                          {ev.action?.replaceAll('_', ' ') || 'EVENT'}
                        </b>
                        <p>{ev.details || 'No additional details'}</p>
                        <small>
                          Status: {ev.status || '—'} ·{' '}
                          {ev.createdAt
                            ? new Date(ev.createdAt).toLocaleString()
                            : '—'}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="muted">
                  No recorded lifecycle events for this purchase order yet.
                </p>
              )}

              <div className="modal-footer">
                <button onClick={() => setPoDetails(null)}>
                  Done
                </button>
              </div>
            </section>
          </div>
        )}

        <footer>
                  {/* ProcureFlow AI Chatbot */}
        <div
          style={{
            position: 'fixed',
            right: '25px',
            bottom: '25px',
            zIndex: 9999
          }}
        >
          {chatOpen && (
            <div
              style={{
                width: '350px',
                height: '460px',
                maxWidth: 'calc(100vw - 30px)',
                background: '#ffffff',
                borderRadius: '14px',
                boxShadow: '0 8px 35px rgba(0,0,0,0.22)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                marginBottom: '12px',
                border: '1px solid #e2e8f0'
              }}
            >
              <div
                style={{
                  background: '#243b80',
                  color: 'white',
                  padding: '16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div>
                  <b>PF · ProcureFlow AI</b>
                  <div style={{ fontSize: '11px', marginTop: '4px' }}>
                    Your intelligent procurement assistant
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  style={{
                    background: 'transparent',
                    color: 'white',
                    border: 'none',
                    fontSize: '22px',
                    cursor: 'pointer'
                  }}
                >
                  ×
                </button>
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '14px',
                  background: '#f8fafc'
                }}
              >
                {chatMessages.map((msg, index) => (
                  <div
                    key={index}
                    style={{
                      display: 'flex',
                      justifyContent:
                        msg.role === 'user' ? 'flex-end' : 'flex-start',
                      marginBottom: '12px'
                    }}
                  >
                    <div
                      style={{
                        maxWidth: '85%',
                        padding: '10px 13px',
                        borderRadius: '12px',
                        background:
                          msg.role === 'user' ? '#243b80' : '#ffffff',
                        color:
                          msg.role === 'user' ? '#ffffff' : '#1e293b',
                        border:
                          msg.role === 'user'
                            ? 'none'
                            : '1px solid #e2e8f0',
                        fontSize: '13px',
                        lineHeight: '1.5',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere'
                      }}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}

                {chatBusy && (
                  <div
                    style={{
                      fontSize: '12px',
                      color: '#64748b',
                      padding: '8px'
                    }}
                  >
                    ProcureFlow AI is typing...
                  </div>
                )}
              </div>

              <form
                onSubmit={sendChatMessage}
                style={{
                  display: 'flex',
                  gap: '7px',
                  padding: '12px',
                  borderTop: '1px solid #e2e8f0',
                  background: '#ffffff'
                }}
              >
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  placeholder="Ask me anything..."
                  disabled={chatBusy}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '10px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '7px',
                    fontSize: '13px'
                  }}
                />

                <button
                  type="submit"
                  disabled={chatBusy || !chatInput.trim()}
                  style={{
                    background: '#243b80',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '7px',
                    padding: '0 14px',
                    cursor: 'pointer'
                  }}
                >
                  Send
                </button>
              </form>
            </div>
          )}

          <button
            type="button"
            onClick={() => setChatOpen(open => !open)}
            style={{
              width: '62px',
              height: '62px',
              borderRadius: '50%',
              background: '#243b80',
              color: '#ffffff',
              border: 'none',
              boxShadow: '0 4px 15px rgba(0,0,0,0.25)',
              fontSize: '25px',
              cursor: 'pointer',
              float: 'right'
            }}
            title="Chat with ProcureFlow AI"
          >
            {chatOpen ? '×' : '💬'}
          </button>
        </div>

        <footer>
          ProcureFlow · Enterprise Procurement Management
        </footer>
        </footer>
      </main>
    </div>
  );
}

function AuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const result = await api('/audit-logs');
      setLogs(Array.isArray(result) ? result : []);
    } catch (e) {
      setError(e.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const actions = [...new Set(
    logs.map(log => String(log.action || '').trim()).filter(Boolean)
  )].sort();

  const filteredLogs = logs.filter(log => {
    const searchable = [
      log.actor,
      log.action,
      log.entityType,
      log.entityId,
      log.details,
      log.ipAddress,
      log.createdAt
    ].join(' ').toLowerCase();

    const matchesSearch = searchable.includes(search.toLowerCase());
    const matchesAction =
      actionFilter === 'ALL' || String(log.action || '') === actionFilter;

    return matchesSearch && matchesAction;
  });

  const uniqueUsers = new Set(
    logs.map(log => log.actor).filter(Boolean)
  ).size;

  const entityTypes = new Set(
    logs.map(log => log.entityType).filter(Boolean)
  ).size;

  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
  }

  function exportCsv() {
    const headings = [
      'Date & Time',
      'Actor',
      'Action',
      'Entity Type',
      'Entity ID',
      'Details',
      'IP Address'
    ];

    const rows = filteredLogs.map(log => [
      formatDate(log.createdAt),
      log.actor || '',
      log.action || '',
      log.entityType || '',
      log.entityId ?? '',
      log.details || '',
      log.ipAddress || ''
    ]);

    const csv = [headings, ...rows]
      .map(row => row.map(value =>
        `"${String(value ?? '').replace(/"/g, '""')}"`
      ).join(','))
      .join('\n');

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'procureflow-audit-logs.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="video-page">
      <div className="welcome-banner">
        <div>
          <h2>System Audit Logs</h2>
          <p>
            Review administrative activity and track important changes across
            the ProcureFlow workspace.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="light" onClick={refresh} disabled={loading}>
            {loading ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <button type="button" onClick={exportCsv} disabled={!filteredLogs.length}>
            Export CSV
          </button>
        </div>
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="cards" style={{ marginBottom: 18 }}>
        {[
          ['Total Events', logs.length],
          ['Unique Users', uniqueUsers],
          ['Entity Types', entityTypes],
          ['Filtered Events', filteredLogs.length]
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="panel">
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 16
        }}>
          <div>
            <h3 style={{ marginBottom: 4 }}>Activity Records</h3>
            <small className="muted">
              Search by user, action, entity, details, or IP address.
            </small>
          </div>
          <div style={{
            display: 'flex',
            gap: 10,
            flexWrap: 'wrap',
            flex: '1 1 320px',
            justifyContent: 'flex-end'
          }}>
            <input
              aria-label="Search audit logs"
              placeholder="Search audit logs..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ maxWidth: 300 }}
            />
            <select
              aria-label="Filter audit log action"
              value={actionFilter}
              onChange={e => setActionFilter(e.target.value)}
            >
              <option value="ALL">All actions</option>
              {actions.map(actionName => (
                <option key={actionName} value={actionName}>
                  {actionName.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && !logs.length ? (
          <p className="muted">Loading audit logs...</p>
        ) : filteredLogs.length === 0 ? (
          <p className="muted">
            {logs.length
              ? 'No audit records match your search.'
              : 'No audit events have been recorded yet.'}
          </p>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Date &amp; Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity Type</th>
                  <th>Entity ID</th>
                  <th>Details</th>
                  <th>IP Address</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log, index) => (
                  <tr key={log.id ?? `${log.createdAt}-${index}`}>
                    <td style={{ minWidth: 155 }}>{formatDate(log.createdAt)}</td>
                    <td>{log.actor || 'System'}</td>
                    <td>
                      <span className="status-chip">
                        {String(log.action || '—').replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td>{log.entityType || '—'}</td>
                    <td>{log.entityId ?? '—'}</td>
                    <td style={{ minWidth: 220, whiteSpace: 'normal' }}>
                      {log.details || '—'}
                    </td>
                    <td>{log.ipAddress || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function SupplierCompliancePage({ suppliers, role }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    supplierId: '',
    documentName: '',
    registrationNumber: '',
    expiryDate: '',
    remarks: '',
    verificationStatus: 'PENDING'
  });

  const canReview = ['ADMIN', 'MANAGER'].includes(String(role || '').toUpperCase());
  const canDelete = String(role || '').toUpperCase() === 'ADMIN';

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const result = await api('/supplier-compliance');
      setRecords(Array.isArray(result) ? result : []);
    } catch (e) {
      setError(e.message || 'Unable to load supplier compliance records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function resetForm() {
    setEditing(null);
    setForm({
      supplierId: '',
      documentName: '',
      registrationNumber: '',
      expiryDate: '',
      remarks: '',
      verificationStatus: 'PENDING'
    });
  }

  async function saveRecord(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (!form.supplierId || !form.documentName.trim() || !form.expiryDate) {
        throw new Error('Select a supplier and enter the document name and expiry date.');
      }
      const payload = {
        supplier: { id: Number(form.supplierId) },
        documentName: form.documentName.trim(),
        registrationNumber: form.registrationNumber.trim(),
        expiryDate: form.expiryDate,
        remarks: form.remarks.trim(),
        verificationStatus: form.verificationStatus || 'PENDING'
      };
      if (editing) {
        await api(`/supplier-compliance/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setSuccess('Supplier compliance record updated.');
      } else {
        await api('/supplier-compliance', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSuccess('Supplier compliance record added.');
      }
      resetForm();
      await refresh();
    } catch (e) {
      setError(e.message || 'Unable to save compliance record.');
    } finally {
      setSaving(false);
    }
  }

  function editRecord(record) {
    setEditing(record);
    setForm({
      supplierId: String(record.supplier?.id || ''),
      documentName: record.documentName || '',
      registrationNumber: record.registrationNumber || '',
      expiryDate: record.expiryDate || '',
      remarks: record.remarks || '',
      verificationStatus: record.verificationStatus || 'PENDING'
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function updateStatus(record, status) {
    setError('');
    setSuccess('');
    try {
      await api(`/supplier-compliance/${record.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          supplier: { id: Number(record.supplier?.id) },
          documentName: record.documentName,
          registrationNumber: record.registrationNumber || '',
          expiryDate: record.expiryDate,
          remarks: record.remarks || '',
          verificationStatus: status
        })
      });
      setSuccess(`Document marked ${status.toLowerCase()}.`);
      await refresh();
    } catch (e) {
      setError(e.message || 'Unable to update verification status.');
    }
  }

  async function deleteRecord(id) {
    if (!window.confirm('Delete this supplier compliance record?')) return;
    setError('');
    setSuccess('');
    try {
      await api(`/supplier-compliance/${id}`, { method: 'DELETE' });
      setSuccess('Compliance record deleted.');
      await refresh();
    } catch (e) {
      setError(e.message || 'Unable to delete compliance record.');
    }
  }

  function supplierLabel(record) {
    const supplierId = record.supplier?.id;
    const found = suppliers.find(s => String(s.id) === String(supplierId));
    return found?.supplierName || found?.companyName || record.supplier?.supplierName || `Supplier ${supplierId || '—'}`;
  }

  function statusFor(record) {
    if (record.expiryDate && record.expiryDate < new Date().toISOString().slice(0, 10)) return 'EXPIRED';
    return String(record.verificationStatus || 'PENDING').toUpperCase();
  }

  const counts = records.reduce((acc, record) => {
    const status = statusFor(record);
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="content-area">
      <div className="cards" style={{ marginBottom: 18 }}>
        {[
          ['Total Documents', records.length],
          ['Pending Review', counts.PENDING || 0],
          ['Verified', counts.VERIFIED || 0],
          ['Rejected', counts.REJECTED || 0],
          ['Expired', counts.EXPIRED || 0]
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {error && <div className="alert">{error}</div>}
      {success && <div style={{ marginBottom: 17, padding: 13, color: "#176b48", background: "#eaf7f0", border: "1px solid #ccebd9", borderRadius: 9, fontSize: 13 }}>{success}</div>}

      <div className="panel">
        <h3>{editing ? 'Update Compliance Document' : 'Add Supplier Compliance Document'}</h3>
        <form onSubmit={saveRecord} className="entry">
          <label>
            Supplier
            <select required value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })}>
              <option value="">Select supplier</option>
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>{s.supplierName || s.companyName || `Supplier ${s.id}`}</option>
              ))}
            </select>
          </label>
          <label>
            Document Name
            <input required value={form.documentName} placeholder="GST Certificate / PAN / Business License" onChange={e => setForm({ ...form, documentName: e.target.value })} />
          </label>
          <label>
            Registration Number
            <input value={form.registrationNumber} placeholder="Document or registration number" onChange={e => setForm({ ...form, registrationNumber: e.target.value })} />
          </label>
          <label>
            Expiry Date
            <input required type="date" min="2000-01-01" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} />
          </label>
          <label>
            Verification Status
            <select value={form.verificationStatus} onChange={e => setForm({ ...form, verificationStatus: e.target.value })}>
              <option value="PENDING">Pending</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
          <label>
            Remarks
            <input value={form.remarks} placeholder="Notes / reason for rejection" onChange={e => setForm({ ...form, remarks: e.target.value })} />
          </label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
            <button type="submit" disabled={saving || !suppliers.length}>{saving ? 'Saving...' : editing ? 'Update Document' : 'Add Document'}</button>
            {editing && <button type="button" className="light" onClick={resetForm}>Cancel</button>}
          </div>
        </form>
        {!suppliers.length && <p className="muted">Add a supplier in Supplier Management before creating compliance records.</p>}
      </div>

      <div className="panel" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h3>Supplier Compliance Register</h3>
          <button type="button" className="light" onClick={refresh} disabled={loading}>{loading ? 'Refreshing...' : '↻ Refresh'}</button>
        </div>
        {loading ? <p className="muted">Loading compliance records...</p> : !records.length ? <p className="muted">No compliance documents added yet.</p> : (
          <div className="tablewrap">
            <table>
              <thead><tr><th>Supplier</th><th>Document</th><th>Registration No.</th><th>Expiry Date</th><th>Status</th><th>Remarks</th><th>Actions</th></tr></thead>
              <tbody>
                {records.map(record => {
                  const status = statusFor(record);
                  return (
                    <tr key={record.id}>
                      <td>{supplierLabel(record)}</td>
                      <td>{record.documentName}</td>
                      <td>{record.registrationNumber || '—'}</td>
                      <td>{record.expiryDate || '—'}</td>
                      <td><span className="status-chip">{status}</span></td>
                      <td>{record.remarks || '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="mini" onClick={() => editRecord(record)}>Edit</button>
                          {canReview && status !== 'EXPIRED' && status !== 'VERIFIED' && <button type="button" className="mini" onClick={() => updateStatus(record, 'VERIFIED')}>Verify</button>}
                          {canReview && status !== 'EXPIRED' && status !== 'REJECTED' && <button type="button" className="mini danger" onClick={() => updateStatus(record, 'REJECTED')}>Reject</button>}
                          {canDelete && <button type="button" className="mini danger" onClick={() => deleteRecord(record.id)}>Delete</button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}


function SupplierRiskPage() {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const result = await api('/supplier-risk');
      setAssessments(Array.isArray(result) ? result : []);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e.message || 'Unable to load supplier risk assessments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const counts = assessments.reduce((acc, item) => {
    const level = String(item.riskLevel || 'LOW').toUpperCase();
    acc[level] = (acc[level] || 0) + 1;
    return acc;
  }, {});

  const filtered = assessments.filter(item => {
    const text = [
      item.supplierName,
      item.companyName,
      item.email,
      item.supplierStatus,
      item.riskLevel,
      ...(item.riskFactors || [])
    ].join(' ').toLowerCase();
    return (filter === 'ALL' || String(item.riskLevel).toUpperCase() === filter)
      && text.includes(search.toLowerCase());
  });

  const levelStyle = level => {
    const value = String(level || '').toUpperCase();
    if (value === 'HIGH') return { color: '#b91c1c', background: '#fee2e2' };
    if (value === 'MEDIUM') return { color: '#b45309', background: '#fef3c7' };
    return { color: '#15803d', background: '#dcfce7' };
  };

  return (
    <section className="video-page">
      <div className="welcome-banner">
        <div>
          <h2>Supplier Risk Prediction</h2>
          <p>Assess supplier risk using delivery performance, quality scores, compliance verification and document expiry.</p>
          {lastUpdated && <small className="muted">Last assessed: {lastUpdated.toLocaleString()}</small>}
        </div>
        <button type="button" onClick={refresh} disabled={loading}>
          {loading ? 'Assessing...' : '↻ Refresh Assessment'}
        </button>
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="cards dashboard-kpis">
        {[
          ['Suppliers Assessed', assessments.length],
          ['Low Risk', counts.LOW || 0],
          ['Medium Risk', counts.MEDIUM || 0],
          ['High Risk', counts.HIGH || 0]
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="panel">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', justifyContent: 'space-between' }}>
          <div>
            <h3>Supplier Risk Register</h3>
            <p className="muted">Risk score is rule-based and calculated from the latest saved supplier records.</p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              aria-label="Search suppliers"
              placeholder="Search supplier..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ minWidth: 190 }}
            />
            <select aria-label="Filter risk level" value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="ALL">All risk levels</option>
              <option value="LOW">Low risk</option>
              <option value="MEDIUM">Medium risk</option>
              <option value="HIGH">High risk</option>
            </select>
          </div>
        </div>

        {loading && !assessments.length ? (
          <p className="muted">Calculating supplier risk assessments...</p>
        ) : !filtered.length ? (
          <p className="muted">{assessments.length ? 'No suppliers match this filter.' : 'No suppliers are available for assessment yet.'}</p>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Delivery</th>
                  <th>Quality</th>
                  <th>Compliance</th>
                  <th>Risk Score</th>
                  <th>Risk Level</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(item => (
                  <tr key={item.supplierId}>
                    <td>
                      <b>{item.supplierName || item.companyName || `Supplier ${item.supplierId}`}</b>
                      <div className="muted" style={{ fontSize: 12 }}>{item.email || '—'}</div>
                    </td>
                    <td>{item.deliveryScore == null ? 'No data' : `${item.deliveryScore}%`}</td>
                    <td>{item.qualityScore == null ? 'No data' : `${item.qualityScore}%`}</td>
                    <td>
                      <div>{item.complianceDocuments || 0} documents</div>
                      <small className="muted">
                        {item.expiredDocuments || 0} expired · {item.pendingDocuments || 0} pending · {item.rejectedDocuments || 0} rejected
                      </small>
                    </td>
                    <td>
                      <div style={{ minWidth: 100 }}>
                        <b>{item.riskScore}/100</b>
                        <div style={{ height: 7, background: '#e2e8f0', borderRadius: 10, overflow: 'hidden', marginTop: 5 }}>
                          <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, Number(item.riskScore || 0)))}%`, background: item.riskLevel === 'HIGH' ? '#dc2626' : item.riskLevel === 'MEDIUM' ? '#f59e0b' : '#16a34a' }} />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="status-chip" style={{ ...levelStyle(item.riskLevel), fontWeight: 700 }}>
                        {item.riskLevel || 'LOW'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {filtered.map(item => (
        <div className="panel" key={`details-${item.supplierId}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <h3>{item.supplierName || item.companyName || `Supplier ${item.supplierId}`} — Risk Analysis</h3>
            <span className="status-chip" style={{ ...levelStyle(item.riskLevel), fontWeight: 700 }}>
              {item.riskScore}/100 · {item.riskLevel}
            </span>
          </div>
          <div className="chart-grid">
            <div>
              <b>Risk Factors</b>
              {item.riskFactors?.length ? (
                <ul>{item.riskFactors.map((factor, index) => <li key={index}>{factor}</li>)}</ul>
              ) : <p className="muted">No risk factors detected.</p>}
            </div>
            <div>
              <b>Recommended Actions</b>
              {item.recommendations?.length ? (
                <ul>{item.recommendations.map((recommendation, index) => <li key={index}>{recommendation}</li>)}</ul>
              ) : <p className="muted">No additional action recommended.</p>}
            </div>
          </div>
        </div>
      ))}

      <div className="panel">
        <h3>Risk Scoring Guide</h3>
        <p><b>LOW (0–29):</b> Routine monitoring.</p>
        <p><b>MEDIUM (30–59):</b> Follow up on identified issues.</p>
        <p><b>HIGH (60–100):</b> Prioritize corrective action and management review.</p>
        <p className="muted">This is a transparent, rule-based assessment, not a trained machine-learning prediction. Missing performance or compliance data increases uncertainty and is reflected in the score.</p>
      </div>
    </section>
  );
}


function BudgetManagementPage({ departments, role }) {
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);

  const isAdmin = String(role || '').toUpperCase() === 'ADMIN';
  const safeDepartments = Array.isArray(departments) ? departments : [];

  const [form, setForm] = useState({
    departmentId: '',
    fiscalYear: new Date().getFullYear(),
    allocatedAmount: ''
  });

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const result = await api('/budgets');
      setBudgets(Array.isArray(result) ? result : []);
    } catch (e) {
      setError(e.message || 'Unable to load budgets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function resetForm() {
    setEditing(null);
    setForm({
      departmentId: '',
      fiscalYear: new Date().getFullYear(),
      allocatedAmount: ''
    });
  }

  async function saveBudget(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        departmentId: Number(form.departmentId),
        fiscalYear: Number(form.fiscalYear),
        allocatedAmount: Number(form.allocatedAmount)
      };

      if (!payload.departmentId) {
        throw new Error('Please select a department.');
      }
      if (!Number.isInteger(payload.fiscalYear) || payload.fiscalYear < 2000) {
        throw new Error('Enter a valid fiscal year.');
      }
      if (!Number.isFinite(payload.allocatedAmount) || payload.allocatedAmount <= 0) {
        throw new Error('Budget allocation must be greater than zero.');
      }

      if (editing) {
        await api(`/budgets/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setSuccess('Department budget updated successfully.');
      } else {
        await api('/budgets', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setSuccess('Department budget created successfully.');
      }

      resetForm();
      await refresh();
    } catch (e) {
      setError(e.message || 'Unable to save budget.');
    } finally {
      setSaving(false);
    }
  }

  function editBudget(row) {
    setEditing(row);
    setForm({
      departmentId: String(row.departmentId),
      fiscalYear: row.fiscalYear,
      allocatedAmount: String(row.allocatedAmount)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteBudget(row) {
    if (!window.confirm(
      `Delete the ${row.fiscalYear} budget for ${row.departmentName}?`
    )) return;

    setError('');
    setSuccess('');
    try {
      await api(`/budgets/${row.id}`, { method: 'DELETE' });
      setSuccess('Budget deleted successfully.');
      if (editing?.id === row.id) resetForm();
      await refresh();
    } catch (e) {
      setError(e.message || 'Unable to delete budget.');
    }
  }

  const totalAllocated = budgets.reduce(
    (sum, b) => sum + Number(b.allocatedAmount || 0), 0
  );
  const totalSpend = budgets.reduce(
    (sum, b) => sum + Number(b.actualSpend || 0), 0
  );
  const totalRemaining = budgets.reduce(
    (sum, b) => sum + Number(b.remainingBudget || 0), 0
  );
  const exceeded = budgets.filter(b => b.status === 'EXCEEDED').length;
  const warnings = budgets.filter(b => b.status === 'WARNING').length;

  function money(value) {
    return `₹${Number(value || 0).toLocaleString('en-IN', {
      maximumFractionDigits: 2
    })}`;
  }

  function statusColor(status) {
    if (status === 'EXCEEDED') return '#dc2626';
    if (status === 'WARNING') return '#d97706';
    return '#15803d';
  }

  return (
    <section className="video-page">
      <div className="welcome-banner">
        <div>
          <h2>Budget Management</h2>
          <p>Allocate departmental budgets and monitor purchase-order spending.</p>
        </div>
        <button type="button" className="light" onClick={refresh}>
          ↻ Refresh
        </button>
      </div>

      {error && <div className="alert">{error}</div>}
      {success && (
        <div className="alert" style={{ color: '#15803d' }}>{success}</div>
      )}

      <div className="cards">
        {[
          ['Total Allocated', money(totalAllocated)],
          ['Purchase Order Spend', money(totalSpend)],
          ['Remaining Budget', money(totalRemaining)],
          ['Budget Warnings', warnings],
          ['Exceeded Budgets', exceeded]
        ].map(([label, value]) => (
          <div className="stat" key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      {isAdmin && (
        <div className="panel">
          <h3>{editing ? 'Edit Department Budget' : 'Allocate Department Budget'}</h3>
          <form className="entry" onSubmit={saveBudget}>
            <label>
              Department
              <select
                required
                value={form.departmentId}
                onChange={e => setForm({ ...form, departmentId: e.target.value })}
              >
                <option value="">Select department</option>
                {safeDepartments.map(department => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Fiscal Year
              <input
                required
                type="number"
                min="2000"
                value={form.fiscalYear}
                onChange={e => setForm({ ...form, fiscalYear: e.target.value })}
              />
            </label>

            <label>
              Allocated Amount (₹)
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                placeholder="Example: 500000"
                value={form.allocatedAmount}
                onChange={e => setForm({ ...form, allocatedAmount: e.target.value })}
              />
            </label>

            <div style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap',
              alignItems: 'end'
            }}>
              <button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Update Budget' : 'Allocate Budget'}
              </button>
              {editing && (
                <button type="button" className="light" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {!safeDepartments.length && (
            <p className="muted">
              Add a department in Departments before allocating a budget.
            </p>
          )}
        </div>
      )}

      <div className="panel">
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap'
        }}>
          <h3>Department Budget Overview</h3>
          <span className="muted">{budgets.length} budget records</span>
        </div>

        {loading ? (
          <p className="muted">Loading budgets...</p>
        ) : !budgets.length ? (
          <p className="muted">
            No budgets found. Allocate a department budget to get started.
          </p>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Year</th>
                  <th>Allocated</th>
                  <th>PO Spend</th>
                  <th>Remaining</th>
                  <th>Utilization</th>
                  <th>Status</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {budgets.map(row => {
                  const percentage = Number(row.utilizationPercentage || 0);
                  return (
                    <tr key={row.id}>
                      <td>{row.departmentName}</td>
                      <td>{row.fiscalYear}</td>
                      <td>{money(row.allocatedAmount)}</td>
                      <td>{money(row.actualSpend)}</td>
                      <td>{money(row.remainingBudget)}</td>
                      <td style={{ minWidth: 130 }}>
                        <b>{percentage.toFixed(1)}%</b>
                        <div style={{
                          height: 7,
                          background: '#e5e7eb',
                          borderRadius: 10,
                          overflow: 'hidden',
                          marginTop: 6
                        }}>
                          <div style={{
                            height: '100%',
                            width: `${Math.min(percentage, 100)}%`,
                            background: statusColor(row.status),
                            borderRadius: 10
                          }} />
                        </div>
                      </td>
                      <td>
                        <span
                          className="status-chip"
                          style={{ color: statusColor(row.status), fontWeight: 700 }}
                        >
                          {row.status || 'WITHIN_BUDGET'}
                        </span>
                      </td>
                      {isAdmin && (
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="mini"
                              onClick={() => editBudget(row)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="mini danger"
                              onClick={() => deleteBudget(row)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="muted" style={{ marginTop: 14 }}>
          Spending is calculated from purchase orders linked to requisitions and
          attributed to their departments. Manual purchase orders without a linked
          requisition are not included.
        </p>
      </div>

      {(warnings > 0 || exceeded > 0) && (
        <div className="panel">
          <h3>Budget Alerts</h3>
          {budgets
            .filter(b => ['WARNING', 'EXCEEDED'].includes(b.status))
            .map(b => (
              <p
                key={b.id}
                style={{ color: statusColor(b.status), fontWeight: 600 }}
              >
                {b.departmentName} ({b.fiscalYear}): {b.status} —{' '}
                {Number(b.utilizationPercentage || 0).toFixed(1)}% utilized.
              </p>
            ))}
        </div>
      )}
    </section>
  );
}


function InventoryManagementPage({ role }) {
  const isAdmin = String(role || '').toUpperCase() === 'ADMIN';
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [dashboard, setDashboard] = useState({ totalItems: 0, totalUnits: 0, stockValue: 0, lowStockItems: 0, outOfStockItems: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editing, setEditing] = useState(null);
  const [movementType, setMovementType] = useState('IN');
  const [itemForm, setItemForm] = useState({ sku: '', itemName: '', category: '', unit: 'pcs', minimumStockLevel: '0', unitCost: '0', description: '', status: 'ACTIVE' });
  const [movementForm, setMovementForm] = useState({ itemId: '', quantity: '', reference: '', notes: '' });

  async function refresh() {
    setLoading(true); setError('');
    try {
      const [itemRows, movementRows, summary] = await Promise.all([
        api('/inventory/items'), api('/inventory/movements'), api('/inventory/dashboard')
      ]);
      setItems(Array.isArray(itemRows) ? itemRows : []);
      setMovements(Array.isArray(movementRows) ? movementRows : []);
      setDashboard(summary || {});
    } catch (e) { setError(e.message || 'Unable to load inventory.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { refresh(); }, []);

  function resetItemForm() {
    setEditing(null);
    setItemForm({ sku: '', itemName: '', category: '', unit: 'pcs', minimumStockLevel: '0', unitCost: '0', description: '', status: 'ACTIVE' });
  }
  async function saveItem(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { ...itemForm, sku: itemForm.sku.trim(), itemName: itemForm.itemName.trim(), minimumStockLevel: Number(itemForm.minimumStockLevel), unitCost: Number(itemForm.unitCost) };
      if (!payload.sku || !payload.itemName) throw new Error('SKU and item name are required.');
      if (payload.minimumStockLevel < 0 || payload.unitCost < 0 || !Number.isFinite(payload.minimumStockLevel) || !Number.isFinite(payload.unitCost)) throw new Error('Minimum stock and unit cost must be valid non-negative numbers.');
      if (editing) { await api(`/inventory/items/${editing.id}`, { method: 'PUT', body: JSON.stringify(payload) }); setSuccess('Inventory item updated.'); }
      else { await api('/inventory/items', { method: 'POST', body: JSON.stringify(payload) }); setSuccess('Inventory item added.'); }
      resetItemForm(); await refresh();
    } catch (e) { setError(e.message || 'Unable to save item.'); }
    finally { setSaving(false); }
  }
  function editItem(item) {
    setEditing(item);
    setItemForm({ sku: item.sku || '', itemName: item.itemName || '', category: item.category || '', unit: item.unit || 'pcs', minimumStockLevel: String(item.minimumStockLevel ?? 0), unitCost: String(item.unitCost ?? 0), description: item.description || '', status: item.status || 'ACTIVE' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function deleteItem(item) {
    if (!window.confirm(`Delete inventory item ${item.itemName} (${item.sku})?`)) return;
    setError(''); setSuccess('');
    try { await api(`/inventory/items/${item.id}`, { method: 'DELETE' }); setSuccess('Inventory item deleted.'); await refresh(); }
    catch (e) { setError(e.message || 'Unable to delete item.'); }
  }
  async function recordMovement(e) {
    e.preventDefault(); setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { itemId: Number(movementForm.itemId), movementType, quantity: Number(movementForm.quantity), reference: movementForm.reference.trim(), notes: movementForm.notes.trim() };
      if (!payload.itemId || !Number.isFinite(payload.quantity) || payload.quantity <= 0) throw new Error('Select an item and enter a quantity greater than zero.');
      await api('/inventory/movements', { method: 'POST', body: JSON.stringify(payload) });
      setMovementForm({ itemId: '', quantity: '', reference: '', notes: '' });
      setSuccess(`Stock ${movementType === 'IN' ? 'received' : 'issued'} successfully.`); await refresh();
    } catch (e) { setError(e.message || 'Unable to record stock movement.'); }
    finally { setSaving(false); }
  }
  const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const lowItems = items.filter(i => Number(i.quantityOnHand || 0) <= Number(i.minimumStockLevel || 0));
  return (
    <section className="video-page">
      <div className="welcome-banner">
        <div><h2>Inventory &amp; Stock Management</h2><p>Track products, stock availability, stock receipts and issues.</p></div>
        <button type="button" className="light" onClick={refresh}>↻ Refresh</button>
      </div>
      {error && <div className="alert">{error}</div>}
      {success && <div className="alert" style={{ color: '#15803d' }}>{success}</div>}
      <div className="cards">
        {[
          ['Total Items', dashboard.totalItems || 0],
          ['Units In Stock', Number(dashboard.totalUnits || 0).toLocaleString('en-IN')],
          ['Stock Value', money(dashboard.stockValue)],
          ['Low Stock Items', dashboard.lowStockItems || 0],
          ['Out of Stock', dashboard.outOfStockItems || 0]
        ].map(([label, value]) => <div className="stat" key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div>
      {isAdmin && <div className="panel">
        <h3>{editing ? 'Edit Inventory Item' : 'Add Inventory Item'}</h3>
        <form className="entry" onSubmit={saveItem}>
          <label>SKU<input required value={itemForm.sku} onChange={e => setItemForm({ ...itemForm, sku: e.target.value })} placeholder="e.g. IT-001" /></label>
          <label>Item Name<input required value={itemForm.itemName} onChange={e => setItemForm({ ...itemForm, itemName: e.target.value })} placeholder="e.g. Laptop" /></label>
          <label>Category<input value={itemForm.category} onChange={e => setItemForm({ ...itemForm, category: e.target.value })} placeholder="e.g. Electronics" /></label>
          <label>Unit<input value={itemForm.unit} onChange={e => setItemForm({ ...itemForm, unit: e.target.value })} placeholder="pcs" /></label>
          <label>Minimum Stock Level<input required type="number" min="0" step="0.001" value={itemForm.minimumStockLevel} onChange={e => setItemForm({ ...itemForm, minimumStockLevel: e.target.value })} /></label>
          <label>Unit Cost (₹)<input required type="number" min="0" step="0.01" value={itemForm.unitCost} onChange={e => setItemForm({ ...itemForm, unitCost: e.target.value })} /></label>
          <label>Description<input value={itemForm.description} onChange={e => setItemForm({ ...itemForm, description: e.target.value })} /></label>
          <label>Status<select value={itemForm.status} onChange={e => setItemForm({ ...itemForm, status: e.target.value })}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'end' }}><button disabled={saving}>{saving ? 'Saving...' : editing ? 'Update Item' : 'Add Item'}</button>{editing && <button type="button" className="light" onClick={resetItemForm}>Cancel</button>}</div>
        </form>
        <p className="muted">Use Stock In and Stock Out below to change on-hand quantity. This keeps a complete movement history.</p>
      </div>}
      <div className="panel">
        <h3>Record Stock Movement</h3>
        <form className="entry" onSubmit={recordMovement}>
          <label>Movement Type<select value={movementType} onChange={e => setMovementType(e.target.value)}><option value="IN">Stock In</option><option value="OUT">Stock Out</option></select></label>
          <label>Inventory Item<select required value={movementForm.itemId} onChange={e => setMovementForm({ ...movementForm, itemId: e.target.value })}><option value="">Select item</option>{items.filter(i => i.status !== 'INACTIVE').map(i => <option key={i.id} value={i.id}>{i.itemName} ({i.sku}) — Available: {i.quantityOnHand} {i.unit}</option>)}</select></label>
          <label>Quantity<input required type="number" min="0.001" step="0.001" value={movementForm.quantity} onChange={e => setMovementForm({ ...movementForm, quantity: e.target.value })} /></label>
          <label>Reference<input value={movementForm.reference} onChange={e => setMovementForm({ ...movementForm, reference: e.target.value })} placeholder="GRN / issue reference" /></label>
          <label>Notes<input value={movementForm.notes} onChange={e => setMovementForm({ ...movementForm, notes: e.target.value })} placeholder="Optional details" /></label>
          <button disabled={saving || !items.length}>{saving ? 'Saving...' : movementType === 'IN' ? 'Record Stock In' : 'Record Stock Out'}</button>
        </form>
      </div>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><h3>Inventory Overview</h3><span className="muted">{items.length} items</span></div>
        {loading ? <p className="muted">Loading inventory...</p> : !items.length ? <p className="muted">No inventory items yet. Add an item to get started.</p> : <div className="tablewrap"><table><thead><tr><th>SKU</th><th>Item</th><th>Category</th><th>Available</th><th>Minimum</th><th>Unit Cost</th><th>Stock Value</th><th>Status</th>{isAdmin && <th>Actions</th>}</tr></thead><tbody>{items.map(i => { const qty=Number(i.quantityOnHand || 0); const low=qty<=Number(i.minimumStockLevel || 0); return <tr key={i.id}><td>{i.sku}</td><td>{i.itemName}</td><td>{i.category || '—'}</td><td>{qty} {i.unit}</td><td>{i.minimumStockLevel} {i.unit}</td><td>{money(i.unitCost)}</td><td>{money(qty*Number(i.unitCost || 0))}</td><td><span className="status-chip" style={{ color: low ? '#dc2626' : '#15803d', fontWeight: 700 }}>{qty === 0 ? 'OUT_OF_STOCK' : low ? 'LOW_STOCK' : i.status}</span></td>{isAdmin && <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><button type="button" className="mini" onClick={() => editItem(i)}>Edit</button><button type="button" className="mini danger" onClick={() => deleteItem(i)}>Delete</button></div></td>}</tr>; })}</tbody></table></div>}
      </div>
      {lowItems.length > 0 && <div className="panel"><h3>Low Stock Alerts</h3>{lowItems.map(i => <p key={i.id} style={{ color: '#b45309', fontWeight: 600 }}>{i.itemName} ({i.sku}): {i.quantityOnHand} {i.unit} available; minimum level is {i.minimumStockLevel}.</p>)}</div>}
      <div className="panel">
        <h3>Stock Movement History</h3>
        {!movements.length ? <p className="muted">No stock movements recorded yet.</p> : <div className="tablewrap"><table><thead><tr><th>Date</th><th>SKU</th><th>Item</th><th>Movement</th><th>Quantity</th><th>Reference</th><th>Notes</th></tr></thead><tbody>{movements.map(m => <tr key={m.id}><td>{m.createdAt ? new Date(m.createdAt).toLocaleString() : '—'}</td><td>{m.item?.sku || '—'}</td><td>{m.item?.itemName || '—'}</td><td><span className="status-chip" style={{ color: m.movementType === 'IN' ? '#15803d' : '#b45309' }}>{m.movementType}</span></td><td>{m.quantity}</td><td>{m.reference || '—'}</td><td>{m.notes || '—'}</td></tr>)}</tbody></table></div>}
      </div>
    </section>
  );
}

function Table({
  rows,
  columns,
  page,
  action,
  canApprove,
  canDelete,
  canDeletePO,
  suppliers = [],
  onDeletePO,
  onApprove,
  onDelete,
  onEditSupplier,
  onDeleteSupplier,
  onEditRule,
  onDeleteRule,
  onEditDepartment,
  onDeleteDepartment,
  onUpdateDelivery,
  onViewPOHistory,
  onDownloadCertificate,
  onVerifyCertificate
}) {
  if (!rows?.length) {
    return <p className="muted">No records found yet.</p>;
  }

  const isSupplierTable = page === 'Suppliers';
  const isApprovalRuleTable =
    page === 'Approval Rules' || columns.includes('approvalLevel');
  const isDepartmentTable = page === 'Departments';
  const isPurchaseOrderTable = page === 'Purchase Orders';

  const poStages = ['APPROVED', 'IN_TRANSIT'];

  const showActionColumn =
    isSupplierTable ||
    isApprovalRuleTable ||
    isDepartmentTable ||
    isPurchaseOrderTable ||
    Boolean(action) ||
    Boolean(canApprove) ||
    Boolean(canDelete) ||
    Boolean(onDownloadCertificate) ||
    Boolean(onVerifyCertificate);

  function displayValue(row, column) {
    if (column === 'department') {
      return (
        row.department?.name ||
        row.departmentName ||
        row.departmentId ||
        '—'
      );
    }

    if (column === 'approver') {
      return (
        row.approver?.username ||
        row.approver?.name ||
        row.approver?.id ||
        row.approverId ||
        '—'
      );
    }

    if (column === 'supplierName' && isPurchaseOrderTable) {
      const supplier = suppliers.find(
        s => String(s.id) === String(row.supplierId || row.supplierName)
      );

      return supplier
        ? supplier.supplierName ||
            supplier.companyName ||
            supplier.name ||
            '—'
        : row.supplierName || '—';
    }

    if (column === 'spend') {
      return `₹${Number(row.spend || 0).toLocaleString('en-IN')}`;
    }

    if (column === 'fulfillment') {
      return `${row.fulfillment ?? 0}%`;
    }

    if (
      ['amount', 'minimumAmount', 'maximumAmount', 'totalAmount'].includes(column)
    ) {
      return row[column] == null
        ? '—'
        : `₹${Number(row[column]).toLocaleString('en-IN')}`;
    }

    return row[column] ?? '—';
  }

  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            {columns.map(column => (
              <th key={column}>{column}</th>
            ))}
            {showActionColumn && <th>Action</th>}
          </tr>
        </thead>

        <tbody>
          {rows.map(row => (
            <tr key={row.id ?? row.supplier}>
              {columns.map(column => (
                <td key={column}>{displayValue(row, column)}</td>
              ))}

              {showActionColumn && (
                <td>
                  {isSupplierTable && (
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center'
                    }}>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => onEditSupplier(row)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="mini danger"
                        onClick={() => onDeleteSupplier(row.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {isApprovalRuleTable && (
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center'
                    }}>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => onEditRule(row)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="mini danger"
                        onClick={() => onDeleteRule(row.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {isDepartmentTable && (
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center'
                    }}>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => onEditDepartment(row)}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        className="mini danger"
                        onClick={() => onDeleteDepartment(row.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}

                  {canApprove && row.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => onApprove(row, 'APPROVED')}
                      >
                        Approve
                      </button>

                      <button
                        type="button"
                        className="mini danger"
                        onClick={() => onApprove(row, 'REJECTED')}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {page === 'Approval Certificates' &&
                    row.status === 'APPROVED' && (
                    <div style={{
                      display: 'flex',
                      gap: '8px',
                      flexWrap: 'wrap',
                      alignItems: 'center'
                    }}>
                      {onDownloadCertificate && (
                        <button
                          type="button"
                          className="mini"
                          onClick={() => onDownloadCertificate(row)}
                        >
                          Download PDF
                        </button>
                      )}
                      {onVerifyCertificate && (
                        <button
                          type="button"
                          className="mini light"
                          onClick={() => onVerifyCertificate(row)}
                        >
                          Verify
                        </button>
                      )}
                    </div>
                  )}
                  {action && isPurchaseOrderTable && (
                    <div className="po-actions">
                      {row.status === 'APPROVED' && (
                        <button
                          type="button"
                          className="mini"
                          onClick={() => {
                            if (window.confirm('Dispatch this purchase order?')) {
                              action(row, 'IN_TRANSIT');
                            }
                          }}
                        >
                          Dispatch Order
                        </button>
                      )}

                      {row.status === 'IN_TRANSIT' && (
                        <button
                          type="button"
                          className="mini"
                          onClick={() => {
                            if (window.confirm('Move this order back to Approved?')) {
                              action(row, 'APPROVED');
                            }
                          }}
                        >
                          Reset to Approved
                        </button>
                      )}

                      {!['DELIVERED', 'CANCELLED'].includes(row.status) && (
                        <button
                          type="button"
                          className="mini danger"
                          onClick={() => {
                            if (window.confirm('Cancel this purchase order?')) {
                              action(row, 'CANCELLED');
                            }
                          }}
                        >
                          Cancel PO
                        </button>
                      )}
                    </div>
                  )}

                  {isPurchaseOrderTable && onUpdateDelivery && (
                    <button
                      type="button"
                      className="mini light"
                      disabled={row.status === 'DELIVERED' || row.status === 'CANCELLED'}
                      onClick={() => onUpdateDelivery(row)}
                    >
                      Delivery Info
                    </button>
                  )}

                  {isPurchaseOrderTable && onViewPOHistory && (
                    <button
                      type="button"
                      className="mini light"
                      onClick={() => onViewPOHistory(row)}
                    >
                      History
                    </button>
                  )}

                  {isPurchaseOrderTable && canDeletePO && (
                    <button
                      type="button"
                      className="mini danger"
                      onClick={() => onDeletePO(row.id)}
                    >
                      Delete PO
                    </button>
                  )}

                  {action && !isPurchaseOrderTable && (
                    <>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => action(row, 'APPROVED')}
                      >
                        Approve
                      </button>

                      <button
                        type="button"
                        className="mini danger"
                        onClick={() => action(row, 'REJECTED')}
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      className="mini danger"
                      onClick={() => onDelete(row.id)}
                    >
                      Delete
                    </button>
                  )}

                  {!isSupplierTable &&
                    !isApprovalRuleTable &&
                    !isDepartmentTable &&
                    !isPurchaseOrderTable &&
                    !canApprove &&
                    !canDelete &&
                    !action &&
                    row.status}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


// ------------------------------------------------------------
// DOCUMENT MANAGEMENT
// ------------------------------------------------------------
function DocumentManagementPage({ orders = [], role }) {
  const [documents, setDocuments] = useState([]);
  const [purchaseOrderId, setPurchaseOrderId] = useState('');
  const [documentType, setDocumentType] = useState('QUOTATION');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editingDocument, setEditingDocument] = useState(null);
  const [editDocumentType, setEditDocumentType] = useState('QUOTATION');
  const [replacementFile, setReplacementFile] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const isAdmin = String(role || '').toUpperCase() === 'ADMIN';

  async function loadDocuments() {
    setLoading(true);
    setError('');
    try {
      const result = await api('/documents');
      setDocuments(Array.isArray(result) ? result : []);
    } catch (e) {
      setError(e.message || 'Unable to load documents.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  function formatSize(bytes) {
    const size = Number(bytes || 0);
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  async function uploadDocument(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!purchaseOrderId) {
      setError('Please select a purchase order.');
      return;
    }
    if (!selectedFile) {
      setError('Please choose a file to upload.');
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File size must not exceed 10 MB.');
      return;
    }

    const body = new FormData();
    body.append('file', selectedFile);
    body.append('purchaseOrderId', purchaseOrderId);
    body.append('documentType', documentType);
    setUploading(true);
    try {
      const authToken = token();
      const response = await fetch(`${BASE}/documents/upload`, {
        method: 'POST',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        body
      });
      const responseText = await response.text();
      if (!response.ok) {
        let message = `Upload failed (${response.status})`;
        try {
          const result = responseText ? JSON.parse(responseText) : {};
          message = result.message || result.detail || result.error || message;
        } catch {}
        throw new Error(message);
      }
      setSelectedFile(null);
      const fileInput = window.document.getElementById('procureflow-document-file');
      if (fileInput) fileInput.value = '';
      setSuccess('Document uploaded successfully.');
      await loadDocuments();
    } catch (e) {
      setError(e.message || 'Document upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function downloadDocument(document) {
    setError('');
    try {
      const authToken = token();
      const response = await fetch(`${BASE}/documents/${document.id}/download`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {}
      });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `Download failed (${response.status})`);
      }
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = document.originalFileName || `document-${document.id}`;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (e) {
      setError(e.message || 'Unable to download document.');
    }
  }

  async function deleteDocument(document) {
    if (!isAdmin) return;
    const confirmed = window.confirm(
      `Delete "${document.originalFileName}"? This action cannot be undone.`
    );
    if (!confirmed) return;
    setError('');
    setSuccess('');
    try {
      await api(`/documents/${document.id}`, { method: 'DELETE' });
      if (editingDocument?.id === document.id) {
        setEditingDocument(null);
        setReplacementFile(null);
      }
      setSuccess('Document deleted successfully.');
      await loadDocuments();
    } catch (e) {
      setError(e.message || 'Unable to delete document.');
    }
  }

  function startEdit(document) {
    if (!isAdmin) return;
    setEditingDocument(document);
    setEditDocumentType(document.documentType || 'OTHER');
    setReplacementFile(null);
    setError('');
    setSuccess('');
  }

  function cancelEdit() {
    setEditingDocument(null);
    setReplacementFile(null);
    setError('');
  }

  async function saveEdit(event) {
    event.preventDefault();
    if (!editingDocument || !isAdmin) return;
    if (replacementFile && replacementFile.size > 10 * 1024 * 1024) {
      setError('File size must not exceed 10 MB.');
      return;
    }
    const body = new FormData();
    body.append('documentType', editDocumentType);
    if (replacementFile) body.append('file', replacementFile);
    setSavingEdit(true);
    setError('');
    setSuccess('');
    try {
      const authToken = token();
      const response = await fetch(`${BASE}/documents/${editingDocument.id}`, {
        method: 'PUT',
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        body
      });
      const responseText = await response.text();
      if (!response.ok) {
        let message = `Update failed (${response.status})`;
        try {
          const result = responseText ? JSON.parse(responseText) : {};
          message = result.message || result.detail || result.error || message;
        } catch {}
        throw new Error(message);
      }
      setEditingDocument(null);
      setReplacementFile(null);
      setSuccess('Document updated successfully.');
      await loadDocuments();
    } catch (e) {
      setError(e.message || 'Unable to update document.');
    } finally {
      setSavingEdit(false);
    }
  }

  function orderLabel(id) {
    const order = orders.find(item => String(item.id) === String(id));
    return order
      ? `${order.orderNumber || `PO-${order.id}`} · ${order.supplierName || 'Supplier'}`
      : `Purchase Order #${id}`;
  }

  return (
    <section className="video-page">
      <div className="welcome-banner">
        <div>
          <h2>Document Management</h2>
          <p>Upload and securely manage quotations, invoices and supporting documents for purchase orders.</p>
        </div>
        <button className="light" type="button" onClick={loadDocuments} disabled={loading}>
          {loading ? 'Refreshing...' : '↻ Refresh'}
        </button>
      </div>

      {error && <div className="alert">{error}</div>}
      {success && <div className="alert" style={{ color: '#15803d' }}>{success}</div>}

      <div className="panel">
        <h3>Upload Purchase Order Document</h3>
        <form className="entry" onSubmit={uploadDocument}>
          <label>
            Purchase Order
            <select required value={purchaseOrderId} onChange={event => setPurchaseOrderId(event.target.value)}>
              <option value="">Select a purchase order</option>
              {orders.map(order => (
                <option key={order.id} value={order.id}>
                  {order.orderNumber || `PO-${order.id}`} — {order.supplierName || 'Supplier'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Document Type
            <select value={documentType} onChange={event => setDocumentType(event.target.value)}>
              <option value="QUOTATION">Quotation</option>
              <option value="INVOICE">Invoice</option>
              <option value="SUPPORTING_DOCUMENT">Supporting Document</option>
              <option value="DELIVERY_RECEIPT">Delivery Receipt</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label>
            Choose File (maximum 10 MB)
            <input
              id="procureflow-document-file"
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
              onChange={event => setSelectedFile(event.target.files?.[0] || null)}
            />
          </label>
          {selectedFile && (
            <p className="muted">Selected: {selectedFile.name} · {formatSize(selectedFile.size)}</p>
          )}
          <button type="submit" disabled={uploading || orders.length === 0}>
            {uploading ? 'Uploading...' : 'Upload Document'}
          </button>
          {orders.length === 0 && (
            <p className="muted">Create a purchase order before uploading its documents.</p>
          )}
        </form>
      </div>

      {isAdmin && editingDocument && (
        <div className="panel">
          <h3>Edit Document</h3>
          <p className="muted">Current file: <strong>{editingDocument.originalFileName}</strong></p>
          <form className="entry" onSubmit={saveEdit}>
            <label>
              Document Type
              <select value={editDocumentType} onChange={event => setEditDocumentType(event.target.value)}>
                <option value="QUOTATION">Quotation</option>
                <option value="INVOICE">Invoice</option>
                <option value="SUPPORTING_DOCUMENT">Supporting Document</option>
                <option value="DELIVERY_RECEIPT">Delivery Receipt</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label>
              Replace File (optional, maximum 10 MB)
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx"
                onChange={event => setReplacementFile(event.target.files?.[0] || null)}
              />
            </label>
            {replacementFile && (
              <p className="muted">Replacement: {replacementFile.name} · {formatSize(replacementFile.size)}</p>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="submit" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
              <button type="button" className="mini light" onClick={cancelEdit} disabled={savingEdit}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <h3>Document History</h3>
        {loading && documents.length === 0 ? (
          <p className="muted">Loading documents...</p>
        ) : documents.length === 0 ? (
          <p className="muted">No documents uploaded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Purchase Order</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Uploaded By</th>
                  <th>Uploaded At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map(document => (
                  <tr key={document.id}>
                    <td>{document.originalFileName || 'Unnamed file'}</td>
                    <td>{orderLabel(document.purchaseOrderId)}</td>
                    <td>{String(document.documentType || 'OTHER').replaceAll('_', ' ')}</td>
                    <td>{formatSize(document.fileSize)}</td>
                    <td>{document.uploadedBy || '—'}</td>
                    <td>{document.uploadedAt ? new Date(document.uploadedAt).toLocaleString() : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="mini" onClick={() => downloadDocument(document)}>
                          Download
                        </button>
                        {isAdmin && (
                          <>
                            <button type="button" className="mini" onClick={() => startEdit(document)}>
                              Edit
                            </button>
                            <button type="button" className="mini danger" onClick={() => deleteDocument(document)}>
                              Delete
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <p className="muted">
        Supported files: PDF, PNG, JPG, DOC, DOCX, XLS and XLSX. Maximum size: 10 MB.
      </p>
    </section>
  );
}




