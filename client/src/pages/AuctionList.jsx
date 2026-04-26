import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import CountdownTimer from '../components/CountdownTimer';

export default function AuctionList() {
  const { api, user } = useAuth();
  const [rfqs, setRfqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRFQs = async () => {
    try {
      const res = await api.get('/rfqs');
      setRfqs(res.data);
      setError('');
    } catch (err) {
      setError('Failed to load auctions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRFQs();
    const interval = setInterval(fetchRFQs, 30000);
    return () => clearInterval(interval);
  }, []);

  const fmt = (val) => val == null ? '—' : `₹${parseFloat(val).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const fmtDate = (ts) => !ts ? '—' : new Date(ts).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Auctions</h1>
          <p className="text-slate-500 text-sm mt-1">{rfqs.length} auction(s) • Auto-refreshes every 30s</p>
        </div>
        {user.role === 'buyer' && (
          <Link to="/auctions/new" className="btn-primary flex items-center gap-2" id="create-rfq-btn">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            Create RFQ
          </Link>
        )}
      </div>

      {error && <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">{error}</div>}

      {rfqs.length === 0 ? (
        <div className="glass-card p-16 text-center">
          <h3 className="text-lg font-semibold text-slate-400 mb-2">No auctions yet</h3>
          <p className="text-sm text-slate-500">{user.role === 'buyer' ? 'Create your first RFQ.' : 'Check back soon.'}</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead><tr><th>RFQ Name</th><th>Status</th><th>Lowest Bid</th><th>Bids</th><th>Time Left</th><th>Close Time</th><th>Forced Close</th><th></th></tr></thead>
              <tbody>
                {rfqs.map((rfq, i) => (
                  <tr key={rfq.id} className="animate-slide-up" style={{ animationDelay: `${i * 60}ms` }}>
                    <td><p className="font-medium text-white">{rfq.name}</p><p className="text-xs text-slate-500">by {rfq.creator_name}</p></td>
                    <td><StatusBadge status={rfq.status} /></td>
                    <td><span className={`font-semibold ${rfq.lowest_bid ? 'text-accent-emerald' : 'text-slate-500'}`}>{fmt(rfq.lowest_bid)}</span></td>
                    <td><span className="text-slate-300 font-medium">{rfq.bid_count || 0}</span></td>
                    <td>{rfq.status === 'active' ? <CountdownTimer targetTime={rfq.bid_close_time} compact /> : <span className="text-xs text-slate-500">—</span>}</td>
                    <td className="text-xs text-slate-400">{fmtDate(rfq.bid_close_time)}</td>
                    <td className="text-xs text-slate-500">{fmtDate(rfq.forced_close_time)}</td>
                    <td><Link to={`/auctions/${rfq.id}`} className="text-sm text-accent-cyan hover:text-accent-cyan/80 font-medium">View →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
