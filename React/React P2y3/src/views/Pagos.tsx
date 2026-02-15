import { useEffect, useState } from "react";
import Select from 'react-select';
import toast, { Toaster } from 'react-hot-toast';

// Tipos
interface Usuario {
  id: number;
  firstname: string;
  lastname: string;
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

const Pagos = () => {
  const [pagos, setPagos] = useState<Pago[]>([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  const [usuarioPago, setUsuarioPago] = useState("");
  const [monto, setMonto] = useState("");
  const [mesPago, setMesPago] = useState("");

  // Estados para búsqueda de alumno
  const [alumnoSeleccionadoParaBusqueda, setAlumnoSeleccionadoParaBusqueda] = useState<{ value: number; label: string } | null>(null);
  const [alumnoEncontrado, setAlumnoEncontrado] = useState<AlumnoPagos | null>(null);
  const [mostrarModalAlumno, setMostrarModalAlumno] = useState(false);

  // Estado para manejar el colapso de meses pendientes
  const [mostrarMesesPendientes, setMostrarMesesPendientes] = useState(false);

  // Estado para manejar el colapso de pagos realizados
  const [mostrarPagosRealizados, setMostrarPagosRealizados] = useState(false);

  // Estados para Infinite Scroll y búsqueda
  const [opcionesUsuarios, setOpcionesUsuarios] = useState<{ value: number; label: string }[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Forzar el año del ciclo lectivo 2025
  const cicloLectivo = 2025;
  const fechaActual = new Date();
  const mesNumeroActual = fechaActual.getMonth() + 1; // 1-12
  const mesActualFormatted = mesNumeroActual.toString().padStart(2, '0');
  const mesActual = `${cicloLectivo}-${mesActualFormatted}`;

  // Función para cargar usuarios con paginación y búsqueda (solo alumnos)
  const fetchUsers = async (searchTerm: string = "", lastSeenId?: number) => {
    if (isLoadingUsers) return;

    setIsLoadingUsers(true);
    try {
      let url = `http://localhost:8000/user/alumnos?limit=20`;

      if (searchTerm) {
        url += `&search=${encodeURIComponent(searchTerm)}`;
      }

      if (lastSeenId) {
        url += `&last_seen_id=${lastSeenId}`;
      }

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

        // Si hay término de búsqueda, reemplazar; si no, agregar (scroll infinito)
        if (searchTerm) {
          setOpcionesUsuarios(newOptions);
        } else {
          setOpcionesUsuarios((prev) => [...prev, ...newOptions]);
        }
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
      fetchUsers(searchTerm, nextCursor);
    }
  };

  // Handler para búsqueda en tiempo real con debounce
  const handleInputChange = (inputValue: string) => {
    setSearchTerm(inputValue);

    // Limpiar timeout anterior
    if ((window as any).searchTimeout) {
      clearTimeout((window as any).searchTimeout);
    }

    // Crear nuevo timeout para búsqueda
    (window as any).searchTimeout = setTimeout(() => {
      if (inputValue.trim()) {
        fetchUsers(inputValue);
      } else {
        // Si borra el texto, cargar los primeros 20
        fetchUsers();
      }
    }, 300); // 300ms de debounce
  };

  // Función para generar meses del ciclo lectivo 2025 hasta el mes actual
  const generarMesesDelAnio = () => {
    const meses: string[] = [];
    const cicloLectivo = 2025; // Ciclo lectivo fijo
    const fechaActual = new Date();
    const añoActual = fechaActual.getFullYear();
    const mesActualNumero = fechaActual.getMonth() + 1; // 1-12

    // Si estamos en 2025, generar meses desde enero hasta el mes actual
    if (añoActual === cicloLectivo) {
      for (let mes = 1; mes <= mesActualNumero; mes++) {
        const mesStr = mes.toString().padStart(2, '0');
        meses.push(`${cicloLectivo}-${mesStr}`);
      }
    }
    // Si estamos después de 2025, generar todos los meses de 2025
    else if (añoActual > cicloLectivo) {
      for (let mes = 1; mes <= 12; mes++) {
        const mesStr = mes.toString().padStart(2, '0');
        meses.push(`${cicloLectivo}-${mesStr}`);
      }
    }
    // Si estamos antes de 2025 (2024 o anterior), no generar meses
    // No debería pasar, pero por si acaso

    return meses;
  };

  // Función para manejar la selección de alumno en el buscador
  const handleAlumnoBusquedaChange = async (selectedOption: { value: number; label: string } | null) => {
    if (!selectedOption) {
      // Si se limpia la selección, resetear todo
      setAlumnoSeleccionadoParaBusqueda(null);
      setAlumnoEncontrado(null);
      setMostrarModalAlumno(false);
      return;
    }

    // Actualizar el estado con la opción seleccionada
    setAlumnoSeleccionadoParaBusqueda(selectedOption);

    try {
      const nombreCompleto = selectedOption.label;

      // Obtener pagos del usuario usando el nuevo endpoint con search
      const response = await fetch(
        `http://localhost:8000/payment/search?search=${encodeURIComponent(nombreCompleto)}&format=full`
      );

      if (!response.ok) {
        if (response.status === 404) {
          toast.error("No se encontró ningún usuario con ese nombre", {
            icon: '',
          });
        } else {
          throw new Error("Error al obtener pagos del usuario");
        }
        setAlumnoEncontrado(null);
        return;
      }

      const data = await response.json();

      // El formato 'full' retorna: { usuario: {...}, payments: [...], total_payments: n, next_cursor: ... }
      let pagosFormateados: Pago[] = [];

      // Formatear pagos si existen
      if (data.payments && data.payments.length > 0) {
        pagosFormateados = data.payments.map((p: any) => ({
          id: p.id,
          amount: p.amount,
          fecha_pago: p.fecha_pago,
          mes_afectado: p.mes_afectado.slice(0, 7), // Formato YYYY-MM
          usuario: p.usuario,
          carrera: p.curso,
        }));
      }

      // Filtrar solo pagos del ciclo lectivo actual (2025)
      const cicloLectivoActual = "2025";
      const pagosCicloActual = pagosFormateados.filter((p: Pago) =>
        p.mes_afectado?.startsWith(cicloLectivoActual)
      );

      // Calcular meses esperados y meses pendientes
      const mesesEsperados = generarMesesDelAnio();
      const mesesPagados = pagosCicloActual.map((p: Pago) => p.mes_afectado);
      const mesesDebe = mesesEsperados.filter((mes: string) => !mesesPagados.includes(mes));
      const totalPagado = pagosCicloActual.reduce((acc: number, p: Pago) => acc + p.amount, 0);
      const alDia = mesesDebe.length === 0;

      // Mostrar modal incluso si no tiene pagos
      setAlumnoEncontrado({
        nombreAlumno: data.usuario.nombre_completo,
        pagos: pagosCicloActual.sort((a, b) => a.mes_afectado.localeCompare(b.mes_afectado)),
        totalPagado,
        mesesPagados,
        mesesDebe,
        alDia
      });
      setMostrarMesesPendientes(pagosCicloActual.length === 0); // Expandir meses pendientes si no tiene pagos
      setMostrarPagosRealizados(false);
      setMostrarModalAlumno(true);
    } catch (error) {
      console.error("Error al buscar alumno:", error);
      toast.error("Error al buscar alumno. Por favor, intenta nuevamente.", {
        icon: '',
      });
    }
  };

  const cerrarModal = () => {
    setMostrarModalAlumno(false);
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    // Cargar primeros 20 usuarios
    fetchUsers();

    fetch("http://localhost:8000/payment/paginated")
      .then(res => res.json())
      .then(data => {
        // El endpoint devuelve { payments: [...], next_cursor: ... }
        if (data.payments && Array.isArray(data.payments)) {
          const pagosFormateados = data.payments.map((p: any) => ({
            id: p.id_pago,
            amount: p.monto,
            fecha_pago: p.fecha_de_pago,
            mes_afectado: p.mes_pagado.slice(0, 7),
            usuario: p.alumno,
            carrera: p.curso_afectado,
          }));

          // Filtrar solo pagos del ciclo lectivo actual (2025)
          const cicloLectivoActual = "2025";
          const pagosCicloActual = pagosFormateados.filter((p: Pago) =>
            p.mes_afectado?.startsWith(cicloLectivoActual)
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
    if (!usuarioPago || !monto || !mesPago) {
      toast.error("Por favor completa todos los campos", {
        icon: '',
      });
      return;
    }

    // Validar que el mes sea del ciclo lectivo 2025
    if (!mesPago.startsWith('2025-')) {
      toast.error("Solo se pueden registrar pagos del ciclo lectivo 2025", {
        icon: '',
        duration: 5000,
      });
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
        const usuario = userData.users?.find((u: any) => u.id === parseInt(usuarioPago));

        if (usuario) {
          const username = `${usuario.firstname} ${usuario.lastname}`;

          // Obtener todos los pagos
          const pagosRes = await fetch("http://localhost:8000/payment/paginated");

          if (pagosRes.ok) {
            const pagosData = await pagosRes.json();

            if (pagosData.payments && Array.isArray(pagosData.payments)) {
              // Verificar si ya existe un pago para este alumno en este mes
              const pagoDuplicado = pagosData.payments.find((p: any) =>
                p.alumno === username && p.mes_pagado.slice(0, 7) === mesAfectado
              );

              if (pagoDuplicado) {
                toast.error(`Ya existe un pago registrado para ${username} en ${mesAfectado}`, {
                  icon: '',
                  duration: 5000,
                });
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
          amount: parseFloat(monto),
          affect_month: fechaAfectada,
        }),
      });

      if (!res.ok) throw new Error(`Error ${res.status}`);

      await res.json();

      toast.success("Pago registrado exitosamente", {
        icon: '',
      });

      setUsuarioPago("");
      setMonto("");
      setMesPago("");

      // Recargar después de un pequeño delay para que se vea el toast
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      console.error("Error al registrar pago:", err);
      toast.error("Error al registrar el pago. Por favor, intenta nuevamente.", {
        icon: '',
      });
    }
  };

  const eliminarPago = async (id: number) => {
    console.log('Función eliminarPago llamada con ID:', id);

    // Mostrar toast de confirmación
    toast((t) => (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ fontWeight: '600', fontSize: '15px' }}>
          ¿Eliminar este pago?
        </div>
        <div style={{ fontSize: '14px', color: '#6b7280' }}>
          Esta acción no se puede deshacer
        </div>
        <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              console.log('Click en Eliminar del toast, ID:', id);
              toast.dismiss(t.id);
              confirmarEliminacion(id);
            }}
            style={{
              flex: 1,
              padding: '8px 16px',
              borderRadius: '6px',
              border: 'none',
              background: '#ef4444',
              color: 'white',
              fontWeight: '500',
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            Eliminar
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              console.log('Click en Cancelar del toast');
              toast.dismiss(t.id);
            }}
            style={{
              flex: 1,
              padding: '8px 16px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              background: 'white',
              color: '#374151',
              fontWeight: '500',
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            Cancelar
          </button>
        </div>
      </div>
    ), {
      duration: Infinity,
      icon: '',
    });
  };

  const confirmarEliminacion = async (id: number) => {
    try {
      console.log(`Intentando eliminar pago con ID: ${id}`);

      const response = await fetch(`http://localhost:8000/payment/delete/${id}`, {
        method: "DELETE",
      });

      console.log(`Respuesta del servidor - Status: ${response.status}`);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Error desconocido" }));
        console.error("Error en la respuesta:", errorData);
        throw new Error(errorData.detail || "Error al eliminar el pago");
      }

      const data = await response.json();
      console.log("Pago eliminado exitosamente:", data);

      // Recargar la búsqueda del alumno si hay uno encontrado
      if (alumnoEncontrado) {
        const pagosActualizados = alumnoEncontrado.pagos.filter((p: Pago) => p.id !== id);
        const mesesEsperados = generarMesesDelAnio();
        const mesesPagados = pagosActualizados.map((p: Pago) => p.mes_afectado);
        const mesesDebe = mesesEsperados.filter((mes: string) => !mesesPagados.includes(mes));
        const totalPagado = pagosActualizados.reduce((acc: number, p: Pago) => acc + p.amount, 0);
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

      toast.success("Pago eliminado exitosamente", {
        icon: '',
      });
    } catch (error: any) {
      console.error("Error al eliminar pago:", error);
      const errorMessage = error?.message || "Error desconocido al eliminar el pago";
      toast.error(`Error: ${errorMessage}`, {
        icon: '',
        duration: 5000,
      });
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
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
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
      {/* Toaster con z-index más alto que el modal */}
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            zIndex: 10000, // Más alto que el modal (1000)
          },
        }}
      />

      {/* Header */}
      <div style={headerContainerStyle}>
        <h1 style={headerTitleStyle}> Gestión de Pagos</h1>
        <p style={headerSubtitleStyle}>Administra pagos y cuotas de manera eficiente</p>
      </div>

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
            onInputChange={handleInputChange}
            onMenuScrollToBottom={handleMenuScrollToBottom}
            placeholder=" Buscar y seleccionar alumno..."
            isClearable
            isSearchable
            isLoading={isLoadingUsers}
            loadingMessage={() => "Buscando alumnos..."}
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
            min="2025-01"
            max="2025-12"
            style={inputStyle}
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

      {/* Buscador de alumno por nombre */}
      <div style={searchCardStyle}>
        <h2 style={searchTitleStyle}>
           Buscar Historial de Pagos
        </h2>
        <p style={{ fontSize: isMobile ? '13px' : '14px', color: '#6b7280', marginBottom: '16px' }}>
          Selecciona un alumno para ver su historial de pagos del ciclo lectivo 2025
        </p>
        <Select
          options={opcionesUsuarios}
          value={alumnoSeleccionadoParaBusqueda}
          onChange={handleAlumnoBusquedaChange}
          onInputChange={handleInputChange}
          onMenuScrollToBottom={handleMenuScrollToBottom}
          placeholder="🔍 Buscar y seleccionar alumno..."
          isClearable
          isSearchable
          isLoading={isLoadingUsers}
          loadingMessage={() => "Buscando alumnos..."}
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
      </div>

      {/* Modal con información del alumno */}
      {mostrarModalAlumno && alumnoEncontrado && (
        <div style={modalOverlayStyle} onClick={cerrarModal}>
          <div style={modalContentStyle} onClick={(e) => e.stopPropagation()}>
            {/* Header del modal */}
            <div style={modalHeaderStyle}>
              <h2 style={{ fontSize: isMobile ? '20px' : '24px', fontWeight: '600', color: '#111827', marginBottom: '8px' }}>
                 Historial de Pagos
              </h2>
              <p style={{ fontSize: isMobile ? '14px' : '16px', color: '#6b7280' }}>
                Detalles completos del alumno
              </p>
              <button
                onClick={cerrarModal}
                style={closeButtonStyle}
                onMouseEnter={(e) => e.currentTarget.style.background = '#fecaca'}
                onMouseLeave={(e) => e.currentTarget.style.background = '#fee2e2'}
              >
                ✕
              </button>
            </div>

            {/* Body del modal */}
            <div style={modalBodyStyle}>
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
                    <span> Pagos Realizados ({alumnoEncontrado.pagos.length})</span>
                  </a>

                  {mostrarPagosRealizados && (
                    <div style={pagosGridStyle}>
                      {alumnoEncontrado.pagos.map((pago) => (
                        <div key={pago.id} style={pagoItemStyle}>
                          <div style={mesLabelStyle}>
                            {new Date(pago.mes_afectado + '-01').toLocaleDateString('es-AR', {
                              month: 'long',
                              year: 'numeric'
                            })}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              console.log('Click en botón eliminar, ID:', pago.id);
                              eliminarPago(pago.id);
                            }}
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
                              {new Date(mes + '-01').toLocaleDateString('es-AR', {
                                month: 'long',
                                year: 'numeric'
                              })}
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
        </div>
      )}
    </div>
  );
};

export default Pagos;