const db = require('../config/db');
const VehicleLog = require('../models/VehicleLog');

const vehicleController = {
    // 1. MIGRACIÓN DEL CSV A MYSQL (NORMALIZADA)
    migrateVehicles: async (req, res) => {
        const csv = require('csv-parser');
        const fs = require('fs');
        const results = [];

        fs.createReadStream(req.file.path)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', async () => {
                const connection = await db.getConnection(); // Para usar transacciones
                try {
                    await connection.beginTransaction();

                    for (let v of results) {
                        // A. Insertar o Ignorar Vendedor en 'personas'
                        await connection.execute(
                            `INSERT IGNORE INTO vendedores (num_doc_vendedor, tipo_doc_vendedor, nombre_vendedor, apellido_vendedor, telefonos_vendedor, ciudad_vendedor) 
                            VALUES (?, ?, ?, ?, ?, ?)`,
                            [v.num_doc_vendedor, v.tipo_doc_vendedor, v.nombre_vendedor, v.apellido_vendedor, v.telefonos_vendedor, v.ciudad_vendedor]
                        );

                        // B. Insertar o Ignorar Comprador en 'personas' (si existe en la fila)
                        if (v.num_doc_comprador) {
                            await connection.execute(
                                `INSERT IGNORE INTO clientes (num_doc_comprador, tipo_doc_comprador, nombre_comprador, apellido_comprador, telefono_comprador, ciudad_comprador) 
                                VALUES (?, ?, ?, ?, ?, ?)`,
                                [v.num_doc_comprador, v.tipo_doc_comprador, v.nombre_comprador, v.apellido_comprador, v.telefono_comprador, v.ciudad_comprador]
                            );
                        }

                        // C. Insertar Vehículo
                        await connection.execute(
                            `INSERT INTO vehiculos (placa_vehiculo, marca, modelo, anio, color, tipo_carroceria, precio_compra, estado_vehiculo) 
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                            [v.placa_vehiculo, v.marca, v.modelo, v.año, v.color, v.tipo_carroceria, v.precio_compra, v.estado_vehiculo]
                        );

                        // D. Insertar Operación
                        await connection.execute(
                            `INSERT INTO operaciones (placa_vehiculo, doc_vendedor, doc_comprador, nombre_asesor, fecha_compra_empresa, fecha_venta_empresa, precio_venta, estado_operacion) 
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                            [
                                v.placa_vehiculo,
                                v.num_doc_vendedor,
                                v.num_doc_comprador || null,
                                v.nombre_asesor,
                                v.fecha_compra_empresa || null,
                                v.fecha_venta_empresa || null,
                                v.precio_venta || 0,
                                v.estado_operacion
                            ]
                        );
                    }

                    await connection.commit();
                    res.json({ message: "¡AutoMarket: 100 registros normalizados con éxito!" });
                } catch (error) {
                    await connection.rollback();
                    console.error(error);
                    res.status(500).json({ error: error.message });
                } finally {
                    connection.release();
                }
            });
    },

    createVehicle: async (req, res) => {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();
            const { placa_vehiculo, marca, modelo, anio, color, precio_compra, estado_vehiculo, num_doc_vendedor } = req.body;

            // 1. Insertar Vehículo
            await conn.execute(
                `INSERT INTO vehiculos (placa_vehiculo, marca, modelo, anio, color, precio_compra, estado_vehiculo) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [placa_vehiculo, marca, modelo, anio, color, precio_compra, estado_vehiculo]
            );

            // 2. Crear Operación inicial (Solo compra)
            await conn.execute(
                `INSERT INTO operaciones (placa_vehiculo, doc_vendedor, fecha_compra_empresa, estado_operacion) 
                VALUES (?, ?, NOW(), 'Solo_compra')`,
                [placa_vehiculo, num_doc_vendedor]
            );

            await conn.commit();
            res.json({ message: "Vehículo registrado manualmente con éxito" });
        } catch (error) {
            await conn.rollback();
            res.status(500).json({ error: error.message });
        } finally { conn.release(); }
    },

    getVehicleByPlaca: async (req, res) => {
        try {
            const { placa } = req.params;
            // IMPORTANTE: Verifica que la columna se llame placa_vehiculo
            const [rows] = await db.execute('SELECT * FROM vehiculos WHERE placa_vehiculo = ?', [placa]);

            if (rows.length > 0) {
                res.json(rows[0]);
            } else {
                res.status(404).json({ message: "Vehículo no encontrado" });
            }
        } catch (e) {
            res.status(500).json({ error: e.message });
        }
    },

    // Obtener todos los vehículos para el Dashboard
    getAllVehicles: async (req, res) => {
        try {
            const { estado } = req.query;

            // Consultamos la tabla vehiculos unida con operaciones
            let sql = `
            SELECT v.*, o.estado_operacion 
            FROM vehiculos v
            LEFT JOIN operaciones o ON v.placa_vehiculo = o.placa_vehiculo
        `;

            const params = [];
            // Si el usuario eligió un filtro (Solo_compra o Comprado_vendido)
            if (estado) {
                sql += " WHERE o.estado_operacion = ?";
                params.push(estado);
            }

            const [rows] = await db.execute(sql, params);
            res.json(rows);
        } catch (e) {
            console.error("Error al filtrar:", e);
            res.status(500).json({ error: e.message });
        }
    },

    // En vehicleController.js añadir:
    updateVehicle: async (req, res) => {
        try {
            const { placa } = req.params;
            const { color, estado_vehiculo, precio_compra } = req.body;
            await db.execute(
                'UPDATE vehiculos SET color = ?, estado_vehiculo = ?, precio_compra = ? WHERE placa_vehiculo = ?',
                [color, estado_vehiculo, precio_compra, placa]
            );
            res.json({ message: "Vehículo actualizado con éxito" });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    // 2. ELIMINAR CON AUDITORÍA (MYSQL -> MONGODB)
    deleteVehicle: async (req, res) => {
        try {
            const { placa } = req.params;

            // Buscar datos para el LOG antes de borrar
            const [rows] = await db.execute('SELECT * FROM vehiculos WHERE placa_vehiculo = ?', [placa]);
            if (rows.length === 0) return res.status(404).json({ error: "Vehículo no encontrado" });

            // Guardar en MongoDB (Auditoría AutoMarket)
            const log = new VehicleLog({
                placa: rows[0].placa_vehiculo,
                detalle: rows[0],
                fecha_eliminacion: new Date(),
                usuario: "Admin_AutoMarket"
            });
            await log.save();

            // Borrar de MySQL (Se borra de operaciones por ON DELETE CASCADE o manualmente)
            await db.execute('DELETE FROM operaciones WHERE placa_vehiculo = ?', [placa]);
            await db.execute('DELETE FROM vehiculos WHERE placa_vehiculo = ?', [placa]);

            res.json({ message: "Vehículo auditado y eliminado de AutoMarket" });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    updateVehicle: async (req, res) => {
        try {
            const { placa } = req.params;
            const { marca, modelo, anio, color, precio_compra } = req.body;

            await db.execute(
                `UPDATE vehiculos SET marca = ?, modelo = ?, anio = ?, color = ?, precio_compra = ? 
            WHERE placa_vehiculo = ?`,
                [marca, modelo, anio, color, precio_compra, placa]
            );

            res.json({ message: "¡Vehículo actualizado correctamente!" });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    },

    getStats: async (req, res) => {
        try {
            // TOP 5 VENDEDORES: Ranking por volumen de autos entregados
            const [sellers] = await db.execute(`
            SELECT 
                v.num_doc_vendedor, 
                CONCAT(v.nombre_vendedor, ' ', v.apellido_vendedor) AS nombre_completo,
                COUNT(o.id_operacion) AS total_autos
            FROM vendedores v
            INNER JOIN operaciones o ON v.num_doc_vendedor = o.doc_vendedor
            GROUP BY v.num_doc_vendedor, v.nombre_vendedor, v.apellido_vendedor
            ORDER BY total_autos DESC, nombre_completo ASC
            LIMIT 5
        `);

            // TOP 5 COMPRADORES: Ranking por inversión total en AutoMarket
            const [clients] = await db.execute(`
            SELECT 
                c.num_doc_comprador, 
                CONCAT(c.nombre_comprador, ' ', c.apellido_comprador) AS nombre_completo,
                SUM(o.precio_venta) AS total_invertido
            FROM clientes c
            INNER JOIN operaciones o ON c.num_doc_comprador = o.doc_comprador
            WHERE o.estado_operacion = 'Comprado_vendido'
            GROUP BY c.num_doc_comprador, c.nombre_comprador, c.apellido_comprador
            ORDER BY total_invertido DESC 
            LIMIT 5
        `);

            res.json({ sellers, clients });
        } catch (e) {
            console.error("Error en getStats con Operaciones:", e);
            res.status(500).json({ error: e.message });
        }
    }
};

module.exports = vehicleController;