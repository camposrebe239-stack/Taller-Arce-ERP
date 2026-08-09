
var API_URL = 'https://script.google.com/macros/s/AKfycbyKK9QsxuZiIAMBG-_hPyUFpRacGsD4LMEmyCxcu8ykGc6-qKQgrCejnsKXuyqOs7Kn/exec';
 
var formulario = document.getElementById('formLogin');
 
formulario.addEventListener('submit', async function (evento) {
  evento.preventDefault();
 
  var usuario = document.getElementById('usuario').value;
  var clave = document.getElementById('clave').value;
  var mensajeError = document.getElementById('mensajeError');
  var boton = formulario.querySelector('button');
 
  // ---------- validación simple, antes de gastar una llamada a internet ----------
  if (usuario === '' || clave === '') {
    mensajeError.textContent = 'Completá usuario y contraseña.';
    mensajeError.style.display = 'block';
    return;
  }
 
  mensajeError.style.display = 'none';
  boton.disabled = true;
  boton.textContent = 'Verificando...';
 
  try {
    // ---------- le preguntamos a Google Sheets si ese usuario existe ----------
    var respuesta = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        recurso: 'usuarios',   // le decimos al script: esto es sobre USUARIOS
        action: 'login',       // y la acción es: LOGIN
        data: { usuario: usuario, clave: clave }
      })
    });
 
    var resultado = await respuesta.json();
 
    // ---------- si el script devolvió un error (usuario/clave incorrectos) ----------
    if (resultado.error) {
      mensajeError.textContent = resultado.error;
      mensajeError.style.display = 'block';
      return;
    }
 
    // ---------- login correcto: guardamos usuario y rol ----------
    localStorage.setItem('usuario', resultado.usuario);
    localStorage.setItem('rol', resultado.rol);
 
    window.location.href = 'dashboard.html';
 
  } catch (error) {
    mensajeError.textContent = 'No se pudo conectar. Revisá tu conexión e intentá de nuevo.';
    mensajeError.style.display = 'block';
 
  } finally {
    boton.disabled = false;
    boton.textContent = 'Ingresar';
  }
});
 