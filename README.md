# 🚗 AutoMarket Pro - Sistema de Gestión de Concesionaria

### 📝 Descripción del Proyecto
AutoMarket Pro es una solución Full Stack diseñada para el control integral de compra y venta de vehículos usados. El sistema permite la gestión atómica de vendedores (proveedores), clientes finales e inventario, cumpliendo con estrictas reglas de negocio y estándares de normalización de bases de datos.

---

## 🏗️ Arquitectura y Normalización

El proyecto implementa un modelo relacional en **MySQL** diseñado bajo los principios de las **Tres Formas Normales (3FN)**:

1.  **1FN (Atomicidad):** Cada columna contiene valores indivisibles. Se eliminaron atributos multivaluados.
2.  **2FN (Dependencias Funcionales):** Se crearon las tablas `vendedores` y `clientes` de forma independiente para evitar que los datos personales se repliquen en cada transacción de vehículo.
3.  **3FN (Dependencias Transitivas):** Se eliminaron las columnas de datos calculados. El **Margen de Ganancia** se calcula dinámicamente mediante consultas, garantizando la integridad de los datos.



---

## 💻 Stack Tecnológico

* **Backend:** Node.js con Express.js.
* **Base de Datos Relacional:** MySQL (Almacenamiento de inventario y transacciones).
* **Base de Datos NoSQL:** MongoDB (Logs de auditoría para vehículos eliminados).
* **Gestión de Archivos:** Multer (Middleware para procesamiento de archivos CSV).
* **Frontend:** HTML5, CSS3 (Bootstrap 5) y JavaScript Vanilla.

---

## 📊 Consulta de Rentabilidad (Margen de Ganancia)

Para cumplir con el requisito de la **3FN**, la ganancia por cada vehículo se calcula "al vuelo" mediante el siguiente JOIN, evitando el almacenamiento de datos redundantes:

sql:
SELECT 
    v.placa_vehiculo, 
    v.marca, 
    v.modelo, 
    v.precio_compra, 
    o.precio_venta,
    (o.precio_venta - v.precio_compra) AS ganancia_neta,
    ROUND(((o.precio_venta - v.precio_compra) / v.precio_compra) * 100, 2) AS porcentaje_rentabilidad
FROM vehiculos v
JOIN operaciones o ON v.placa_vehiculo = o.placa_vehiculo
WHERE o.estado_operacion = 'Comprado_vendido';

# 📂 Estructura del Proyecto

AutoMarket/
├── config/           # Conexiones a DB (MySQL y MongoDB)
├── controllers/      # Lógica de negocio y CRUD
├── models/           # Esquemas de MongoDB (Auditoría)
├── public/           # Frontend (HTML, JS, CSS)
├── routes/           # Definición de Endpoints API
├── uploads/          # Almacenamiento temporal de CSVs
├── .env              # Variables de entorno
├── app.js            # Punto de entrada del servidor
└── package.json      # Dependencias del proyecto

## 📚 Investigación: Multer y Middlewares

* Middleware: Funciones que se ejecutan durante el ciclo de vida de una petición al servidor. Multer actúa como middleware para interceptar y procesar archivos antes de que lleguen a la lógica del controlador.

* Multipart/form-data: Protocolo necesario para el envío de datos binarios (archivos) a través de formularios HTTP.

* DiskStorage vs MemoryStorage:

    * DiskStorage: Guarda archivos físicamente en el servidor (uploads/). Es la opción elegida en este proyecto por su estabilidad con archivos de gran tamaño.

    * MemoryStorage: Mantiene el archivo en la RAM como un buffer, ideal para procesamientos rápidos que no requieren persistencia.

# 🚀 Instalación y Uso

1. Clonar el repositorio.

2. Configurar el .env con tus credenciales de MySQL y MongoDB Atlas.

3. Instalar dependencias:

    * npm install

4. Ejecutar el servidor: 

    * node app.js

5. Cargar el CSV: 

    * Utilice el panel de administración para subir el archivo vehiculos_mock_data.csv.

Desarrollado por: Hugo Perez - Clan: Thompson - Taller de Base de Datos - 2026