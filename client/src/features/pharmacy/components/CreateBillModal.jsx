import React, { useState, useEffect, useMemo } from 'react';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { Button, Modal } from '../../../components/common';

const emptyItem = () => ({
  medicineId: '',
  medicineName: '',
  isCustom: false,
  quantity: 1,
  unitPrice: 0,
});

export default function CreateBillModal({
  isOpen,
  onClose,
  medicines = [],
  onSuccess,
  initialPatient = null,
  initialAppointmentId = null,
  initialPrescriptions = null,
}) {
  const [patientQuery, setPatientQuery] = useState('');
  const [patientResults, setPatientResults] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(initialPatient);

  const [items, setItems] = useState([emptyItem()]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill from prescription if provided
  useEffect(() => {
    if (!isOpen) return;
    setSelectedPatient(initialPatient || null);
    setPatientQuery('');
    setDiscount('0');
    setTax('0');
    setPaymentMethod('CASH');
    setPaymentStatus('PAID');
    setNotes('');

    if (Array.isArray(initialPrescriptions) && initialPrescriptions.length > 0) {
      const mapped = initialPrescriptions.map((rx) => {
        const rxName = (rx.medicine || '').trim().toLowerCase();
        const match = medicines.find(
          (m) => m.name.trim().toLowerCase() === rxName && m.stock > 0
        );
        if (match) {
          return {
            medicineId: match._id,
            medicineName: match.name,
            isCustom: false,
            quantity: 1,
            unitPrice: match.price || 0,
          };
        }
        return {
          medicineId: '',
          medicineName: rx.medicine || '',
          isCustom: true,
          quantity: 1,
          unitPrice: 0,
        };
      });
      setItems(mapped);
    } else {
      setItems([emptyItem()]);
    }
  }, [isOpen, initialPatient, initialPrescriptions, medicines]);

  // Debounced patient search
  useEffect(() => {
    if (!isOpen || selectedPatient) return;

    const timer = setTimeout(async () => {
      try {
        setSearchingPatients(true);
        const params = new URLSearchParams({ limit: '8' });
        if (patientQuery.trim()) params.set('search', patientQuery.trim());
        const res = await apiClient(`/patients?${params.toString()}`);
        setPatientResults(res?.data || []);
      } catch (err) {
        toast.error(err.message || 'Failed to search patients.');
      } finally {
        setSearchingPatients(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [isOpen, patientQuery, selectedPatient]);

  const handleSelectMedicine = (index, value) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (value === '__CUSTOM__') {
          return {
            ...item,
            medicineId: '',
            medicineName: '',
            isCustom: true,
            unitPrice: 0,
          };
        }
        const med = medicines.find((m) => m._id === value);
        if (!med) return emptyItem();
        return {
          ...item,
          medicineId: med._id,
          medicineName: med.name,
          isCustom: false,
          unitPrice: med.price || 0,
          quantity: Math.min(Math.max(1, Number(item.quantity) || 1), Math.max(1, med.stock)),
        };
      })
    );
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
        0
      ),
    [items]
  );

  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const safeTax = Math.max(0, Number(tax) || 0);
  const grandTotal = Math.max(0, subtotal - safeDiscount + safeTax);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient?._id) {
      toast.error('Please search and select a patient.');
      return;
    }

    const validItems = items
      .map((i) => ({
        medicineId: i.medicineId || null,
        medicineName: (i.medicineName || '').trim(),
        quantity: Number(i.quantity),
        unitPrice: Number(i.unitPrice),
      }))
      .filter((i) => i.medicineName && i.quantity >= 1);

    if (validItems.length === 0) {
      toast.error('Add at least one valid medicine item.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await apiClient('/billing', {
        method: 'POST',
        body: {
          patientId: selectedPatient._id,
          appointmentId: initialAppointmentId || null,
          items: validItems,
          discount: safeDiscount,
          tax: safeTax,
          paymentMethod,
          paymentStatus,
          notes,
        },
      });
      toast.success(res?.message || 'Patient bill created.');
      onSuccess?.(res?.data);
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to create bill.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Patient Pharmacy Bill"
      size="large"
    >
      <div className="clinical-modal-body">
        <form onSubmit={handleSubmit} className="consultation-form">
          {/* Patient Search & Selection */}
          <div className="form-field">
            <label className="field-label">Patient *</label>
            {selectedPatient ? (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: '#0f172a' }}>
                    {selectedPatient.name}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                    {selectedPatient.patientCode} • {selectedPatient.phone}
                    {selectedPatient.gender ? ` • ${selectedPatient.gender}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-reception-cancel"
                  onClick={() => setSelectedPatient(null)}
                >
                  Change
                </button>
              </div>
            ) : (
              <div>
                <div className="ribbon-search-input-wrap" style={{ width: '100%' }}>
                  <input
                    type="text"
                    placeholder="Search patient by name, phone, or PAT code..."
                    value={patientQuery}
                    onChange={(e) => setPatientQuery(e.target.value)}
                    className="field-input"
                    autoFocus
                  />
                  {patientQuery && (
                    <button
                      type="button"
                      className="clear-ribbon-search-btn"
                      onClick={() => setPatientQuery('')}
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div
                  style={{
                    marginTop: '6px',
                    maxHeight: '170px',
                    overflowY: 'auto',
                    border: '1px solid #e2e8f0',
                    borderRadius: '10px',
                    background: '#fff',
                  }}
                >
                  {searchingPatients ? (
                    <div style={{ padding: '10px 12px', fontSize: '0.85rem', color: '#64748b' }}>
                      Searching patients...
                    </div>
                  ) : patientResults.length === 0 ? (
                    <div style={{ padding: '10px 12px', fontSize: '0.85rem', color: '#64748b' }}>
                      No matching patients found.
                    </div>
                  ) : (
                    patientResults.map((p) => (
                      <button
                        key={p._id}
                        type="button"
                        onClick={() => setSelectedPatient(p)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '8px 12px',
                          border: 'none',
                          borderBottom: '1px solid #f1f5f9',
                          background: 'transparent',
                          cursor: 'pointer',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span>
                          <strong style={{ color: '#0f172a' }}>{p.name}</strong>
                          <span style={{ marginLeft: '8px', fontSize: '0.82rem', color: '#64748b' }}>
                            {p.phone}
                          </span>
                        </span>
                        <span
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: '#0d5f50',
                            background: '#ecfdf5',
                            padding: '2px 8px',
                            borderRadius: '999px',
                          }}
                        >
                          {p.patientCode}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Medicine Items */}
          <div className="form-field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label className="field-label" style={{ margin: 0 }}>Medicines / Items *</label>
              <button
                type="button"
                className="btn-reception-checkin"
                onClick={() => setItems((prev) => [...prev, emptyItem()])}
              >
                + Add Item
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {items.map((item, idx) => {
                const stockMed = medicines.find((m) => m._id === item.medicineId);
                const lineTotal = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);

                return (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: item.isCustom ? '1.3fr 1.2fr 80px 95px 85px 32px' : '2fr 80px 95px 85px 32px',
                      gap: '8px',
                      alignItems: 'center',
                      padding: '8px',
                      borderRadius: '8px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <select
                      className="field-input"
                      value={item.isCustom ? '__CUSTOM__' : item.medicineId}
                      onChange={(e) => handleSelectMedicine(idx, e.target.value)}
                    >
                      <option value="">-- Select medicine --</option>
                      {medicines.map((m) => (
                        <option key={m._id} value={m._id} disabled={m.stock <= 0}>
                          {m.name} (Stock: {m.stock} • ₹{m.price || 0})
                        </option>
                      ))}
                      <option value="__CUSTOM__">+ Custom / Unlisted Item</option>
                    </select>

                    {item.isCustom && (
                      <input
                        type="text"
                        placeholder="Item name"
                        className="field-input"
                        value={item.medicineName}
                        onChange={(e) => handleItemChange(idx, 'medicineName', e.target.value)}
                        required
                      />
                    )}

                    <input
                      type="number"
                      min="1"
                      max={stockMed ? stockMed.stock : undefined}
                      placeholder="Qty"
                      title={stockMed ? `Available stock: ${stockMed.stock}` : 'Quantity'}
                      className="field-input"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                      required
                    />

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Price"
                      className="field-input"
                      value={item.unitPrice}
                      onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                      required
                    />

                    <div style={{ fontWeight: 600, fontSize: '0.88rem', textAlign: 'right', color: '#0f172a' }}>
                      ₹{lineTotal.toFixed(2)}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                      }
                      disabled={items.length <= 1}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: items.length > 1 ? '#dc2626' : '#cbd5e1',
                        cursor: items.length > 1 ? 'pointer' : 'not-allowed',
                        fontSize: '1rem',
                        fontWeight: 700,
                      }}
                      title="Remove item"
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Discount, Tax, Payment */}
          <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr' }}>
            <div className="form-field">
              <label className="field-label">Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="form-field">
              <label className="field-label">Tax / GST (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="form-field">
              <label className="field-label">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="field-input"
              >
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="UPI">UPI</option>
                <option value="INSURANCE">Insurance</option>
              </select>
            </div>
            <div className="form-field">
              <label className="field-label">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="field-input"
              >
                <option value="PAID">Paid</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>
          </div>

          <div className="form-field">
            <label className="field-label">Notes (optional)</label>
            <input
              type="text"
              placeholder="e.g. Prescribed by Dr. Sharma, paid at counter"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="field-input"
            />
          </div>

          {/* Totals bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 14px',
              borderRadius: '10px',
              background: '#f1f5f9',
              fontSize: '0.9rem',
            }}
          >
            <div style={{ color: '#475569' }}>
              Subtotal: <strong>₹{subtotal.toFixed(2)}</strong> &nbsp;|&nbsp; Discount:{' '}
              <strong>-₹{safeDiscount.toFixed(2)}</strong> &nbsp;|&nbsp; Tax:{' '}
              <strong>+₹{safeTax.toFixed(2)}</strong>
            </div>
            <div style={{ fontSize: '1.08rem', fontWeight: 700, color: '#0d5f50' }}>
              Grand Total: ₹{grandTotal.toFixed(2)}
            </div>
          </div>

          <div className="modal-actions-footer">
            <Button variant="neutral" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating Bill...' : 'Create Bill'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

