import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { Badge, Button, Modal, Pagination } from '../../../components/common';
import CreateBillModal from '../components/CreateBillModal';
import InvoicePrintView from '../components/InvoicePrintView';
import AddMedicineModal from '../components/AddMedicineModal';
import '../../appointments/pages/AppointmentsPage.css';
import '../../dashboard/pages/DashboardPage.css';

const SvgIcon = ({ children, size = 20, color = 'currentColor' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const ICONS = {
  pill: (c) => (
    <SvgIcon size={22} color={c}>
      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
      <path d="m8.5 8.5 7 7" />
    </SvgIcon>
  ),
  check: (c) => (
    <SvgIcon size={22} color={c}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  ),
  alert: (c) => (
    <SvgIcon size={22} color={c}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </SvgIcon>
  ),
  box: (c) => (
    <SvgIcon size={22} color={c}>
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
      <path d="m3.3 7 8.7 5 8.7-5" />
      <path d="M12 22V12" />
    </SvgIcon>
  ),
  refresh: (c = 'currentColor') => (
    <SvgIcon size={15} color={c}>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </SvgIcon>
  ),
  download: (c = 'currentColor') => (
    <SvgIcon size={15} color={c}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </SvgIcon>
  ),
  eye: (c = 'currentColor') => (
    <SvgIcon size={15} color={c}>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </SvgIcon>
  ),
};

export default function PharmacyPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'stock' ? 'STOCK' : tabParam === 'billing' ? 'BILLING' : 'PRESCRIPTIONS';

  // Prescriptions state
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('PENDING'); // 'ALL' | 'PENDING' | 'DISPENSED'
  const [searchQuery, setSearchQuery] = useState('');
  const [dispensingId, setDispensingId] = useState(null);
  const [page, setPage] = useState(1);

  // Medicine stock state
  const [medicines, setMedicines] = useState([]);
  const [loadingMeds, setLoadingMeds] = useState(false);
  const [medSearch, setMedSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL'); // 'ALL' | 'IN_STOCK' | 'LOW' | 'OUT'
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [medPage, setMedPage] = useState(1);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState('MANUAL');
  const [restockMed, setRestockMed] = useState(null);
  const [viewMed, setViewMed] = useState(null);

  // Billing state
  const [bills, setBills] = useState([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [billStatusFilter, setBillStatusFilter] = useState('ALL'); // 'ALL' | 'PAID' | 'PENDING'
  const [billSearch, setBillSearch] = useState('');
  const [billPage, setBillPage] = useState(1);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [billPrefill, setBillPrefill] = useState(null);
  const [viewBill, setViewBill] = useState(null);

  const limit = 8;

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ status: 'COMPLETED', limit: '100' });
      if (statusFilter !== 'ALL') params.set('pharmacyStatus', statusFilter);
      const res = await apiClient(`/appointments?${params.toString()}`);
      const list = (res?.data || []).filter((a) => a.pharmacyStatus && a.pharmacyStatus !== 'NONE');
      setRecords(list);
    } catch (err) {
      toast.error(err.message || 'Failed to load prescriptions.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMedicines = async () => {
    try {
      setLoadingMeds(true);
      const res = await apiClient('/medicines');
      setMedicines(res?.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load medicine stock.');
    } finally {
      setLoadingMeds(false);
    }
  };

  const fetchBills = async () => {
    try {
      setLoadingBills(true);
      const params = new URLSearchParams({ limit: '100' });
      if (billStatusFilter !== 'ALL') params.set('paymentStatus', billStatusFilter);
      const res = await apiClient(`/billing?${params.toString()}`);
      setBills(res?.data || []);
    } catch (err) {
      toast.error(err.message || 'Failed to load pharmacy bills.');
    } finally {
      setLoadingBills(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'PRESCRIPTIONS') {
      setPage(1);
      fetchPrescriptions();
      fetchMedicines();
    } else if (activeTab === 'STOCK') {
      setMedPage(1);
      fetchMedicines();
    } else {
      setBillPage(1);
      fetchBills();
      fetchMedicines();
    }
  }, [activeTab, statusFilter, billStatusFilter]);

  const handleDispense = async (aptId) => {
    try {
      setDispensingId(aptId);
      await apiClient(`/appointments/${aptId}/dispense`, { method: 'PATCH' });
      toast.success('Medicines dispensed.');
      fetchPrescriptions();
    } catch (err) {
      toast.error(err.message || 'Failed to dispense prescription.');
    } finally {
      setDispensingId(null);
    }
  };

  const openAddMedicine = (mode = 'MANUAL', med = null) => {
    setAddModalMode(mode);
    setRestockMed(med);
    setAddModalOpen(true);
  };

  const handleMarkBillPaid = async (billId) => {
    try {
      await apiClient(`/billing/${billId}/status`, {
        method: 'PATCH',
        body: { paymentStatus: 'PAID' },
      });
      toast.success('Bill marked as PAID.');
      fetchBills();
    } catch (err) {
      toast.error(err.message || 'Failed to update bill status.');
    }
  };

  const openCreateBill = (prefill = null) => {
    setBillPrefill(prefill);
    setBillModalOpen(true);
  };

  const filtered = records.filter((apt) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const pat = apt.patientId || {};
    return (
      (pat.name || '').toLowerCase().includes(q) ||
      (pat.phone || '').toLowerCase().includes(q) ||
      (pat.patientCode || '').toLowerCase().includes(q) ||
      (apt.appointmentCode || '').toLowerCase().includes(q)
    );
  });

  const totalMedicines = medicines.length;
  const totalStockUnits = medicines.reduce((sum, m) => sum + (Number(m.stock) || 0), 0);
  const inStockCount = medicines.filter((m) => (Number(m.stock) || 0) > (m.reorderLevel ?? 10)).length;
  const lowStockCount = medicines.filter((m) => {
    const q = Number(m.stock) || 0;
    return q > 0 && q <= (m.reorderLevel ?? 10);
  }).length;
  const outOfStockCount = medicines.filter((m) => (Number(m.stock) || 0) === 0).length;

  const categories = Array.from(
    new Set(medicines.map((m) => (m.category || 'General').trim()).filter(Boolean))
  ).sort();

  const filteredMeds = medicines.filter((m) => {
    const qty = Number(m.stock) || 0;
    const reorder = m.reorderLevel ?? 10;
    const cat = (m.category || 'General').trim();
    if (categoryFilter !== 'ALL' && cat !== categoryFilter) return false;
    if (stockFilter === 'IN_STOCK' && qty <= reorder) return false;
    if (stockFilter === 'LOW' && (qty === 0 || qty > reorder)) return false;
    if (stockFilter === 'OUT' && qty !== 0) return false;
    if (!medSearch.trim()) return true;
    const q = medSearch.toLowerCase();
    return (
      (m.name || '').toLowerCase().includes(q) ||
      (m.medicineCode || '').toLowerCase().includes(q) ||
      (m.genericName || '').toLowerCase().includes(q) ||
      (m.batchNumber || '').toLowerCase().includes(q) ||
      cat.toLowerCase().includes(q)
    );
  });

  const handleRefreshStock = () => {
    setMedSearch('');
    setStockFilter('ALL');
    setCategoryFilter('ALL');
    setMedPage(1);
    fetchMedicines();
  };

  const handleExportStockCsv = () => {
    const rows = [
      ['Medicine Name', 'Category', 'Available Stock', 'Unit', 'Price (INR)', 'Status'],
      ...filteredMeds.map((m) => {
        const qty = Number(m.stock) || 0;
        const status = qty === 0 ? 'Out of Stock' : qty <= 10 ? 'Low Stock' : 'In Stock';
        return [m.name, m.category || 'General', qty, m.unit || 'units', m.price || 0, status];
      }),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pharmacy-medicine-stock.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredBills = bills.filter((b) => {
    if (!billSearch.trim()) return true;
    const q = billSearch.toLowerCase();
    const pat = b.patientId || {};
    return (
      (b.billNumber || '').toLowerCase().includes(q) ||
      (pat.name || '').toLowerCase().includes(q) ||
      (pat.phone || '').toLowerCase().includes(q) ||
      (pat.patientCode || '').toLowerCase().includes(q)
    );
  });

  const totalPages = Math.ceil(filtered.length / limit) || 1;
  const paginated = filtered.slice((page - 1) * limit, page * limit);

  const totalMedPages = Math.ceil(filteredMeds.length / limit) || 1;
  const paginatedMeds = filteredMeds.slice((medPage - 1) * limit, medPage * limit);

  const totalBillPages = Math.ceil(filteredBills.length / limit) || 1;
  const paginatedBills = filteredBills.slice((billPage - 1) * limit, billPage * limit);

  return (
    <div className="hms-appointment-workflow-page">
      <div className="receptionist-schedule-container">
        <div className="reception-header-bar">
          <div>
            <span className="role-kicker">Hospital Medical &amp; Pharmacy</span>
            <h2 className="reception-title">
              {activeTab === 'PRESCRIPTIONS'
                ? 'Pharmacy Prescription Queue'
                : activeTab === 'STOCK'
                  ? 'Medicine Stock Inventory'
                  : 'Pharmacy Patient Billing'}
            </h2>
            <p className="reception-sub">
              {activeTab === 'PRESCRIPTIONS'
                ? 'View doctor-prescribed medicines for completed consultations and mark them dispensed.'
                : activeTab === 'STOCK'
                  ? 'Add medicines and track available stock quantities in the hospital pharmacy.'
                  : 'Search patients, generate medicine bills, and track pharmacy payments.'}
            </p>
            <div className="ribbon-timeframe-pills" style={{ marginTop: '12px' }}>
              {[
                { id: 'PRESCRIPTIONS', label: 'Prescriptions', param: null },
                { id: 'STOCK', label: 'Medicine Stock', param: 'stock' },
                { id: 'BILLING', label: 'Patient Billing', param: 'billing' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`ribbon-tf-btn ${activeTab === t.id ? 'active' : ''}`}
                  onClick={() => setSearchParams(t.param ? { tab: t.param } : {})}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="header-actions reception-header-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {activeTab === 'STOCK' ? (
              <>
                <Button variant="neutral" onClick={() => openAddMedicine('EXCEL')}>
                  Import Excel / CSV
                </Button>
                <Button variant="primary" onClick={() => openAddMedicine('MANUAL')}>
                  + Add Medicine
                </Button>
              </>
            ) : (
              <Button variant="primary" onClick={() => openCreateBill(null)}>
                + Create Patient Bill
              </Button>
            )}
          </div>
        </div>

        {/* Pharmacy Inventory Summary KPIs */}
        <div className="dash-kpi-grid" style={{ marginBottom: '18px' }}>
          {[
            {
              label: 'Total Medicines',
              value: totalMedicines,
              sub: `${totalStockUnits.toLocaleString('en-IN')} total units`,
              filter: 'ALL',
              bg: '#eff6ff',
              iconBg: '#dbeafe',
              color: '#2563eb',
              icon: ICONS.pill('#2563eb'),
            },
            {
              label: 'In Stock',
              value: inStockCount,
              sub: 'Healthy stock (> 10)',
              filter: 'IN_STOCK',
              bg: '#ecfdf5',
              iconBg: '#d1fae5',
              color: '#059669',
              icon: ICONS.check('#059669'),
            },
            {
              label: 'Low Stock',
              value: lowStockCount,
              sub: '≤ 10 units remaining',
              filter: 'LOW',
              bg: '#fff7ed',
              iconBg: '#ffedd5',
              color: '#ea580c',
              icon: ICONS.alert('#ea580c'),
            },
            {
              label: 'Out of Stock',
              value: outOfStockCount,
              sub: 'Needs immediate restock',
              filter: 'OUT',
              bg: '#f5f3ff',
              iconBg: '#ede9fe',
              color: '#7c3aed',
              icon: ICONS.box('#7c3aed'),
            },
          ].map((kpi) => {
            const isActive = activeTab === 'STOCK' && stockFilter === kpi.filter;
            return (
              <button
                key={kpi.label}
                type="button"
                className="dash-kpi-card"
                onClick={() => {
                  setStockFilter(kpi.filter);
                  setMedPage(1);
                  if (activeTab !== 'STOCK') setSearchParams({ tab: 'stock' });
                }}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: kpi.bg,
                  borderColor: isActive ? kpi.color : 'transparent',
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '16px 18px',
                }}
              >
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '12px',
                    background: kpi.iconBg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {kpi.icon}
                </div>
                <div>
                  <div className="dash-kpi-value" style={{ color: '#0f172a', fontSize: '1.55rem', lineHeight: 1.1 }}>
                    {kpi.value}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#334155', marginTop: '2px' }}>
                    {kpi.label}
                  </div>
                  <span className="dash-kpi-help" style={{ fontSize: '0.76rem' }}>{kpi.sub}</span>
                </div>
              </button>
            );
          })}
        </div>

        {activeTab === 'PRESCRIPTIONS' ? (
          <>
            <div className="reception-filter-ribbon">
              <div className="ribbon-timeframe-pills">
                {[
                  { id: 'PENDING', label: 'Pending' },
                  { id: 'DISPENSED', label: 'Dispensed' },
                  { id: 'ALL', label: 'All' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`ribbon-tf-btn ${statusFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setStatusFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="ribbon-field ribbon-patient-search-field">
                <label>Search Patient:</label>
                <div className="ribbon-search-input-wrap">
                  <input
                    type="text"
                    placeholder="Name, phone, PAT/APT code..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    className="field-input-sm ribbon-patient-search-input"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="clear-ribbon-search-btn"
                      onClick={() => {
                        setSearchQuery('');
                        setPage(1);
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="ribbon-stats-badge">
                Showing <strong>{filtered.length}</strong> prescriptions
              </div>
            </div>

            <div className="reception-table-card">
              {loading ? (
                <div className="doc-table-loader">Loading prescriptions...</div>
              ) : paginated.length === 0 ? (
                <div className="doc-empty-state" style={{ minHeight: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <p>No prescriptions found.</p>
                  <span>Prescriptions written by doctors during consultation will appear here.</span>
                </div>
              ) : (
                <div className="reception-table-wrap">
                  <table className="reception-queue-table">
                    <thead>
                      <tr>
                        <th>Date &amp; Code</th>
                        <th>Patient</th>
                        <th>Prescribed By</th>
                        <th>Medicines</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginated.map((apt) => {
                        const pat = apt.patientId || {};
                        const doc = apt.doctorId || {};
                        const dateStr = apt.completedAt || apt.startAt
                          ? new Date(apt.completedAt || apt.startAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '';
                        return (
                          <tr key={apt._id} className="smooth-table-row">
                            <td>
                              <div className="apt-table-date">{dateStr}</div>
                              <div className="apt-table-time">{apt.appointmentCode}</div>
                            </td>
                            <td>
                              <div className="pat-table-name">{pat.name || 'Patient'}</div>
                              <div className="pat-table-phone">{pat.phone} • {pat.patientCode}</div>
                            </td>
                            <td>
                              <div className="doc-table-name">{doc.name || 'Doctor'}</div>
                            </td>
                            <td>
                              <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.84rem', color: '#334155' }}>
                                {(apt.prescriptions || []).map((rx, i) => (
                                  <li key={i}>
                                    <strong>{rx.medicine}</strong>
                                    {rx.dosage ? ` — ${rx.dosage}` : ''}
                                    {rx.duration ? ` (${rx.duration})` : ''}
                                  </li>
                                ))}
                              </ul>
                            </td>
                            <td>
                              <Badge variant={apt.pharmacyStatus === 'DISPENSED' ? 'success' : 'warning'}>
                                {apt.pharmacyStatus}
                              </Badge>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="reception-action-btns" style={{ justifyContent: 'flex-end' }}>
                                {apt.pharmacyStatus === 'PENDING' ? (
                                  <button
                                    type="button"
                                    className="btn-reception-checkin"
                                    disabled={dispensingId === apt._id}
                                    onClick={() => handleDispense(apt._id)}
                                  >
                                    {dispensingId === apt._id ? 'Dispensing...' : 'Dispense'}
                                  </button>
                                ) : (
                                  <span className="cancelled-note-chip" style={{ background: '#f0fdf4', color: '#0d5f50', borderColor: '#bbf7d0' }}>
                                    Dispensed
                                  </span>
                                )}
                                <button
                                  type="button"
                                  className="btn-reception-checkin"
                                  onClick={() =>
                                    openCreateBill({
                                      patient: pat._id ? pat : null,
                                      appointmentId: apt._id,
                                      prescriptions: apt.prescriptions || [],
                                    })
                                  }
                                >
                                  Create Bill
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

              <div className="reception-pagination-wrap">
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={filtered.length}
                  limit={limit}
                  onPageChange={setPage}
                  itemName="prescriptions"
                  showEmpty
                />
              </div>
            </div>
          </>
        ) : activeTab === 'STOCK' ? (
          <>
            <div className="reception-filter-ribbon" style={{ flexWrap: 'wrap', gap: '10px' }}>
              <div className="ribbon-field ribbon-patient-search-field" style={{ flex: '1 1 240px' }}>
                <div className="ribbon-search-input-wrap" style={{ width: '100%' }}>
                  <input
                    type="text"
                    placeholder="Search medicine name or category..."
                    value={medSearch}
                    onChange={(e) => {
                      setMedSearch(e.target.value);
                      setMedPage(1);
                    }}
                    className="field-input-sm ribbon-patient-search-input"
                    style={{ width: '100%' }}
                  />
                  {medSearch && (
                    <button
                      type="button"
                      className="clear-ribbon-search-btn"
                      onClick={() => {
                        setMedSearch('');
                        setMedPage(1);
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <select
                className="field-input-sm"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setMedPage(1);
                }}
                aria-label="Filter by category"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                className="field-input-sm"
                value={stockFilter}
                onChange={(e) => {
                  setStockFilter(e.target.value);
                  setMedPage(1);
                }}
                aria-label="Filter by stock status"
              >
                <option value="ALL">All Stock Status</option>
                <option value="IN_STOCK">In Stock</option>
                <option value="LOW">Low Stock (≤ 10)</option>
                <option value="OUT">Out of Stock</option>
              </select>

              <button
                type="button"
                className="btn-reception-cancel"
                onClick={handleRefreshStock}
                disabled={loadingMeds}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Reset filters & refresh stock"
              >
                {ICONS.refresh()}
                <span>{loadingMeds ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>

            <div className="reception-table-card">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '14px 18px',
                  borderBottom: '1px solid #f1f5f9',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#0f172a' }}>
                  {ICONS.box('#0d5f50')}
                  <span>Medicine Stock Details</span>
                </div>
                <button
                  type="button"
                  className="btn-reception-checkin"
                  onClick={handleExportStockCsv}
                  disabled={filteredMeds.length === 0}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  {ICONS.download()}
                  <span>Export CSV</span>
                </button>
              </div>
              {loadingMeds ? (
                <div className="doc-table-loader">Loading medicine inventory...</div>
              ) : paginatedMeds.length === 0 ? (
                <div className="doc-empty-state" style={{ minHeight: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <p>No medicines match your filter.</p>
                  <span>Click "Refresh" or "+ Add Medicine" to manage pharmacy inventory.</span>
                </div>
              ) : (
                <div className="reception-table-wrap">
                  <table className="reception-queue-table">
                    <thead>
                      <tr>
                        <th style={{ width: '48px' }}>#</th>
                        <th>Medicine Name</th>
                        <th>Category</th>
                        <th>Available Stock</th>
                        <th>Price (₹)</th>
                        <th>Stock Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedMeds.map((med, idx) => {
                        const qty = Number(med.stock) || 0;
                        const reorder = med.reorderLevel ?? 10;
                        const isOut = qty === 0;
                        const isLow = qty > 0 && qty <= reorder;
                        const badgeVariant = isOut ? 'danger' : isLow ? 'warning' : 'success';
                        const statusLabel = isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'In Stock';
                        const rowNum = (medPage - 1) * limit + idx + 1;
                        return (
                          <tr key={med._id} className="smooth-table-row">
                            <td style={{ color: '#64748b', fontWeight: 600 }}>{rowNum}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div
                                  style={{
                                    width: '34px',
                                    height: '34px',
                                    borderRadius: '8px',
                                    background: '#f1f5f9',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {ICONS.pill('#0d5f50')}
                                </div>
                                <div>
                                  <div className="pat-table-name">{med.name}</div>
                                  <div className="pat-table-phone">
                                    {[med.medicineCode, med.batchNumber ? `Batch: ${med.batchNumber}` : '', med.storeCode]
                                      .filter(Boolean)
                                      .join(' • ') || med.unit || 'units'}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="dept-pill">{med.category || 'General'}</span>
                            </td>
                            <td>
                              <strong style={{ color: isOut ? '#dc2626' : isLow ? '#ea580c' : '#059669' }}>
                                {qty}
                              </strong>{' '}
                              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                                {med.unit || 'units'}
                              </span>
                            </td>
                            <td>₹{med.price || 0}</td>
                            <td>
                              <Badge variant={badgeVariant}>{statusLabel}</Badge>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="btn-reception-checkin"
                                onClick={() => setViewMed(med)}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                              >
                                {ICONS.eye()}
                                <span>View</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="reception-pagination-wrap">
                <Pagination
                  page={medPage}
                  totalPages={totalMedPages}
                  total={filteredMeds.length}
                  limit={limit}
                  onPageChange={setMedPage}
                  itemName="medicines"
                  showEmpty
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="reception-filter-ribbon">
              <div className="ribbon-timeframe-pills">
                {[
                  { id: 'ALL', label: 'All Bills' },
                  { id: 'PAID', label: 'Paid' },
                  { id: 'PENDING', label: 'Pending' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={`ribbon-tf-btn ${billStatusFilter === tab.id ? 'active' : ''}`}
                    onClick={() => {
                      setBillStatusFilter(tab.id);
                      setBillPage(1);
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="ribbon-field ribbon-patient-search-field">
                <label>Search Patient / Bill:</label>
                <div className="ribbon-search-input-wrap">
                  <input
                    type="text"
                    placeholder="Bill #, patient name, phone, PAT code..."
                    value={billSearch}
                    onChange={(e) => {
                      setBillSearch(e.target.value);
                      setBillPage(1);
                    }}
                    className="field-input-sm ribbon-patient-search-input"
                  />
                  {billSearch && (
                    <button
                      type="button"
                      className="clear-ribbon-search-btn"
                      onClick={() => {
                        setBillSearch('');
                        setBillPage(1);
                      }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="ribbon-stats-badge">
                Showing <strong>{filteredBills.length}</strong> bills
              </div>
            </div>

            <div className="reception-table-card">
              {loadingBills ? (
                <div className="doc-table-loader">Loading pharmacy bills...</div>
              ) : paginatedBills.length === 0 ? (
                <div
                  className="doc-empty-state"
                  style={{
                    minHeight: '300px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <p>No pharmacy bills found.</p>
                  <span>Click "+ Create Patient Bill" to search a patient and generate a bill.</span>
                </div>
              ) : (
                <div className="reception-table-wrap">
                  <table className="reception-queue-table">
                    <thead>
                      <tr>
                        <th>Date &amp; Bill #</th>
                        <th>Patient</th>
                        <th>Items</th>
                        <th>Method</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedBills.map((bill) => {
                        const pat = bill.patientId || bill.walkInPatient || {};
                        const dateStr = bill.createdAt
                          ? new Date(bill.createdAt).toLocaleDateString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '';
                        return (
                          <tr key={bill._id} className="smooth-table-row">
                            <td>
                              <div className="apt-table-date">{dateStr}</div>
                              <div className="apt-table-time">{bill.billNumber}</div>
                            </td>
                            <td>
                              <div className="pat-table-name">{pat.name || 'Walk-in Patient'}</div>
                              <div className="pat-table-phone">
                                {pat.phone || 'No phone'} • {pat.patientCode || 'Walk-in'}
                              </div>
                            </td>
                            <td>
                              {(() => {
                                const billItems = bill.items || [];
                                const first = billItems[0];
                                if (!first) return '—';
                                const extra = billItems.length - 1;
                                return (
                                  <div
                                    title={billItems.map((it) => `${it.medicineName} × ${it.quantity} (₹${it.total})`).join(', ')}
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.84rem', color: '#334155' }}
                                  >
                                    <span>
                                      <strong>{first.medicineName}</strong> × {first.quantity}
                                    </span>
                                    {extra > 0 && (
                                      <span className="dept-pill" style={{ fontSize: '0.74rem', padding: '1px 7px' }}>
                                        +{extra} more
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td>
                              <span className="dept-pill">{bill.paymentMethod}</span>
                            </td>
                            <td>
                              <strong>₹{(bill.totalAmount || 0).toFixed(2)}</strong>
                            </td>
                            <td>
                              <Badge variant={bill.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                                {bill.paymentStatus}
                              </Badge>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="reception-action-btns" style={{ justifyContent: 'flex-end' }}>
                                {bill.paymentStatus === 'PENDING' && (
                                  <button
                                    type="button"
                                    className="btn-reception-checkin"
                                    onClick={() => handleMarkBillPaid(bill._id)}
                                  >
                                    Mark Paid
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn-reception-checkin"
                                  onClick={() => setViewBill(bill)}
                                >
                                  View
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

              <div className="reception-pagination-wrap">
                <Pagination
                  page={billPage}
                  totalPages={totalBillPages}
                  total={filteredBills.length}
                  limit={limit}
                  onPageChange={setBillPage}
                  itemName="bills"
                  showEmpty
                />
              </div>
            </div>
          </>
        )}
      </div>

      <CreateBillModal
        isOpen={billModalOpen}
        onClose={() => {
          setBillModalOpen(false);
          setBillPrefill(null);
        }}
        medicines={medicines}
        initialPatient={billPrefill?.patient || null}
        initialAppointmentId={billPrefill?.appointmentId || null}
        initialPrescriptions={billPrefill?.prescriptions || null}
        onSuccess={() => {
          fetchBills();
          fetchMedicines();
          if (activeTab === 'PRESCRIPTIONS') fetchPrescriptions();
        }}
      />

      {viewBill && (
        <Modal
          isOpen={Boolean(viewBill)}
          onClose={() => setViewBill(null)}
          title={`Pharmacy Bill • ${viewBill.billNumber}`}
          size="medium"
        >
          <div className="clinical-modal-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '14px', fontSize: '0.9rem' }}>
              <div>
                <div style={{ fontWeight: 700, color: '#0f172a' }}>
                  {viewBill.patientId?.name || viewBill.walkInPatient?.name || 'Walk-in Patient'}
                </div>
                <div style={{ color: '#64748b' }}>
                  {viewBill.patientId?.patientCode || 'Walk-in'} •{' '}
                  {viewBill.patientId?.phone || viewBill.walkInPatient?.phone || 'No phone'}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <Badge variant={viewBill.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                  {viewBill.paymentStatus}
                </Badge>
                <div style={{ fontSize: '0.82rem', color: '#64748b', marginTop: '4px' }}>
                  {viewBill.paymentMethod} • {new Date(viewBill.createdAt).toLocaleString()}
                </div>
              </div>
            </div>

            <table className="reception-queue-table" style={{ marginBottom: '14px' }}>
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {(viewBill.items || []).map((it, idx) => (
                  <tr key={idx}>
                    <td>{it.medicineName}</td>
                    <td>{it.quantity}</td>
                    <td>₹{Number(it.unitPrice || 0).toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>₹{Number(it.total || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px', fontSize: '0.9rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Subtotal</span>
                <span>₹{Number(viewBill.subtotal || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                <span>Discount{viewBill.discountPercent ? ` (${viewBill.discountPercent}%)` : ''}</span>
                <span>-₹{Number(viewBill.discount || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span>GST / Tax{viewBill.taxPercent ? ` (${viewBill.taxPercent}%)` : ''}</span>
                <span>+₹{Number(viewBill.tax || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1.05rem', color: '#0d5f50' }}>
                <span>Total Amount</span>
                <span>₹{Number(viewBill.totalAmount || 0).toFixed(2)}</span>
              </div>
            </div>

            {viewBill.notes && (
              <div style={{ marginTop: '10px', fontSize: '0.85rem', color: '#475569' }}>
                <strong>Notes:</strong> {viewBill.notes}
              </div>
            )}

            <div className="modal-actions-footer" style={{ marginTop: '16px' }}>
              <Button variant="neutral" onClick={() => setViewBill(null)}>
                Close
              </Button>
              <Button variant="primary" onClick={() => window.print()}>
                Print Invoice
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <InvoicePrintView bill={viewBill} />

      {viewMed && (
        <Modal
          isOpen={Boolean(viewMed)}
          onClose={() => setViewMed(null)}
          title={viewMed.name}
          size="medium"
        >
          <div className="clinical-modal-body">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '12px 18px',
                padding: '12px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                fontSize: '0.88rem',
              }}
            >
              {[
                ['Medicine Code', viewMed.medicineCode || '—'],
                ['Generic Name', viewMed.genericName || '—'],
                ['Category', viewMed.category || 'General'],
                ['Store Code', viewMed.storeCode || 'ST-MAIN'],
                ['Batch Number', viewMed.batchNumber || '—'],
                ['Supplier', viewMed.supplierName || '—'],
                ['Available Stock', `${viewMed.stock ?? 0} ${viewMed.unit || 'units'}`],
                ['Reorder Level', `${viewMed.reorderLevel ?? 10} ${viewMed.unit || 'units'}`],
                ['Purchase Price', `₹${Number(viewMed.purchasePrice || 0).toFixed(2)}`],
                ['Selling Price', `₹${Number(viewMed.price || 0).toFixed(2)}`],
                ['MRP', `₹${Number(viewMed.mrp || 0).toFixed(2)}`],
                [
                  'Mfg Date',
                  viewMed.manufacturingDate
                    ? new Date(viewMed.manufacturingDate).toLocaleDateString('en-GB')
                    : '—',
                ],
                [
                  'Expiry Date',
                  viewMed.expiryDate
                    ? new Date(viewMed.expiryDate).toLocaleDateString('en-GB')
                    : '—',
                ],
                [
                  'Received Date',
                  viewMed.receivedDate
                    ? new Date(viewMed.receivedDate).toLocaleDateString('en-GB')
                    : '—',
                ],
              ].map(([label, val]) => (
                <div key={label}>
                  <div style={{ fontSize: '0.76rem', color: '#64748b' }}>{label}</div>
                  <div style={{ fontWeight: 600, color: '#0f172a' }}>{val}</div>
                </div>
              ))}
            </div>

            <div className="modal-actions-footer" style={{ marginTop: '16px' }}>
              <Button variant="neutral" onClick={() => setViewMed(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const target = viewMed;
                  setViewMed(null);
                  openAddMedicine('MANUAL', target);
                }}
              >
                + Add Stock
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <AddMedicineModal
        isOpen={addModalOpen}
        onClose={() => {
          setAddModalOpen(false);
          setRestockMed(null);
        }}
        medicines={medicines}
        initialMode={addModalMode}
        initialMedicine={restockMed}
        onSuccess={fetchMedicines}
      />
    </div>
  );
}
