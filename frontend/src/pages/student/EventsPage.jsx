import { Calendar as CalendarIcon, List, MapPin, Plus, Search, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  ConfirmDialog,
  EmptyState,
  FileUploadControl,
  ImageWithFallback,
  LoadingRows,
  Modal,
  StatusNotice,
  formatDateTime,
} from '../../components/CommonUI';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardShell } from '../../layouts/DashboardShell';
import { apiRequest } from '../../services/apiClient';

const CATEGORIES = ['ALL', 'ACADEMIC', 'CULTURAL', 'SPORTS', 'TECHNICAL', 'WORKSHOP', 'SEMINAR', 'OTHER'];

export function EventsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('manage_events');

  const [events, setEvents] = useState([]);
  const [viewMode, setViewMode] = useState('list'); // list | calendar
  const [tab, setTab] = useState('all'); // all | mine
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'ACADEMIC',
    location: '',
    startsAt: '',
    endsAt: '',
    capacity: 100,
    isFeatured: false,
    imageUrl: '',
    organizerName: '',
  });

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '40' });
      if (category !== 'ALL') params.set('category', category);
      if (tab === 'mine') params.set('mine', 'true');
      if (search.trim()) params.set('q', search.trim());
      const data = await apiRequest(`/api/v1/events?${params.toString()}`);
      setEvents(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [category, tab, search]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const openEventDetail = async (id) => {
    try {
      const data = await apiRequest(`/api/v1/events/${id}`);
      setSelected(data.event);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleRegister = async (eventId) => {
    setBusy(true);
    try {
      await apiRequest(`/api/v1/events/${eventId}/register`, { method: 'POST', body: {} });
      setNotice({ type: 'success', message: 'Successfully registered for event.' });
      await loadEvents();
      if (selected?.id === eventId) await openEventDetail(eventId);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRegistration = async (eventId) => {
    setBusy(true);
    try {
      await apiRequest(`/api/v1/events/${eventId}/register`, { method: 'DELETE' });
      setNotice({ type: 'success', message: 'Event registration cancelled.' });
      await loadEvents();
      if (selected?.id === eventId) await openEventDetail(eventId);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAttendance = async (regId, currentAttended) => {
    try {
      await apiRequest(`/api/v1/events/registrations/${regId}/attendance`, {
        method: 'PATCH',
        body: { attended: !currentAttended },
      });
      if (selected) openEventDetail(selected.id);
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/api/v1/events', {
        method: 'POST',
        body: {
          ...form,
          capacity: Number(form.capacity),
          startsAt: new Date(form.startsAt).toISOString(),
          endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        },
      });
      setCreateOpen(false);
      setNotice({ type: 'success', message: 'Campus event created.' });
      loadEvents();
    } catch (err) {
      setNotice({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiRequest(`/api/v1/events/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      loadEvents();
    } finally {
      setBusy(false);
    }
  };

  // Group events by month-day for calendar view
  const groupedByDate = events.reduce((acc, ev) => {
    const key = new Date(ev.startsAt).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    if (!acc[key]) acc[key] = [];
    acc[key].push(ev);
    return acc;
  }, {});

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold">Campus Events</h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Discover academic symposia, workshops, cultural nights, and track your registrations.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'list' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  viewMode === 'calendar' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" />
                <span>Calendar</span>
              </button>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Create Event</span>
              </button>
            )}
          </div>
        </div>

        {notice && <StatusNotice type={notice.type} message={notice.message} onDismiss={() => setNotice(null)} />}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  tab === 'all' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                All Events
              </button>
              <button
                type="button"
                onClick={() => setTab('mine')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  tab === 'mine' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                My Registered Events
              </button>
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'ALL' ? 'All Categories' : c}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events or venues..."
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <LoadingRows count={4} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title={tab === 'mine' ? 'No registered events yet' : 'No events found'}
            description={
              tab === 'mine'
                ? 'Browse upcoming events and reserve your seat.'
                : 'Try clearing filters or check back for newly scheduled campus programs.'
            }
          />
        ) : viewMode === 'list' ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => {
              const full = ev.registeredCount >= ev.capacity;
              return (
                <div
                  key={ev.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900"
                >
                  <div className="aspect-[16/9] overflow-hidden bg-slate-100 dark:bg-slate-800">
                    <ImageWithFallback
                      src={ev.imageUrl}
                      alt={ev.title}
                      className="h-full w-full object-cover"
                      fallbackTitle={ev.title}
                    />
                  </div>
                  <div className="flex-1 p-5 flex flex-col">
                    <div className="text-xs text-[#64748B] dark:text-slate-400">
                      {ev.category}
                      {ev.isFeatured ? ' · Featured' : ''}
                      {' · '}
                      {formatDateTime(ev.startsAt)}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEventDetail(ev.id)}
                      className="mt-1.5 text-left font-display text-lg font-bold hover:text-[#2563EB] transition-colors"
                    >
                      {ev.title}
                    </button>
                    <p className="mt-2 text-sm text-[#64748B] dark:text-slate-400 line-clamp-2 flex-1">
                      {ev.description}
                    </p>
                    <div className="mt-4 flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{ev.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                        <Users className="h-3.5 w-3.5" />
                        {ev.registeredCount}/{ev.capacity}
                      </span>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      {ev.isRegistered ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCancelRegistration(ev.id)}
                          className="flex-1 rounded-lg border border-red-200 dark:border-red-900/50 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          Cancel Registration
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || full}
                          onClick={() => handleRegister(ev.id)}
                          className="flex-1 rounded-lg bg-[#2563EB] py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {full ? 'Capacity Full' : 'Register Now'}
                        </button>
                      )}
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          aria-label="Delete event"
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedByDate).map(([dateLabel, dayEvents]) => (
              <div
                key={dateLabel}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
              >
                <div className="font-mono text-xs font-semibold text-[#2563EB] mb-3">{dateLabel}</div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dayEvents.map((ev) => (
                    <div key={ev.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <button
                          type="button"
                          onClick={() => openEventDetail(ev.id)}
                          className="font-semibold text-sm hover:text-[#2563EB]"
                        >
                          {ev.title}
                        </button>
                        <div className="text-xs text-[#64748B]">
                          {ev.category} · {ev.location} · {formatDateTime(ev.startsAt)}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {ev.registeredCount}/{ev.capacity}
                        </span>
                        {ev.isRegistered ? (
                          <button
                            type="button"
                            onClick={() => handleCancelRegistration(ev.id)}
                            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600"
                          >
                            Cancel
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={ev.registeredCount >= ev.capacity}
                            onClick={() => handleRegister(ev.id)}
                            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            Register
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Event Detail & Attendance Modal */}
        <Modal
          open={Boolean(selected)}
          onClose={() => setSelected(null)}
          title={selected?.title}
          subtitle={selected ? `${selected.category} · ${formatDateTime(selected.startsAt)} · ${selected.location}` : ''}
          maxWidth="max-w-2xl"
        >
          {selected && (
            <div className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                {selected.description}
              </p>
              <div className="text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-3">
                Organizer: {selected.organizerName || selected.organizer?.name} · Capacity: {selected.registeredCount} / {selected.capacity}
              </div>

              {canManage && selected.attendees && (
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="text-sm font-semibold mb-3">Registered Attendees ({selected.attendees.length})</h4>
                  {selected.attendees.length === 0 ? (
                    <p className="text-xs text-slate-500">No students registered yet.</p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {selected.attendees.map((reg) => (
                        <div key={reg.id} className="flex items-center justify-between py-2 text-xs">
                          <div>
                            <div className="font-semibold">{reg.user?.name}</div>
                            <div className="text-slate-500">{reg.user?.email}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleAttendance(reg.id, reg.attended)}
                            className={`rounded-md px-2.5 py-1 font-medium ${
                              reg.attended
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-600'
                            }`}
                          >
                            {reg.attended ? 'Attended' : 'Mark Attended'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Modal>

        {/* Create Event Modal */}
        <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Campus Event">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Event Title</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {CATEGORIES.filter((c) => c !== 'ALL').map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Capacity</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.capacity}
                  onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Location / Venue</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="Main Auditorium, Block A"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-1">Starts At</label>
                <input
                  type="datetime-local"
                  required
                  value={form.startsAt}
                  onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Ends At (Optional)</label>
                <input
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                rows={4}
                required
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <FileUploadControl
              kind="image"
              folder="campusconnect/events"
              label="Upload Event Banner"
              value={form.imageUrl}
              onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
            />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#2563EB] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
              >
                {busy ? 'Creating...' : 'Create Event'}
              </button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
          danger
          busy={busy}
          title="Delete Event"
          message={`Delete "${deleteTarget?.title}" and all registrations?`}
          confirmLabel="Delete Event"
        />
      </div>
    </DashboardShell>
  );
}
