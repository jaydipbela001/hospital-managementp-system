import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { Badge, Button, Modal, Pagination } from '../../../components/common';
import CreateBillModal from '../components/CreateBillModal';
import '../../appointments/pages/AppointmentsPage.css';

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
  const [medPage, setMedPage] = useState(1);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [medName, setMedName] = useState('');
  const [medCategory, setMedCategory] = useState('Tablet');
  const [medStock, setMedStock] = useState('');
  const [medUnit, setMedUnit] = useState('tablets');
  const [medPrice, setMedPrice] = useState('');
  const [savingMed, setSavingMed] = useState(false);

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

  const handleAddMedicine = async (e) => {
    e.preventDefault();
    try {
      setSavingMed(true);
      await apiClient('/medicines', {
        method: 'POST',
        body: {
          name: medName,
          category: medCategory,
          stock: Number(medStock || 0),
          unit: medUnit,
          price: Number(medPrice || 0),
        },
      });
      toast.success('Medicine added to stock.');
      setAddModalOpen(false);
      setMedName('');
      setMedStock('');
      setMedPrice('');
      fetchMedicines();
    } catch (err) {
      toast.error(err.message || 'Failed to add medicine.');
    } finally {
      setSavingMed(false);
    }
  };

  const handleAdjustStock = async (id, delta) => {
    try {
      await apiClient(`/medicines/${id}/stock`, {
        method: 'PATCH',
        body: { delta },
      });
      toast.success('Stock updated.');
      fetchMedicines();
    } catch (err) {
      toast.error(err.message || 'Failed to update stock.');
    }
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

  const filteredMeds = medicines.filter((m) => {
    if (!medSearch.trim()) return true;
    const q = medSearch.toLowerCase();
    return (m.name || '').toLowerCase().includes(q) || (m.category || '').toLowerCase().includes(q);
  });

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
          <div className="header-actions reception-header-actions">
            {activeTab === 'STOCK' ? (
              <Button variant="primary" onClick={() => setAddModalOpen(true)}>
                + Add Medicine
              </Button>
            ) : (
              <Button variant="primary" onClick={() => openCreateBill(null)}>
                + Create Patient Bill
              </Button>
            )}
          </div>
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
            <div className="reception-filter-ribbon">
              <div className="ribbon-field ribbon-patient-search-field">
                <label>Search Medicine:</label>
                <div className="ribbon-search-input-wrap">
                  <input
                    type="text"
                    placeholder="Medicine name or category..."
                    value={medSearch}
                    onChange={(e) => {
                      setMedSearch(e.target.value);
                      setMedPage(1);
                    }}
                    className="field-input-sm ribbon-patient-search-input"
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

              <div className="ribbon-stats-badge">
                Showing <strong>{filteredMeds.length}</strong> medicines
              </div>
            </div>

            <div className="reception-table-card">
              {loadingMeds ? (
                <div className="doc-table-loader">Loading medicine inventory...</div>
              ) : paginatedMeds.length === 0 ? (
                <div className="doc-empty-state" style={{ minHeight: '300px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <p>No medicines in stock.</p>
                  <span>Click "+ Add Medicine" to add medicines to the pharmacy inventory.</span>
                </div>
              ) : (
                <div className="reception-table-wrap">
                  <table className="reception-queue-table">
                    <thead>
                      <tr>
                        <th>Medicine Name</th>
                        <th>Category</th>
                        <th>Available Stock</th>
                        <th>Price</th>
                        <th style={{ textAlign: 'right' }}>Quick Restock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedMeds.map((med) => {
                        const badgeVariant =
                          med.stock === 0 ? 'danger' : med.stock <= 10 ? 'warning' : 'success';
                        return (
                          <tr key={med._id} className="smooth-table-row">
                            <td>
                              <div className="pat-table-name">{med.name}</div>
                            </td>
                            <td>
                              <span className="dept-pill">{med.category || 'General'}</span>
                            </td>
                            <td>
                              <Badge variant={badgeVariant}>
                                {med.stock} {med.unit || 'units'}
                              </Badge>
                            </td>
                            <td>₹{med.price || 0}</td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="reception-action-btns">
                                <button
                                  type="button"
                                  className="btn-reception-checkin"
                                  onClick={() => handleAdjustStock(med._id, 10)}
                                >
                                  +10
                                </button>
                                <button
                                  type="button"
                                  className="btn-reception-cancel"
                                  disabled={med.stock <= 0}
                                  onClick={() => handleAdjustStock(med._id, -1)}
                                >
                                  -1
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
                        const pat = bill.patientId || {};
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
                              <div className="pat-table-name">{pat.name || 'Patient'}</div>
                              <div className="pat-table-phone">
                                {pat.phone} • {pat.patientCode}
                              </div>
                            </td>
                            <td>
                              <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '0.84rem', color: '#334155' }}>
                                {(bill.items || []).map((item, i) => (
                                  <li key={i}>
                                    <strong>{item.medicineName}</strong> × {item.quantity} (₹{item.total})
                                  </li>
                                ))}
                              </ul>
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
                  {viewBill.patientId?.name || 'Patient'}
                </div>
                <div style={{ color: '#64748b' }}>
                  {viewBill.patientId?.patientCode} • {viewBill.patientId?.phone}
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
                <span>Discount</span>
                <span>-₹{Number(viewBill.discount || 0).toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span>Tax</span>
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
                Print Receipt
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {addModalOpen && (
        <Modal
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          title="Add Medicine to Stock"
          size="medium"
        >
          <div className="clinical-modal-body">
            <form onSubmit={handleAddMedicine} className="consultation-form">
              <div className="form-field">
                <label className="field-label">Medicine Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paracetamol 650mg"
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  className="field-input"
                />
              </div>

              <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="form-field">
                  <label className="field-label">Category</label>
                  <input
                    type="text"
                    placeholder="Tablet / Syrup / Capsule"
                    value={medCategory}
                    onChange={(e) => setMedCategory(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div className="form-field">
                  <label className="field-label">Unit</label>
                  <input
                    type="text"
                    placeholder="tablets / bottles / strips"
                    value={medUnit}
                    onChange={(e) => setMedUnit(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>

              <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="form-field">
                  <label className="field-label">Opening Stock *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="e.g. 100"
                    value={medStock}
                    onChange={(e) => setMedStock(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div className="form-field">
                  <label className="field-label">Unit Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 25"
                    value={medPrice}
                    onChange={(e) => setMedPrice(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>

              <div className="modal-actions-footer">
                <Button variant="neutral" onClick={() => setAddModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={savingMed}>
                  {savingMed ? 'Saving...' : 'Add Medicine'}
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
}
