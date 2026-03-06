// ==========================================
// 1. VARIABLES GLOBALES E INICIO
// ==========================================
let allVehicles = [];
const vehicleModal = new bootstrap.Modal(document.getElementById('modalVehicle'));

document.addEventListener('DOMContentLoaded', () => {
    loadVehicles();
});

// ==========================================
// 2. CARGA DE DATOS (API)
// ==========================================
async function loadVehicles() {
    try {
        const res = await fetch('/api/vehicles');
        allVehicles = await res.json();
        renderTable(allVehicles);
    } catch (err) {
        console.error("Error al cargar vehículos:", err);
    }
}

async function loadPeople() {
    try {
        const res = await fetch('/api/stats');
        const data = await res.json();

        // Renderizar Vendedores
        const sTable = document.getElementById('sellerTable');
        sTable.innerHTML = data.sellers.map((s, index) => {
            // Si el total es null o 0, ponemos 0
            const cantidad = s.total_autos || 0;

            return `
            <tr>
                <td class="align-middle">
                    <div class="d-flex align-items-center">
                        <div class="badge ${index === 0 ? 'bg-warning' : 'bg-dark'} rounded-circle me-3" style="width: 25px; height: 25px; display: flex; align-items: center; justify-content: center;">
                            ${index + 1}
                        </div>
                        <div>
                            <div class="fw-bold">${s.nombre_completo}</div>
                            <small class="text-muted" style="font-size: 0.7rem;">ID: ${s.num_doc_vendedor}</small>
                        </div>
                    </div>
                </td>
                <td class="text-end align-middle">
                    <span class="badge ${cantidad > 1 ? 'bg-info' : 'bg-light text-dark'} border">
                        ${cantidad} ${cantidad === 1 ? 'Vehículo' : 'Vehículos'}
                    </span>
                </td>
            </tr>`;
        }).join('');

        // Renderizar Clientes (Top por inversión)
        const cList = document.getElementById('customerList');
        cList.innerHTML = data.clients.map((c, index) => `
        <div class="list-group-item d-flex justify-content-between align-items-center border-start border-4 ${index === 0 ? 'border-success' : 'border-light'}">
            <div>
                <div class="fw-bold">${c.nombre_completo}</div>
                <small class="text-muted">CC: ${c.num_doc_comprador}</small>
            </div>
            <div class="text-end">
                <div class="fw-bold text-success">$${parseFloat(c.total_invertido).toLocaleString()}</div>
                <small class="text-muted" style="font-size: 0.7rem;">Inversión Total</small>
            </div>
        </div>
        `).join('');
    } catch (error) {
        console.error("Error cargando personas:", error);
    }
}

// ==========================================
// 3. RENDERIZADO Y DINAMISMO
// ==========================================
function renderTable(data) {
    const table = document.getElementById('vehicleTable');
    table.innerHTML = '';
    let totalProfit = 0;
    let pendingVenta = 0;

    data.forEach(v => {
        const profit = parseFloat(v.ganancia_calculada) || 0;
        if (v.estado_operacion === 'Solo_compra') pendingVenta++;
        else totalProfit += profit;

        const profitClass = profit >= 0 ? 'text-success' : 'text-danger';
        const badgeColor = v.estado_operacion === 'Solo_compra' ? 'warning' : 'success';

        table.innerHTML += `
            <tr>
                <td>
                    <div class="fw-bold text-primary">${v.placa_vehiculo}</div>
                    <small class="text-muted text-uppercase">${v.marca} ${v.modelo}</small>
                </td>
                <td>
                    <div>${v.anio}</div>
                    <small class="badge bg-secondary text-capitalize">${v.color}</small>
                </td>
                <td>$${parseFloat(v.precio_compra).toLocaleString()}</td>
                <td>
                    <div class="fw-bold">$${(parseFloat(v.precio_venta) || 0).toLocaleString()}</div>
                    <span class="badge bg-${badgeColor}" style="font-size: 0.7rem;">${v.estado_operacion}</span>
                </td>
                <td class="${profitClass} fw-bold">$${profit.toLocaleString()}</td>
                <td class="text-center">
                    <div class="btn-group">
                        <button class="btn btn-outline-primary btn-sm" onclick="prepareEdit('${v.placa_vehiculo}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-outline-danger btn-sm" onclick="deleteVehicle('${v.placa_vehiculo}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>`;
    });

    // Actualizar Dashboard
    document.getElementById('statTotal').innerText = data.length;
    document.getElementById('statProfit').innerText = `$${totalProfit.toLocaleString()}`;
    document.getElementById('statPending').innerText = pendingVenta;
    document.getElementById('totalCount').innerText = `${data.length} Carros`;

    // Actualizar Filtro de Marcas (Fuera del loop para velocidad)
    updateBrandFilter();
}

function updateBrandFilter() {
    const selectMarca = document.getElementById('filterMarca');
    const currentSelection = selectMarca.value;
    const marcas = [...new Set(allVehicles.map(v => v.marca))].sort();

    selectMarca.innerHTML = '<option value="">Todas las marcas</option>';
    marcas.forEach(m => {
        const selected = m === currentSelection ? 'selected' : '';
        selectMarca.innerHTML += `<option value="${m}" ${selected}>${m}</option>`;
    });
}

function filterData() {
    const placaTxt = document.getElementById('filterPlaca').value.toUpperCase();
    const marcaTxt = document.getElementById('filterMarca').value;
    const estadoTxt = document.getElementById('filterEstado').value;

    const filtered = allVehicles.filter(v => {
        const matchPlaca = v.placa_vehiculo.toUpperCase().includes(placaTxt);
        const matchMarca = marcaTxt === "" || v.marca === marcaTxt;
        const matchEstado = estadoTxt === "" || v.estado_operacion === estadoTxt;
        return matchPlaca && matchMarca && matchEstado;
    });

    renderTable(filtered);
}

// ==========================================
// 4. GESTIÓN DE MODAL (CREATE / EDIT)
// ==========================================
function prepareCreate() {
    document.getElementById('vehicleForm').reset();
    document.getElementById('formPlaca').disabled = false;
    document.getElementById('editMode').value = "false";
    document.getElementById('modalTitle').innerText = "Nuevo Registro de Vehículo";

    if (document.getElementById('vendedorField')) {
        document.getElementById('vendedorField').style.display = "block";
    }
    vehicleModal.show();
}

async function prepareEdit(placa) {
    try {
        const res = await fetch(`/api/vehicles/${placa}`);
        if (!res.ok) throw new Error("Error al obtener datos");
        const v = await res.json();

        document.getElementById('formPlaca').value = v.placa_vehiculo;
        document.getElementById('formPlaca').disabled = true;
        document.getElementById('formMarca').value = v.marca;
        document.getElementById('formModelo').value = v.modelo;
        document.getElementById('formAnio').value = v.anio;
        document.getElementById('formColor').value = v.color;
        document.getElementById('formPrecio').value = v.precio_compra;

        document.getElementById('editMode').value = "true";
        document.getElementById('modalTitle').innerText = "Editar Información Técnica";

        if (document.getElementById('vendedorField')) {
            document.getElementById('vendedorField').style.display = "none";
        }
        vehicleModal.show();
    } catch (err) {
        alert("⚠️ Error: " + err.message);
    }
}

// ==========================================
// 5. ACCIONES (SAVE / DELETE / CSV)
// ==========================================
document.getElementById('vehicleForm').onsubmit = async (e) => {
    e.preventDefault();

    const isEdit = document.getElementById('editMode').value === "true";
    const placa = document.getElementById('formPlaca').value;

    const vehicleData = {
        placa_vehiculo: placa,
        marca: document.getElementById('formMarca').value,
        modelo: document.getElementById('formModelo').value,
        anio: document.getElementById('formAnio').value,
        color: document.getElementById('formColor').value,
        precio_compra: document.getElementById('formPrecio').value,
        num_doc_vendedor: document.getElementById('formDocVendedor')?.value || null
    };

    const url = isEdit ? `/api/vehicles/${placa}` : '/api/vehicles';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vehicleData)
    });

    if (res.ok) {
        vehicleModal.hide();
        loadVehicles();
        alert(isEdit ? "✅ Registro actualizado" : "✅ Registro creado");
    } else {
        alert("❌ Error al guardar los datos");
    }
};

async function deleteVehicle(placa) {
    if (confirm(`¿Seguro que deseas eliminar y auditar el vehículo ${placa}?`)) {
        await fetch(`/api/vehicles/${placa}`, { method: 'DELETE' });
        loadVehicles();
    }
}

document.getElementById('uploadForm').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('archivo', document.getElementById('archivoCsv').files[0]);

    const res = await fetch('/api/migrate', { method: 'POST', body: formData });
    const result = await res.json();
    alert(result.message);
    loadVehicles();
};