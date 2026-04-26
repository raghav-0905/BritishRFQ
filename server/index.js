require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { startCronJob } = require('./services/cronJob');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/rfqs', require('./routes/rfqs'));
app.use('/api/rfqs/:id/bids', require('./routes/bids'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Start cron job
startCronJob();

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 British Auction RFQ Server running on http://localhost:${PORT}`);
  console.log(`📊 API available at http://localhost:${PORT}/api\n`);
});
