import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { dataCache } from '../../../services/dataCache';
import { PageHeader, Button, Input, Select, Modal, Loader, Pagination } from '../../../components/common';
import { useAuth } from '../../../app/providers/AuthContext';

export default function StaffPage() {
  const { user } = useAuth();
  const canManageStaff = ['SUPER_ADMIN', 'HOSPITAL_ADMIN'].includes(user?.role);
  const tableWrapRef = useRef(null);
  const currentLimit = dataCache.getLimit('staff', 5);
  const cachedStaff = dataCache.get(`staff_page_1_${currentLimit}`);
  const cachedDepts = dataCache.get('departments_list');

  const [staff, setStaff] = useState(cachedStaff?.data || []);
  const [departments, setDepartments] = useState(cachedDepts || []);
  const [loading, setLoading] = useState(!cachedStaff);
  const [isFiltering, setIsFiltering] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(currentLimit);
  const [meta, setMeta] = useState(cachedStaff?.meta || { page: 1, limit: currentLimit, total: 0, totalPages: 1 });
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('DOCTOR');
  const [departmentId, setDepartmentId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [consultationFee, setConsultationFee] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const fetchStaff = async (searchTerm = search, pageNum = page, limitNum = limit, isSilent = false) => {
    try {
      if (isSilent) {
        setIsFiltering(true);
      } else {
        setLoading(true);
      }
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm.trim());
      params.append('page', pageNum);
      params.append('limit', limitNum);
      const res = await apiClient(`/staff?${params.toString()}`);
      setStaff(res?.data || []);
      if (res?.meta) setMeta(res.meta);
      if (!searchTerm && pageNum === 1) {
        dataCache.set(`staff_page_1_${limitNum}`, { data: res?.data || [], meta: res?.meta });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setIsFiltering(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const cached = dataCache.getStatic('departments_list');
      if (cached) {
        setDepartments(cached);
        return;
      }
      const res = await apiClient('/departments');
      if (res?.data) {
        setDepartments(res.data);
        dataCache.set('departments_list', res.data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchStaff('', 1, limit);
    fetchDepartments();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('name', name);
      formData.append('email', email);
      formData.append('phone', phone);
      formData.append('password', password);
      formData.append('role', role);
      if (departmentId) formData.append('departmentId', departmentId);
      if (role === 'DOCTOR') {
        formData.append('specialization', specialization);
        formData.append('consultationFee', consultationFee || '0');
      }
      if (avatar) {
        formData.append('avatar', avatar);
      }

      await apiClient('/staff', { body: formData });
      toast.success('Staff member created successfully!');
      setModalOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setAvatar(null);
      setAvatarPreview('');
      setShowPassword(false);
      fetchStaff();
    } catch (err) {
      toast.error(err.message || 'Error creating staff');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ padding: '0.2rem' }}>
      <PageHeader
        title="Staff & Doctor Management"
        subtitle="View and manage hospital clinicians, nurses, and operational staff"
        actions={
          canManageStaff ? (
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              + Add Staff Member
            </Button>
          ) : null
        }
      />

      <div style={{ display: 'flex', gap: '0.5rem', margin: '1rem 0' }}>
        <input
          type="text"
          placeholder="Search staff by name or email..."
          value={search}
          onChange={(e) => {
            const val = e.target.value;
            setSearch(val);
            setPage(1);
            fetchStaff(val, 1, limit);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              setPage(1);
              fetchStaff(search, 1, limit);
            }
          }}
          style={{
            flex: 1,
            minWidth: 0,
            padding: '0.6rem 0.75rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            fontSize: '0.875rem',
          }}
        />
        <Button
          variant="outline"
          onClick={() => {
            setPage(1);
            fetchStaff(search, 1, limit);
          }}
          style={{ whiteSpace: 'nowrap', flexShrink: 0, padding: '0.6rem 1rem' }}
        >
          Search
        </Button>
      </div>

      {loading && staff.length === 0 ? (
        <Loader />
      ) : (
        <div className={`reception-table-card ${isFiltering ? 'filtering' : ''}`} style={{ minHeight: '480px' }}>
          {isFiltering && (
            <div className="table-filter-progress-bar">
              <div className="filter-progress-indeterminate"></div>
            </div>
          )}
          {staff.length === 0 ? (
            <div className="doc-empty-state" style={{ minHeight: '380px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <p>{search.trim() ? `No staff members found matching "${search}".` : 'No staff members found.'}</p>
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                    fetchStaff('', 1, limit);
                  }}
                  style={{
                    marginTop: '0.5rem',
                    background: 'none',
                    border: 'none',
                    color: '#0f766e',
                    cursor: 'pointer',
                    fontWeight: 600,
                    textDecoration: 'underline',
                  }}
                >
                  Clear search filter
                </button>
              )}
            </div>
          ) : (
            <div ref={tableWrapRef} className="reception-table-wrap" style={{ minHeight: '380px' }}>
            <table className="reception-queue-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc', color: '#475569' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>User</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Role</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Department</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Phone</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                </tr>
              </thead>
              <tbody className="fade-in-rows">
                {staff.map((u) => (
                  <tr key={u._id} className="smooth-table-row" style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '0.75rem 1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      {u.avatarUrl ? (
                        <img
                          src={`http://localhost:5000${u.avatarUrl}`}
                          alt={u.name}
                          style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            background: '#e2e8f0',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 'bold',
                            color: '#475569',
                          }}
                        >
                          {u.name?.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{u.name}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{u.email}</div>
                      </div>
                    </td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: '#e0e7ff',
                          color: '#3730a3',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                        }}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td style={{ padding: '0.75rem 1rem', color: '#334155' }}>
                      {u.departmentId?.name || '—'}
                    </td>
                    <td style={{ padding: '0.75rem 1rem', color: '#64748b' }}>{u.phone || '—'}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '9999px',
                          backgroundColor: u.status === 'ACTIVE' ? '#dcfce7' : '#fee2e2',
                          color: u.status === 'ACTIVE' ? '#15803d' : '#b91c1c',
                          fontSize: '0.75rem',
                        }}
                      >
                        {u.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="reception-table-spacer"></div>
          </div>
          )}

          <div className="reception-pagination-wrap" style={{ marginTop: 'auto' }}>
            <Pagination
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={limit}
              showEmpty
              onPageChange={(p) => {
                setPage(p);
                fetchStaff(search, p, limit, true);
                if (tableWrapRef.current) tableWrapRef.current.scrollLeft = 0;
              }}
              onLimitChange={(l) => {
                setLimit(l);
                dataCache.setLimit('staff', l);
                setPage(1);
                fetchStaff(search, 1, l, true);
                if (tableWrapRef.current) tableWrapRef.current.scrollLeft = 0;
              }}
              itemName="staff"
            />
          </div>
        </div>
      )}

      {modalOpen && (
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Staff Member">
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Input label="Full Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            
            <div className="form-field">
              <label className="form-label">
                Password <span className="required-star">*</span>
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="form-input"
                  style={{ width: '100%', paddingRight: '2.5rem' }}
                  placeholder="Enter temporary password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '1rem',
                    lineHeight: 1,
                    padding: 0,
                    color: '#64748b',
                  }}
                >
                  {showPassword ? '👁️' : '🙈'}
                </button>
              </div>
            </div>

            <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.25rem' }}>Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={{ width: '100%', height: '40px' }}
              >
                <option value="DOCTOR">Doctor</option>
                <option value="NURSE">Nurse</option>
                <option value="RECEPTIONIST">Receptionist</option>
                <option value="PHARMACIST">Pharmacist</option>
                <option value="LAB_TECHNICIAN">Lab Technician</option>
                <option value="HOSPITAL_ADMIN">Hospital Admin</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.25rem' }}>Department</label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                style={{ width: '100%', height: '40px' }}
              >
                <option value="">None / Unassigned</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {role === 'DOCTOR' && (
              <>
                <Input
                  label="Specialization"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Cardiologist"
                />
                <Input
                  label="Consultation Fee"
                  type="number"
                  min="0"
                  step="0.01"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  placeholder="e.g. 500"
                />
              </>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.25rem' }}>
                Avatar Image
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files[0] || null;
                  setAvatar(file);
                  if (file) {
                    setAvatarPreview(URL.createObjectURL(file));
                  } else {
                    setAvatarPreview('');
                  }
                }}
              />
              {avatarPreview && (
                <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <img
                    src={avatarPreview}
                    alt="Preview"
                    style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #cbd5e1' }}
                  />
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Image preview ready</span>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Creating...' : 'Create Staff'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

