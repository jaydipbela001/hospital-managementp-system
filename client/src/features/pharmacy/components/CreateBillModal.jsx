import React, { useState, useEffect, useMemo, useRef } from 'react';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { Button, Modal } from '../../../components/common';

function MedicineSelect({ medicines, value, isCustom, onSelect }) {
  const [open, setOpen] = useState(false);
  const selectedMed = medicines.find((m) => m._id === value);
  const [query, setQuery] = useState(selectedMed ? selectedMed.name : '');
  const wrapRef = useRef(null);

  useEffect(() => {
    setQuery(isCustom ? 'Custom / Unlisted Item' : selectedMed ? selectedMed.name : '');
  }, [value, isCustom, selectedMed]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setQuery(isCustom ? 'Custom / Unlisted Item' : selectedMed ? selectedMed.name : '');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open, isCustom, selectedMed]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selectedMed && q === selectedMed.name.toLowerCase()) || (isCustom && q === 'custom / unlisted item')) {
      return medicines;
    }
    return medicines.filter(
      (m) =>
        (m.name || '').toLowerCase().includes(q) ||
        (m.category || '').toLowerCase().includes(q)
    );
  }, [medicines, query, selectedMed, isCustom]);

  const pick = (val) => {
    onSelect(val);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <div className="ribbon-search-input-wrap" style={{ width: '100%' }}>
        <input
          type="text"
          className="field-input"
          placeholder="Search medicine..."
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
            if (e.target.value === '') onSelect('');
          }}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          style={{ width: '100%', paddingRight: '28px' }}
        />
        {query && (
          <button
            type="button"
            className="clear-ribbon-search-btn"
            onClick={() => {
              setQuery('');
              onSelect('');
              setOpen(true);
            }}
          >
            ✕
          </button>
        )}
      </div>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            minWidth: '280px',
            zIndex: 50,
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxHeight: '190px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '12px', fontSize: '0.84rem', color: '#64748b', textAlign: 'center' }}>
                No medicines matching "{query}"
              </div>
            ) : (
              filtered.map((m) => {
                const out = m.stock <= 0;
                const active = m._id === value && !isCustom;
                return (
                  <button
                    key={m._id}
                    type="button"
                    disabled={out}
                    onClick={() => pick(m._id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 12px',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      background: active ? '#ecfdf5' : '#fff',
                      opacity: out ? 0.5 : 1,
                      cursor: out ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#0f172a' }}>
                        {m.name}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        {m.category || 'General'} • ₹{m.price || 0}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: out ? '#fef2f2' : m.stock <= 10 ? '#fffbeb' : '#f0fdf4',
                        color: out ? '#dc2626' : m.stock <= 10 ? '#b45309' : '#0d5f50',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {out ? 'Out of stock' : `${m.stock} ${m.unit || 'left'}`}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => pick('__CUSTOM__')}
            style={{
              width: '100%',
              textAlign: 'left',
              padding: '9px 12px',
              border: 'none',
              borderTop: '1px solid #e2e8f0',
              background: '#f8fafc',
              color: '#0d5f50',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            + Custom / Unlisted Item
          </button>
        </div>
      )}
    </div>
  );
}

const emptyItem = () => ({
  medicineId: '',
  medicineName: '',
  isCustom: false,
  quantity: '',
  unitPrice: '',
});

function CustomSelect({ options, value, onChange, placeholder = 'Select...', searchable = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selected = options.find((opt) => opt.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!searchable || !q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [options, query, searchable]);

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="field-input"
        onClick={() => setOpen((o) => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          textAlign: 'left',
          background: '#fff',
          cursor: 'pointer',
        }}
      >
        <span style={{ color: selected ? '#1e293b' : '#94a3b8', fontWeight: 500 }}>
          {selected ? selected.label : placeholder}
        </span>
        <span style={{ fontSize: '0.7rem', color: '#64748b', flexShrink: 0 }}>
          {open ? '▲' : '▼'}
        </span>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 50,
            background: '#fff',
            border: '1px solid #cbd5e1',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
            overflow: 'hidden',
          }}
        >
          {searchable && (
            <div style={{ padding: '6px 8px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
              <input
                type="text"
                autoFocus
                placeholder="Search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
                className="field-input-sm"
                style={{ width: '100%' }}
              />
            </div>
          )}
          <div style={{ maxHeight: '180px', overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '10px 12px', fontSize: '0.84rem', color: '#64748b', textAlign: 'center' }}>
                No options found
              </div>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 12px',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      background: active ? '#ecfdf5' : '#fff',
                      color: active ? '#0d5f50' : '#1e293b',
                      fontWeight: active ? 600 : 500,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span>{opt.label}</span>
                    {active && <span style={{ fontSize: '0.8rem' }}>✓</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CreateBillModal({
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
  const [walkInMode, setWalkInMode] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInGender, setWalkInGender] = useState('OTHER');

  const [items, setItems] = useState([emptyItem()]);
  const [discountPercent, setDiscountPercent] = useState('');
  const [taxPercent, setTaxPercent] = useState('3');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentStatus, setPaymentStatus] = useState('PAID');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill from prescription if provided
  useEffect(() => {
    if (!isOpen) return;
    setSelectedPatient(initialPatient || null);
    setPatientQuery('');
    setWalkInMode(false);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInGender('OTHER');
    setDiscountPercent('');
    setTaxPercent('3');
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
            quantity: '1',
            unitPrice: match.price !== undefined && match.price !== null ? String(match.price) : '',
          };
        }
        return {
          medicineId: '',
          medicineName: rx.medicine || '',
          isCustom: true,
          quantity: '1',
          unitPrice: '',
        };
      });
      setItems(mapped);
    } else {
      setItems([emptyItem()]);
    }
  }, [isOpen, initialPatient, initialPrescriptions, medicines]);

  // Debounced patient search
  useEffect(() => {
    if (!isOpen || selectedPatient || walkInMode) return;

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
  }, [isOpen, patientQuery, selectedPatient, walkInMode]);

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
            unitPrice: '',
          };
        }
        const med = medicines.find((m) => m._id === value);
        if (!med) return emptyItem();
        return {
          ...item,
          medicineId: med._id,
          medicineName: med.name,
          isCustom: false,
          unitPrice: med.price !== undefined && med.price !== null ? String(med.price) : '',
          quantity: item.quantity ? String(Math.min(Math.max(1, Number(item.quantity)), Math.max(1, med.stock))) : '1',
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

  const safeDiscountPct = Math.min(100, Math.max(0, Number(discountPercent) || 0));
  const safeDiscount = Number(((subtotal * safeDiscountPct) / 100).toFixed(2));
  const taxableAmount = Math.max(0, subtotal - safeDiscount);
  const safeTaxPct = Math.min(100, Math.max(0, Number(taxPercent) || 0));
  const safeTax = Number(((taxableAmount * safeTaxPct) / 100).toFixed(2));
  const grandTotal = Math.max(0, Number((taxableAmount + safeTax).toFixed(2)));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient?._id && (!walkInMode || !walkInName.trim())) {
      toast.error('Please select a patient or enter walk-in patient name.');
      return;
    }

    for (let i = 0; i < items.length; i += 1) {
      const row = items[i];
      const name = (row.medicineName || '').trim();
      if (!name) {
        toast.error(`Please select or enter a medicine for item #${i + 1}.`);
        return;
      }
      if (row.quantity === '' || !Number.isFinite(Number(row.quantity)) || Number(row.quantity) < 1) {
        toast.error(`Enter a valid quantity (at least 1) for ${name}.`);
        return;
      }
      if (row.unitPrice === '' || !Number.isFinite(Number(row.unitPrice)) || Number(row.unitPrice) < 0) {
        toast.error(`Enter a valid unit price for ${name}.`);
        return;
      }
    }

    if (discountPercent !== '' && (Number(discountPercent) < 0 || Number(discountPercent) > 100)) {
      toast.error('Discount percentage must be between 0 and 100.');
      return;
    }
    if (taxPercent !== '' && (Number(taxPercent) < 0 || Number(taxPercent) > 100)) {
      toast.error('GST percentage must be between 0 and 100.');
      return;
    }

    const validItems = items.map((i) => ({
      medicineId: i.medicineId || null,
      medicineName: (i.medicineName || '').trim(),
      quantity: Number(i.quantity),
      unitPrice: Number(i.unitPrice),
    }));

    try {
      setSubmitting(true);
      const res = await apiClient('/billing', {
        method: 'POST',
        body: {
          patientId: selectedPatient?._id || null,
          walkInPatient: selectedPatient?._id
            ? null
            : {
                name: walkInName.trim(),
                phone: walkInPhone.trim(),
                gender: walkInGender,
              },
          appointmentId: initialAppointmentId || null,
          items: validItems,
          discountPercent: safeDiscountPct,
          discount: safeDiscount,
          taxPercent: safeTaxPct,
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
            ) : walkInMode ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: '#f8fafc',
                  border: '1px solid #cbd5e1',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0d5f50' }}>
                    Walk-in / Unregistered Patient
                  </span>
                  <button
                    type="button"
                    className="btn-reception-cancel"
                    onClick={() => setWalkInMode(false)}
                  >
                    Search Registered Instead
                  </button>
                </div>
                <div className="rx-row-grid" style={{ gridTemplateColumns: '1.5fr 1fr 1fr' }}>
                  <input
                    type="text"
                    placeholder="Patient Name *"
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    className="field-input"
                    required
                    autoFocus
                  />
                  <input
                    type="text"
                    placeholder="Phone (optional)"
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    className="field-input"
                  />
                  <CustomSelect
                    value={walkInGender}
                    onChange={setWalkInGender}
                    options={[
                      { value: 'MALE', label: 'Male' },
                      { value: 'FEMALE', label: 'Female' },
                      { value: 'OTHER', label: 'Other' },
                    ]}
                  />
                </div>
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
                  <button
                    type="button"
                    onClick={() => {
                      const q = patientQuery.trim();
                      if (/^\d{6,}$/.test(q)) {
                        setWalkInPhone(q);
                      } else if (q && !/^PAT-/i.test(q)) {
                        setWalkInName(q);
                      }
                      setWalkInMode(true);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '9px 12px',
                      border: 'none',
                      borderTop: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#0d5f50',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                    }}
                  >
                    + Walk-in / Unregistered Patient{patientQuery.trim() ? ` ("${patientQuery.trim()}")` : ''}
                  </button>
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
                    <MedicineSelect
                      medicines={medicines}
                      value={item.medicineId}
                      isCustom={item.isCustom}
                      onSelect={(val) => handleSelectMedicine(idx, val)}
                    />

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
                      step="1"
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
                      placeholder="Price (₹)"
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
          <div
            className="rx-row-grid"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}
          >
            <div className="form-field">
              <label className="field-label">Discount (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="e.g. 5"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="form-field">
              <label className="field-label">GST / Tax (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="e.g. 3"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="form-field">
              <label className="field-label">Payment Method</label>
              <CustomSelect
                searchable
                value={paymentMethod}
                onChange={setPaymentMethod}
                placeholder="Select method"
                options={[
                  { value: 'CASH', label: 'Cash' },
                  { value: 'CARD', label: 'Card' },
                  { value: 'UPI', label: 'UPI' },
                  { value: 'INSURANCE', label: 'Insurance' },
                ]}
              />
            </div>
            <div className="form-field">
              <label className="field-label">Payment Status</label>
              <CustomSelect
                value={paymentStatus}
                onChange={setPaymentStatus}
                placeholder="Select status"
                options={[
                  { value: 'PAID', label: 'Paid' },
                  { value: 'PENDING', label: 'Pending' },
                ]}
              />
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
              Subtotal: <strong>₹{subtotal.toFixed(2)}</strong> &nbsp;|&nbsp; Discount ({safeDiscountPct}%):{' '}
              <strong>-₹{safeDiscount.toFixed(2)}</strong> &nbsp;|&nbsp; GST ({safeTaxPct}%):{' '}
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

export default CreateBillModal;

