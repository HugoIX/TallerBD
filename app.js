const express = require('express');
const path = require('path');
const { connectMongo } = require('./config/mongo');
const apiRoutes = require('./routes/api');

const app = express();
app.use(express.json());

// Conectar a MongoDB
connectMongo(); 

app.use(express.static(path.join(__dirname, 'public')));
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 AutoMarket corriendo en http://localhost:${PORT}`);
});