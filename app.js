const express = require('express');
const path = require('path');
const bodyParser = require('body-parser');
const dashboardRouter = require('./routes/dashboard');
const apiRouter = require('./routes/api');
const app = express();

app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

// Log ALL requests
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`, req.body);
  next();
});

app.get('/', (_req, res) => res.redirect('/dashboard'));
app.use('/dashboard', dashboardRouter);
app.use('/api', apiRouter);

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
