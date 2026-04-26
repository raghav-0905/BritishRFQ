const db = require('../db');

/**
 * Auction Engine — Core bid submission + extension logic
 * 
 * All operations run inside a single PostgreSQL transaction for atomicity.
 * This ensures bid save + rank update + extension check are all-or-nothing.
 */

/**
 * Submit a bid for an RFQ
 * @param {number} rfqId - The RFQ to bid on
 * @param {number} supplierId - The supplier placing the bid
 * @param {object} bidData - { carrier_name, freight_charges, origin_charges, destination_charges, transit_time, quote_validity }
 * @returns {object} { bid, extended, extensionInfo }
 */
async function submitBid(rfqId, supplierId, bidData) {
  const client = await db.getClient();

  try {
    await client.query('BEGIN');

    // =============================================
    // 1. Lock and fetch RFQ + config
    // =============================================
    const rfqResult = await client.query(
      `SELECT r.*, ac.trigger_window_minutes, ac.extension_duration_minutes, ac.extension_trigger
       FROM rfqs r
       JOIN auction_configs ac ON ac.rfq_id = r.id
       WHERE r.id = $1
       FOR UPDATE OF r`,
      [rfqId]
    );

    if (rfqResult.rows.length === 0) {
      throw { status: 404, message: 'RFQ not found.' };
    }

    const rfq = rfqResult.rows[0];

    // =============================================
    // 2. Validate auction state
    // =============================================
    if (rfq.status !== 'active') {
      throw { status: 400, message: `Auction is not active. Current status: ${rfq.status}` };
    }

    const now = new Date();
    const bidStart = new Date(rfq.bid_start_time);
    const bidClose = new Date(rfq.bid_close_time);

    if (now < bidStart) {
      throw { status: 400, message: 'Auction has not started yet.' };
    }

    if (now > bidClose) {
      throw { status: 400, message: 'Auction bidding period has ended.' };
    }

    // Supplier cannot bid on their own RFQ
    if (rfq.created_by === supplierId) {
      throw { status: 403, message: 'You cannot bid on your own RFQ.' };
    }

    // =============================================
    // 3. Validate bid data
    // =============================================
    const { carrier_name, freight_charges, origin_charges, destination_charges, transit_time, quote_validity } = bidData;

    if (!carrier_name || carrier_name.trim() === '') {
      throw { status: 400, message: 'Carrier name is required.' };
    }

    const freight = parseFloat(freight_charges);
    const origin = parseFloat(origin_charges);
    const destination = parseFloat(destination_charges);
    const transit = parseInt(transit_time);

    if (isNaN(freight) || freight < 0) throw { status: 400, message: 'Freight charges must be a non-negative number.' };
    if (isNaN(origin) || origin < 0) throw { status: 400, message: 'Origin charges must be a non-negative number.' };
    if (isNaN(destination) || destination < 0) throw { status: 400, message: 'Destination charges must be a non-negative number.' };
    if (isNaN(transit) || transit <= 0) throw { status: 400, message: 'Transit time must be a positive integer.' };
    if (!quote_validity) throw { status: 400, message: 'Quote validity date is required.' };

    const total_amount = parseFloat((freight + origin + destination).toFixed(2));

    // =============================================
    // 4. Snapshot current ranks (for extension trigger evaluation)
    // =============================================
    const oldRanksResult = await client.query(
      `SELECT id, supplier_id, rank, total_amount FROM bids WHERE rfq_id = $1 ORDER BY total_amount ASC`,
      [rfqId]
    );
    const oldRanks = oldRanksResult.rows;
    const oldL1SupplierId = oldRanks.length > 0 ? oldRanks[0].supplier_id : null;

    // =============================================
    // 5. Insert the new bid
    // =============================================
    const bidInsert = await client.query(
      `INSERT INTO bids (rfq_id, supplier_id, carrier_name, freight_charges, origin_charges, destination_charges, total_amount, transit_time, quote_validity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [rfqId, supplierId, carrier_name.trim(), freight, origin, destination, total_amount, transit, quote_validity]
    );
    const newBid = bidInsert.rows[0];

    // =============================================
    // 6. Re-rank ALL bids for this RFQ
    // =============================================
    await client.query(
      `UPDATE bids SET rank = sub.new_rank
       FROM (
         SELECT id, RANK() OVER (ORDER BY total_amount ASC) as new_rank
         FROM bids WHERE rfq_id = $1
       ) sub
       WHERE bids.id = sub.id AND bids.rfq_id = $1`,
      [rfqId]
    );

    // Fetch updated ranks
    const newRanksResult = await client.query(
      `SELECT id, supplier_id, rank, total_amount FROM bids WHERE rfq_id = $1 ORDER BY rank ASC`,
      [rfqId]
    );
    const newRanks = newRanksResult.rows;
    const newL1SupplierId = newRanks.length > 0 ? newRanks[0].supplier_id : null;

    // Get the submitted bid's new rank
    const submittedBidRank = newRanks.find(b => b.id === newBid.id);
    newBid.rank = submittedBidRank ? submittedBidRank.rank : null;

    // =============================================
    // 7. Log bid submission
    // =============================================
    await client.query(
      `INSERT INTO activity_logs (rfq_id, event_type, description)
       VALUES ($1, 'bid_submitted', $2)`,
      [rfqId, `Bid submitted by supplier ${supplierId} — Total: ₹${total_amount}, Rank: L${newBid.rank}`]
    );

    // =============================================
    // 8. Check extension trigger
    // =============================================
    let extended = false;
    let extensionInfo = null;

    const triggerWindowMs = rfq.trigger_window_minutes * 60 * 1000;
    const triggerStart = new Date(bidClose.getTime() - triggerWindowMs);
    const isInTriggerWindow = now >= triggerStart;

    if (isInTriggerWindow) {
      let shouldExtend = false;
      let extensionReason = '';

      switch (rfq.extension_trigger) {
        case 'bid_received':
          shouldExtend = true;
          extensionReason = 'New bid received within trigger window.';
          break;

        case 'any_rank_change': {
          // Check if ANY supplier's rank changed
          let rankChanged = false;
          // New bid always means a rank change if it's a new entry
          if (oldRanks.length < newRanks.length) {
            // Check if existing bids' ranks changed
            for (const oldBid of oldRanks) {
              const newBidEntry = newRanks.find(b => b.id === oldBid.id);
              if (newBidEntry && newBidEntry.rank !== oldBid.rank) {
                rankChanged = true;
                break;
              }
            }
            // If the new bid inserted itself anywhere other than last, ranks changed
            if (!rankChanged && newBid.rank <= oldRanks.length) {
              rankChanged = true;
            }
          }
          if (rankChanged) {
            shouldExtend = true;
            extensionReason = 'Rank change detected within trigger window.';
          }
          break;
        }

        case 'l1_rank_change': {
          // Extend only if the L1 (lowest bid) supplier changed
          if (oldL1SupplierId !== newL1SupplierId) {
            shouldExtend = true;
            extensionReason = `L1 rank changed from supplier ${oldL1SupplierId || 'none'} to supplier ${newL1SupplierId}.`;
          }
          break;
        }
      }

      if (shouldExtend) {
        const extensionMs = rfq.extension_duration_minutes * 60 * 1000;
        const forcedClose = new Date(rfq.forced_close_time);
        const proposedNewClose = new Date(bidClose.getTime() + extensionMs);
        const newCloseTime = proposedNewClose > forcedClose ? forcedClose : proposedNewClose;

        // Only extend if new close time is actually later
        if (newCloseTime > bidClose) {
          await client.query(
            `UPDATE rfqs SET bid_close_time = $1 WHERE id = $2`,
            [newCloseTime, rfqId]
          );

          await client.query(
            `INSERT INTO activity_logs (rfq_id, event_type, description, old_close_time, new_close_time)
             VALUES ($1, 'time_extended', $2, $3, $4)`,
            [rfqId, extensionReason, bidClose, newCloseTime]
          );

          extended = true;
          extensionInfo = {
            reason: extensionReason,
            old_close_time: bidClose,
            new_close_time: newCloseTime,
          };
        }
      }
    }

    await client.query('COMMIT');

    return {
      bid: newBid,
      extended,
      extensionInfo,
      leaderboard: newRanks,
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { submitBid };
