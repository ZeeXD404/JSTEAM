/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  MapPin,
  Globe,
  Image as ImageIcon,
  Info,
  Menu,
  X,
  Cpu,
  Fingerprint,
  SearchCode,
  MessageSquare,
  Car,
  Mail,
  Phone,
  Hash,
  Link2,
  Wallet,
  ShieldAlert,
  UserCheck,
  VenetianMask,
  Volume2,
  VolumeX,
  QrCode
} from 'lucide-react';
import { tacticalAudio } from './utils/tacticalAudio';
import UsernameSearch from './components/UsernameSearch';
import IPSearch from './components/IPSearch';
import NetworkTools from './components/NetworkTools';
import MetadataSearch from './components/MetadataSearch';
import GoogleDorker from './components/GoogleDorker';
import VehicleSearch from './components/VehicleSearch';
import NikSearch from './components/NikSearch';
import SocialIntelligence from './components/SocialIntelligence';
import EmailSearch from './components/EmailSearch';
import PhoneSearch from './components/PhoneSearch';
import HashTools from './components/HashTools';
import UrlInspector from './components/UrlInspector';
import CryptoTracer from './components/CryptoTracer';
import LeakChecker from './components/LeakChecker';
import About from './components/About';
import Developer from './components/Developer';
import SockPuppetLab from './components/SockPuppetLab';
import QrisTracer from './components/QrisTracer';
import { cn } from './lib/utils';

type Tab =
  | 'username'
  | 'social'
  | 'email'
  | 'phone'
  | 'url'
  | 'qris'
  | 'crypto'
  | 'leak'
  | 'ip'
  | 'network'
  | 'metadata'
  | 'hash'
  | 'dorker'
  | 'vehicle'
  | 'nik'
  | 'sockpuppet'
  | 'about'
  | 'developer';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('username');
  const [mountedTabs, setMountedTabs] = useState<Tab[]>(['username']);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [booting, setBooting] = useState(true);
  const [bootReady, setBootReady] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  useEffect(() => {
    setMountedTabs((prev) => (prev.includes(activeTab) ? prev : [...prev, activeTab]));
  }, [activeTab]);

  useEffect(() => {
    const unsubscribe = tacticalAudio.subscribe((playing) => {
      setIsAudioPlaying(playing);
    });

    const timer = setTimeout(() => {
      setBootReady(true);
    }, 1200);

    const handleBeforeUnload = () => {
      localStorage.clear();
      sessionStorage.clear();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  if (booting) {
    return (
      <div className="fixed inset-0 bg-cyber-bg flex flex-col items-center justify-center p-6 z-50">
        <div className="relative mb-6">
          <div className="absolute -inset-6 bg-cyber-red/20 rounded-full blur-2xl animate-pulse" />
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-cyber-red relative"
          >
            <Cpu className="size-16 animate-pulse" />
          </motion.div>
        </div>

        <div className="font-mono text-cyber-red text-sm flex flex-col items-center max-w-md w-full text-center">
          <p className="animate-pulse tracking-[0.35em] font-bold text-xs sm:text-sm">
            INISIASI_PROTOKOL_GARUDA...
          </p>
          <div className="w-64 h-[2px] bg-cyber-border my-6 overflow-hidden relative">
            <motion.div
              className="h-full bg-cyber-red shadow-[0_0_12px_#ef4444]"
              initial={{ width: 0 }}
              animate={{ width: '100%' }}
              transition={{ duration: 1.2, ease: 'easeInOut' }}
            />
          </div>

          <AnimatePresence>
            {bootReady ? (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="flex items-center justify-center w-full"
              >
                <button
                  type="button"
                  onClick={() => {
                    tacticalAudio.start();
                    setBooting(false);
                  }}
                  className="w-full sm:w-auto min-w-[220px] px-8 py-3.5 bg-cyber-red text-black font-mono font-bold text-sm tracking-[0.25em] uppercase hover:bg-white hover:text-black transition-all shadow-[0_0_30px_rgba(239,68,68,0.5)] flex items-center justify-center gap-2 cursor-pointer active:scale-95 rounded-sm border border-cyber-red"
                >
                  <span>MASUK</span>
                </button>
              </motion.div>
            ) : (
              <p className="text-[11px] text-gray-500 font-mono tracking-widest">
                MEMPERSIAPKAN SISTEM...
              </p>
            )}
          </AnimatePresence>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'username', label: 'Cek Username', icon: Search },
    { id: 'social', label: 'Intel Sosmed', icon: MessageSquare },
    { id: 'email', label: 'Lacak Email', icon: Mail },
    { id: 'phone', label: 'Lacak HP', icon: Phone },
    { id: 'url', label: 'Cek URL', icon: Link2 },
    { id: 'qris', label: 'Lacak QRIS', icon: QrCode },
    { id: 'crypto', label: 'Crypto Trace', icon: Wallet },
    { id: 'leak', label: 'Audit Kebocoran', icon: ShieldAlert },
    { id: 'ip', label: 'Lacak IP', icon: MapPin },
    { id: 'network', label: 'Info Domain', icon: Globe },
    { id: 'metadata', label: 'Cek Metadata', icon: ImageIcon },
    { id: 'hash', label: 'Hash Lab', icon: Hash },
    { id: 'dorker', label: 'Google Dork', icon: SearchCode },
    { id: 'vehicle', label: 'Pelacakan Plat', icon: Car },
    { id: 'nik', label: 'Analisis NIK', icon: Fingerprint },
    { id: 'sockpuppet', label: 'Sock Puppet', icon: VenetianMask },
    { id: 'about', label: 'Tentang JSTeam', icon: Info },
    { id: 'developer', label: 'Tentang Pengembang', icon: UserCheck }
  ] as const;

  return (
    <div className="min-h-screen bg-cyber-bg flex flex-col selection:bg-cyber-red selection:text-white">
      {/* Header */}
      <header className="border-b border-cyber-border bg-black/95 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="relative group">
              <div className="absolute -inset-2 bg-cyber-red/20 rounded-full blur-xl group-hover:bg-cyber-red/40 transition-all duration-700" />
              <div className="size-11 sm:size-12 bg-black border border-cyber-red/30 rounded-full overflow-hidden flex items-center justify-center relative">
                <img
                  src="https://i.pinimg.com/736x/3e/e8/65/3ee8658d8afa81d9048a46e2771fb9fc.jpg"
                  alt="Garuda"
                  referrerPolicy="no-referrer"
                  className="size-14 object-cover scale-150 hover:scale-[1.7] transition-transform duration-500"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://api.dicebear.com/7.x/identicon/svg?seed=Garuda&backgroundColor=000000&fontColor=ef4444';
                  }}
                />
              </div>
            </div>
            <h1 className="text-xl sm:text-2xl font-sans font-bold uppercase tracking-[0.2em] sm:tracking-[0.25em] text-white">
              JS<span className="text-cyber-red">TEAM</span>
            </h1>
          </div>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1 bg-black/60 border border-cyber-border p-1 relative overflow-x-auto no-scrollbar min-w-0 flex-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as Tab)}
                className={cn(
                  'min-h-[40px] px-3 py-2 text-[11px] font-mono tracking-wider uppercase transition-colors flex items-center gap-2 relative z-10 shrink-0 cursor-pointer',
                  activeTab === tab.id ? 'text-black font-bold' : 'text-gray-400 hover:text-white'
                )}
              >
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-cyber-red"
                    transition={{ type: 'spring', bounce: 0, duration: 0.35 }}
                  />
                )}
                <tab.icon
                  className={cn('size-3.5 relative z-10', activeTab === tab.id ? 'text-black' : 'text-cyber-red/70')}
                />
                <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {/* Tactical BGM Controller */}
            <button
              type="button"
              onClick={() => tacticalAudio.toggle()}
              aria-label={isAudioPlaying ? 'Mute Background Audio' : 'Aktifkan Background Audio'}
              title={isAudioPlaying ? 'Mute Audio Taktis' : 'Nyalakan Audio Taktis'}
              className={cn(
                'min-h-[40px] px-3 py-2 text-[11px] font-mono tracking-widest uppercase transition-all duration-300 flex items-center gap-2 border cursor-pointer rounded-sm',
                isAudioPlaying
                  ? 'border-cyber-red bg-cyber-red/15 text-cyber-red shadow-[0_0_18px_rgba(239,68,68,0.3)]'
                  : 'border-cyber-border text-gray-400 hover:text-white hover:border-cyber-red/40 bg-black/60'
              )}
            >
              {isAudioPlaying ? (
                <>
                  <Volume2 className="size-4 text-cyber-red animate-pulse" />
                  <span className="hidden sm:inline">BGM</span>
                  <span className="flex items-end gap-0.5 h-3">
                    <span className="w-0.5 h-full bg-cyber-red animate-[pulse_0.6s_ease-in-out_infinite]" />
                    <span className="w-0.5 h-2 bg-cyber-red animate-[pulse_0.9s_ease-in-out_infinite_0.2s]" />
                    <span className="w-0.5 h-2.5 bg-cyber-red animate-[pulse_0.75s_ease-in-out_infinite_0.4s]" />
                  </span>
                </>
              ) : (
                <>
                  <VolumeX className="size-4 text-gray-500" />
                  <span className="hidden sm:inline">BGM OFF</span>
                </>
              )}
            </button>

            <div className="flex items-center lg:hidden">
              <button
                type="button"
                aria-label={isMenuOpen ? 'Tutup Menu' : 'Buka Menu'}
                className="text-cyber-red min-h-[40px] min-w-[40px] flex items-center justify-center border border-cyber-border hover:bg-cyber-red/10 cursor-pointer rounded-sm"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
              >
                {isMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.nav
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="lg:hidden fixed inset-0 top-20 bg-black/95 backdrop-blur-lg z-30 p-5 space-y-2.5 flex flex-col overflow-y-auto pb-10"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id as Tab);
                  setIsMenuOpen(false);
                }}
                className={cn(
                  'w-full min-h-[48px] px-4 py-3 font-mono text-xs tracking-[0.15em] uppercase flex items-center gap-4 border transition-colors shrink-0 cursor-pointer',
                  activeTab === tab.id
                    ? 'bg-cyber-red text-black border-cyber-red font-bold'
                    : 'border-cyber-border text-gray-300 hover:border-cyber-red/50 hover:text-white bg-black/60'
                )}
              >
                <tab.icon className="size-5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12">
        {mountedTabs.map((tabId) => (
          <div key={tabId} className={activeTab === tabId ? 'block' : 'hidden'}>
            {tabId === 'username' && <UsernameSearch />}
            {tabId === 'social' && <SocialIntelligence />}
            {tabId === 'email' && <EmailSearch />}
            {tabId === 'phone' && <PhoneSearch />}
            {tabId === 'url' && <UrlInspector />}
            {tabId === 'qris' && <QrisTracer />}
            {tabId === 'crypto' && <CryptoTracer />}
            {tabId === 'leak' && <LeakChecker />}
            {tabId === 'ip' && <IPSearch />}
            {tabId === 'network' && <NetworkTools />}
            {tabId === 'metadata' && <MetadataSearch />}
            {tabId === 'hash' && <HashTools />}
            {tabId === 'dorker' && <GoogleDorker />}
            {tabId === 'vehicle' && <VehicleSearch />}
            {tabId === 'nik' && <NikSearch />}
            {tabId === 'sockpuppet' && <SockPuppetLab />}
            {tabId === 'about' && <About />}
            {tabId === 'developer' && <Developer />}
          </div>
        ))}
      </main>

      {/* Footer */}
      <footer className="border-t border-cyber-border py-6 px-6 bg-black/60">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-3">
          <span className="font-mono text-xs text-gray-400 tracking-widest uppercase">
            JAKARTA SEC TEAM
          </span>
          <p className="font-mono text-[11px] text-gray-500 uppercase tracking-[0.3em] text-center">
            JST-OSINT V.1
          </p>
        </div>
      </footer>
    </div>
  );
}
