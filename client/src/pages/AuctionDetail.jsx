import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import CountdownTimer from '../components/CountdownTimer';
import ActivityLog from '../components/ActivityLog';

export default function AuctionDetail() {
  const { id } = useParams();
  const { api, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [bidError, setBidError] = useState('');
  const [bidSuccess, setBidSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bidForm, setBidForm] = useState({
    carrier_name: '', freight_charges: '', origin_charges: '',
    destination_charges: '', transit_time: '', quote_validity: '',
  });

  const fetchData = async () => {
    try {
      const res = await api.get(`/rfqs/${id}`);
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load auction.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [id]);

  const setBid = (f) => (e) => setBidForm({ ...bidForm, [f]: e.target.value });

  const fmt = (v) => v == null ? '—' : `₹${parseFloat(v).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const fmtTime = (ts) => !ts ? '—' : new Date(ts).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  });

  const computedTotal = () => {
    const f = parseFloat(bidForm.freight_charges) || 0;
    const o = parseFloat(bidForm.origin_charges) || 0;
    const d = parseFloat(bidForm.destination_charges) || 0;
    return (f + o + d).toFixed(2);
  };

  const handleBidSubmit = async (e) => {
    e.preventDefault();
    setBidError(''); setBidSuccess('');
    const { carrier_name, freight_charges, origin_charges, destination_charges, transit_time, quote_validity } = bidForm;
    if (!carrier_name.trim()) { setBidError('Carrier name is required.'); return; }
    if (!freight_charges || parseFloat(freight_charges) < 0) { setBidError('Freight charges must be non-negative.'); return; }
    if (!origin_charges || parseFloat(origin_charges) < 0) { setBidError('Origin charges must be non-negative.'); return; }
    if (!destination_charges || parseFloat(destination_charges) < 0) { setBidError('Destination charges must be non-negative.'); return; }
    if (!transit_time || parseInt(transit_time) <= 0) { setBidError('Transit time must be positive.'); return; }
    if (!quote_validity) { setBidError('Quote validity is required.'); return; }

    setSubmitting(true);
    try {
      const res = await api.post(`/rfqs/${id}/bids`, {
        carrier_name: carrier_name.trim(),
        freight_charges: parseFloat(freight_charges),
        origin_charges: parseFloat(origin_charges),
        destination_charges: parseFloat(destination_charges),
        transit_time: parseInt(transit_time),
        quote_validity,
      });
      let msg = `Bid submitted! Rank: L${res.data.bid.rank}`;
      if (res.data.extended) msg += ` | ⏰ Auction extended: ${res.data.extensionInfo.reason}`;
      setBidSuccess(msg);
      setBidForm({ carrier_name: '', freight_charges: '', origin_charges: '', destination_charges: '', transit_time: '', quote_validity: '' });
      fetchData();
    } catch (err) {
      setBidError(err.response?.data?.error || 'Bid submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const getRankClass = (rank) => {
    if (rank === 1) return 'rank-l1';
    if (rank === 2) return 'rank-l2';
    if (rank === 3) return 'rank-l3';
    return 'rank-other';
  };

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><div className="w-10 h-10 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" /></div>;
  if (error) return <div className="max-w-4xl mx-auto px-4 py-8"><div className="glass-card p-8 text-center"><p className="text-rose-400">{error}</p><Link to="/auctions" className="text-accent-cyan text-sm mt-4 inline-block">← Back to Auctions</Link></div></div>;
  if (!data) return null;

  const { rfq, config, bids, logs } = data;
  const isSupplier = user.role === 'supplier';
  const isActive = rfq.status === 'active';
  const canBid = isSupplier && isActive && rfq.created_by !== user.id;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <Link to="/auctions" className="text-sm text-slate-500 hover:text-slate-300 transition-colors mb-2 inline-flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
            Back to Auctions
          </Link>
          <h1 className="text-2xl font-bold text-white">{rfq.name}</h1>
          <p className="text-sm text-slate-500 mt-1">Created by {rfq.creator_name}</p>
        </div>
        <div className="flex items-center gap-4">
          <StatusBadge status={rfq.status} />
          {isActive && <CountdownTimer targetTime={rfq.bid_close_time} label="Closes in" />}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Auction Config */}
          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">Auction Configuration</h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-3 bg-navy-800/60 rounded-xl">
                <p className="text-2xl font-bold text-accent-cyan">{config?.trigger_window_minutes || '—'}</p>
                <p className="text-xs text-slate-500 mt-1">Trigger Window (min)</p>
              </div>
              <div className="text-center p-3 bg-navy-800/60 rounded-xl">
                <p className="text-2xl font-bold text-accent-indigo">{config?.extension_duration_minutes || '—'}</p>
                <p className="text-xs text-slate-500 mt-1">Extension (min)</p>
              </div>
              <div className="text-center p-3 bg-navy-800/60 rounded-xl">
                <p className="text-sm font-semibold text-amber-400 capitalize">{config?.extension_trigger?.replace(/_/g, ' ') || '—'}</p>
                <p className="text-xs text-slate-500 mt-1">Trigger Type</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
              <div><span className="text-slate-500">Close Time: </span><span className="text-slate-300">{fmtTime(rfq.bid_close_time)}</span></div>
              <div><span className="text-slate-500">Forced Close: </span><span className="text-slate-300">{fmtTime(rfq.forced_close_time)}</span></div>
              <div><span className="text-slate-500">Start Time: </span><span className="text-slate-300">{fmtTime(rfq.bid_start_time)}</span></div>
              <div><span className="text-slate-500">Pickup: </span><span className="text-slate-300">{rfq.pickup_date ? new Date(rfq.pickup_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</span></div>
            </div>
          </div>

          {/* Bid Leaderboard */}
          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Bid Leaderboard <span className="text-slate-600 normal-case font-normal">({bids.length} bids)</span>
            </h2>
            {bids.length === 0 ? (
              <p className="text-center py-8 text-slate-500 text-sm">No bids yet. Be the first!</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead><tr><th>Rank</th><th>Supplier</th><th>Carrier</th><th>Freight</th><th>Origin</th><th>Dest.</th><th>Total</th><th>Transit</th><th>Validity</th></tr></thead>
                  <tbody>
                    {bids.map((bid) => (
                      <tr key={bid.id} className={bid.rank === 1 ? 'bg-accent-emerald/[0.03]' : ''}>
                        <td><span className={getRankClass(bid.rank)}>L{bid.rank}</span></td>
                        <td className="font-medium text-slate-200">{bid.supplier_name}</td>
                        <td className="text-slate-400">{bid.carrier_name}</td>
                        <td>{fmt(bid.freight_charges)}</td>
                        <td>{fmt(bid.origin_charges)}</td>
                        <td>{fmt(bid.destination_charges)}</td>
                        <td className="font-semibold text-white">{fmt(bid.total_amount)}</td>
                        <td>{bid.transit_time}d</td>
                        <td className="text-xs text-slate-500">{bid.quote_validity ? new Date(bid.quote_validity).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Activity Log */}
          <div className="glass-card p-5">
            <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">Activity Log</h2>
            <ActivityLog logs={logs} />
          </div>
        </div>

        {/* Sidebar — Bid Form */}
        <div className="space-y-6">
          {canBid ? (
            <div className="glass-card p-5 sticky top-20">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <svg className="w-5 h-5 text-accent-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Submit Bid
              </h2>

              {bidError && <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm animate-fade-in">{bidError}</div>}
              {bidSuccess && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm animate-fade-in">{bidSuccess}</div>}

              <form onSubmit={handleBidSubmit} className="space-y-4">
                <div>
                  <label className="label-text" htmlFor="carrier-name">Carrier Name</label>
                  <input id="carrier-name" type="text" value={bidForm.carrier_name} onChange={setBid('carrier_name')} className="input-field" placeholder="e.g., DHL Express" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="label-text" htmlFor="freight">Freight (₹)</label>
                    <input id="freight" type="number" min="0" step="0.01" value={bidForm.freight_charges} onChange={setBid('freight_charges')} className="input-field" placeholder="0.00" />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="origin">Origin (₹)</label>
                    <input id="origin" type="number" min="0" step="0.01" value={bidForm.origin_charges} onChange={setBid('origin_charges')} className="input-field" placeholder="0.00" />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="destination">Dest. (₹)</label>
                    <input id="destination" type="number" min="0" step="0.01" value={bidForm.destination_charges} onChange={setBid('destination_charges')} className="input-field" placeholder="0.00" />
                  </div>
                </div>
                <div className="p-3 bg-navy-800/60 rounded-xl text-center">
                  <p className="text-xs text-slate-500">Total Amount</p>
                  <p className="text-xl font-bold text-accent-emerald">₹{parseFloat(computedTotal()).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-text" htmlFor="transit">Transit (days)</label>
                    <input id="transit" type="number" min="1" value={bidForm.transit_time} onChange={setBid('transit_time')} className="input-field" placeholder="5" />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="validity">Quote Validity</label>
                    <input id="validity" type="date" value={bidForm.quote_validity} onChange={setBid('quote_validity')} className="input-field" />
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="btn-primary w-full flex items-center justify-center gap-2" id="submit-bid">
                  {submitting ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Submit Bid'}
                </button>
              </form>
            </div>
          ) : (
            <div className="glass-card p-5">
              <div className="text-center py-4">
                {!isActive && <p className="text-slate-500 text-sm">This auction is {rfq.status.replace('_', ' ')}.</p>}
                {isActive && !isSupplier && <p className="text-slate-500 text-sm">Only suppliers can submit bids.</p>}
                {isActive && isSupplier && rfq.created_by === user.id && <p className="text-slate-500 text-sm">You cannot bid on your own RFQ.</p>}
              </div>
            </div>
          )}

          {/* Quick Stats */}
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">Quick Stats</h3>
            <div className="space-y-3">
              <div className="flex justify-between"><span className="text-slate-500 text-sm">Total Bids</span><span className="text-white font-semibold">{bids.length}</span></div>
              <div className="flex justify-between"><span className="text-slate-500 text-sm">Lowest Bid</span><span className="text-accent-emerald font-semibold">{bids.length > 0 ? fmt(bids[0].total_amount) : '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500 text-sm">Highest Bid</span><span className="text-slate-300 font-semibold">{bids.length > 0 ? fmt(bids[bids.length - 1].total_amount) : '—'}</span></div>
              <div className="flex justify-between"><span className="text-slate-500 text-sm">Extensions</span><span className="text-amber-400 font-semibold">{logs.filter(l => l.event_type === 'time_extended').length}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
