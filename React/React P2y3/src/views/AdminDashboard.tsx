import React, { useEffect, useState } from 'react';
import { Users, GraduationCap, BookOpen, Loader2 } from 'lucide-react';

// Interfaz para modelar la respuesta del backend
interface AdminStatsInterface {
  total_estudiantes: number;
  estudiantes_cambio_porcentaje: number;
  cursos_activos: number;
  cursos_cambio_porcentaje: number;
  pagos_del_mes: number;
  pagos_cambio_porcentaje: number;
  materias_totales: number;
}

const AdminDashboard = () => {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const userName = user.firstname || user.firstName || "Administrador";
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [stats, setStats] = useState<AdminStatsInterface | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Función para obtener las estadísticas del backend
  const fetchAdminStats = async () => {
    try {
      setIsLoading(true);
      const token = localStorage.getItem("token");
      console.log("Fetching admin stats with token:", token ? "Token exists" : "No token");

      const response = await fetch("http://localhost:8000/admin/stats", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log("Response status:", response.status);
      console.log("Response ok:", response.ok);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error response:", errorText);
        throw new Error(`Error al obtener las estadísticas: ${response.status}`);
      }

      const responseData = await response.json();
      console.log("Stats data received:", responseData);
      // El backend envía los datos dentro de un objeto "data"
      setStats(responseData.data);
    } catch (error) {
      console.error("Error al cargar las estadísticas:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminStats();
  }, []);

  // Estilos
  const containerStyle: React.CSSProperties = {
    maxWidth: '1400px',
    margin: '0 auto',
    padding: isMobile ? '40px 24px' : '60px 40px',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  };

  const welcomeCardStyle: React.CSSProperties = {
    background: '#ffffff',
    borderRadius: '12px',
    padding: isMobile ? '32px 24px' : '40px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    marginBottom: '48px',
  };

  const greetingStyle: React.CSSProperties = {
    fontSize: isMobile ? '14px' : '16px',
    color: '#6b7280',
    marginBottom: '8px',
    fontWeight: '500',
  };

  const userNameStyle: React.CSSProperties = {
    fontSize: isMobile ? '28px' : '36px',
    fontWeight: '700',
    color: '#10b981',
    marginBottom: '8px',
    letterSpacing: '-0.025em',
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '15px' : '16px',
    color: '#6b7280',
    lineHeight: '1.6',
  };

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: isMobile ? '20px' : '24px',
    fontWeight: '600',
    color: '#111827',
    marginBottom: '24px',
    letterSpacing: '-0.02em',
  };

  const statsGridStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)',
    gap: '20px',
    marginBottom: '48px',
  };

  const statCardStyle: React.CSSProperties = {
    background: '#ffffff',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    transition: 'all 0.2s',
  };

  const statIconContainerStyle = (bgColor: string): React.CSSProperties => ({
    width: '48px',
    height: '48px',
    borderRadius: '10px',
    background: bgColor,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '16px',
  });

  const statValueStyle: React.CSSProperties = {
    fontSize: isMobile ? '28px' : '32px',
    fontWeight: '700',
    color: '#111827',
    marginBottom: '4px',
  };

  const statLabelStyle: React.CSSProperties = {
    fontSize: '14px',
    color: '#6b7280',
    marginBottom: '8px',
  };

  const statChangeStyle = (isPositive: boolean): React.CSSProperties => ({
    fontSize: '13px',
    color: isPositive ? '#10b981' : '#ef4444',
    fontWeight: '500',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  });

  return (
    <div style={containerStyle}>
      {/* Welcome Card */}
      <div style={welcomeCardStyle}>
        <p style={greetingStyle}>Panel de Administración</p>
        <h1 style={userNameStyle}>{userName}</h1>
        <p style={subtitleStyle}>
          Gestiona estudiantes, cursos, pagos y toda la información de tu institución educativa.
        </p>
      </div>

      {/* Estadísticas Principales */}
      <h2 style={sectionTitleStyle}>Estadísticas Generales</h2>
      <div style={statsGridStyle}>
        {/* Total de Estudiantes */}
        <div style={statCardStyle}>
          <div style={statIconContainerStyle('#dbeafe')}>
            <Users size={24} style={{ color: '#2563eb' }} />
          </div>
          <p style={statLabelStyle}>Total Estudiantes</p>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0' }}>
              <Loader2 size={20} style={{ color: '#6b7280', animation: 'spin 1s linear infinite' }} />
              <span style={{ color: '#6b7280', fontSize: '14px' }}>Cargando...</span>
            </div>
          ) : (
            <h3 style={statValueStyle}>{stats?.total_estudiantes || 0}</h3>
          )}
        </div>

        {/* Cursos Activos */}
        <div style={statCardStyle}>
          <div style={statIconContainerStyle('#dcfce7')}>
            <GraduationCap size={24} style={{ color: '#10b981' }} />
          </div>
          <p style={statLabelStyle}>Cursos Totales</p>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0' }}>
              <Loader2 size={20} style={{ color: '#6b7280', animation: 'spin 1s linear infinite' }} />
              <span style={{ color: '#6b7280', fontSize: '14px' }}>Cargando...</span>
            </div>
          ) : (
            <h3 style={statValueStyle}>{stats?.cursos_activos || 0}</h3>
          )}
        </div>

        {/* Materias Totales */}
        <div style={statCardStyle}>
          <div style={statIconContainerStyle('#e0e7ff')}>
            <BookOpen size={24} style={{ color: '#6366f1' }} />
          </div>
          <p style={statLabelStyle}>Materias Totales</p>
          {isLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '16px 0' }}>
              <Loader2 size={20} style={{ color: '#6b7280', animation: 'spin 1s linear infinite' }} />
              <span style={{ color: '#6b7280', fontSize: '14px' }}>Cargando...</span>
            </div>
          ) : (
            <h3 style={statValueStyle}>{stats?.materias_totales || 0}</h3>
          )}
        </div>
      </div>

    </div>
  );
};

export default AdminDashboard;
