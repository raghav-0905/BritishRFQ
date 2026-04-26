const cron = require('node-cron');
const db = require('../db');

/**
 * Cron Job — Auction Auto-Closer
 * 
 * Runs every minute. Checks all active RFQs:
 *   - If now > forced_close_time → status = 'force_closed'
 *   - Else if now > bid_close_time → status = 'closed'
 */
function startCronJob() {
  cron.schedule('* * * * *', async () => {
    try {
      const now = new Date();

      // Fetch all active RFQs
      const result = await db.query(
        `SELECT id, bid_close_time, forced_close_time FROM rfqs WHERE status = 'active'`
      );

      for (const rfq of result.rows) {
        const bidClose = new Date(rfq.bid_close_time);
        const forcedClose = new Date(rfq.forced_close_time);

        if (now > forcedClose) {
          // Force close — immutable ceiling reached
          await db.query(
            `UPDATE rfqs SET status = 'force_closed' WHERE id = $1`,
            [rfq.id]
          );
          await db.query(
            `INSERT INTO activity_logs (rfq_id, event_type, description)
             VALUES ($1, 'force_closed', $2)`,
            [rfq.id, `Auction force-closed. Forced close time (${forcedClose.toISOString()}) has passed.`]
          );
          console.log(`[CRON] RFQ ${rfq.id} force-closed.`);

        } else if (now > bidClose) {
          // Normal close — bidding period ended
          await db.query(
            `UPDATE rfqs SET status = 'closed' WHERE id = $1`,
            [rfq.id]
          );
          await db.query(
            `INSERT INTO activity_logs (rfq_id, event_type, description)
             VALUES ($1, 'closed', $2)`,
            [rfq.id, `Auction closed. Bid close time (${bidClose.toISOString()}) has passed.`]
          );
          console.log(`[CRON] RFQ ${rfq.id} closed.`);
        }
      }
    } catch (err) {
      console.error('[CRON] Error checking auctions:', err);
    }
  });

  console.log('[CRON] Auction closer started — checking every minute.');
}

module.exports = { startCronJob };
