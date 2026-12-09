
import React, { useEffect, useMemo, useState } from 'react';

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

const PO_STATUSES = [
  'CREATED',
  'ISSUED',
  'ACKNOWLEDGED',
  'IN_TRANSIT',
  'PARTIALLY_DELIVERED',
  'DELIVERED',
  'CANCELLED'
];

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
  'Requisitions',
  'Approval Rules',
  'Suppliers',
  'Purchase Orders',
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
    approvalRules: []
  });

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({});

  const [editingSupplier, setEditingSupplier] = useState(null);
  const [editingRule, setEditingRule] = useState(null);
  const [editingDepartment, setEditingDepartment] = useState(null);

  const [poHistory, setPoHistory] = useState([]);
  const [historyOrder, setHistoryOrder] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const [login, setLogin] = useState({
    username: 'admin',
    password: 'Admin@123'
  });

  const role = String(user?.role || '').toUpperCase();
  const canApprove = ['ADMIN', 'MANAGER'].includes(role);
  const canDelete = role === 'ADMIN';

  async function load() {
    if (!user) return;

    const results = {
      requisitions: [],
      suppliers: [],
      orders: [],
      departments: [],
      approvalRules: []
    };

    const endpoints = [
      ['requisitions', '/requisitions'],
      ['suppliers', '/suppliers'],
      ['orders', '/purchase-orders'],
      ['departments', '/departments'],
      ['approvalRules', '/approval-rules']
    ];

    const failures = [];

    for (const [key, endpoint] of endpoints) {
      try {
        const result = await api(endpoint);
        results[key] = Array.isArray(result) ? result : [];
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
      approvalRules: []
    });

    setPage('Dashboard');
    setForm({});
    setEditingSupplier(null);
    setEditingRule(null);
    setEditingDepartment(null);
    setHistoryOrder(null);
    setPoHistory([]);
    setError('');
    setSuccess('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      if (page === 'Requisitions') {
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
        const orderData = {
          orderNumber: form.orderNumber?.trim() || `PO-${Date.now()}`,
          supplierName: form.supplierName?.trim(),
          itemName: form.itemName?.trim(),
          quantity: Number(form.quantity || 1),
          totalAmount: Number(form.totalAmount || 0),
          status: 'CREATED'
        };

        if (!orderData.supplierName) {
          throw new Error('Please enter the supplier name.');
        }

        if (!orderData.itemName) {
          throw new Error('Please enter the item name.');
        }

        if (orderData.quantity < 1) {
          throw new Error('Quantity must be at least 1.');
        }

        if (orderData.totalAmount < 0) {
          throw new Error('Amount cannot be negative.');
        }

        await api('/purchase-orders', {
          method: 'POST',
          body: JSON.stringify(orderData)
        });

        setSuccess('Purchase order created with CREATED status!');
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

  async function updatePOStatus(order, status) {
    const confirmed = window.confirm(
      `Change PO ${order.orderNumber} status to ${status}?`
    );

    if (!confirmed) return;

    await action(
      `/purchase-orders/${order.id}/status`,
      'PUT',
      { status }
    );
  }

  async function recordDelivery(order) {
    const remaining =
      Number(order.quantity || 0) -
      Number(order.deliveredQuantity || 0);

    if (remaining <= 0) {
      setError('This purchase order is already fully delivered.');
      return;
    }

    const received = window.prompt(
      `Remaining quantity: ${remaining}\nEnter quantity received in this delivery:`
    );

    if (received === null) return;

    const receivedQuantity = Number(received);

    if (
      !Number.isInteger(receivedQuantity) ||
      receivedQuantity < 1 ||
      receivedQuantity > remaining
    ) {
      setError(`Enter a whole number between 1 and ${remaining}.`);
      return;
    }

    const trackingNumber =
      window.prompt('Enter tracking number (optional):') || '';

    const notes =
      window.prompt('Delivery notes (optional):') || '';

    setError('');
    setSuccess('');

    try {
      await api(`/purchase-orders/${order.id}/delivery`, {
        method: 'PUT',
        body: JSON.stringify({
          receivedQuantity,
          trackingNumber,
          expectedDeliveryDate: order.expectedDeliveryDate || null,
          notes
        })
      });

      setSuccess('Delivery recorded successfully!');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function showPOHistory(order) {
    setHistoryOrder(order);
    setPoHistory([]);
    setHistoryLoading(true);
    setError('');

    try {
      const history = await api(
        `/purchase-orders/${order.id}/history`
      );

      setPoHistory(Array.isArray(history) ? history : []);
    } catch (e) {
      setError(e.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function cancelPO(order) {
    const status = String(order.status || 'CREATED').toUpperCase();

    if (['DELIVERED', 'CANCELLED'].includes(status)) {
      setError('This purchase order cannot be cancelled.');
      return;
    }

    await updatePOStatus(order, 'CANCELLED');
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
      const name = item.supplierName || 'Other';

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
          <div className="logo">PF</div>

          <h1>ProcureFlow</h1>
          <p>Enterprise Procurement Suite</p>

          <label>
            Username
            <input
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

          <small>Demo: admin / Admin@123</small>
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
          'totalAmount',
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
          {sections.map(section => (
            <button
              key={section}
              className={page === section ? 'active' : ''}
              onClick={() => {
                setPage(section);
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
              {page === 'Dashboard' ? 'Procurement Overview' : page}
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

        {page === 'Dashboard' && (
          <>
            <h2>Good day, {user.username} 👋</h2>
            <p className="muted">
              Your procurement performance at a glance.
            </p>

            <div className="cards">
              {[
                ['Total Requests', stats.total],
                ['Pending', stats.pending],
                ['Approved', stats.approved],
                ['Rejected', stats.rejected]
              ].map(([label, value]) => (
                <div className="stat" key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>

            <div className="cards">
              <div className="stat">
                <small>Suppliers</small>
                <strong>{data.suppliers.length}</strong>
              </div>

              <div className="stat">
                <small>Purchase Orders</small>
                <strong>{data.orders.length}</strong>
              </div>

              <div className="stat">
                <small>Departments</small>
                <strong>{data.departments.length}</strong>
              </div>

              <div className="stat">
                <small>Approval Rules</small>
                <strong>{data.approvalRules.length}</strong>
              </div>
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

            <div className="panel">
              <h3>Recent Requisitions</h3>
              <Table
                rows={data.requisitions.slice(-5).reverse()}
                columns={['id', 'itemName', 'departmentName', 'quantity', 'status']}
              />
            </div>
          </>
        )}

        {page !== 'Dashboard' && page !== 'Reports' && (
          <>
            <div className="panel">
              <h3>
                {page === 'Suppliers' && editingSupplier
                  ? 'Edit Supplier'
                  : page === 'Approval Rules' && editingRule
                  ? 'Edit Approval Rule'
                  : page === 'Departments' && editingDepartment
                  ? 'Edit Department'
                  : `Add ${
                      page === 'Purchase Orders'
                        ? 'Purchase Order'
                        : page === 'Approval Rules'
                        ? 'Approval Rule'
                        : page.slice(0, -1)
                    }`}
              </h3>

              <form className="entry" onSubmit={submit}>
                {page === 'Requisitions' && (
                  <>
                    <input
                      required
                      placeholder="Item name"
                      value={form.itemName || ''}
                      onChange={e => setForm({ ...form, itemName: e.target.value })}
                    />

                    <input
                      required
                      type="number"
                      min="1"
                      placeholder="Quantity"
                      value={form.quantity || ''}
                      onChange={e => setForm({ ...form, quantity: e.target.value })}
                    />

                    <input
                      required
                      placeholder="Department"
                      value={form.departmentName || ''}
                      onChange={e => setForm({ ...form, departmentName: e.target.value })}
                    />

                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="Total purchase amount (₹)"
                      value={form.amount || ''}
                      onChange={e => setForm({ ...form, amount: e.target.value })}
                    />

                    <input
                      placeholder="Description"
                      value={form.description || ''}
                      onChange={e => setForm({ ...form, description: e.target.value })}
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
                      onChange={e => setForm({ ...form, supplierName: e.target.value })}
                    />

                    <input
                      placeholder="Company"
                      value={form.companyName || ''}
                      onChange={e => setForm({ ...form, companyName: e.target.value })}
                    />

                    <input
                      required
                      type="email"
                      placeholder="Email"
                      value={form.email || ''}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                    />

                    <input
                      type="tel"
                      placeholder="Phone"
                      value={form.phone || ''}
                      onChange={e => setForm({ ...form, phone: e.target.value })}
                    />

                    <input
                      placeholder="Address"
                      value={form.address || ''}
                      onChange={e => setForm({ ...form, address: e.target.value })}
                    />
                  </>
                )}

                {page === 'Departments' && (
                  <>
                    <input
                      required
                      placeholder="Department name"
                      value={form.name || ''}
                      onChange={e => setForm({ ...form, name: e.target.value })}
                    />

                    <input
                      placeholder="Description"
                      value={form.description || ''}
                      onChange={e => setForm({ ...form, description: e.target.value })}
                    />
                  </>
                )}

                {page === 'Purchase Orders' && (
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
                      placeholder="Supplier name"
                      value={form.supplierName || ''}
                      onChange={e =>
                        setForm({ ...form, supplierName: e.target.value })
                      }
                    />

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
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Total amount (₹)"
                      value={form.totalAmount || ''}
                      onChange={e =>
                        setForm({ ...form, totalAmount: e.target.value })
                      }
                    />
                  </>
                )}

                <button disabled={busy}>
                  {busy
                    ? 'Saving...'
                    : editingSupplier || editingRule || editingDepartment
                    ? 'Save Changes'
                    : 'Save'}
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

            {page === 'Purchase Orders' ? (
              <div className="panel">
                <h3>Purchase Orders List</h3>

                {!data.orders.length ? (
                  <p className="muted">No purchase orders found yet.</p>
                ) : (
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>PO Number</th>
                          <th>Supplier</th>
                          <th>Item</th>
                          <th>Quantity</th>
                          <th>Delivered</th>
                          <th>Total Amount</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {data.orders.map(order => {
                          const status = String(order.status || 'CREATED')
                            .toUpperCase();

                          const terminal =
                            status === 'DELIVERED' ||
                            status === 'CANCELLED';

                          return (
                            <tr key={order.id}>
                              <td>{order.id}</td>
                              <td>{order.orderNumber || '—'}</td>
                              <td>{order.supplierName || '—'}</td>
                              <td>{order.itemName || '—'}</td>
                              <td>{order.quantity ?? '—'}</td>
                              <td>
                                {order.deliveredQuantity ?? 0}
                                {' / '}
                                {order.quantity ?? 0}
                              </td>
                              <td>
                                ₹{Number(order.totalAmount || 0)
                                  .toLocaleString('en-IN')}
                              </td>
                              <td>
                                <strong>{status}</strong>
                              </td>
                              <td>
                                <div style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: '6px'
                                }}>
                                  {status === 'CREATED' && (
                                    <button
                                      type="button"
                                      className="mini"
                                      onClick={() =>
                                        updatePOStatus(order, 'ISSUED')
                                      }
                                    >
                                      Issue
                                    </button>
                                  )}

                                  {status === 'ISSUED' && (
                                    <button
                                      type="button"
                                      className="mini"
                                      onClick={() =>
                                        updatePOStatus(order, 'ACKNOWLEDGED')
                                      }
                                    >
                                      Acknowledge
                                    </button>
                                  )}

                                  {status === 'ACKNOWLEDGED' && (
                                    <button
                                      type="button"
                                      className="mini"
                                      onClick={() =>
                                        updatePOStatus(order, 'IN_TRANSIT')
                                      }
                                    >
                                      Mark In Transit
                                    </button>
                                  )}

                                  {(status === 'IN_TRANSIT' ||
                                    status === 'PARTIALLY_DELIVERED') && (
                                    <button
                                      type="button"
                                      className="mini"
                                      onClick={() => recordDelivery(order)}
                                    >
                                      Record Delivery
                                    </button>
                                  )}

                                  {!terminal && (
                                    <button
                                      type="button"
                                      className="mini danger"
                                      onClick={() => cancelPO(order)}
                                    >
                                      Cancel
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    className="mini"
                                    onClick={() => showPOHistory(order)}
                                  >
                                    History
                                  </button>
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
            ) : (
              <div className="panel">
                <h3>{page} List</h3>

                <Table
                  rows={rows}
                  columns={columns}
                  page={page}
                  canApprove={page === 'Requisitions' && canApprove}
                  canDelete={page === 'Requisitions' && canDelete}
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
                />
              </div>
            )}
          </>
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

            <button
              onClick={() => {
                const csv = [
                  'ID,Item,Quantity,Amount,Department,Status',
                  ...data.requisitions.map(row =>
                    [
                      row.id,
                      row.itemName,
                      row.quantity,
                      row.amount,
                      row.departmentName,
                      row.status
                    ].map(value =>
                      `"${String(value ?? '').replace(/"/g, '""')}"`
                    ).join(',')
                  )
                ].join('\n');

                const url = URL.createObjectURL(
                  new Blob([csv], { type: 'text/csv;charset=utf-8;' })
                );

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
        )}

        {historyOrder && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              zIndex: 9999
            }}
          >
            <div
              className="panel"
              style={{
                width: 'min(700px, 100%)',
                maxHeight: '80vh',
                overflow: 'auto',
                background: '#fff'
              }}
            >
              <h2>Workflow History</h2>
              <p>
                Purchase Order: {historyOrder.orderNumber}
              </p>

              {historyLoading ? (
                <p className="muted">Loading history...</p>
              ) : !poHistory.length ? (
                <p className="muted">No history records available.</p>
              ) : (
                <div className="tablewrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Action</th>
                        <th>Notes</th>
                      </tr>
                    </thead>

                    <tbody>
                      {poHistory.map((entry, index) => (
                        <tr key={entry.id || index}>
                          <td>
                            {entry.createdAt
                              ? new Date(entry.createdAt).toLocaleString()
                              : entry.timestamp
                              ? new Date(entry.timestamp).toLocaleString()
                              : '—'}
                          </td>
                          <td>
                            {entry.status || entry.newStatus || '—'}
                          </td>
                          <td>
                            {entry.action || entry.event || '—'}
                          </td>
                          <td>
                            {entry.notes || entry.description || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button
                type="button"
                className="light"
                onClick={() => setHistoryOrder(null)}
              >
                Close
              </button>
            </div>
          </div>
        )}

        <footer>
          ProcureFlow · Enterprise Procurement Management
        </footer>
      </main>
    </div>
  );
}

function Table({
  rows,
  columns,
  page,
  canApprove,
  canDelete,
  onApprove,
  onDelete,
  onEditSupplier,
  onDeleteSupplier,
  onEditRule,
  onDeleteRule,
  onEditDepartment,
  onDeleteDepartment
}) {
  if (!rows?.length) {
    return <p className="muted">No records found yet.</p>;
  }

  const isSupplierTable = page === 'Suppliers';
  const isApprovalRuleTable = page === 'Approval Rules';
  const isDepartmentTable = page === 'Departments';

  const showActionColumn =
    isSupplierTable ||
    isApprovalRuleTable ||
    isDepartmentTable ||
    Boolean(canApprove) ||
    Boolean(canDelete);

  function displayValue(row, column) {
    if (column === 'department') {
      return row.department?.name ||
        row.departmentName ||
        row.departmentId ||
        '—';
    }

    if (column === 'approver') {
      return row.approver?.username ||
        row.approver?.name ||
        row.approver?.id ||
        row.approverId ||
        '—';
    }

    if (['amount', 'minimumAmount', 'maximumAmount', 'totalAmount'].includes(column)) {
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
            <tr key={row.id}>
              {columns.map(column => (
                <td key={column}>
                  {displayValue(row, column)}
                </td>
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

                  {canDelete && (
                    <button
                      type="button"
                      className="mini danger"
                      onClick={() => onDelete(row.id)}
                    >
                      Delete
                    </button>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
