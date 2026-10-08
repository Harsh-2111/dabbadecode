/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Menu, X, Wifi, WifiOff } from 'lucide-react';
import { NavPage } from '../types';

interface NavbarProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
  isBackendConnected: boolean;
  useMockData: boolean;
  onToggleMockMode: () => void;
  onCheckBackend: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onSelectPage,
  isBackendConnected,
  useMockData,
  onToggleMockMode,
  onCheckBackend,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);

  const navItems: { id: NavPage; label: string }[] = [
    { id: 'scan', label: 'Scan' },
    { id: 'pipeline', label: 'Pipeline' },
    { id: 'tuner', label: 'Tuner' },
    { id: 'codebook', label: 'Codebook' },
    { id: 'evaluation', label: 'Evaluation' },
    { id: 'about', label: 'About' },
  ];

  const handleNavClick = (id: NavPage) => {
    onSelectPage(id);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#1F2A44]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Zone */}
          <button
            onClick={() => handleNavClick('scan')}
            className="flex min-w-0 items-center gap-2 sm:gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44] rounded-lg p-1"
            aria-label="DabbaDecode Home"
          >
            <img
              src="/logo.png"
              alt=""
              aria-hidden="true"
              className="h-11 w-9 shrink-0 object-contain transition-transform group-hover:scale-105"
            />
            <span className="truncate font-semibold text-base sm:text-lg tracking-tight text-[#1F2A44]">
              Dabba<span className="text-[#2F6FED]">Decode</span>
            </span>
          </button>

          {/* Navigation Tabs (Desktop) */}
          <nav className="hidden lg:flex items-center space-x-1" aria-label="Main Navigation">
            {navItems.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`min-h-11 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44] ${
                    isActive
                      ? 'bg-[#1F2A44] text-white shadow-xs'
                      : 'text-[#1F2A44]/70 hover:text-[#1F2A44] hover:bg-[#1F2A44]/5'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Status Pill & Actions */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2.5">
            <button
              onClick={() => setConfigOpen(!configOpen)}
              className="flex min-h-11 items-center gap-2 px-2 sm:px-3 py-1.5 rounded-full text-xs font-mono font-medium transition-all border border-[#1F2A44]/15 hover:border-[#1F2A44]/30 bg-white/80 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
              title="Click to toggle mock or test backend server"
              aria-label="Backend status"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  useMockData
                    ? 'bg-[#F5B400]'
                    : isBackendConnected
                      ? 'bg-[#2FA66A]'
                      : 'bg-red-500'
                }`}
              />
              <span className="max-[420px]:hidden text-[#1F2A44]">
                {useMockData
                  ? 'Mock mode'
                  : isBackendConnected
                    ? 'Backend connected'
                    : 'Backend offline'}
              </span>
            </button>

            {/* Mobile menu toggle button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden flex h-11 w-11 items-center justify-center rounded-lg text-[#1F2A44] hover:bg-[#1F2A44]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2A44]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Backend Config Popup */}
        {configOpen && (
          <div className="relative">
            <div className="absolute right-0 top-1 w-[min(18rem,calc(100vw-2rem))] bg-white rounded-xl shadow-lg border border-[#1F2A44]/10 p-4 z-50">
              <div className="flex items-center justify-between pb-3 border-b border-[#1F2A44]/10">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#1F2A44]/60">
                  Backend Mode
                </span>
                <button
                  onClick={() => setConfigOpen(false)}
                  className="text-xs text-[#1F2A44]/50 hover:text-[#1F2A44]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="py-3 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[#1F2A44]">Mode</span>
                  <button
                    onClick={onToggleMockMode}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      useMockData
                        ? 'bg-[#F5B400]/20 text-[#1F2A44] border border-[#F5B400]/40'
                        : 'bg-[#2FA66A]/20 text-[#1F2A44] border border-[#2FA66A]/40'
                    }`}
                  >
                    {useMockData ? 'Mock Active' : 'Live Server'}
                  </button>
                </div>

                <div className="text-[11px] text-[#1F2A44]/70">
                  Target: <code className="font-mono bg-[#FAF7F2] px-1 py-0.5 rounded">http://localhost:5000</code>
                </div>

                <div className="pt-2 flex gap-2">
                  <button
                    onClick={() => {
                      onCheckBackend();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-[#1F2A44] text-white hover:bg-[#1F2A44]/90 text-xs font-medium"
                  >
                    {isBackendConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                    Test Ping
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <nav className="lg:hidden py-3 border-t border-[#1F2A44]/10 space-y-1">
            {navItems.map((item) => {
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`min-h-11 w-full text-left px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive ? 'bg-[#1F2A44] text-white' : 'text-[#1F2A44] hover:bg-[#1F2A44]/5'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
};
