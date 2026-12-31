import React from 'react';
import {
  BookOpen,
  CalendarDays,
  FileText,
  Lock,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  Trash2,
} from 'lucide-react';
import { NavTab, THEME_META, ThemeId } from '../types';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  onOpenSettings: () => void;
  trashCount: number;
  diaryLocked: boolean;
  onOpenQuickAdd: () => void;
  onQuickVoice: () => void;
  isOffline: boolean;
}

const THEME_ORDER: ThemeId[] = ['light', 'paper', 'sage', 'dark'];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  theme,
  onChangeTheme,
  onOpenSettings,
  trashCount,
  diaryLocked,
  onOpenQuickAdd,
  onQuickVoice,
  isOffline,
}) => {
  const navItems: Array<{ id: NavTab; label: string; icon: typeof FileText; badge?: number; locked?: boolean }> = [
    { id: 'notes', label: 'Notes', icon: FileText },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'diary', label: 'Daily Diary', icon: BookOpen, locked: diaryLocked },
    { id: 'trash', label: 'Trash', icon: Trash2, badge: trashCount > 0 ? trashCount : undefined },
  ];

  return (
    <>
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 h-full border-r select-none transition-[width] duration-200 ease-out ${
          collapsed ? 'w-16' : 'w-56'
        }`}
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border)',
        }}
        aria-label="Primary navigation"
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={`flex items-center h-14 px-3 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <button
              type="button"
              onClick={() => onSelectTab('notes')}
              className="flex items-center gap-2.5 px-1.5 py-1 rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
            >
              <span
                className="w-6 h-6 rounded-md border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              </span>
              <span
                className="text-[15px] font-medium tracking-tight"
                style={{ fontFamily: 'var(--font-serif)', color: 'var(--text)' }}
              >
                Stillpage
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {/* 4 Navigation Tabs */}
        <nav className="flex-1 px-2.5 pt-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-sm transition-colors cursor-pointer ${
                  collapsed ? 'justify-center' : 'justify-between'
                }`}
                style={{
                  backgroundColor: active ? 'var(--bg-active)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--text-muted)',
                  fontWeight: active ? 500 : 400,
                }}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon size={17} className="shrink-0" strokeWidth={active ? 2 : 1.75} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && item.locked && (
                  <Lock size={13} className="shrink-0 opacity-60" aria-label="PIN locked" />
                )}
                {!collapsed && item.badge !== undefined && (
                  <span
                    className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-md font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {isOffline && !collapsed && (
            <div
              className="mx-1 mt-4 px-2.5 py-1.5 rounded-lg text-[11px] border"
              style={{
                borderColor: 'var(--border)',
                color: 'var(--text-muted)',
                backgroundColor: 'var(--bg-elevated)',
              }}
            >
              Offline · Saving locally
            </div>
          )}
        </nav>

        {/* Bottom: Quick Theme Switcher + Settings */}
        <div
          className="px-2.5 py-3 border-t space-y-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          {!collapsed ? (
            <div className="px-2">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-faint)' }}>
                  Theme
                </span>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {THEME_META[theme].label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {THEME_ORDER.map((id) => {
                  const meta = THEME_META[id];
                  const selected = theme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeTheme(id)}
                      title={meta.label}
                      aria-label={`Switch to ${meta.label} theme`}
                      aria-pressed={selected}
                      className="relative w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer"
                      style={{
                        backgroundColor: meta.swatchBg,
                        borderColor: selected ? 'var(--accent)' : 'var(--border-strong)',
                        boxShadow: selected ? '0 0 0 2px var(--bg-sidebar), 0 0 0 3.5px var(--accent)' : 'none',
                      }}
                    >
                      <span
                        className="absolute bottom-1 right-1 w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: meta.swatchAccent }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                const idx = THEME_ORDER.indexOf(theme);
                onChangeTheme(THEME_ORDER[(idx + 1) % THEME_ORDER.length]);
              }}
              title={`Theme: ${THEME_META[theme].label} (click to cycle)`}
              aria-label="Cycle theme"
              className="mx-auto flex items-center justify-center w-8 h-8 rounded-full border cursor-pointer transition-transform hover:scale-105"
              style={{
                backgroundColor: THEME_META[theme].swatchBg,
                borderColor: 'var(--accent)',
              }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: THEME_META[theme].swatchAccent }}
              />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            title={collapsed ? 'Settings' : undefined}
            className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm transition-colors cursor-pointer ${
              collapsed ? 'justify-center' : ''
            }`}
            style={{ color: 'var(--text-muted)' }}
          >
            <Settings size={17} className="shrink-0" strokeWidth={1.75} />
            {!collapsed && <span>Settings</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 items-center h-16 px-2">
          <button
            type="button"
            onClick={() => onSelectTab('notes')}
            className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl cursor-pointer transition-colors"
            style={{ color: activeTab === 'notes' ? 'var(--text)' : 'var(--text-faint)' }}
          >
            <FileText size={19} strokeWidth={activeTab === 'notes' ? 2.1 : 1.7} />
            <span className="text-[11px] font-medium">Notes</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('calendar')}
            className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl cursor-pointer transition-colors"
            style={{ color: activeTab === 'calendar' ? 'var(--text)' : 'var(--text-faint)' }}
          >
            <CalendarDays size={19} strokeWidth={activeTab === 'calendar' ? 2.1 : 1.7} />
            <span className="text-[11px] font-medium">Calendar</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('diary')}
            className="relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl cursor-pointer transition-colors"
            style={{ color: activeTab === 'diary' ? 'var(--text)' : 'var(--text-faint)' }}
          >
            <span className="relative">
              <BookOpen size={19} strokeWidth={activeTab === 'diary' ? 2.1 : 1.7} />
              {diaryLocked && (
                <Lock
                  size={10}
                  className="absolute -top-1 -right-2"
                  style={{ color: 'var(--accent)' }}
                />
              )}
            </span>
            <span className="text-[11px] font-medium">Diary</span>
          </button>

          <div className="flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={onQuickVoice}
              className="flex items-center justify-center w-9 h-9 rounded-full border transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-strong)',
                color: 'var(--accent)',
              }}
              aria-label="Quick voice note"
              title="Quick voice note"
            >
              <Mic size={16} />
            </button>
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="flex items-center justify-center w-10 h-10 rounded-full transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                boxShadow: 'var(--shadow-sm)',
              }}
              aria-label="Quick add"
              title="Quick add"
            >
              <Plus size={19} />
            </button>
          </div>
        </div>
      </nav>
    </>
  );
};
