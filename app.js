// 1. CONFIGURACIÓN DE TU CONEXIÓN A SUPABASE
const SUPABASE_URL = "https://rbdilngemcrfheoojdnx.supabase.co"; 
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJiZGlsbmdlbWNyZmhlb29qZG54Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE3MTY1ODUsImV4cCI6MjA5NzI5MjU4NX0.ByTM1aLoBCWcj_65u13isgruDWx9frXB0j5P_wtrw9U";

// Inicialización directa usando el objeto nativo que inyecta el script del CDN
const miSupabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Referencias de los elementos de la interfaz
const formulario = document.getElementById('formulario-paciente');
const selectGrado = document.getElementById('grado_academico');
const selectEnfermedad = document.getElementById('enfermedad_preexistente');
const divMensaje = document.getElementById('mensaje-alerta');

// 2. CARGA DINÁMICA DESDE TABLAS DE SUPABASE
document.addEventListener('DOMContentLoaded', async () => {
    await cargarGradosAcademicos();
    await cargarEnfermedadesPreexistentes();
});

async function cargarGradosAcademicos() {
    const { data, error } = await miSupabase
        .from('grados_academicos')
        .select('id, nombre')
        .eq('activo', true);

    if (error) {
        console.error('Error al cargar grados académicos:', error);
        return;
    }

    selectGrado.innerHTML = '<option value="">Seleccione Grado...</option>';
    data.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.nombre;
        selectGrado.appendChild(option);
    });
}

async function cargarEnfermedadesPreexistentes() {
    const { data, error } = await miSupabase
        .from('enfermedades_preexistentes')
        .select('id, nombre')
        .eq('activo', true);

    if (error) {
        console.error('Error al cargar enfermedades:', error);
        return;
    }

    selectEnfermedad.innerHTML = '<option value="">Seleccione Enfermedad...</option>';
    data.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.nombre;
        selectEnfermedad.appendChild(option);
    });
}

// 3. ENVÍO DEL FORMULARIO Y VALIDACIONES AL PIE DE LA LETRA
formulario.addEventListener('submit', async (e) => {
    e.preventDefault();
    divMensaje.className = "mensaje-oculto"; // Ocultamos alertas previas

    // Capturar todos los campos del formulario
    const nombres = document.getElementById('nombres').value.trim();
    const apellidos = document.getElementById('apellidos').value.trim();
    const dni = document.getElementById('dni').value.trim();
    const fecha_nacimiento = document.getElementById('fecha_nacimiento').value || null;
    const edadInput = document.getElementById('edad').value;
    const edad = edadInput ? parseInt(edadInput) : null;
    const sexo = document.getElementById('sexo').value || null;
    const celular = document.getElementById('celular').value.trim();
    const correo = document.getElementById('correo').value.trim();
    const direccion = document.getElementById('direccion').value.trim() || null;
    const distrito = document.getElementById('distrito').value.trim() || null;
    const estado_civil = document.getElementById('estado_civil').value || null;
    const grado_academico_id = selectGrado.value;
    const enfermedad_preexistente_id = selectEnfermedad.value;
    const cuenta_seguro = document.getElementById('cuenta_seguro').value === "true";
    const tipo_seguro = document.getElementById('tipo_seguro').value.trim() || null;
    const observaciones = document.getElementById('observaciones').value.trim() || null;

    // --- VALIDACIONES MÍNIMAS EXIGIDAS EN EL PDF (MANUALES) ---
    
    // Validar que nombres, apellidos o todo el formulario no estén vacíos
    if (!nombres || !apellidos || !dni || !celular || !correo) {
        mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        return;
    }

    // Validar que el DNI tenga exactamente 8 dígitos numéricos
    if (dni.length !== 8 || isNaN(dni)) {
        mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        return;
    }

    // Validar que el celular tenga mínimo 9 dígitos numéricos e inicie con 9
    if (celular.length < 9 || isNaN(celular) || !celular.startsWith('9')) {
        mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        return;
    }

    // Validar que el correo tenga un formato válido
    if (!correo || !validarCorreo(correo)) {
        mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        return;
    }

    // Validar que se seleccione grado académico y enfermedad preexistente (Evita lo de la imagen image_35e04a.png)
    if (!grado_academico_id || !enfermedad_preexistente_id) {
        mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        return;
    }

    // --- ENVÍO DE DATOS A LA TABLA PACIENTES EN SUPABASE ---
    const { data, error } = await miSupabase
        .from('pacientes')
        .insert([{
            nombres,
            apellidos,
            dni,
            fecha_nacimiento,
            edad,
            sexo,
            celular,
            correo,
            direccion,
            distrito,
            estado_civil,
            grado_academico_id: parseInt(grado_academico_id),
            enfermedad_preexistente_id: parseInt(enfermedad_preexistente_id),
            cuenta_seguro,
            tipo_seguro,
            observaciones
        }])
        .select(); // Agregamos select() para forzar la lectura del código de error de Postgres

    // --- CONTROL DE RESPUESTAS EXIGIDAS EN EL PDF ---
    if (error) {
        console.error("Detalle del error:", error);
        // El código '23505' identifica un registro duplicado por llave única (DNI repetido)
        if (error.code === '23505') {
            mostrarAlerta("Usuario ya registrado", "error");
        } else {
            mostrarAlerta("No se pudo registrar el paciente. Verifique los datos ingresados.", "error");
        }
    } else {
        mostrarAlerta("Paciente registrado correctamente", "exito");
        formulario.reset(); // Limpia el formulario completo
    }
});

// Funciones de control de alertas y expresiones regulares
function mostrarAlerta(mensaje, tipo) {
    divMensaje.textContent = mensaje;
    if (tipo === "exito") {
        divMensaje.className = "mensaje-oculto mensaje-exito";
    } else {
        divMensaje.className = "mensaje-oculto mensaje-error";
    }
}

function validarCorreo(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}