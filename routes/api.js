const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const vehicleController = require('../controllers/vehicleController');
router.get('/stats', vehicleController.getStats);

// Configuración de Multer para el CSV
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage });

// Endpoints de AutoMarket
router.get('/stats', vehicleController.getStats); // <--- ESTA ES LA QUE FALTA
router.post('/migrate', upload.single('archivo'), vehicleController.migrateVehicles);
router.get('/vehicles', vehicleController.getAllVehicles);
router.delete('/vehicles/:placa', vehicleController.deleteVehicle);
router.put('/vehicles/:placa', vehicleController.updateVehicle);
router.get('/vehicles/:placa', vehicleController.getVehicleByPlaca);

module.exports = router;