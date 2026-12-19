import { useApp } from '../../context/AppContext';
import { AdminSidebarView, type AdminSidebarProps } from './AdminSidebarView';

export const AdminSidebar = (props: AdminSidebarProps) => {
  const { activeAdminRoute, setActiveAdminRoute, language } = useApp();
  return <AdminSidebarView {...props} activeAdminRoute={activeAdminRoute} setActiveAdminRoute={setActiveAdminRoute} language={language} />;
};
