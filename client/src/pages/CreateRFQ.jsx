import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function CreateRFQ() {
  const { api } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: '', bid_start_time: '', bid_close_time: '', forced_close_time: '',
    pickup_date: '', trigger_window_minutes: '15', extension_duration_minutes: '10',
    extension_trigger: 'l1_rank_change',
  });

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const validate = () => {
    if (!form.name.trim()) return 'RFQ name is required.';
    if (!form.bid_start_time || !form.bid_close_time || !form.forced_close_time || !form.pickup_date) return 'All date/time fields are required.';
    const s = new Date(form.bid_start_time), c = new Date(form.bid_close_time), f = new Date(form.forced_close_time);
    if (c <= s) return 'Bid close time must be after bid start time.';
    if (f <= c) return 'Forced close time must be after bid close time.';
    const tw = parseInt(form.trigger_window_minutes), ed = parseInt(form.extension_duration_minutes);
    if (isNaN(tw) || tw <= 0) return 'Trigger window must be a positive number.';
    if (isNaN(ed) || ed <= 0) return 'Extension duration must be a positive number.';
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const err = validate();
    if (err) { setError(err); return; }
    setLoading(true);
    try {
      const res = await api.post('/rfqs', {
        ...form,
        trigger_window_minutes: parseInt(form.trigger_window_minutes),
        extension_duration_minutes: parseInt(form.extension_duration_minutes),
      });
      navigate(`/auctions/${res.data.rfq.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create RFQ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white">Create New RFQ</h1>
        <p className="text-slate-500 text-sm mt-1">Set up a reverse auction with British Auction rules</p>
      </div>

      {error && <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm animate-fade-in">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Basic Info */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            RFQ Details
          </h2>
          <div className="space-y-4">
            <div>
              <label className="label-text" htmlFor="rfq-name">RFQ Name</label>
              <input id="rfq-name" type="text" value={form.name} onChange={set('name')} className="input-field" placeholder="e.g., Mumbai → Delhi Container Freight" />
            </div>
            <div>
              <label className="label-text" htmlFor="pickup-date">Pickup Date</label>
              <input id="pickup-date" type="date" value={form.pickup_date} onChange={set('pickup_date')} className="input-field" />
            </div>
          </div>
        </div>

        {/* Timing */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Auction Timing
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label-text" htmlFor="bid-start">Bid Start Time</label>
              <input id="bid-start" type="datetime-local" value={form.bid_start_time} onChange={set('bid_start_time')} className="input-field" />
            </div>
            <div>
              <label className="label-text" htmlFor="bid-close">Bid Close Time</label>
              <input id="bid-close" type="datetime-local" value={form.bid_close_time} onChange={set('bid_close_time')} className="input-field" />
            </div>
            <div>
              <label className="label-text" htmlFor="forced-close">Forced Close Time</label>
              <input id="forced-close" type="datetime-local" value={form.forced_close_time} onChange={set('forced_close_time')} className="input-field" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">Forced close is the immutable ceiling — extensions can never push past it.</p>
        </div>

        {/* Auction Config */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            British Auction Configuration
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label-text" htmlFor="trigger-window">Trigger Window (X min)</label>
              <input id="trigger-window" type="number" min="1" value={form.trigger_window_minutes} onChange={set('trigger_window_minutes')} className="input-field" />
              <p className="text-xs text-slate-500 mt-1">Last X minutes before close</p>
            </div>
            <div>
              <label className="label-text" htmlFor="extension-duration">Extension Duration (Y min)</label>
              <input id="extension-duration" type="number" min="1" value={form.extension_duration_minutes} onChange={set('extension_duration_minutes')} className="input-field" />
              <p className="text-xs text-slate-500 mt-1">Extend by Y minutes</p>
            </div>
            <div>
              <label className="label-text" htmlFor="extension-trigger">Extension Trigger</label>
              <select id="extension-trigger" value={form.extension_trigger} onChange={set('extension_trigger')} className="input-field">
                <option value="bid_received">Any Bid Received</option>
                <option value="any_rank_change">Any Rank Change</option>
                <option value="l1_rank_change">L1 Rank Change Only</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button type="button" onClick={() => navigate('/auctions')} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2" id="submit-rfq">
            {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Create RFQ'}
          </button>
        </div>
      </form>
    </div>
  );
}
