const express = require('express');
const db = require('../db');
const authenticate = require('../middleware/auth');
const { isBuyer } = require('../middleware/roles');

const router = express.Router();

/**
 * POST /api/rfqs — Create a new RFQ + auction config (buyer only)
 * Body: { name, bid_start_time, bid_close_time, forced_close_time, pickup_date, 
 *         trigger_window_minutes, extension_duration_minutes, extension_trigger }
 */
router.post('/', authenticate, isBuyer, async (req, res) => {
  const client = await db.getClient();

  try {
    const {
      name, bid_start_time, bid_close_time, forced_close_time, pickup_date,
      trigger_window_minutes, extension_duration_minutes, extension_trigger
    } = req.body;

    // ========== Validations ==========

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'RFQ name is required.' });
    }

    if (!bid_start_time || !bid_close_time || !forced_close_time || !pickup_date) {
      return res.status(400).json({ error: 'All date/time fields are required: bid_start_time, bid_close_time, forced_close_time, pickup_date.' });
    }

    const startTime = new Date(bid_start_time);
    const closeTime = new Date(bid_close_time);
    const forcedTime = new Date(forced_close_time);

    if (isNaN(startTime.getTime()) || isNaN(closeTime.getTime()) || isNaN(forcedTime.getTime())) {
      return res.status(400).json({ error: 'Invalid date/time format.' });
    }

    if (closeTime <= startTime) {
      return res.status(400).json({ error: 'Bid close time must be after bid start time.' });
    }

    if (forcedTime <= closeTime) {
      return res.status(400).json({ error: 'Forced close time must be after bid close time.' });
    }

    // Auction config validations
    if (!trigger_window_minutes || !extension_duration_minutes || !extension_trigger) {
      return res.status(400).json({ error: 'Auction config is required: trigger_window_minutes, extension_duration_minutes, extension_trigger.' });
    }

    const triggerWindow = parseInt(trigger_window_minutes);
    const extensionDuration = parseInt(extension_duration_minutes);

    if (isNaN(triggerWindow) || triggerWindow <= 0) {
      return res.status(400).json({ error: 'Trigger window must be a positive integer (minutes).' });
    }

    if (isNaN(extensionDuration) || extensionDuration <= 0) {
      return res.status(400).json({ error: 'Extension duration must be a positive integer (minutes).' });
    }

    if (!['bid_received', 'any_rank_change', 'l1_rank_change'].includes(extension_trigger)) {
      return res.status(400).json({ error: 'Extension trigger must be one of: bid_received, any_rank_change, l1_rank_change.' });
    }

    // ========== Create RFQ + Config in Transaction ==========

    await client.query('BEGIN');

    const rfqResult = await client.query(
      `INSERT INTO rfqs (name, bid_start_time, bid_close_time, forced_close_time, pickup_date, status, created_by)
       VALUES ($1, $2, $3, $4, $5, 'active', $6)
       RETURNING *`,
      [name.trim(), startTime, closeTime, forcedTime, pickup_date, req.user.id]
    );

    const rfq = rfqResult.rows[0];

    const configResult = await client.query(
      `INSERT INTO auction_configs (rfq_id, trigger_window_minutes, extension_duration_minutes, extension_trigger)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [rfq.id, triggerWindow, extensionDuration, extension_trigger]
    );

    await client.query('COMMIT');

    res.status(201).json({
      rfq,
      config: configResult.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create RFQ error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  } finally {
    client.release();
  }
});

/**
 * GET /api/rfqs — List all RFQs with their current lowest bid
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.*,
              u.name as creator_name,
              (SELECT MIN(b.total_amount) FROM bids b WHERE b.rfq_id = r.id) as lowest_bid,
              (SELECT COUNT(*) FROM bids b WHERE b.rfq_id = r.id) as bid_count
       FROM rfqs r
       JOIN users u ON u.id = r.created_by
       ORDER BY r.created_at DESC`
    );

    res.json(result.rows);
  } catch (err) {
    console.error('List RFQs error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * GET /api/rfqs/:id — Full RFQ detail with config, bids (ranked), and activity logs
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch RFQ
    const rfqResult = await db.query(
      `SELECT r.*, u.name as creator_name
       FROM rfqs r
       JOIN users u ON u.id = r.created_by
       WHERE r.id = $1`,
      [id]
    );

    if (rfqResult.rows.length === 0) {
      return res.status(404).json({ error: 'RFQ not found.' });
    }

    const rfq = rfqResult.rows[0];

    // Fetch auction config
    const configResult = await db.query(
      `SELECT * FROM auction_configs WHERE rfq_id = $1`,
      [id]
    );

    // Fetch bids (ranked by total_amount ASC)
    const bidsResult = await db.query(
      `SELECT b.*, u.name as supplier_name
       FROM bids b
       JOIN users u ON u.id = b.supplier_id
       WHERE b.rfq_id = $1
       ORDER BY b.rank ASC, b.submitted_at ASC`,
      [id]
    );

    // Fetch activity logs
    const logsResult = await db.query(
      `SELECT * FROM activity_logs WHERE rfq_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    res.json({
      rfq,
      config: configResult.rows[0] || null,
      bids: bidsResult.rows,
      logs: logsResult.rows,
    });
  } catch (err) {
    console.error('Get RFQ detail error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
