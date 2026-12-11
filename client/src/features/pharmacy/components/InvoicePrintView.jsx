import React from 'react';
import { createPortal } from 'react-dom';
import logoImg from '../../../assets/logo.png';
import './InvoicePrintView.css';

const HOSPITAL = {
  name: import.meta.env.VITE_HOSPITAL_NAME || 'LifeCare Hospital & Pharmacy',
  address:
    import.meta.env.VITE_HOSPITAL_ADDRESS ||
    'Main Hospital Campus, Medical Center Road',
  phone: import.meta.env.VITE_HOSPITAL_PHONE || '+91 98000 00000',
  email: import.meta.env.VITE_HOSPITAL_EMAIL || 'billing@lifecarehms.com',
  gstin: import.meta.env.VITE_HOSPITAL_GSTIN || '',
  terms: import.meta.env.VITE_HOSPITAL_TERMS || '',
};

const formatINR = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val) || 0);

const getAge = (dob) => {
  if (!dob) return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? `${age} yrs` : null;
};

export default function InvoicePrintView({ bill }) {
  if (!bill) return null;

  const pat = bill.patientId || bill.walkInPatient || {};
  const isWalkIn = !bill.patientId;
  const age = getAge(pat.dateOfBirth);
  const ageGender = [age, pat.gender].filter(Boolean).join(' / ') || '—';

  const subtotal = Number(bill.subtotal || 0);
  const discount = Number(bill.discount || 0);
  const taxableAmount = Math.max(0, subtotal - discount);
  const tax = Number(bill.tax || 0);
  const totalAmount = Number(bill.totalAmount || 0);
  const isPaid = bill.paymentStatus === 'PAID';
  const amountPaid = isPaid ? totalAmount : 0;
  const balanceDue = isPaid ? 0 : totalAmount;

  const invoiceDate = bill.createdAt
    ? new Date(bill.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  return createPortal(
    <div className="invoice-print-sheet" aria-hidden="true">
      {/* Header */}
      <header className="inv-header">
        <div className="inv-brand">
          <img src={logoImg} alt={HOSPITAL.name} className="inv-logo" />
          <div>
            <h1 className="inv-hospital-name">{HOSPITAL.name}</h1>
            <div className="inv-hospital-meta">
              <div>{HOSPITAL.address}</div>
              <div>
                Tel: {HOSPITAL.phone} | Email: {HOSPITAL.email}
              </div>
              {HOSPITAL.gstin && <div>GSTIN: {HOSPITAL.gstin}</div>}
            </div>
          </div>
        </div>

        <div className="inv-meta-box">
          <div className="inv-title">Hospital Invoice</div>
          <div className="inv-meta-row">
            <strong>Invoice No:</strong> {bill.billNumber}
          </div>
          <div className="inv-meta-row">
            <strong>Date:</strong> {invoiceDate}
          </div>
        </div>
      </header>

      {/* Patient Information */}
      <section className="inv-section">
        <h2 className="inv-section-title">Patient Information</h2>
        <div className="inv-patient-card">
          <div className="inv-patient-field">
            <span>Patient Name: </span>
            <strong>{pat.name || '—'}</strong>
          </div>
          <div className="inv-patient-field">
            <span>Patient ID: </span>
            <strong>{pat.patientCode || (isWalkIn ? 'Walk-in' : '—')}</strong>
          </div>
          <div className="inv-patient-field">
            <span>Age / Gender: </span>
            <strong>{ageGender}</strong>
          </div>
          <div className="inv-patient-field">
            <span>Contact: </span>
            <strong>{pat.phone || '—'}</strong>
          </div>
          {pat.address && (
            <div className="inv-patient-field" style={{ gridColumn: '1 / -1' }}>
              <span>Address: </span>
              <strong>{pat.address}</strong>
            </div>
          )}
        </div>
      </section>

      {/* Billing Information */}
      <section className="inv-section" style={{ breakInside: 'auto', pageBreakInside: 'auto' }}>
        <h2 className="inv-section-title">Billing Details</h2>
        <table className="inv-items-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {(bill.items || []).map((item, idx) => (
              <tr key={idx}>
                <td>
                  {item.medicineName}
                  {item.quantity > 1 ? ` (Qty: ${item.quantity})` : ''}
                </td>
                <td>{formatINR(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Payment Info & Financial Summary */}
      <div className="inv-bottom-grid">
        <div className="inv-payment-info">
          <h2 className="inv-section-title">Payment Information</h2>
          <div className="inv-payment-row">
            <span>Payment Method</span>
            <strong>{bill.paymentMethod || '—'}</strong>
          </div>
          <div className="inv-payment-row">
            <span>Payment Status</span>
            <strong>{bill.paymentStatus || '—'}</strong>
          </div>
          {(bill.transactionId || bill.referenceId) && (
            <div className="inv-payment-row">
              <span>Reference ID</span>
              <strong>{bill.transactionId || bill.referenceId}</strong>
            </div>
          )}
        </div>

        <div className="inv-summary-box">
          <h2 className="inv-section-title">Payment Summary</h2>
          <div className="inv-summary-row">
            <span>Subtotal</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          <div className="inv-summary-row">
            <span>
              Discount{bill.discountPercent ? ` (${bill.discountPercent}%)` : ''}
            </span>
            <span>-{formatINR(discount)}</span>
          </div>
          <div className="inv-summary-row">
            <span>Taxable Amount</span>
            <span>{formatINR(taxableAmount)}</span>
          </div>
          <div className="inv-summary-row">
            <span>GST{bill.taxPercent ? ` (${bill.taxPercent}%)` : ''}</span>
            <span>+{formatINR(tax)}</span>
          </div>
          <div className="inv-summary-total">
            <span>Final Payable Amount</span>
            <span>{formatINR(totalAmount)}</span>
          </div>
          <div className="inv-summary-row">
            <span>Amount Paid</span>
            <strong>{formatINR(amountPaid)}</strong>
          </div>
          <div className="inv-summary-row">
            <span>Balance Due</span>
            <strong>{formatINR(balanceDue)}</strong>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="inv-footer">
        <div className="inv-sign-row">
          <div className="inv-stamp-box">Hospital Stamp</div>
          <div className="inv-sign-line">Authorized Signature</div>
        </div>
        <p className="inv-thankyou">
          Thank you for choosing our hospital. We wish you good health.
        </p>
        {HOSPITAL.terms && <div className="inv-terms">{HOSPITAL.terms}</div>}
      </footer>
    </div>,
    document.body
  );
}

