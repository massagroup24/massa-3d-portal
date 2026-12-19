import type { ReactNode } from 'react';
import { Header } from '../ui/Header';
import { Dock, NavTab } from '../ui/Dock';
import { MobileNavBar } from '../ui/MobileNavBar';
import { OrbBackground } from '../ui/OrbBackground';

interface PortalLayoutProps {
  children: ReactNode;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  projectName?: string;
  userRole?: 'client' | 'architect' | 'guest';
  onLogout?: () => void;
  hideNav?: boolean;
  publicProjects?: { id: string; name: string }[];
  onSelectProject?: (id: string) => void;
  onContact?: () => void;
  onBackToPortfolio?: () => void;
}

export function PortalLayout({
  children,
  activeTab,
  onSelectTab,
  projectName = 'IBIZA A14',

  userRole = 'client',
  onLogout,
  hideNav = false,
  publicProjects,
  onSelectProject,
  onContact,
  onBackToPortfolio,
}: PortalLayoutProps) {
  const isF22 = Boolean(!projectName?.includes('B3') && (projectName?.includes('F22') || projectName?.includes('HACIENDA') || projectName?.includes('Hacienda')));
  const primaryColor = isF22 ? '#DFC47B' : '#9CD01A';
  return (
    <div className="relative min-h-screen w-full bg-[#0D0D0E] text-[#F5F5F5] flex flex-col overflow-x-hidden selection:bg-[#9CD01A] selection:text-[#0D0D0E]">
      {/* Fondo de Orbes Ambientales */}
      <OrbBackground />

      {/* Cabecera Corporativa */}
      <Header
        projectName={projectName}
        userRole={userRole}
        onLogout={onLogout}
        publicProjects={publicProjects}
        onSelectProject={onSelectProject}
        onContact={onContact}
        onBackToPortfolio={onBackToPortfolio}
      />

      {/* Área Principal de Contenido con Espaciado para el Dock / Barra Móvil */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-36 sm:pb-40">
        {children}
      </main>

      {/* Navegación Adaptativa: Dock en Escritorio y Barra en Móvil */}
      {!hideNav && (
        <>
          {/* Dock centrado en escritorio */}
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
            <Dock activeTab={activeTab} onSelectTab={onSelectTab} userRole={userRole} brandColor={primaryColor} />
          </div>

          {/* Barra inferior de vidrio en móvil */}
          <MobileNavBar activeTab={activeTab} onSelectTab={onSelectTab} userRole={userRole} brandColor={primaryColor} />
        </>
      )}
    </div>
  );
}
