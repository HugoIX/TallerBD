const mongoose = require('mongoose');

const VehicleLogSchema = new mongoose.Schema({
    placa: String,
    detalle: Object,
    fecha_eliminacion: Date,
    usuario: String
});

module.exports = mongoose.model('VehicleLog', VehicleLogSchema);