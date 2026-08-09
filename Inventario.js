/* =====================================================================
   inventario.js
   Qué hace este archivo, en orden:
     0) Revisa que haya sesión iniciada
     1) Conecta el botón de 3 rayas y el de cerrar sesión
     2) Trae los repuestos desde Google Sheets y los dibuja
     3) Conecta el buscador y el filtro de categoría
     4) Conecta el modal de registrar/editar
     5) Conecta el modal de eliminar
   ===================================================================== */

// ---------- 0) sesión ----------
var usuario = localStorage.getItem('usuario');
var rol = localStorage.getItem('rol');
if (!usuario) {
  window.location.href = 'index.html';
}
document.getElementById('userName').textContent = usuario;
document.getElementById('userAvatar').textContent = usuario.charAt(0).toUpperCase();

// solo el Administrador puede registrar repuestos nuevos, y ver el link a Dashboard
var esAdmin = (rol === 'Administrador');
if (!esAdmin) {
  document.getElementById('btnNuevo').style.display = 'none';
  document.getElementById('navDashboard').style.display = 'none';
  document.getElementById('thAcciones').style.display = 'none';
}

// Pegá acá la misma URL de Apps Script que usás en login.js
var API_URL = 'https://script.google.com/macros/s/AKfycbyKK9QsxuZiIAMBG-_hPyUFpRacGsD4LMEmyCxcu8ykGc6-qKQgrCejnsKXuyqOs7Kn/exec';

var STOCK_MINIMO = 5;
var inventario = [];       // acá guardamos lo que trae Google Sheets
var idAEliminar = null;    // qué repuesto se va a borrar, mientras se confirma

/* =====================================================================
   1) SIDEBAR (3 rayas) Y CERRAR SESIÓN
   ===================================================================== */
document.getElementById('hamburgerBtn').addEventListener('click', function () {
  document.getElementById('sidebar').classList.toggle('oculta');
  document.querySelector('.main').classList.toggle('expandido');
});

function logout() {
  localStorage.removeItem('usuario');
  localStorage.removeItem('rol');
  window.location.href = 'index.html';
}

/* =====================================================================
   2) TRAER Y DIBUJAR EL INVENTARIO
   ===================================================================== */
function cargarInventario() {
  fetch(API_URL)
    .then(function (respuesta) { return respuesta.json(); })
    .then(function (datos) {
      inventario = datos;
      dibujarInventario();
    })
    .catch(function (error) {
      console.error(error);
      document.getElementById('tableBody').innerHTML =
        '<tr><td colspan="6">No se pudo conectar con Google Sheets.</td></tr>';
    });
}

function dibujarInventario() {
  var texto = document.getElementById('searchInput').value.toLowerCase();
  var categoria = document.getElementById('categoryFilter').value;

  // filtramos según lo que el usuario escribió/eligió
  var filtrados = inventario.filter(function (r) {
    var coincideTexto = (r.nombre + ' ' + r.codigo).toLowerCase().includes(texto);
    var coincideCategoria = !categoria || r.categoria === categoria;
    return coincideTexto && coincideCategoria;
  });

  // ---------- tabla ----------
  var filas = '';
  filtrados.forEach(function (r) {
    var bajo = r.stock <= STOCK_MINIMO;

    // el empleado ve la tabla, pero sin columna de editar/eliminar
    var columnaAcciones = esAdmin
      ? '<td><div class="row-actions">' +
          '<button class="btn-icon" onclick="abrirEditar(' + r.id + ')">' +
            '<svg class="icon" width="15" height="15" viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>' +
          '</button>' +
          '<button class="btn-icon" onclick="abrirEliminar(' + r.id + ')">' +
            '<svg class="icon" width="15" height="15" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>' +
          '</button>' +
        '</div></td>'
      : ''; // nada de celda: el <th> ya está escondido, así no queda descuadrado

    filas += '<tr>' +
      '<td class="cell-code">' + r.codigo + '</td>' +
      '<td class="cell-part"><strong>' + r.nombre + '</strong></td>' +
      '<td><span class="chip">' + r.categoria + '</span></td>' +
      '<td class="stock-value ' + (bajo ? 'low' : 'ok') + '">' + r.stock + (bajo ? ' ⚠' : '') + '</td>' +
      '<td class="price-value">₡' + Number(r.precio).toLocaleString('es-CR') + '</td>' +
      columnaAcciones +
    '</tr>';
  });
  document.getElementById('tableBody').innerHTML = filas;
  document.getElementById('emptyState').classList.toggle('oculto', filtrados.length > 0);

  // ---------- categorías del selector ----------
  var categorias = [...new Set(inventario.map(function (r) { return r.categoria; }))];
  document.getElementById('categoryFilter').innerHTML =
    '<option value="">Todas las categorías</option>' +
    categorias.map(function (c) { return '<option value="' + c + '">' + c + '</option>'; }).join('');
  document.getElementById('categoriasList').innerHTML =
    categorias.map(function (c) { return '<option value="' + c + '">'; }).join('');

  // ---------- alertas de stock bajo (en el topbar) ----------
  var bajos = inventario.filter(function (r) { return r.stock <= STOCK_MINIMO; }).length;
  document.getElementById('alertCount').textContent = bajos;
}

/* =====================================================================
   3) BUSCADOR Y FILTRO
   ===================================================================== */
document.getElementById('searchInput').addEventListener('input', dibujarInventario);
document.getElementById('categoryFilter').addEventListener('change', dibujarInventario);

/* =====================================================================
   4) MODAL: REGISTRAR / EDITAR
   ===================================================================== */
var modal = document.getElementById('modalOverlay');
var formulario = document.getElementById('repuestoForm');

function abrirNuevo() {
  formulario.reset();
  document.getElementById('repuestoId').value = '';
  document.getElementById('fCodigo').value = siguienteCodigo();
  document.getElementById('modalTitle').textContent = 'Registrar repuesto';
  modal.classList.add('open');
}

// busca el número más alto entre los códigos "REP-XXX" y devuelve el siguiente
function siguienteCodigo() {
  var maximo = 0;
  inventario.forEach(function (r) {
    var numero = parseInt(String(r.codigo).replace(/\D/g, ''), 10);
    if (!isNaN(numero) && numero > maximo) maximo = numero;
  });
  var siguiente = maximo + 1;
  var conCeros = String(siguiente).padStart(3, '0'); // 1 -> "001"
  return 'REP-' + conCeros;
}

function abrirEditar(id) {
  var r = inventario.find(function (x) { return x.id == id; });
  if (!r) return;

  document.getElementById('modalTitle').textContent = 'Editar repuesto';
  document.getElementById('repuestoId').value = r.id;
  document.getElementById('fCodigo').value = r.codigo;
  document.getElementById('fNombre').value = r.nombre;
  document.getElementById('fCategoria').value = r.categoria;
  document.getElementById('fStock').value = r.stock;
  document.getElementById('fPrecio').value = r.precio;
  modal.classList.add('open');
}

function cerrarModal() {
  modal.classList.remove('open');
}

document.getElementById('btnNuevo').addEventListener('click', abrirNuevo);
document.getElementById('modalClose').addEventListener('click', cerrarModal);
document.getElementById('btnCancelar').addEventListener('click', cerrarModal);

formulario.addEventListener('submit', function (evento) {
  evento.preventDefault();

  var id = document.getElementById('repuestoId').value;
  var datos = {
    codigo: document.getElementById('fCodigo').value,
    nombre: document.getElementById('fNombre').value,
    categoria: document.getElementById('fCategoria').value,
    stock: Number(document.getElementById('fStock').value),
    precio: Number(document.getElementById('fPrecio').value)
  };

  // si "id" tiene valor, es edición. Si está vacío, es uno nuevo.
  var cuerpo = id
    ? { action: 'update', id: id, data: datos }
    : { action: 'create', data: datos };

  fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(cuerpo)
  })
    .then(function () {
      cerrarModal();
      cargarInventario();
    })
    .catch(function (error) { console.error(error); });
});

/* =====================================================================
   5) MODAL: ELIMINAR
   ===================================================================== */
var modalEliminar = document.getElementById('deleteOverlay');

function abrirEliminar(id) {
  var r = inventario.find(function (x) { return x.id == id; });
  if (!r) return;

  idAEliminar = id;
  document.getElementById('deleteName').textContent = r.nombre;
  modalEliminar.classList.add('open');
}

document.getElementById('deleteClose').addEventListener('click', function () {
  modalEliminar.classList.remove('open');
});
document.getElementById('btnCancelDelete').addEventListener('click', function () {
  modalEliminar.classList.remove('open');
});

document.getElementById('btnConfirmDelete').addEventListener('click', function () {
  fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify({ action: 'delete', id: idAEliminar })
  })
    .then(function () {
      modalEliminar.classList.remove('open');
      cargarInventario();
    })
    .catch(function (error) { console.error(error); });
});

/* =====================================================================
   ARRANCAR
   ===================================================================== */
cargarInventario();