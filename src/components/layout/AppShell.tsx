import React, { useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Cake,
  CalendarCheck,
  CalendarX2,
  ClipboardList,
  Download,
  FolderOpen,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  School,
  Settings,
  Shield,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '../ui/Primitives';
import { ChurchLogo } from '../ui/ChurchLogo';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import type { NavSectionId, ServiceId, UserProfile } from '../../types';
import { formatDisplayName, getRoleLabel, getServiceLabel } from '../../types';
import { formatTodayArabic, hasPermission } from '../../lib/helpers';

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface AppShellProps {
  user: UserProfile;
  serviceId: ServiceId;
  activeSection: NavSectionId;
  onNavigate: (section: NavSectionId) => void;
  onLogout: () => void;
  unreadCount: number;
  pendingRegistrationsCount: number;
  pendingAbsencesCount: number;
  pendingPreparationsCount: number;
  children: React.ReactNode;
}

export function AppShell({
  user,
  serviceId,
  activeSection,
  onNavigate,
  onLogout,
  unreadCount,
  pendingRegistrationsCount,
  pendingAbsencesCount,
  pendingPreparationsCount,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const buildNavItems = (): { group: string; items: NavItem[] }[] => {
    const stuLabel = serviceId === 'boys' ? 'إدارة المخدومين' : 'إدارة المخدومات';
    const srvLabel = serviceId === 'boys' ? 'الخدام' : 'الخادمات';

    if (user.role === 'student') {
      return [
        {
          group: 'حسابي',
          items: [
            { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard className="w-4 h-4" /> },
            { id: 'profile', label: 'ملفي الشخصي', icon: <UserCircle className="w-4 h-4" /> },
            { id: 'attendance', label: 'سجل حضوري', icon: <CalendarCheck className="w-4 h-4" /> },
            { id: 'announcements', label: 'الإعلانات', icon: <Megaphone className="w-4 h-4" /> },
            { id: 'notifications', label: 'الإشعارات', icon: <Bell className="w-4 h-4" />, badge: unreadCount },
          ],
        },
      ];
    }

    if (user.role === 'servant') {
      return [
        {
          group: 'الخدمة',
          items: [
            { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard className="w-4 h-4" /> },
            { id: 'our_service', label: 'خدمتنا', icon: <FolderOpen className="w-4 h-4" /> },
            { id: 'classes', label: 'فصولي', icon: <School className="w-4 h-4" /> },
            ...(hasPermission(user, 'view_students')
              ? [{ id: 'students' as NavSectionId, label: stuLabel, icon: <Users className="w-4 h-4" /> }]
              : []),
            { id: 'attendance', label: 'الحضور والغياب', icon: <CalendarCheck className="w-4 h-4" /> },
            { id: 'preparations', label: 'التحضير وملفات PDF', icon: <BookOpen className="w-4 h-4" /> },
            { id: 'absences', label: 'طلبات الاعتذار', icon: <CalendarX2 className="w-4 h-4" /> },
            { id: 'followups', label: 'الافتقاد والمتابعة', icon: <HeartHandshake className="w-4 h-4" /> },
          ],
        },
        {
          group: 'التواصل',
          items: [
            { id: 'announcements', label: 'الإعلانات', icon: <Megaphone className="w-4 h-4" /> },
            { id: 'notifications', label: 'الإشعارات', icon: <Bell className="w-4 h-4" />, badge: unreadCount },
            { id: 'profile', label: 'ملفي الشخصي', icon: <UserCircle className="w-4 h-4" /> },
          ],
        },
      ];
    }

    // Admin & Assistant
    const groups: { group: string; items: NavItem[] }[] = [
      {
        group: 'نظرة عامة',
        items: [
          { id: 'dashboard', label: 'الرئيسية', icon: <LayoutDashboard className="w-4 h-4" /> },
          { id: 'our_service', label: 'خدمتنا', icon: <FolderOpen className="w-4 h-4" /> },
          ...(hasPermission(user, 'view_students')
            ? [{ id: 'students' as NavSectionId, label: stuLabel, icon: <Users className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'approve_registrations')
            ? [
                {
                  id: 'registrations' as NavSectionId,
                  label: 'طلبات التسجيل',
                  icon: <ClipboardList className="w-4 h-4" />,
                  badge: pendingRegistrationsCount,
                },
              ]
            : []),
        ],
      },
      {
        group: 'الهيكل والخدمة',
        items: [
          ...(hasPermission(user, 'manage_servants')
            ? [{ id: 'servants' as NavSectionId, label: srvLabel, icon: <UserCheck className="w-4 h-4" /> }]
            : []),
          ...(user.role === 'admin'
            ? [{ id: 'assistants' as NavSectionId, label: 'الأمناء المساعدون', icon: <Shield className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'manage_classes')
            ? [{ id: 'classes' as NavSectionId, label: 'الفصول والأعوام', icon: <School className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'manage_preparations') || hasPermission(user, 'review_preparations')
            ? [
                {
                  id: 'preparations' as NavSectionId,
                  label: 'التحضيرات',
                  icon: <BookOpen className="w-4 h-4" />,
                  badge: pendingPreparationsCount,
                },
              ]
            : []),
          ...(hasPermission(user, 'manage_absences')
            ? [
                {
                  id: 'absences' as NavSectionId,
                  label: 'طلبات الاعتذار',
                  icon: <CalendarX2 className="w-4 h-4" />,
                  badge: pendingAbsencesCount,
                },
              ]
            : []),
          ...(hasPermission(user, 'manage_followups')
            ? [{ id: 'followups' as NavSectionId, label: 'الافتقاد والرعاية', icon: <HeartHandshake className="w-4 h-4" /> }]
            : []),
        ],
      },
      {
        group: 'الحضور والتقارير',
        items: [
          ...(hasPermission(user, 'manage_attendance')
            ? [{ id: 'attendance' as NavSectionId, label: 'الحضور والغياب', icon: <CalendarCheck className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'view_reports')
            ? [{ id: 'reports' as NavSectionId, label: 'التقارير والإحصائيات', icon: <BarChart3 className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'manage_rewards')
            ? [{ id: 'rewards' as NavSectionId, label: 'المكافآت الشهرية', icon: <Award className="w-4 h-4" /> }]
            : []),
          { id: 'birthdays', label: 'أعياد الميلاد', icon: <Cake className="w-4 h-4" /> },
          ...(hasPermission(user, 'export_reports')
            ? [{ id: 'exports' as NavSectionId, label: 'تصدير التقارير', icon: <Download className="w-4 h-4" /> }]
            : []),
        ],
      },
      {
        group: 'التواصل والنظام',
        items: [
          ...(hasPermission(user, 'manage_announcements')
            ? [{ id: 'announcements' as NavSectionId, label: 'الإعلانات', icon: <Megaphone className="w-4 h-4" /> }]
            : []),
          { id: 'notifications', label: 'الإشعارات', icon: <Bell className="w-4 h-4" />, badge: unreadCount },
          ...(user.role === 'admin' || hasPermission(user, 'view_reports')
            ? [{ id: 'activity_logs' as NavSectionId, label: 'سجل النشاط', icon: <Activity className="w-4 h-4" /> }]
            : []),
          ...(hasPermission(user, 'manage_settings')
            ? [{ id: 'settings' as NavSectionId, label: 'الإعدادات', icon: <Settings className="w-4 h-4" /> }]
            : []),
          { id: 'profile' as NavSectionId, label: 'حسابي وكلمة المرور', icon: <UserCircle className="w-4 h-4" /> },
        ],
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  };

  const navGroups = buildNavItems();

  const handleSelect = (id: NavSectionId) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* User Card (matches Option A top profile block) */}
      <div className="p-5 border-b border-[var(--border-subtle)] text-center space-y-2.5">
        <div className="flex justify-center">
          <Avatar name={user.displayName} src={user.photoUrl} size="xl" />
        </div>
        <div>
          <p className="font-bold text-sm text-[var(--text-primary)] truncate">
            {formatDisplayName(user.displayName, user.role, serviceId)}
          </p>
          <p className="text-xs text-[var(--accent-text)] mt-0.5">
            {getRoleLabel(user.role, serviceId)} · {getServiceLabel(serviceId)}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.group} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-medium text-[var(--text-muted)]">
              {group.group}
            </p>
            {group.items.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent)] text-white shadow-[0_8px_22px_var(--accent-glow)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] hover:-translate-x-0.5 hover:shadow-[0_4px_14px_rgba(0,0,0,0.28)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Logout */}
      <div className="p-3 border-t border-[var(--border-subtle)]">
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-300 border border-transparent hover:border-rose-500/35 hover:bg-rose-500/15 hover:text-rose-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_rgba(244,63,94,0.2)] transition-all duration-200 cursor-pointer active:scale-[0.98]"
        >
          <LogOut className="w-4 h-4" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div data-service={serviceId} dir="rtl" className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[var(--surface)] border-l border-[var(--border-subtle)] sticky top-0 h-screen flex-col no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] bg-[var(--surface)] border-l border-[var(--border-subtle)] h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
              <span className="font-bold text-sm">{getServiceLabel(serviceId)}</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                aria-label="إغلاق القائمة"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{sidebarContent}</div>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-[var(--surface)]/92 backdrop-blur-md border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer shrink-0"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <ChurchLogo className="w-6 h-6 text-amber-300 shrink-0" />
              <div className="min-w-0 leading-tight">
                <span className="font-display font-bold text-sm sm:text-base whitespace-nowrap truncate block">
                  {getServiceLabel(serviceId)} · {serviceId === 'boys' ? 'ولاد الأمير' : 'بنات الأمير'}
                </span>
                <span className="hidden sm:block text-[11px] text-[var(--text-muted)] truncate">
                  كنيسة الملاك ميخائيل والأمير تادرس الشطبي
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-[var(--text-secondary)] whitespace-nowrap">
              {formatTodayArabic()}
            </span>
            <PWAInstallButton variant="compact" />
            <button
              onClick={() => handleSelect('notifications')}
              className="relative w-10 h-10 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] hover:-translate-y-0.5 hover:shadow-[0_6px_18px_var(--accent-glow)] transition-all duration-200 cursor-pointer active:scale-[0.96]"
              aria-label="الإشعارات"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
