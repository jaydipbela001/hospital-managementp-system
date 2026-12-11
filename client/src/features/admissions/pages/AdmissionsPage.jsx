import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import apiClient from '../../../services/apiClient';
import { useAuth } from '../../../app/providers/AuthContext';
import {
  PageHeader,
  Button,
  Input,
  CustomSelect,
  Badge,
  Modal,
  ConfirmDialog,
  Loader,
  EmptyState,
  Pagination,
} from '../../../components/common';
import './AdmissionsPage.css';

const WARD_OPTIONS = [
  { value: 'GENERAL', label: 'General Ward' },
  { value: 'SEMI_PRIVATE', label: 'Semi-Private' },
  { value: 'PRIVATE', label: 'Private Room' },
  { value: 'ICU', label: 'ICU' },
];

const STATUS_BADGE = {
  AVAILABLE: { variant: 'success', label: 'Available' },
  OCCUPIED: { variant: 'info', label: 'Occupied' },
  MAINTENANCE: { variant: 'warning', label: 'Maintenance' },
  ADMITTED: { variant: 'info', label: 'Admitted' },
  DISCHARGED: { variant: 'neutral', label: 'Discharged' },
};

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getStayDays = (admittedAt, endAt = null) => {
  if (!admittedAt) return 1;
  const end = endAt ? new Date(endAt) : new Date();
  return Math.max(1, Math.ceil((end - new Date(admittedAt)) / (1000 * 60 * 60 * 24)));
};

export default function AdmissionsPage() {
  const { user } = useAuth();
  const canManageRooms = ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPTIONIST'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('rooms');
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [admLoading, setAdmLoading] = useState(true);
  const [rooms, setRooms] = useState([]);
  const [roomPage, setRoomPage] = useState(1);
  const [roomLimit, setRoomLimit] = useState(12);
  const [roomMeta, setRoomMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ total: 0, available: 0, occupied: 0, maintenance: 0 });
  const [admissions, setAdmissions] = useState([]);
  const [admPage, setAdmPage] = useState(1);
  const [admLimit, setAdmLimit] = useState(5);
  const [admMeta, setAdmMeta] = useState({ page: 1, limit: 5, total: 0, totalPages: 1 });

  // Filters
  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [admSearch, setAdmSearch] = useState('');
  const [admWardFilter, setAdmWardFilter] = useState('');
  const [admStatusFilter, setAdmStatusFilter] = useState('');

  // Reference lists for Admit modal
  const [patients, setPatients] = useState([]);
  const [availableRoomsList, setAvailableRoomsList] = useState([]);
  const [doctors, setDoctors] = useState([]);

  // Admit modal state
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitSaving, setAdmitSaving] = useState(false);
  const [admitForm, setAdmitForm] = useState({
    patientId: '',
    roomId: '',
    bedNumber: '',
    doctorId: '',
    reason: '',
    expectedDischargeAt: '',
  });

  // Add Room modal state
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomSaving, setRoomSaving] = useState(false);
  const [roomForm, setRoomForm] = useState({
    roomNumber: '',
    ward: 'GENERAL',
    floor: '1st Floor',
    dailyRate: '1000',
    bedCount: '1',
    notes: '',
  });

  // Discharge modal state
  const [dischargeTarget, setDischargeTarget] = useState(null);
  const [dischargeSummary, setDischargeSummary] = useState('');
  const [discharging, setDischarging] = useState(false);

  // Remove room confirm state
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const fetchRooms = useCallback(async () => {
    try {
      const roomParams = new URLSearchParams();
      if (wardFilter) roomParams.set('ward', wardFilter);
      if (statusFilter) roomParams.set('status', statusFilter);
      if (search.trim()) roomParams.set('search', search.trim());
      roomParams.set('page', String(roomPage));
      roomParams.set('limit', String(roomLimit));

      const roomsRes = await apiClient(`/admissions/rooms?${roomParams.toString()}`);
      setRooms(roomsRes?.data || []);
      setSummary(roomsRes?.meta?.summary || { total: 0, available: 0, occupied: 0, maintenance: 0 });
      if (roomsRes?.meta) {
        setRoomMeta({
          page: roomsRes.meta.page || roomPage,
          limit: roomsRes.meta.limit || roomLimit,
          total: roomsRes.meta.total ?? 0,
          totalPages: roomsRes.meta.totalPages || 1,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load rooms.');
    } finally {
      setRoomsLoading(false);
    }
  }, [wardFilter, statusFilter, search, roomPage, roomLimit]);

  const fetchAdmissions = useCallback(async () => {
    try {
      const admParams = new URLSearchParams({
        page: String(admPage),
        limit: String(admLimit),
      });
      if (admWardFilter) admParams.set('ward', admWardFilter);
      if (admStatusFilter) admParams.set('status', admStatusFilter);
      if (admSearch.trim()) admParams.set('search', admSearch.trim());

      const admissionsRes = await apiClient(`/admissions?${admParams.toString()}`);
      setAdmissions(admissionsRes?.data || []);
      if (admissionsRes?.meta) {
        setAdmMeta({
          page: admissionsRes.meta.page || admPage,
          limit: admissionsRes.meta.limit || admLimit,
          total: admissionsRes.meta.total ?? 0,
          totalPages: admissionsRes.meta.totalPages || 1,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load admissions.');
    } finally {
      setAdmLoading(false);
    }
  }, [admWardFilter, admStatusFilter, admSearch, admPage, admLimit]);

  const fetchBoardData = useCallback(() => {
    fetchRooms();
    fetchAdmissions();
  }, [fetchRooms, fetchAdmissions]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    fetchAdmissions();
  }, [fetchAdmissions]);

  const loadAdmitOptions = async () => {
    try {
      const [patRes, freeRoomsRes, staffRes] = await Promise.all([
        apiClient('/patients?limit=100'),
        apiClient('/admissions/rooms?status=AVAILABLE&limit=100'),
        apiClient('/staff?role=DOCTOR&limit=50').catch(() => ({ data: [] })),
      ]);
      setPatients(patRes?.data || []);
      setAvailableRoomsList(freeRoomsRes?.data || []);
      setDoctors(staffRes?.data || []);
    } catch {
      // Keep modal usable even if a lookup fails
    }
  };

  const openAdmitModal = (preselectedRoomId = '') => {
    const preRoom = rooms.find((r) => r._id === preselectedRoomId);
    const firstFreeBed = preRoom?.beds?.find((b) => b.status === 'AVAILABLE')?.bedNumber || '';
    setAdmitForm({
      patientId: '',
      roomId: preselectedRoomId,
      bedNumber: firstFreeBed,
      doctorId: '',
      reason: '',
      expectedDischargeAt: '',
    });
    setAdmitOpen(true);
    loadAdmitOptions();
  };

  const handleAdmitSubmit = async (e) => {
    e.preventDefault();
    if (!admitForm.patientId || !admitForm.roomId || !admitForm.reason.trim()) {
      toast.error('Please select a patient, an available room, and enter the reason.');
      return;
    }
    try {
      setAdmitSaving(true);
      const res = await apiClient('/admissions/admit', {
        method: 'POST',
        body: JSON.stringify(admitForm),
      });
      toast.success(res?.message || 'Patient admitted successfully.');
      setAdmitOpen(false);
      fetchBoardData();
    } catch (err) {
      toast.error(err.message || 'Could not admit patient.');
    } finally {
      setAdmitSaving(false);
    }
  };

  const handleCreateRoom = async (e) => {
    e.preventDefault();
    if (!roomForm.roomNumber.trim()) {
      toast.error('Room number is required.');
      return;
    }
    try {
      setRoomSaving(true);
      const res = await apiClient('/admissions/rooms', {
        method: 'POST',
        body: JSON.stringify({
          ...roomForm,
          dailyRate: Number(roomForm.dailyRate || 0),
          bedCount: Number(roomForm.bedCount || 1),
        }),
      });
      toast.success(res?.message || 'Room created.');
      setRoomModalOpen(false);
      setRoomForm({
        roomNumber: '',
        ward: 'GENERAL',
        floor: '1st Floor',
        dailyRate: '1000',
        bedCount: '1',
        notes: '',
      });
      fetchBoardData();
    } catch (err) {
      toast.error(err.message || 'Could not create room.');
    } finally {
      setRoomSaving(false);
    }
  };

  const handleToggleMaintenance = async (room) => {
    const nextStatus = room.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
    try {
      const res = await apiClient(`/admissions/rooms/${room._id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(res?.message || 'Room status updated.');
      fetchBoardData();
    } catch (err) {
      toast.error(err.message || 'Failed to update room status.');
    }
  };

  const handleConfirmRemoveRoom = async () => {
    if (!removeTarget) return;
    try {
      setRemoving(true);
      const res = await apiClient(`/admissions/rooms/${removeTarget._id}`, {
        method: 'DELETE',
      });
      toast.success(res?.message || 'Room removed.');
      setRemoveTarget(null);
      fetchBoardData();
    } catch (err) {
      toast.error(err.message || 'Could not remove room.');
    } finally {
      setRemoving(false);
    }
  };

  const handleConfirmDischarge = async () => {
    if (!dischargeTarget) return;
    try {
      setDischarging(true);
      const res = await apiClient(`/admissions/${dischargeTarget.admission._id}/discharge`, {
        method: 'POST',
        body: JSON.stringify({ dischargeSummary }),
      });
      const charge = res?.data?.estimatedRoomCharge;
      toast.success(
        charge !== undefined
          ? `${res.message} (Est. room charge: ₹${charge.toLocaleString('en-IN')})`
          : res?.message || 'Patient discharged.'
      );
      setDischargeTarget(null);
      setDischargeSummary('');
      fetchBoardData();
    } catch (err) {
      toast.error(err.message || 'Discharge failed.');
    } finally {
      setDischarging(false);
    }
  };

  return (
    <div className="admissions-page">
      <PageHeader
        title="Rooms & Admissions"
        subtitle="Manage ward availability, book rooms, and admit or discharge patients."
        actions={
          <>
            {canManageRooms && (
              <Button variant="outline" onClick={() => setRoomModalOpen(true)}>
                + Add Room
              </Button>
            )}
            <Button variant="primary" onClick={() => openAdmitModal('')}>
              + Admit Patient
            </Button>
          </>
        }
      />

      {/* KPI Summary */}
      <div className="admissions-stats-grid">
        <div className="stat-card">
          <span className="stat-card-label">Total Rooms</span>
          <span className="stat-card-value">{summary.total}</span>
        </div>
        <div className="stat-card stat-available">
          <span className="stat-card-label">Available</span>
          <span className="stat-card-value">{summary.available}</span>
        </div>
        <div className="stat-card stat-occupied">
          <span className="stat-card-label">Occupied</span>
          <span className="stat-card-value">{summary.occupied}</span>
        </div>
        <div className="stat-card stat-maintenance">
          <span className="stat-card-label">Maintenance</span>
          <span className="stat-card-value">{summary.maintenance}</span>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="admissions-toolbar">
        <div className="admissions-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rooms'}
            className={`admissions-tab-btn ${activeTab === 'rooms' ? 'active' : ''}`}
            onClick={() => setActiveTab('rooms')}
          >
            Room Board ({roomMeta.total})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'admissions'}
            className={`admissions-tab-btn ${activeTab === 'admissions' ? 'active' : ''}`}
            onClick={() => setActiveTab('admissions')}
          >
            Admissions Log ({admMeta.total})
          </button>
        </div>

        {activeTab === 'rooms' ? (
          <div className="admissions-filters">
            <Input
              id="room-search"
              aria-label="Search room, floor, or patient"
              placeholder="Search room, floor, or patient..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setRoomPage(1);
              }}
            />
            <CustomSelect
              placeholder="All Wards"
              searchable={false}
              options={[{ value: '', label: 'All Wards' }, ...WARD_OPTIONS]}
              value={wardFilter}
              onChange={(val) => {
                setWardFilter(val);
                setRoomPage(1);
              }}
            />
            <CustomSelect
              placeholder="All Statuses"
              searchable={false}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'AVAILABLE', label: 'Available' },
                { value: 'OCCUPIED', label: 'Occupied' },
                { value: 'MAINTENANCE', label: 'Maintenance' },
              ]}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setRoomPage(1);
              }}
            />
          </div>
        ) : (
          <div className="admissions-filters">
            <Input
              id="adm-search"
              aria-label="Search patient, code, or room"
              placeholder="Search patient, code, or room..."
              value={admSearch}
              onChange={(e) => {
                setAdmSearch(e.target.value);
                setAdmPage(1);
              }}
            />
            <CustomSelect
              placeholder="All Wards"
              searchable={false}
              options={[{ value: '', label: 'All Wards' }, ...WARD_OPTIONS]}
              value={admWardFilter}
              onChange={(val) => {
                setAdmWardFilter(val);
                setAdmPage(1);
              }}
            />
            <CustomSelect
              placeholder="All Statuses"
              searchable={false}
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'ADMITTED', label: 'Admitted' },
                { value: 'DISCHARGED', label: 'Discharged' },
              ]}
              value={admStatusFilter}
              onChange={(val) => {
                setAdmStatusFilter(val);
                setAdmPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Main Content */}
      {activeTab === 'rooms' ? (
        roomsLoading ? (
          <Loader />
        ) : (
          <>
            {rooms.length === 0 ? (
              <EmptyState
                title="No rooms found"
                description="Add a room or clear your filters to view ward availability."
              />
            ) : (
              <div className="rooms-grid">
            {rooms.map((room) => {
              const badge = STATUS_BADGE[room.status] || { variant: 'neutral', label: room.status };
              const totalBeds = room.totalBeds || 1;
              const availableBeds = room.availableBeds ?? (room.status === 'AVAILABLE' ? 1 : 0);
              const isMultiBed = totalBeds > 1;
              const roomAdmissions = room.activeAdmissions || (room.activeAdmission ? [room.activeAdmission] : []);
              const adm = roomAdmissions[0];

              return (
                <div
                  key={room._id}
                  className={`room-card room-${room.status.toLowerCase()}`}
                >
                  <div>
                    <div className="room-card-head">
                      <div>
                        <div className="room-number">Room {room.roomNumber}</div>
                        <div className="room-meta">
                          {room.ward.replace('_', ' ')} • {room.floor}
                          {isMultiBed ? ` • ${availableBeds}/${totalBeds} beds free` : ''}
                        </div>
                      </div>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    <div className="room-rate" style={{ marginTop: '8px' }}>
                      ₹{Number(room.dailyRate || 0).toLocaleString('en-IN')} / day •{' '}
                      <span className="room-meta">
                        {room.totalBookings || 0} {room.totalBookings === 1 ? 'booking' : 'bookings'}
                      </span>
                    </div>
                  </div>

                  {isMultiBed ? (
                    roomAdmissions.length > 0 ? (
                      <div className="room-hall-list">
                        {roomAdmissions.map((item) => (
                          <div key={item._id} className="room-hall-item">
                            <div className="room-hall-item-info">
                              <strong>
                                {item.bedNumber || 'B01'} • {item.patientId?.name || 'Patient'}
                              </strong>
                              <span className="room-meta">
                                Day {getStayDays(item.admittedAt)} • {item.reason}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setDischargeTarget({ admission: item, room })}
                            >
                              Out
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="room-empty-box">
                        All {totalBeds} beds are available for admission.
                      </div>
                    )
                  ) : room.status === 'OCCUPIED' && adm ? (
                    <div className="room-occupant-box">
                      <span className="room-occupant-name">
                        {adm.patientId?.name || 'Patient'}
                      </span>
                      <span>
                        {adm.patientId?.patientCode} • Admitted {formatDate(adm.admittedAt)} (Day{' '}
                        {getStayDays(adm.admittedAt)})
                      </span>
                      {adm.expectedDischargeAt && (
                        <span>Est. Discharge: {formatDate(adm.expectedDischargeAt)}</span>
                      )}
                      <span>Reason: {adm.reason}</span>
                    </div>
                  ) : (
                    <div className="room-empty-box">
                      {room.status === 'MAINTENANCE'
                        ? 'Temporarily unavailable for maintenance.'
                        : 'Ready for patient admission.'}
                    </div>
                  )}

                  <div className="room-card-actions">
                    {availableBeds > 0 && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => openAdmitModal(room._id)}
                        >
                          Book & Admit
                        </Button>
                        {!isMultiBed && canManageRooms && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleToggleMaintenance(room)}
                            >
                              Maintenance
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setRemoveTarget(room)}
                            >
                              Remove
                            </Button>
                          </>
                        )}
                      </>
                    )}
                    {!isMultiBed && room.status === 'OCCUPIED' && adm && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setDischargeTarget({
                            admission: adm,
                            room,
                          })
                        }
                      >
                        Discharge
                      </Button>
                    )}
                    {!isMultiBed && room.status === 'MAINTENANCE' && canManageRooms && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleToggleMaintenance(room)}
                        >
                          Mark Available
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setRemoveTarget(room)}
                        >
                          Remove
                        </Button>
                      </>
                    )}
                    {isMultiBed && canManageRooms && roomAdmissions.length === 0 && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setRemoveTarget(room)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
              </div>
            )}
            <Pagination
              page={roomMeta.page}
              totalPages={roomMeta.totalPages}
              total={roomMeta.total}
              limit={roomMeta.limit}
              onPageChange={setRoomPage}
              onLimitChange={(nextLimit) => {
                setRoomLimit(nextLimit);
                setRoomPage(1);
              }}
              itemName="rooms"
              pageSizeOptions={[6, 12, 24, 36]}
              showEmpty
            />
          </>
        )
      ) : admLoading ? (
        <Loader />
      ) : (
        <>
          <div className="admissions-table-card">
            <table className="admissions-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Patient</th>
                  <th>Room</th>
                  <th>Reason</th>
                  <th>Admitted</th>
                  <th>Discharge Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              {admissions.length > 0 && (
                <tbody>
                  {admissions.map((adm) => {
                    const badge = STATUS_BADGE[adm.status] || { variant: 'neutral', label: adm.status };
                    return (
                      <tr key={adm._id}>
                        <td>{adm.admissionCode}</td>
                        <td>
                          <strong>{adm.patientId?.name || '—'}</strong>
                          <div className="room-meta">{adm.patientId?.patientCode}</div>
                        </td>
                        <td>
                          Room {adm.roomId?.roomNumber || '—'}
                          {adm.bedNumber ? ` • ${adm.bedNumber}` : ''}
                          <div className="room-meta">{adm.roomId?.ward?.replace('_', ' ')}</div>
                        </td>
                        <td>{adm.reason}</td>
                        <td>
                          {formatDate(adm.admittedAt)}
                          <div className="room-meta">
                            {adm.status === 'ADMITTED'
                              ? `Day ${getStayDays(adm.admittedAt)}`
                              : `${getStayDays(adm.admittedAt, adm.dischargedAt)} day(s)`}
                          </div>
                        </td>
                        <td>
                          {adm.dischargedAt
                            ? formatDate(adm.dischargedAt)
                            : adm.expectedDischargeAt
                            ? `Est. ${formatDate(adm.expectedDischargeAt)}`
                            : '—'}
                        </td>
                        <td>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </td>
                        <td>
                          {adm.status === 'ADMITTED' ? (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setDischargeTarget({
                                  admission: adm,
                                  room: adm.roomId,
                                })
                              }
                            >
                              Discharge
                            </Button>
                          ) : (
                            <span className="room-meta">Out {formatDate(adm.dischargedAt)}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              )}
            </table>
            {admissions.length === 0 && (
              <div className="admissions-table-empty">
                <strong>No admissions found</strong>
                <span>Try clearing your search or ward/status filters.</span>
              </div>
            )}
          </div>
          <Pagination
            page={admMeta.page}
            totalPages={admMeta.totalPages}
            total={admMeta.total}
            limit={admMeta.limit}
            onPageChange={setAdmPage}
            onLimitChange={(nextLimit) => {
              setAdmLimit(nextLimit);
              setAdmPage(1);
            }}
            itemName="admissions"
            pageSizeOptions={[5, 10, 20, 50]}
            showEmpty
          />
        </>
      )}

      {/* Admit Patient Modal */}
      <Modal
        isOpen={admitOpen}
        onClose={() => setAdmitOpen(false)}
        title="Book Room & Admit Patient"
        maxWidth="520px"
        footer={
          <>
            <Button variant="outline" onClick={() => setAdmitOpen(false)} disabled={admitSaving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleAdmitSubmit} loading={admitSaving}>
              Confirm Admission
            </Button>
          </>
        }
      >
        <form onSubmit={handleAdmitSubmit} className="admissions-form-stack">
          <CustomSelect
            label="Patient"
            required
            placeholder="Search and select patient"
            value={admitForm.patientId}
            onChange={(val) => setAdmitForm((f) => ({ ...f, patientId: val }))}
            options={patients.map((p) => ({
              value: p._id,
              label: p.name,
              subtext: p.patientCode,
              badge: p.bloodGroup && p.bloodGroup !== 'UNKNOWN' ? p.bloodGroup : undefined,
            }))}
          />
          <CustomSelect
            label="Available Room"
            required
            placeholder="Search and select available room"
            value={admitForm.roomId}
            onChange={(val) => {
              const selected = availableRoomsList.find((r) => r._id === val);
              const firstFree = selected?.beds?.find((b) => b.status === 'AVAILABLE')?.bedNumber || '';
              setAdmitForm((f) => ({ ...f, roomId: val, bedNumber: firstFree }));
            }}
            options={availableRoomsList.map((r) => ({
              value: r._id,
              label: `Room ${r.roomNumber}`,
              subtext: `${r.ward.replace('_', ' ')} • ${r.floor}${
                (r.totalBeds || 1) > 1 ? ` • ${r.availableBeds}/${r.totalBeds} beds free` : ''
              }`,
              badge: `₹${r.dailyRate}/day`,
            }))}
          />
          {(() => {
            const selectedRoom = availableRoomsList.find((r) => r._id === admitForm.roomId);
            if (!selectedRoom || (selectedRoom.totalBeds || 1) <= 1) return null;
            const freeBeds = (selectedRoom.beds || []).filter((b) => b.status === 'AVAILABLE');
            return (
              <CustomSelect
                label="Select Bed"
                required
                placeholder="Choose an available bed"
                value={admitForm.bedNumber}
                onChange={(val) => setAdmitForm((f) => ({ ...f, bedNumber: val }))}
                options={freeBeds.map((b) => ({
                  value: b.bedNumber,
                  label: `Bed ${b.bedNumber}`,
                  subtext: `Room ${selectedRoom.roomNumber}`,
                }))}
              />
            );
          })()}
          <CustomSelect
            label="Attending Doctor (Optional)"
            placeholder="Search and select doctor"
            value={admitForm.doctorId}
            onChange={(val) => setAdmitForm((f) => ({ ...f, doctorId: val }))}
            options={[
              { value: '', label: 'Unassigned' },
              ...doctors.map((d) => ({
                value: d._id,
                label: d.name,
                subtext: d.email || undefined,
              })),
            ]}
          />
          <Input
            label="Expected Discharge Date (Optional)"
            type="date"
            value={admitForm.expectedDischargeAt}
            onChange={(e) => setAdmitForm((f) => ({ ...f, expectedDischargeAt: e.target.value }))}
          />
          <Input
            label="Admission Reason / Diagnosis"
            required
            placeholder="e.g. Post-op observation, High fever"
            value={admitForm.reason}
            onChange={(e) => setAdmitForm((f) => ({ ...f, reason: e.target.value }))}
          />
        </form>
      </Modal>

      {/* Add Room Modal */}
      <Modal
        isOpen={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title="Add New Room"
        maxWidth="480px"
        footer={
          <>
            <Button variant="outline" onClick={() => setRoomModalOpen(false)} disabled={roomSaving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateRoom} loading={roomSaving}>
              Create Room
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateRoom} className="admissions-form-stack">
          <div className="admissions-form-row">
            <Input
              label="Room Number"
              required
              placeholder="e.g. 101 or ICU-2"
              value={roomForm.roomNumber}
              onChange={(e) => setRoomForm((f) => ({ ...f, roomNumber: e.target.value }))}
            />
            <CustomSelect
              label="Ward Type"
              required
              searchable={false}
              value={roomForm.ward}
              onChange={(val) => setRoomForm((f) => ({ ...f, ward: val }))}
              options={WARD_OPTIONS}
            />
          </div>
          <div className="admissions-form-row">
            <Input
              label="Floor"
              placeholder="e.g. 2nd Floor"
              value={roomForm.floor}
              onChange={(e) => setRoomForm((f) => ({ ...f, floor: e.target.value }))}
            />
            <Input
              label="Daily Rate (₹)"
              type="number"
              min="0"
              required
              value={roomForm.dailyRate}
              onChange={(e) => setRoomForm((f) => ({ ...f, dailyRate: e.target.value }))}
            />
          </div>
          <div className="admissions-form-row">
            <Input
              label="Beds / Capacity"
              type="number"
              min="1"
              max="100"
              required
              value={roomForm.bedCount}
              onChange={(e) => setRoomForm((f) => ({ ...f, bedCount: e.target.value }))}
            />
            <Input
              label="Notes (Optional)"
              placeholder="e.g. General Hall, Oxygen line"
              value={roomForm.notes}
              onChange={(e) => setRoomForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      {/* Discharge Confirmation Modal */}
      <Modal
        isOpen={!!dischargeTarget}
        onClose={() => setDischargeTarget(null)}
        title="Discharge Patient"
        maxWidth="460px"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setDischargeTarget(null)}
              disabled={discharging}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmDischarge} loading={discharging}>
              Confirm Discharge
            </Button>
          </>
        }
      >
        {dischargeTarget && (
          <div className="admissions-form-stack">
            <div className="discharge-preview">
              <strong>{dischargeTarget.admission.patientId?.name || 'Patient'}</strong>
              <span>
                Room {dischargeTarget.room?.roomNumber} • Admitted{' '}
                {formatDate(dischargeTarget.admission.admittedAt)} (Day{' '}
                {getStayDays(dischargeTarget.admission.admittedAt)})
              </span>
              <span>
                Rate: ₹{Number(dischargeTarget.room?.dailyRate || 0).toLocaleString('en-IN')} / day •
                Est. ₹
                {(
                  getStayDays(dischargeTarget.admission.admittedAt) *
                  Number(dischargeTarget.room?.dailyRate || 0)
                ).toLocaleString('en-IN')}
              </span>
            </div>
            <Input
              label="Discharge Summary (Optional)"
              placeholder="Final notes or follow-up instructions"
              value={dischargeSummary}
              onChange={(e) => setDischargeSummary(e.target.value)}
            />
          </div>
        )}
      </Modal>
      {/* Remove Room Confirmation */}
      <ConfirmDialog
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemoveRoom}
        title="Remove Room"
        message={
          removeTarget
            ? `Remove Room ${removeTarget.roomNumber}? This cannot be undone.`
            : ''
        }
        confirmText="Remove"
        loading={removing}
      />
    </div>
  );
}

