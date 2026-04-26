const express = require('express');
const authenticate = require('../middleware/auth');
const { isSupplier } = require('../middleware/roles');
const { submitBid } = require('../services/auctionEngine');

const router = express.Router({ mergeParams: true });

/**
 * POST /api/rfqs/:id/bids — Submit a bid (supplier only)
 * Body: { carrier_name, freight_charges, origin_charges, destination_charges, transit_time, quote_validity }
 */
router.post('/', authenticate, isSupplier, async (req, res) => {
  try {
    const rfqId = parseInt(req.params.id);

    if (isNaN(rfqId)) {
      return res.status(400).json({ error: 'Invalid RFQ ID.' });
    }

    const result = await submitBid(rfqId, req.user.id, req.body);

    res.status(201).json({
      message: 'Bid submitted successfully.',
      bid: result.bid,
      extended: result.extended,
      extensionInfo: result.extensionInfo,
      leaderboard: result.leaderboard,
    });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Submit bid error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
