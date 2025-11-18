import { useEffect, useState } from "react";
import Select from 'react-select';

// Tipos
interface Usuario {
  id: number;
  firstname: string;
  lastname: string;
}

interface Curso {
  id: number;
  name: string;
}

interface Pago {
  id: number;
  amount: number;
  fecha_pago: string;
  mes_afectado: string;
  usuario: string;
  carrera: string;
}

interface AlumnoPagos {
  nombreAlumno: string;
  pagos: Pago[];
  totalPagado: number;
  mesesPagados: string[];
  mesesDebe: string[];
  alDia: boolean;
}

// Interfaces para datos de la API
interface PagoAPI {
  id_pago: number;
  monto: number;
  fecha_de_pago: string;
  mes_pagado: string;
  alumno: string;
  curso_afectado: string;
}

interface UsuarioAPI {
  id: number;
  firstname: string;
  lastname: string;
  dni?: number;
}

const Pagos = () => {
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  const [usuarioPago, setUsuarioPago] = useState("");
  const [cursoPago, setCursoPago] = useState("");
  const [monto, setMonto] = useState("");
  const [mesPago, setMesPago] = useState("");

  // Estados para búsqueda de alumno
  const [dniBusqueda, setDniBusqueda] = useState("");
  const [alumnoEncontrado, setAlumnoEncontrado] = useState<AlumnoPagos | null>(null);
  const [mostrarModalAlumno, setMostrarModalAlumno] = useState(false);

  // Estado para manejar el colapso de meses pendientes
  const [mostrarMesesPendientes, setMostrarMesesPendientes] = useState(false);

  // Estado para manejar el colapso de pagos realizados
  const [mostrarPagosRealizados, setMostrarPagosRealizados] = useState(false);

  // Estados para Infinite Scroll
  const [opcionesUsuarios, setOpcionesUsuarios] = useState<{ value: number; label: string }[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Usar el ciclo lectivo 2025 para calcular el mes actual
  const mesActual = (() => {
    const fechaActual = new Date();
    const mesNumero = (fechaActual.getMonth() + 1).toString().padStart(2, '0');
    return `2025-${mesNumero}`;
  })();

  // Función para cargar usuarios con paginación
  const fetchUsers = async (lastSeenId?: number) => {
    if (isLoadingUsers) return;

    setIsLoadingUsers(true);
    try {
      const url = lastSeenId
        ? `http://localhost:8000/users/all?limit=20&last_seen_id=${lastSeenId}&user_type=Alumno`
        : `http://localhost:8000/users/all?limit=20&user_type=Alumno`;

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      const data = await response.json();

      if (data.users && Array.isArray(data.users)) {
        const newOptions = data.users.map((u: Usuario) => ({
          value: u.id,
          label: `${u.firstname} ${u.lastname}`,
        }));

        setOpcionesUsuarios((prev) => [...prev, ...newOptions]);
        setNextCursor(data.next_cursor || null);
      }
    } catch (error) {
      console.error("Error loading users:", error);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  // Handler para cargar más usuarios al hacer scroll
  const handleMenuScrollToBottom = () => {
    if (nextCursor && !isLoadingUsers) {
      fetchUsers(nextCursor);
    }
  };

  // Función para generar meses del año del ciclo lectivo (2025) hasta el mes actual
  const generarMesesDelAnio = () => {
    const meses: string[] = [];
    const cicloLectivo = 2025;
    const fechaActual = new Date();
    const añoActual = fechaActual.getFullYear();
    const mesActualNumero = fechaActual.getMonth() + 1; // 1-12

    // Si estamos en el año del ciclo lectivo, generar hasta el mes actual
    // Si ya pasó el ciclo, generar todos los 12 meses
    const ultimoMes = añoActual === cicloLectivo ? mesActualNumero : 12;

    for (let mes = 1; mes <= ultimoMes; mes++) {
      const mesStr = mes.toString().padStart(2, '0');
      meses.push(`${cicloLectivo}-${mesStr}`);
    }
    return meses;
  };

  // Función para buscar alumno por DNI en los usuarios cargados
  const buscarAlumnoPorDNI = async (silent = false) => {
    if (!dniBusqueda.trim()) {
      if (!silent) alert("Por favor ingresa un DNI");
      return;
    }

    try {
      // Buscar usuario por DNI
      const res = await fetch("http://localhost:8000/users/paginated/filtered-async", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          limit: 1,
          dni: parseInt(dniBusqueda),
        }),
      });

      if (!res.ok) {
        if (!silent) alert("Error al buscar alumno");
        return;
      }

      const data = await res.json();

      if (!data.users || data.users.length === 0) {
        setAlumnoEncontrado(null);
        return;
      }

      const usuario = data.users[0];
      const nombreCompleto = `${usuario.firstname} ${usuario.lastname}`;

      // Filtrar pagos de este alumno
      const pagosDeAlumno = pagos.filter(p => p.usuario === nombreCompleto);

      if (pagosDeAlumno.length === 0) {
        setAlumnoEncontrado(null);
        return;
      }

      const mesesEsperados = generarMesesDelAnio();
      const mesesPagados = pagosDeAlumno.map(p => p.mes_afectado);
      const mesesDebe = mesesEsperados.filter(mes => !mesesPagados.includes(mes));
      const totalPagado = pagosDeAlumno.reduce((acc, p) => acc + p.amount, 0);
      const alDia = mesesDebe.length === 0;

      setAlumnoEncontrado({
        nombreAlumno: nombreCompleto,
        pagos: pagosDeAlumno.sort((a, b) => a.mes_afectado.localeCompare(b.mes_afectado)),
        totalPagado,
        mesesPagados,
        mesesDebe,
        alDia
      });
      setMostrarMesesPendientes(false);
      setMostrarModalAlumno(true);
    } catch (error) {
      console.error("Error al buscar alumno:", error);
      if (!silent) alert("Error al buscar alumno");
    }
  };

  const limpiarBusqueda = () => {
    setDniBusqueda("");
    setAlumnoEncontrado(null);
    setMostrarMesesPendientes(false);
    setMostrarModalAlumno(false);
  };

  const cerrarModal = () => {
    setMostrarModalAlumno(false);
  };

  // Búsqueda inteligente con debounce para DNI
  useEffect(() => {
    // Solo buscar si hay un DNI válido (mínimo 6 dígitos)
    if (dniBusqueda.length >= 6) {
      const timeoutId = setTimeout(() => {
        buscarAlumnoPorDNI(true); // Silent = true para búsqueda automática
      }, 500); // Esperar 500ms después de que el usuario deje de escribir

      return () => clearTimeout(timeoutId);
    } else if (dniBusqueda.length === 0) {
      // Limpiar resultados si se borra el campo
      limpiarBusqueda();
    }
  }, [dniBusqueda]);

  // Auto-cargar curso cuando se selecciona un alumno
  useEffect(() => {
    if (usuarioPago) {
      // Encontrar el usuario seleccionado en las opciones
      const usuarioSeleccionado = opcionesUsuarios.find(op => op.value === parseInt(usuarioPago));

      if (usuarioSeleccionado) {
        const nombreCompleto = usuarioSeleccionado.label;

        // Buscar los pagos de este alumno para obtener su curso
        const pagosDelAlumno = pagos.filter(p => p.usuario === nombreCompleto);

        if (pagosDelAlumno.length > 0) {
          // Obtener el curso del pago más reciente
          const pagoMasReciente = pagosDelAlumno.sort((a, b) =>
            b.mes_afectado.localeCompare(a.mes_afectado)
          )[0];

          // Buscar el ID del curso en la lista de cursos
          const cursoEncontrado = cursos.find(c => c.name === pagoMasReciente.carrera);

          if (cursoEncontrado) {
            setCursoPago(String(cursoEncontrado.id));
          }
        }
      }
    }
  }, [usuarioPago, opcionesUsuarios, pagos, cursos]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Escuchar evento personalizado de actualización de usuarios
  useEffect(() => {
    const handleUserUpdate = () => {
      console.log("Evento de actualización de usuarios detectado en Pagos");
      // Recargar lista de usuarios
      setOpcionesUsuarios([]);
      setNextCursor(null);
      fetchUsers();
    };

    window.addEventListener('userListUpdated', handleUserUpdate);
    return () => window.removeEventListener('userListUpdated', handleUserUpdate);
  }, []);

  useEffect(() => {
    // Cargar primeros 20 usuarios
    fetchUsers();

    fetch("http://localhost:8000/cursos/all")
      .then(res => res.json())
      .then(data => setCursos(Array.isArray(data) ? data : []))
      .catch(err => {
        console.error("Error al cargar cursos:", err);
        setCursos([]);
      });

    fetch("http://localhost:8000/payment/paginated")
      .then(res => res.json())
      .then(data => {
        // El endpoint devuelve { payments: [...], next_cursor: ... }
        if (data.payments && Array.isArray(data.payments)) {
          const pagosFormateados = data.payments.map((p: PagoAPI) => ({
            id: p.id_pago,
            amount: p.monto,
            fecha_pago: p.fecha_de_pago,
            mes_afectado: p.mes_pagado.slice(0, 7),
            usuario: p.alumno,
            carrera: p.curso_afectado,
          }));

          // Filtrar solo pagos del ciclo lectivo actual (2025)
          const cicloLectivoActual = "2025";
          const pagosCicloActual = pagosFormateados.filter((pago: Pago) =>
            pago.mes_afectado?.startsWith(cicloLectivoActual)
          );

          setPagos(pagosCicloActual);
        } else {
          setPagos([]);
        }
      })
      .catch(err => {
        console.error("Error al cargar pagos:", err);
        setPagos([]);
      });
  }, []);

  const registrarPago = async () => {
    if (!usuarioPago || !cursoPago || !monto || !mesPago) {
      alert("Por favor completa todos los campos");
      return;
    }

    const fechaAfectada = `${mesPago}-01`;
    const mesAfectado = mesPago; // formato: YYYY-MM

    // Verificar si ya existe un pago para este usuario en este mes
    try {
      const token = localStorage.getItem("token");

      // Obtener el username del usuario seleccionado
      const userRes = await fetch(`http://localhost:8000/users/all?limit=1000`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (userRes.ok) {
        const userData = await userRes.json();
        const usuario = userData.users?.find((u: UsuarioAPI) => u.id === parseInt(usuarioPago));

        if (usuario) {
          const username = `${usuario.firstname} ${usuario.lastname}`;

          // Obtener todos los pagos
          const pagosRes = await fetch("http://localhost:8000/payment/paginated");

          if (pagosRes.ok) {
            const pagosData = await pagosRes.json();

            if (pagosData.payments && Array.isArray(pagosData.payments)) {
              // Verificar si ya existe un pago para este alumno en este mes
              const pagoDuplicado = pagosData.payments.find((p: PagoAPI) =>
                p.alumno === username && p.mes_pagado.slice(0, 7) === mesAfectado
              );

              if (pagoDuplicado) {
                alert(`Error: Ya existe un pago registrado para ${username} en el mes ${mesAfectado}. No se pueden registrar pagos duplicados para el mismo mes.`);
                return;
              }
            }
          }
        }
      }

      // Si no hay duplicados, proceder con el registro
      const res = await fetch("http://localhost:8000/payment/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: parseInt(usuarioPago),
          curso_id: parseInt(cursoPago),
          amount: parseFloat(monto),
          affect_month: fechaAfectada,
        }),
      });

      if (!res.ok) throw new Error(`Error ${res.status}`);

      await res.json();

      setUsuarioPago("");
      setCursoPago("");
      setMonto("");
      setMesPago("");
      window.location.reload();
    } catch (err) {
      console.error("Error al registrar pago:", err);
      alert("Error al registrar el pago");
    }
  };

  const eliminarPago = async (id: number) => {
    const confirmar = window.confirm("¿Estás seguro de que deseas eliminar este pago? Esta acción no se puede deshacer.");

    if (!confirmar) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:8000/payment/delete/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Error al eliminar el pago");
      }

      // Recargar la búsqueda del alumno si hay uno encontrado
      if (alumnoEncontrado) {
        const pagosActualizados = alumnoEncontrado.pagos.filter(p => p.id !== id);
        const mesesEsperados = generarMesesDelAnio();
        const mesesPagados = pagosActualizados.map(p => p.mes_afectado);
        const mesesDebe = mesesEsperados.filter(mes => !mesesPagados.includes(mes));
        const totalPagado = pagosActualizados.reduce((acc, p) => acc + p.amount, 0);
        const alDia = mesesDebe.length === 0;

        setAlumnoEncontrado({
          ...alumnoEncontrado,
          pagos: pagosActualizados,
          totalPagado,
          mesesPagados,
          mesesDebe,
          alDia
        });
      }

      alert("Pago eliminado exitosamente");
    } catch (error) {
      console.error("Error al eliminar pago:", error);
      alert("Error al eliminar el pago. Por favor intenta nuevamente.");
    }
  };

  // Estilos
  const containerStyle: React.CSSProperties = {
    minHeight: '100vh',
    background: '#f5f7fa',
    padding: isMobile ? '20px' : '40px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  };

  const headerContainerStyle: React.CSSProperties = {
    marginBottom: '32px',
  };

  const headerTitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '28px' : '32px',
    fontWeight: '600',
    color: '#111827',
    letterSpacing: '-0.02em',
    marginBottom: '8px',
  };

  const headerSubtitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '14px' : '16px',
    color: '#6b7280',
  };

  const cardsGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
    gap: '20px',
    marginBottom: '32px',
  };

  const statCardStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '12px',
    padding: isMobile ? '20px' : '24px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e5e7eb',
  };

  const statLabelStyle: React.CSSProperties = {
    fontSize: isMobile ? '13px' : '14px',
    color: '#6b7280',
    fontWeight: '500',
    marginBottom: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  };

  const statValueBaseStyle: React.CSSProperties = {
    fontSize: isMobile ? '28px' : '32px',
    fontWeight: '600',
  };

  const registroCardStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '12px',
    padding: isMobile ? '24px' : '32px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e5e7eb',
    marginBottom: '32px',
  };

  const registroTitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '18px' : '20px',
    fontWeight: '600',
    marginBottom: '20px',
    color: '#111827',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  };

  const formGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)',
    gap: isMobile ? '12px' : '16px',
    marginBottom: '20px',
  };

  const inputStyle: React.CSSProperties = {
    padding: isMobile ? '10px 14px' : '12px 16px',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    fontSize: isMobile ? '14px' : '15px',
    fontFamily: 'inherit',
    outline: 'none',
    transition: 'border-color 0.2s',
    width: '100%',
  };

  const selectStyle: React.CSSProperties = {
    ...inputStyle,
    cursor: 'pointer',
    background: 'white',
  };

  const primaryButtonStyle: React.CSSProperties = {
    padding: isMobile ? '12px 24px' : '12px 32px',
    borderRadius: '8px',
    border: 'none',
    fontSize: isMobile ? '14px' : '15px',
    fontWeight: '500',
    cursor: 'pointer',
    background: '#10b981',
    color: 'white',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.3)',
    width: isMobile ? '100%' : 'auto',
  };

  const tableContainerStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '12px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e5e7eb',
    overflowX: 'auto',
  };

  const tableStyle: React.CSSProperties = {
    width: '100%',
    borderCollapse: 'collapse',
  };

  const theadStyle: React.CSSProperties = {
    background: '#f9fafb',
  };

  const thStyle: React.CSSProperties = {
    padding: isMobile ? '12px 16px' : '16px 20px',
    textAlign: 'left',
    fontSize: isMobile ? '13px' : '14px',
    fontWeight: '600',
    color: '#374151',
    borderBottom: '2px solid #e5e7eb',
  };

  const tdStyle: React.CSSProperties = {
    padding: isMobile ? '12px 16px' : '16px 20px',
    fontSize: isMobile ? '13px' : '14px',
    color: '#4b5563',
    borderBottom: '1px solid #f3f4f6',
  };

  const deleteButtonStyle: React.CSSProperties = {
    padding: '6px 14px',
    borderRadius: '6px',
    border: 'none',
    fontSize: '13px',
    fontWeight: '500',
    cursor: 'pointer',
    background: '#fee2e2',
    color: '#dc2626',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
  };

  const emptyStateStyle: React.CSSProperties = {
    textAlign: 'center',
    padding: '64px 24px',
    color: '#9ca3af',
    fontSize: isMobile ? '14px' : '15px',
  };

  const alumnoCardStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '12px',
    padding: isMobile ? '20px' : '24px',
    marginBottom: '20px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e5e7eb',
  };

  const alumnoHeaderStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
    paddingBottom: '12px',
    borderBottom: '2px solid #e5e7eb',
    flexWrap: 'wrap',
    gap: '12px',
  };

  const alumnoNombreStyle: React.CSSProperties = {
    fontSize: isMobile ? '18px' : '20px',
    fontWeight: '600',
    color: '#111827',
  };

  const estadoBadgeStyle = (alDia: boolean): React.CSSProperties => ({
    display: 'inline-block',
    padding: '6px 16px',
    borderRadius: '20px',
    fontSize: '13px',
    fontWeight: '600',
    background: alDia ? '#d1fae5' : '#fee2e2',
    color: alDia ? '#065f46' : '#991b1b',
  });

  const pagosGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fill, minmax(200px, 1fr))',
    gap: '12px',
    marginBottom: '16px',
  };

  const pagoItemStyle: React.CSSProperties = {
    padding: '12px 16px',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    background: '#f9fafb',
  };

  const mesLabelStyle: React.CSSProperties = {
    fontSize: '12px',
    color: '#6b7280',
    marginBottom: '4px',
  };

  const montoStyle: React.CSSProperties = {
    fontSize: '16px',
    fontWeight: '600',
    color: '#10b981',
  };

  const mesesDebeStyle: React.CSSProperties = {
    marginTop: '12px',
    padding: '12px 16px',
    borderRadius: '8px',
    background: '#fef2f2',
    border: '1px solid #fecaca',
  };

  const mesesDebeListStyle: React.CSSProperties = {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginTop: '8px',
  };

  const mesDebeBadgeStyle: React.CSSProperties = {
    padding: '4px 12px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '500',
    background: '#fee2e2',
    color: '#991b1b',
  };

  const searchCardStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '12px',
    padding: isMobile ? '20px' : '24px',
    marginBottom: '24px',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
    border: '1px solid #e5e7eb',
  };

  const searchTitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '16px' : '18px',
    fontWeight: '600',
    color: '#111827',
    marginBottom: '16px',
  };

  const searchFormStyle: React.CSSProperties = {
    display: 'flex',
    gap: '12px',
    flexDirection: isMobile ? 'column' : 'row',
    alignItems: isMobile ? 'stretch' : 'center',
  };

  const collapseButtonStyle: React.CSSProperties = {
    padding: '8px 16px',
    borderRadius: '8px',
    border: '1px solid #fca5a5',
    fontSize: '13px',
    fontWeight: '500',
    cursor: 'pointer',
    background: 'white',
    color: '#dc2626',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
    marginBottom: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    width: isMobile ? '100%' : 'auto',
  };

  const pagosRealizadosLinkStyle: React.CSSProperties = {
    fontSize: '14px',
    fontWeight: '600',
    color: '#2563eb',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    marginBottom: '12px',
    borderBottom: '2px solid transparent',
    transition: 'border-color 0.2s',
    textDecoration: 'none',
  };

  const modalOverlayStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: isMobile ? '20px' : '40px',
  };

  const modalContentStyle: React.CSSProperties = {
    background: 'white',
    borderRadius: '16px',
    maxWidth: '900px',
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    position: 'relative',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  };

  const modalHeaderStyle: React.CSSProperties = {
    padding: isMobile ? '20px' : '24px',
    borderBottom: '2px solid #e5e7eb',
    position: 'sticky',
    top: 0,
    background: 'white',
    zIndex: 10,
    borderRadius: '16px 16px 0 0',
  };

  const modalBodyStyle: React.CSSProperties = {
    padding: isMobile ? '20px' : '24px',
  };

  const closeButtonStyle: React.CSSProperties = {
    position: 'absolute',
    top: isMobile ? '16px' : '20px',
    right: isMobile ? '16px' : '20px',
    padding: '8px 16px',
    borderRadius: '8px',
    border: 'none',
    fontSize: '20px',
    fontWeight: '500',
    cursor: 'pointer',
    background: '#fee2e2',
    color: '#dc2626',
    fontFamily: 'inherit',
    transition: 'all 0.2s',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerContainerStyle}>
        <p style={headerSubtitleStyle}>Administra pagos y cuotas de manera eficiente</p>
      </div>

      {/* Contenedor principal con layout 70/30 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : '70% 30%',
        gap: '20px',
        marginBottom: '32px',
      }}>
        {/* Formulario de registro */}
        <div style={registroCardStyle}>
        <h2 style={registroTitleStyle}>
           Registrar Nuevo Pago
        </h2>

        <div style={formGridStyle}>
          <Select
            options={opcionesUsuarios}
            value={opcionesUsuarios.find(op => op.value === parseInt(usuarioPago)) || null}
            onChange={(selectedOption) => setUsuarioPago(selectedOption ? String(selectedOption.value) : "")}
            onMenuScrollToBottom={handleMenuScrollToBottom}
            placeholder=" Buscar y seleccionar alumno..."
            isClearable
            isSearchable
            isLoading={isLoadingUsers}
            loadingMessage={() => "Cargando más alumnos..."}
            noOptionsMessage={() => "No se encontraron alumnos"}
            styles={{
              control: (base, state) => ({
                ...base,
                padding: isMobile ? '2px 6px' : '4px 8px',
                borderRadius: '8px',
                border: state.isFocused ? '1px solid #2563eb' : '1px solid #d1d5db',
                boxShadow: 'none',
                fontSize: isMobile ? '14px' : '15px',
                fontFamily: 'inherit',
                '&:hover': {
                  borderColor: '#d1d5db',
                }
              }),
              menu: (base) => ({
                ...base,
                borderRadius: '8px',
                marginTop: '4px',
                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
              }),
              option: (base, state) => ({
                ...base,
                backgroundColor: state.isSelected ? '#10b981' : state.isFocused ? '#f3f4f6' : 'white',
                color: state.isSelected ? 'white' : '#374151',
                cursor: 'pointer',
              }),
            }}
          />

          <select
            value={cursoPago}
            onChange={e => setCursoPago(e.target.value)}
            style={{
              ...selectStyle,
              backgroundColor: cursoPago && usuarioPago ? '#f3f4f6' : 'white',
              cursor: cursoPago && usuarioPago ? 'not-allowed' : 'pointer',
              opacity: cursoPago && usuarioPago ? 0.7 : 1,
            }}
            disabled={!!(cursoPago && usuarioPago)}
            onFocus={(e) => e.currentTarget.style.borderColor = '#2563eb'}
            onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
          >
            <option value=""> Seleccionar curso</option>
            {cursos.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="number"
            placeholder=" Monto"
            value={monto}
            onChange={e => setMonto(e.target.value)}
            style={inputStyle}
            onFocus={(e) => e.currentTarget.style.borderColor = '#2563eb'}
            onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
          />

          <input
            type="month"
            value={mesPago}
            onChange={e => setMesPago(e.target.value)}
            style={inputStyle}
            min="2025-01"
            max="2025-12"
            placeholder="Seleccionar mes"
            onFocus={(e) => e.currentTarget.style.borderColor = '#2563eb'}
            onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
          />
        </div>

          <button
            onClick={registrarPago}
            style={primaryButtonStyle}
            onMouseEnter={(e) => e.currentTarget.style.background = '#059669'}
            onMouseLeave={(e) => e.currentTarget.style.background = '#10b981'}
          >
             Registrar Pago
          </button>
        </div>

        {/* Formulario de búsqueda por DNI */}
        <div style={searchCardStyle}>
          <h2 style={searchTitleStyle}>
           Buscar Alumno
          </h2>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}>
          <div style={{ position: 'relative' }}>
            <input
              type="number"
              placeholder="Ingrese DNI (búsqueda automática)"
              value={dniBusqueda}
              onChange={(e) => setDniBusqueda(e.target.value)}
              style={{ ...inputStyle, width: '100%' }}
              onFocus={(e) => e.currentTarget.style.borderColor = '#2563eb'}
              onBlur={(e) => e.currentTarget.style.borderColor = '#d1d5db'}
            />
            {dniBusqueda && (
              <button
                onClick={limpiarBusqueda}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  padding: '4px 8px',
                  border: 'none',
                  background: 'transparent',
                  color: '#9ca3af',
                  cursor: 'pointer',
                  fontSize: '18px',
                  lineHeight: '1',
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = '#ef4444'}
                onMouseLeave={(e) => e.currentTarget.style.color = '#9ca3af'}
              >
                ✕
              </button>
            )}
          </div>
          {dniBusqueda && dniBusqueda.length < 6 && (
            <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>
              Ingrese al menos 6 dígitos para buscar
            </p>
          )}
        </div>
      </div>
    </div>

      {/* Sección expandible con información del alumno */}
      {mostrarModalAlumno && alumnoEncontrado && (
        <div style={{
          background: '#ffffff',
          borderRadius: '12px',
          padding: isMobile ? '24px' : '32px',
          boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
          border: '1px solid #e5e7eb',
          marginBottom: '32px',
          transition: 'all 0.3s ease-out',
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: '24px',
            paddingBottom: '16px',
            borderBottom: '1px solid #e5e7eb',
          }}>
            <div>
              <h2 style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: '600', color: '#111827', marginBottom: '8px' }}>
                 Historial de Pagos
              </h2>
              <p style={{ fontSize: isMobile ? '14px' : '16px', color: '#6b7280' }}>
                Detalles completos del alumno
              </p>
            </div>
            <button
              onClick={cerrarModal}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '24px',
                cursor: 'pointer',
                color: '#9ca3af',
                padding: '4px 8px',
                lineHeight: '1',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#f3f4f6'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
            >
              ✕
            </button>
          </div>

          <div>
              {/* Información del alumno */}
              <div style={{ ...alumnoCardStyle, boxShadow: 'none', border: 'none', padding: 0, marginBottom: '24px' }}>
                <div style={alumnoHeaderStyle}>
                  <div>
                    <h3 style={alumnoNombreStyle}>{alumnoEncontrado.nombreAlumno}</h3>
                    <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>
                      Total pagado: <span style={{ fontWeight: '600', color: '#10b981' }}>
                        ${alumnoEncontrado.totalPagado.toLocaleString('es-AR')}
                      </span>
                    </p>
                  </div>
                  <span style={estadoBadgeStyle(alumnoEncontrado.alDia)}>
                    {alumnoEncontrado.alDia ? '✓ Al día' : '⚠ Debe meses'}
                  </span>
                </div>

                {/* Grid de pagos realizados - Colapsable */}
                <div>
                  <a
                    onClick={() => setMostrarPagosRealizados(!mostrarPagosRealizados)}
                    style={pagosRealizadosLinkStyle}
                    onMouseEnter={(e) => e.currentTarget.style.borderBottomColor = '#2563eb'}
                    onMouseLeave={(e) => e.currentTarget.style.borderBottomColor = 'transparent'}
                  >
                    <span>{mostrarPagosRealizados ? '▼' : '▶'}</span>
                    <span>Pagos Realizados ({alumnoEncontrado.pagos.length})</span>
                  </a>

                  {mostrarPagosRealizados && (
                    <div style={pagosGridStyle}>
                      {alumnoEncontrado.pagos.map((pago) => (
                        <div key={pago.id} style={pagoItemStyle}>
                          <div style={mesLabelStyle}>
                            {(() => {
                              const [año, mes] = pago.mes_afectado.split('-');
                              const fecha = new Date(parseInt(año), parseInt(mes) - 1, 15);
                              return fecha.toLocaleDateString('es-AR', {
                                month: 'long',
                                year: 'numeric'
                              });
                            })()}
                          </div>
                          <div style={montoStyle}>
                            ${pago.amount.toLocaleString('es-AR')}
                          </div>
                          <div style={{ fontSize: '11px', color: '#9ca3af', marginTop: '4px' }}>
                            {pago.carrera}
                          </div>
                          <div style={{ fontSize: '11px', color: '#9ca3af' }}>
                            {new Date(pago.fecha_pago).toLocaleDateString('es-AR')}
                          </div>
                          <button
                            onClick={() => eliminarPago(pago.id)}
                            style={{
                              ...deleteButtonStyle,
                              width: '100%',
                              marginTop: '8px',
                              fontSize: '11px',
                              padding: '4px 8px'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = '#fecaca'}
                            onMouseLeave={(e) => e.currentTarget.style.background = '#fee2e2'}
                          >
                            Eliminar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Meses que debe - Sección colapsable */}
                {alumnoEncontrado.mesesDebe.length > 0 && (
                  <div style={{ marginTop: '16px' }}>
                    <button
                      onClick={() => setMostrarMesesPendientes(!mostrarMesesPendientes)}
                      style={collapseButtonStyle}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#fef2f2'}
                      onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
                    >
                      <span>{mostrarMesesPendientes ? '▼' : '▶'}</span>
                      <span>
                        {mostrarMesesPendientes ? 'Ocultar' : 'Ver'} Meses Pendientes de Pago ({alumnoEncontrado.mesesDebe.length})
                      </span>
                    </button>

                    {mostrarMesesPendientes && (
                      <div style={mesesDebeStyle}>
                        <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#991b1b', marginBottom: '4px' }}>
                           Meses pendientes de pago
                        </h4>
                        <div style={mesesDebeListStyle}>
                          {alumnoEncontrado.mesesDebe.map((mes) => (
                            <span key={mes} style={mesDebeBadgeStyle}>
                              {(() => {
                                const [año, mesNum] = mes.split('-');
                                const fecha = new Date(parseInt(año), parseInt(mesNum) - 1, 15);
                                return fecha.toLocaleDateString('es-AR', {
                                  month: 'long',
                                  year: 'numeric'
                                });
                              })()}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Pagos;
