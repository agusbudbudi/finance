import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Moon, Sun, Menu, Zap, ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import { Popover } from "../common/Popover";
import { useProfileStore } from "../../stores/useProfileStore";
import { useAuthStore } from "../../stores/useAuthStore";
import { useTheme } from "../../hooks/useTheme";
import { useUIStore } from "../../stores/useUIStore";
import { ProfileModal } from "./ProfileModal";

export const Header = () => {
  const { isDarkMode, toggleTheme } = useTheme();
  const { toggleSidebar, isSimpleMode } = useUIStore();
  const profile = useProfileStore((state) => state.profile);
  const user = useAuthStore((state) => state.user);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();

  const menuItem =
    "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none";

  const displayName = profile?.name || user?.email?.split("@")[0] || "User";
  const userEmail = user?.email || "No email";
  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=eef3ff&color=3069fe&bold=true`;

  const iconButton =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-white";

  return (
    <>
      <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-white px-4 md:px-6 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={toggleSidebar} className={`${iconButton} lg:hidden`} aria-label="Open sidebar">
            <Menu className="h-5 w-5" />
          </button>

          {isSimpleMode && (
            <span className="flex items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
              <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              Simple mode
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={toggleTheme} className={iconButton} aria-label={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}>
            {isDarkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
          </button>

          <div className="mx-1.5 hidden h-6 w-px bg-gray-200 md:block dark:bg-gray-800" />

          <button
            ref={profileButtonRef}
            type="button"
            onClick={() => setIsMenuOpen((o) => !o)}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            className="flex items-center gap-2.5 rounded-lg p-1 pr-1 text-left transition-colors hover:bg-gray-100 md:pr-2 dark:hover:bg-gray-800"
          >
            <img src={avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
            <div className="hidden min-w-0 flex-col md:flex">
              <span className="truncate text-sm font-semibold leading-tight text-gray-900 dark:text-white">{displayName}</span>
              <span className="truncate text-xs leading-tight text-gray-500 dark:text-gray-400">{userEmail}</span>
            </div>
            <ChevronDown className={`hidden h-4 w-4 text-gray-400 transition-transform md:block ${isMenuOpen ? "rotate-180" : ""}`} />
          </button>

          <Popover anchorRef={profileButtonRef} open={isMenuOpen} onClose={() => setIsMenuOpen(false)} matchWidth={false} align="end" estimatedHeight={220}>
            <div role="menu" aria-label="Account" className="w-64 p-1.5">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <img src={avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{displayName}</p>
                  <p className="truncate text-xs text-gray-500 dark:text-gray-400">{userEmail}</p>
                </div>
              </div>
              <div className="my-1 h-px bg-gray-100 dark:bg-gray-800" />
              <button
                type="button"
                role="menuitem"
                autoFocus
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsProfileModalOpen(true);
                }}
                className={`${menuItem} text-gray-700 hover:bg-gray-100 focus-visible:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 dark:focus-visible:bg-gray-800`}
              >
                <UserRound className="h-4 w-4 text-gray-400" />
                Edit profile
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsMenuOpen(false);
                  navigate("/settings");
                }}
                className={`${menuItem} text-gray-700 hover:bg-gray-100 focus-visible:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 dark:focus-visible:bg-gray-800`}
              >
                <Settings className="h-4 w-4 text-gray-400" />
                Settings
              </button>
              <div className="my-1 h-px bg-gray-100 dark:bg-gray-800" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsMenuOpen(false);
                  useAuthStore.getState().signOut();
                }}
                className={`${menuItem} text-rose-600 hover:bg-rose-50 focus-visible:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20 dark:focus-visible:bg-rose-900/20`}
              >
                <LogOut className="h-4 w-4" />
                Log out
              </button>
            </div>
          </Popover>
        </div>
      </header>

      <ProfileModal isOpen={isProfileModalOpen} onClose={() => setIsProfileModalOpen(false)} />
    </>
  );
};
