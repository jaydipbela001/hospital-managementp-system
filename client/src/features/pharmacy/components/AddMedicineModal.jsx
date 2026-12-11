import React, { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { Button, Modal } from '../../../components/common';

const SHEET_HEADERS = [
  'Medicine Code',
  'Medicine Name',
  'Generic Name',
  'Batch Number',
  'Manufacturing Date',
  'Expiry Date',
  'Quantity Received',
  'Stock Unit',
  'Purchase Price',
  'Selling Price',
  'MRP',
  'Supplier Name',
  'Store Code',
  'Received Date',
  'Reorder Level',
];

const normalizeKey = (k) => String(k || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

const pickCol = (row, ...aliases) => {
  for (const key of Object.keys(row)) {
    const norm = normalizeKey(key);
    if (aliases.includes(norm)) return row[key];
  }
  return undefined;
};

const formatCellDate = (val) => {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
};

const inferCategory = (name = '', unit = '') => {
  const s = `${name} ${unit}`.toLowerCase();
  if (s.includes('tablet')) return 'Tablet';
  if (s.includes('capsule')) return 'Capsule';
  if (s.includes('syrup') || s.includes('suspension')) return 'Syrup';
  if (s.includes('injection') || s.includes('vial') || s.includes('ampoule')) return 'Injection';
  if (s.includes('drop')) return 'Drops';
  if (s.includes('cream') || s.includes('gel') || s.includes('tube')) return 'Cream / Gel';
  if (s.includes('inhaler') || s.includes('respule')) return 'Respiratory';
  if (s.includes('vaccine')) return 'Vaccine';
  if (s.includes('infusion')) return 'IV Fluid';
  return 'General';
};

export default function AddMedicineModal({
  isOpen,
  onClose,
  medicines = [],
  initialMode = 'MANUAL',
  initialMedicine = null,
  onSuccess,
}) {
  const [mode, setMode] = useState(initialMode); // 'MANUAL' | 'EXCEL'
  const [existingSearch, setExistingSearch] = useState('');
  const [selectedExisting, setSelectedExisting] = useState(null);

  // Manual form state
  const [medicineCode, setMedicineCode] = useState('');
  const [name, setName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [category, setCategory] = useState('Tablet');
  const [batchNumber, setBatchNumber] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [stock, setStock] = useState('');
  const [unit, setUnit] = useState('Strip');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [storeCode, setStoreCode] = useState('ST-MAIN');
  const [receivedDate, setReceivedDate] = useState('');
  const [reorderLevel, setReorderLevel] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  // Excel / CSV import state
  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState([]);
  const [importMode, setImportMode] = useState('ADD'); // 'ADD' | 'SET'
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    if (initialMedicine) {
      selectExistingMedicine(initialMedicine);
    } else {
      resetManual();
    }
  }, [isOpen, initialMode, initialMedicine]);

  const resetManual = () => {
    setExistingSearch('');
    setSelectedExisting(null);
    setMedicineCode('');
    setName('');
    setGenericName('');
    setCategory('Tablet');
    setBatchNumber('');
    setManufacturingDate('');
    setExpiryDate('');
    setStock('');
    setUnit('Strip');
    setPurchasePrice('');
    setPrice('');
    setMrp('');
    setSupplierName('');
    setStoreCode('ST-MAIN');
    setReceivedDate('');
    setReorderLevel('');
  };

  const selectExistingMedicine = (med) => {
    setSelectedExisting(med);
    setExistingSearch('');
    setMedicineCode(med.medicineCode || '');
    setName(med.name || '');
    setGenericName(med.genericName || '');
    setCategory(med.category || 'Tablet');
    setBatchNumber(med.batchNumber || '');
    setStock('');
    setUnit(med.unit || 'Strip');
    setPurchasePrice(med.purchasePrice ? String(med.purchasePrice) : '');
    setPrice(med.price ? String(med.price) : '');
    setMrp(med.mrp ? String(med.mrp) : '');
    setSupplierName(med.supplierName || '');
    setStoreCode(med.storeCode || 'ST-MAIN');
    setReorderLevel(med.reorderLevel !== undefined ? String(med.reorderLevel) : '');
  };

  const matchingExisting = existingSearch.trim()
    ? medicines
        .filter((m) => {
          const q = existingSearch.trim().toLowerCase();
          return (
            (m.medicineCode || '').toLowerCase().includes(q) ||
            (m.name || '').toLowerCase().includes(q) ||
            (m.genericName || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 8)
    : [];

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!selectedExisting && !name.trim()) {
      toast.error('Medicine name is required.');
      return;
    }
    if (stock === '' || !Number.isFinite(Number(stock)) || Number(stock) < (selectedExisting ? 1 : 0)) {
      toast.error(
        selectedExisting
          ? 'Please enter a valid quantity to add (at least 1).'
          : 'Please enter a valid opening stock quantity.'
      );
      return;
    }

    try {
      setSavingManual(true);
      if (selectedExisting) {
        await apiClient(`/medicines/${selectedExisting._id}/stock`, {
          method: 'PATCH',
          body: {
            delta: Number(stock),
            batchNumber,
            manufacturingDate: manufacturingDate || null,
            expiryDate: expiryDate || null,
            receivedDate: receivedDate || null,
            purchasePrice,
            price,
            mrp,
            supplierName,
            storeCode,
            reorderLevel,
          },
        });
        toast.success(`Added ${stock} ${selectedExisting.unit || 'units'} to ${selectedExisting.name}.`);
      } else {
        await apiClient('/medicines', {
          method: 'POST',
          body: {
            medicineCode,
            name: name.trim(),
            genericName,
            category,
            batchNumber,
            manufacturingDate: manufacturingDate || null,
            expiryDate: expiryDate || null,
            stock: Number(stock),
            unit: unit || 'Strip',
            purchasePrice: purchasePrice === '' ? 0 : Number(purchasePrice),
            price: price === '' ? 0 : Number(price),
            mrp: mrp === '' ? 0 : Number(mrp),
            supplierName,
            storeCode: storeCode || 'ST-MAIN',
            receivedDate: receivedDate || null,
            reorderLevel: reorderLevel === '' ? 10 : Number(reorderLevel),
          },
        });
        toast.success('Medicine added to inventory.');
      }
      resetManual();
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Unable to save medicine stock. Please try again.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: true });
      const targetSheet = wb.SheetNames.includes('Medicine Stock')
        ? 'Medicine Stock'
        : wb.SheetNames[0];
      const raw = XLSX.utils.sheet_to_json(wb.Sheets[targetSheet], { defval: '' });

      const mapped = raw
        .map((r) => {
          const medName = String(pickCol(r, 'medicinename', 'name') || '').trim();
          const qtyRaw = pickCol(r, 'quantityreceived', 'stock', 'qty', 'quantity');
          const stockUnit = String(pickCol(r, 'stockunit', 'unit') || 'Strip').trim();
          const cat = String(pickCol(r, 'category') || '').trim();
          return {
            medicineCode: String(pickCol(r, 'medicinecode', 'code') || '').trim(),
            name: medName,
            genericName: String(pickCol(r, 'genericname', 'generic') || '').trim(),
            category: cat || inferCategory(medName, stockUnit),
            batchNumber: String(pickCol(r, 'batchnumber', 'batch') || '').trim(),
            manufacturingDate: formatCellDate(pickCol(r, 'manufacturingdate', 'mfgdate')),
            expiryDate: formatCellDate(pickCol(r, 'expirydate', 'expdate')),
            quantityReceived: qtyRaw === '' ? '' : Number(String(qtyRaw).replace(/,/g, '')),
            unit: stockUnit,
            purchasePrice: pickCol(r, 'purchaseprice', 'costprice') ?? '',
            price: pickCol(r, 'sellingprice', 'price', 'unitprice') ?? '',
            mrp: pickCol(r, 'mrp') ?? '',
            supplierName: String(pickCol(r, 'suppliername', 'supplier') || '').trim(),
            storeCode: String(pickCol(r, 'storecode', 'store') || 'ST-MAIN').trim(),
            receivedDate: formatCellDate(pickCol(r, 'receiveddate')),
            reorderLevel: pickCol(r, 'reorderlevel', 'reorder') ?? '',
          };
        })
        .filter((r) => r.name && Number.isFinite(r.quantityReceived) && r.quantityReceived >= 0);

      if (mapped.length === 0) {
        toast.error('No valid medicine rows found. Please check column headers.');
        setParsedRows([]);
        setFileName('');
        return;
      }

      setFileName(file.name);
      setParsedRows(mapped);
    } catch {
      toast.error('Unable to read the selected Excel/CSV file.');
      setParsedRows([]);
      setFileName('');
    }
  };

  const handleDownloadTemplate = () => {
    const sample = [
      [
        'MED0001',
        'Paracetamol 500 mg Tablet',
        'Paracetamol',
        'PAR2502490',
        '01-02-2025',
        '02-02-2027',
        300,
        'Strip',
        55.15,
        70.69,
        78.41,
        'Apex Pharma Agencies',
        'ST-MAIN',
        '22-08-2025',
        30,
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet([SHEET_HEADERS, ...sample]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Medicine Stock');
    XLSX.writeFile(wb, 'medicine-stock-template.xlsx');
  };

  const handleImportSubmit = async () => {
    if (parsedRows.length === 0) {
      toast.error('Please upload an Excel or CSV file first.');
      return;
    }
    try {
      setImporting(true);
      const res = await apiClient('/medicines/bulk-import', {
        method: 'POST',
        body: { items: parsedRows, mode: importMode },
      });
      toast.success(res?.message || 'Medicine stock imported successfully.');
      setParsedRows([]);
      setFileName('');
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(err.message || 'Failed to import medicine stock.');
    } finally {
      setImporting(false);
    }
  };

  const uniqueCount = new Set(parsedRows.map((r) => r.name.toLowerCase())).size;
  const totalUnits = parsedRows.reduce((sum, r) => sum + (Number(r.quantityReceived) || 0), 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add / Import Medicine Stock"
      size="large"
    >
      <div className="clinical-modal-body">
        {/* Mode Switcher: Manual vs Excel/CSV */}
        <div className="ribbon-timeframe-pills" style={{ marginBottom: '16px' }}>
          <button
            type="button"
            className={`ribbon-tf-btn ${mode === 'MANUAL' ? 'active' : ''}`}
            onClick={() => setMode('MANUAL')}
          >
            Manual Entry
          </button>
          <button
            type="button"
            className={`ribbon-tf-btn ${mode === 'EXCEL' ? 'active' : ''}`}
            onClick={() => setMode('EXCEL')}
          >
            Excel / CSV Sheet Upload
          </button>
        </div>

        {mode === 'MANUAL' ? (
          <form onSubmit={handleManualSubmit} className="consultation-form">
            {/* Search existing medicine by Code or Name to add stock */}
            <div className="form-field">
              <label className="field-label">Search Existing Medicine (by Code or Name) to Add Stock</label>
              {selectedExisting ? (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: '#ecfdf5',
                    border: '1px solid #bbf7d0',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#0d5f50' }}>
                      {selectedExisting.medicineCode ? `${selectedExisting.medicineCode} • ` : ''}
                      {selectedExisting.name}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#334155' }}>
                      Current Stock: <strong>{selectedExisting.stock}</strong> {selectedExisting.unit || 'units'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-reception-cancel"
                    onClick={resetManual}
                  >
                    Add New Instead
                  </button>
                </div>
              ) : (
                <div style={{ position: 'relative' }}>
                  <div className="ribbon-search-input-wrap" style={{ width: '100%' }}>
                    <input
                      type="text"
                      placeholder="Type medicine code (e.g. MED0001) or name to restock, or fill below for new..."
                      value={existingSearch}
                      onChange={(e) => setExistingSearch(e.target.value)}
                      className="field-input"
                    />
                    {existingSearch && (
                      <button
                        type="button"
                        className="clear-ribbon-search-btn"
                        onClick={() => setExistingSearch('')}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                  {existingSearch.trim() && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        zIndex: 40,
                        maxHeight: '180px',
                        overflowY: 'auto',
                        background: '#fff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '10px',
                        boxShadow: '0 10px 25px rgba(15, 23, 42, 0.14)',
                      }}
                    >
                      {matchingExisting.length === 0 ? (
                        <div style={{ padding: '10px 12px', fontSize: '0.84rem', color: '#64748b' }}>
                          No existing medicine found matching "{existingSearch}". Fill the form below to add it as new.
                        </div>
                      ) : (
                        matchingExisting.map((m) => (
                          <button
                            key={m._id}
                            type="button"
                            onClick={() => selectExistingMedicine(m)}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '8px 12px',
                              border: 'none',
                              borderBottom: '1px solid #f1f5f9',
                              background: '#fff',
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <span>
                              {m.medicineCode && (
                                <strong style={{ color: '#0d5f50', marginRight: '8px' }}>
                                  {m.medicineCode}
                                </strong>
                              )}
                              <strong style={{ color: '#0f172a' }}>{m.name}</strong>
                            </span>
                            <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                              Stock: {m.stock} {m.unit || 'units'}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 2fr 1.5fr' }}>
              <div className="form-field">
                <label className="field-label">Medicine Code</label>
                <input
                  type="text"
                  placeholder="e.g. MED0001"
                  value={medicineCode}
                  onChange={(e) => setMedicineCode(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Medicine Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Paracetamol 500 mg Tablet"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Generic Name</label>
                <input
                  type="text"
                  placeholder="e.g. Paracetamol"
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div className="form-field">
                <label className="field-label">Category</label>
                <input
                  type="text"
                  placeholder="Tablet / Capsule / Syrup"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Batch Number</label>
                <input
                  type="text"
                  placeholder="e.g. PAR2502490"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Store Code</label>
                <input
                  type="text"
                  placeholder="e.g. ST-MAIN"
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div className="form-field">
                <label className="field-label">
                  {selectedExisting ? 'Quantity to Add (+Qty) *' : 'Quantity Received *'}
                </label>
                <input
                  type="number"
                  min={selectedExisting ? '1' : '0'}
                  required
                  placeholder={selectedExisting ? 'e.g. 100' : 'e.g. 300'}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Stock Unit</label>
                <input
                  type="text"
                  placeholder="Strip / Bottle / Vial"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Reorder Level</label>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 30"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div className="form-field">
                <label className="field-label">Purchase Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 55.15"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Selling Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 70.69"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">MRP (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 78.41"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
              <div className="form-field">
                <label className="field-label">Manufacturing Date</label>
                <input
                  type="date"
                  value={manufacturingDate}
                  onChange={(e) => setManufacturingDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Received Date</label>
                <input
                  type="date"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                  className="field-input"
                />
              </div>
            </div>

            <div className="form-field">
              <label className="field-label">Supplier Name</label>
              <input
                type="text"
                placeholder="e.g. Apex Pharma Agencies"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="field-input"
              />
            </div>

            <div className="modal-actions-footer">
              <Button variant="neutral" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={savingManual}>
                {savingManual
                  ? 'Saving...'
                  : selectedExisting
                    ? 'Add Stock'
                    : 'Add Medicine'}
              </Button>
            </div>
          </form>
        ) : (
          <div className="consultation-form">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 14px',
                borderRadius: '10px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.92rem' }}>
                  Upload Excel (.xlsx, .xls) or CSV
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Supports columns: Medicine Code, Medicine Name, Generic Name, Batch, Expiry, Quantity Received, Unit, Prices, Supplier, Store Code, Reorder Level.
                </div>
              </div>
              <button
                type="button"
                className="btn-reception-checkin"
                onClick={handleDownloadTemplate}
              >
                Download Template
              </button>
            </div>

            <div className="rx-row-grid" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
              <div className="form-field">
                <label className="field-label">Select Stock Sheet *</label>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="field-input"
                />
              </div>
              <div className="form-field">
                <label className="field-label">Stock Update Mode</label>
                <div className="ribbon-timeframe-pills">
                  <button
                    type="button"
                    className={`ribbon-tf-btn ${importMode === 'ADD' ? 'active' : ''}`}
                    onClick={() => setImportMode('ADD')}
                  >
                    Add (+Qty)
                  </button>
                  <button
                    type="button"
                    className={`ribbon-tf-btn ${importMode === 'SET' ? 'active' : ''}`}
                    onClick={() => setImportMode('SET')}
                  >
                    Overwrite (=Qty)
                  </button>
                </div>
              </div>
            </div>

            {parsedRows.length > 0 && (
              <div>
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: '#ecfdf5',
                    border: '1px solid #bbf7d0',
                    color: '#0d5f50',
                    fontSize: '0.88rem',
                    marginBottom: '10px',
                  }}
                >
                  <strong>{fileName}</strong>: Parsed <strong>{parsedRows.length}</strong> batch rows •{' '}
                  <strong>{uniqueCount}</strong> unique medicines •{' '}
                  <strong>{totalUnits.toLocaleString('en-IN')}</strong> total units (
                  {importMode === 'ADD' ? 'will add to current stock' : 'will overwrite stock'})
                </div>

                <div style={{ maxHeight: '190px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <table className="reception-queue-table" style={{ fontSize: '0.82rem' }}>
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Medicine</th>
                        <th>Batch</th>
                        <th>Qty</th>
                        <th>Unit</th>
                        <th>Selling</th>
                        <th>Store</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.slice(0, 8).map((r, i) => (
                        <tr key={i}>
                          <td>{r.medicineCode || '—'}</td>
                          <td>{r.name}</td>
                          <td>{r.batchNumber || '—'}</td>
                          <td><strong>{r.quantityReceived}</strong></td>
                          <td>{r.unit}</td>
                          <td>₹{r.price || 0}</td>
                          <td>{r.storeCode}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {parsedRows.length > 8 && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '4px' }}>
                    Showing first 8 of {parsedRows.length} rows...
                  </div>
                )}
              </div>
            )}

            <div className="modal-actions-footer">
              <Button variant="neutral" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={importing || parsedRows.length === 0}
                onClick={handleImportSubmit}
              >
                {importing ? 'Importing...' : `Import ${uniqueCount || ''} Medicines`}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

