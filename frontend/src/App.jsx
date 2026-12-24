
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

const sections = [
  'Dashboard',
  'Supplier Management',
  'Supplier Compliance',
  'Procurement Requests',
  'Create Request',
  'Approval Center',
  'Workflow History',
  'Audit Logs',
  'Purchase Order Management',
  'Supplier Performance',
  'Approval Rules',
  'Departments',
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

  const [login, setLogin] = useState({
    username: 'admin',
    password: 'Admin@123'
  });

  const role = String(user?.role || '').toUpperCase();
  const canApprove = ['ADMIN', 'MANAGER'].includes(role);
  const canDelete = role === 'ADMIN';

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

  async function signIn(e) {
    e.preventDefault();
    setBusy(true);
    setError('');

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

      sessionStorage.setItem('pf_user', JSON.stringify(result));
      setUser(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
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

            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                value={login.password}
                onChange={e =>
                  setLogin({ ...login, password: e.target.value })
                }
              />
            </label>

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
          {sections
            .filter(section => section !== 'Audit Logs' || role === 'ADMIN')
            .map(section => (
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

          <button className="light" onClick={load}>
            ↻ Refresh
          </button>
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
              <button
                onClick={() => {
                  setPage('Create Request');
                  setForm({});
                }}
              >
                + Create New Request
              </button>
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
                  ['Supplier Performance', 'Compare supplier fulfillment', 'Supplier Performance']
                ].map(([name, desc, target]) => (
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
          page !== 'Reports' &&
          page !== 'Approval Center' &&
          page !== 'Workflow History' &&
          page !== 'Supplier Performance' &&
          page !== 'Supplier Compliance' &&
          page !== 'Audit Logs' && (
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

        {page === 'Supplier Compliance' && (
          <SupplierCompliancePage suppliers={data.suppliers} role={role} />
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
          ProcureFlow · Enterprise Procurement Management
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
  onViewPOHistory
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
    Boolean(canDelete);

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
