/* =====================================================================
   dashboard.js
     1) Sesión + datos del usuario en el sidebar
     2) Botón de 3 rayas (esconder/mostrar sidebar) y cerrar sesión
     3) Trae el inventario de Google Sheets y arma:
        - Unidades en stock
        - Alertas de stock
        - Gráfico semáforo (sin stock / bajo / normal)
        - Lista de "productos que requieren reabastecimiento"
   ===================================================================== */

// ---------- 1) sesión ----------
var usuario = localStorage.getItem('usuario');
var rol = localStorage.getItem('rol');

if (!usuario) {
  window.location.href = 'index.html';
}

// solo el Administrador puede ver el dashboard
if (rol !== 'Administrador') {
  window.location.href = 'inventario.html';
}

document.getElementById('userName').textContent = usuario;
document.getElementById('userAvatar').textContent = usuario.charAt(0).toUpperCase();
document.getElementById('userRolTexto').textContent = rol || 'Usuario';

// ---------- 2) hamburguesa y cerrar sesión ----------
document.getElementById('hamburgerBtn').addEventListener('click', function () {
  document.getElementById('sidebar').classList.toggle('oculta');
  document.querySelector('.main').classList.toggle('expandido');
});

document.getElementById('btnCerrarSesion').addEventListener('click', function () {
  localStorage.removeItem('usuario');
  localStorage.removeItem('rol');
  window.location.href = 'index.html';
});

/* =====================================================================
   3) DATOS DE STOCK (misma URL de Apps Script que usás en Inventario.js)
   ===================================================================== */
var API_URL = 'https://script.google.com/macros/s/AKfycbyKK9QsxuZiIAMBG-_hPyUFpRacGsD4LMEmyCxcu8ykGc6-qKQgrCejnsKXuyqOs7Kn/exec';
var STOCK_MINIMO = 5;

fetch(API_URL)
  .then(function (respuesta) { return respuesta.json(); })
  .then(function (inventario) { mostrarDatos(inventario); })
  .catch(function (error) { console.error(error); });

function mostrarDatos(inventario) {
  // ---------- KPI: unidades en stock ----------
  var totalUnidades = inventario.reduce(function (suma, r) { return suma + Number(r.stock); }, 0);
  document.getElementById('statUnidades').textContent = totalUnidades;

  // ---------- clasificamos: sin stock / bajo / normal ----------
  var sinStock = inventario.filter(function (r) { return Number(r.stock) === 0; });
  var bajo = inventario.filter(function (r) { return Number(r.stock) > 0 && Number(r.stock) <= STOCK_MINIMO; });
  var normal = inventario.filter(function (r) { return Number(r.stock) > STOCK_MINIMO; });

  var enAlerta = sinStock.concat(bajo); // los que requieren reabastecimiento

  // ---------- KPI: alertas de stock ----------
  document.getElementById('statAlertas').textContent = enAlerta.length;
  document.getElementById('alertCount').textContent = enAlerta.length;

  // ---------- gráfico de dona ----------
  var total = inventario.length || 1;
  var pctSinStock = (sinStock.length / total) * 100;
  var pctBajo = (bajo.length / total) * 100;
  var finSinStock = pctSinStock;
  var finBajo = pctSinStock + pctBajo;

  var fondoDona =
    'conic-gradient(#e4392e 0% ' + finSinStock + '%, ' +
    '#e6aa1e ' + finSinStock + '% ' + finBajo + '%, ' +
    '#3fbf7f ' + finBajo + '% 100%)';

  document.getElementById('grafico').innerHTML =
    '<div class="dona-wrap">' +
      '<div class="dona" style="background:' + fondoDona + '"><div class="dona-hueco"></div></div>' +
      '<div class="dona-leyenda">' +
        itemLeyenda('Sin stock', sinStock.length, '#e4392e') +
        itemLeyenda('Stock bajo', bajo.length, '#e6aa1e') +
        itemLeyenda('Normal', normal.length, '#3fbf7f') +
      '</div>' +
    '</div>';

  // ---------- lista "requieren reabastecimiento" ----------
  document.getElementById('reabastecimientoCantidad').textContent = enAlerta.length;

  var filas = '';
  enAlerta.forEach(function (r) {
    var esCritico = Number(r.stock) === 0;
    filas += '<div class="reabastecimiento-item">' +
      '<span class="cod">' + r.codigo + '</span>' +
      '<span class="nombre">' + r.nombre + '</span>' +
      '<span class="chip">' + r.categoria + '</span>' +
      '<span class="' + (esCritico ? 'sin-stock' : 'stock-bajo') + '">' +
        (esCritico ? 'SIN STOCK' : r.stock + ' ud.') +
      '</span>' +
    '</div>';
  });
  document.getElementById('reabastecimientoLista').innerHTML = filas;
}

// arma un renglón de la leyenda: puntito de color + nombre + cantidad
function itemLeyenda(nombre, cantidad, color) {
  return '<div class="dona-leyenda-item">' +
    '<span class="dona-dot" style="background:' + color + '"></span>' +
    nombre + ' <strong>' + cantidad + '</strong>' +
  '</div>';
}