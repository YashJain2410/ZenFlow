import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { OfflineReady } from '../wellness/OfflineReady';
import { Card, Button } from '../components/UI';
import { useTheme } from '../context/ThemeContext';
import { Moon, Sun, Palette, Users, User, Bell, LogOut, ChevronRight, Edit2, X, CheckCircle2, Lock } from 'lucide-react';
import { cn } from '../lib/utils';

import { useAppContext, useZenFlowAuth } from '../context/AppContext';
import { readContacts, readCrisisAudio, saveContacts, saveCrisisAudio } from '../services/crisisPreferences';

export const SettingsScreen = ({ onBack }: { onBack: () => void }) => {
  const { theme, toggleTheme, primaryColor, setPrimaryColor } = useTheme();
  const { firebaseUser: user, logoutUser } = useZenFlowAuth();
  const { accountId, userName, photoURL, updateProfile } = useAppContext();

  // Active Modals State
  const [activeModal, setActiveModal] = useState<'profile' | 'sos' | 'personal' | 'notifications' | 'privacy' | 'terms' | null>(null);

  // Profile Edit State
  const [editName, setEditName] = useState(userName || '');
  const [editPhoto, setEditPhoto] = useState(photoURL);
  const [savingProfile, setSavingProfile] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const [errorMsg, setErrorMsg] = useState('');
  const [savedContacts, setSavedContacts] = useState(() => readContacts(accountId));
  const [contacts, setContacts] = useState(savedContacts);
  const [crisisAudio, setCrisisAudio] = useState(() => readCrisisAudio(accountId));

  useEffect(() => {
    if (!successMsg) return;
    const timer = window.setTimeout(() => setSuccessMsg(''), 3000);
    return () => window.clearTimeout(timer);
  }, [successMsg]);

  const themeColors = [
    { name: 'Sage', value: '#8DA891' },
    { name: 'Ocean', value: '#7895B2' },
    { name: 'Rose', value: '#E5989B' },
    { name: 'Lavender', value: '#B1AFFF' },
    { name: 'Amber', value: '#FFB26B' },
  ];

  const handleSaveProfile = async () => {
    const name = editName.trim();
    if (!name) {
      setErrorMsg('Enter a display name.');
      return;
    }
    setSavingProfile(true);
    setErrorMsg('');
    try {
      await updateProfile({ userName: name, photoURL: editPhoto });
      setSuccessMsg('Profile updated.');
      setActiveModal(null);
    } catch {
      setErrorMsg('Could not save your profile. Please try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveContacts = () => {
    setErrorMsg('');
    try {
      setSavedContacts(saveContacts(accountId, contacts));
      setSuccessMsg('SOS contacts saved.');
      setActiveModal(null);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Could not save your contacts.');
    }
  };

  return (
    <div className="space-y-8 pb-10">
      <header className="flex justify-between items-center py-2">
        <h1 className="text-2xl font-bold tracking-tight text-on-surface">Settings</h1>
        <Button variant="ghost" size="sm" onClick={onBack} className="text-on-surface-variant hover:text-on-surface">
          <X size={20} />
          Exit
        </Button>
      </header>

      {errorMsg && !activeModal && <p role="alert" className="text-error">{errorMsg}</p>}
      {successMsg && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="bg-primary/20 border border-primary text-primary px-4 py-3 rounded-2xl flex items-center gap-3 font-bold text-sm"
        >
          <CheckCircle2 size={18} />
          {successMsg}
        </motion.div>
      )}

      {/* Profile Card & Edit Button */}
      <section className="flex flex-col items-center text-center py-6 bg-card rounded-3xl p-6 soft-shadow border border-outline-variant/10">
        <div className="relative group">
          <div className="w-24 h-24 rounded-full overflow-hidden soft-shadow ring-4 ring-primary/20 bg-surface-variant">
            <img 
              src={photoURL || "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200"}
              alt="Avatar" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <button 
            onClick={() => {
              setEditName(userName);
              setEditPhoto(photoURL);
              setErrorMsg('');
              setActiveModal('profile');
            }}
            className="absolute bottom-0 right-0 bg-primary text-white p-2.5 rounded-full shadow-lg border-4 border-card hover:scale-110 transition-transform cursor-pointer"
            title="Edit Profile"
          >
            <Edit2 size={14} />
          </button>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-on-surface">{userName}</h1>
        <p className="text-on-surface-variant font-medium text-sm">{user?.email || 'Local demo'}</p>
        <button 
          onClick={() => {
            setEditName(userName);
              setEditPhoto(photoURL);
              setErrorMsg('');
            setActiveModal('profile');
          }}
          className="mt-3 text-xs font-bold text-primary bg-primary/10 px-4 py-1.5 rounded-full hover:bg-primary/20 transition-all"
        >
          Edit Profile Info
        </button>
      </section>

      {/* Appearance Section */}
      <section className="space-y-4">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant/60 ml-4">Appearance</h2>
        <Card className="p-2 space-y-1">
          <div 
            className="flex items-center justify-between p-4 hover:bg-surface-variant/50 transition-colors rounded-2xl group cursor-pointer" 
            onClick={toggleTheme}
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center text-secondary">
                {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
              </div>
              <div>
                <p className="font-bold text-sm">Dark Mode</p>
                <p className="text-[10px] text-on-surface-variant uppercase font-bold">Currently: {theme.toUpperCase()}</p>
              </div>
            </div>
            <div className={cn(
              "w-12 h-6 rounded-full relative p-1 transition-colors duration-300",
              theme === 'dark' ? "bg-primary" : "bg-outline-variant/30"
            )}>
              <motion.div 
                animate={{ x: theme === 'dark' ? 24 : 0 }}
                className="w-4 h-4 bg-white rounded-full shadow-sm"
              />
            </div>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-tertiary/10 flex items-center justify-center text-tertiary">
                <Palette size={20} />
              </div>
              <div>
                <p className="font-bold text-sm">Theme Color</p>
                <p className="text-[10px] text-on-surface-variant uppercase font-bold">Personalize your sanctuary</p>
              </div>
            </div>
            <div className="flex gap-3 pl-14">
              {themeColors.map((color, i) => (
                <button 
                  key={i} 
                  onClick={() => setPrimaryColor(color.value)}
                  className={cn(
                    "w-8 h-8 rounded-full cursor-pointer transition-all hover:scale-110 relative flex items-center justify-center",
                    primaryColor === color.value ? "ring-4 ring-primary/20 scale-110" : ""
                  )}
                  style={{ backgroundColor: color.value }}
                >
                  {primaryColor === color.value && (
                    <div className="w-2 h-2 bg-white rounded-full" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* Safety & Voice Section */}
      <section className="space-y-4">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant/60 ml-4">Safety & Voice</h2>
        
        <Card className="p-2 space-y-1">
          <div 
            onClick={() => { setErrorMsg(''); setContacts(savedContacts); setActiveModal('sos'); }}
            className="flex items-center justify-between p-4 hover:bg-surface-variant/50 transition-colors rounded-2xl group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-error/10 flex items-center justify-center text-error">
                <Users size={20} />
              </div>
              <div>
                <p className="font-bold text-sm">SOS Contacts</p>
                <p className="text-[10px] text-on-surface-variant uppercase font-bold">{savedContacts.length} saved on this device</p>
              </div>
            </div>
            <ChevronRight size={20} className="text-outline-variant group-hover:translate-x-1 transition-transform" />
          </div>

        </Card>
      </section>

      {/* Account Section */}
      <section className="space-y-4">
        <h2 className="text-[10px] font-bold uppercase tracking-[0.2em] text-on-surface-variant/60 ml-4">Account</h2>
        <Card className="p-2 space-y-1">
          <div 
            onClick={() => setActiveModal('personal')}
            className="flex items-center justify-between p-4 hover:bg-surface-variant/50 transition-colors rounded-2xl group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-surface-variant flex items-center justify-center text-on-surface-variant">
                <User size={20} />
              </div>
              <p className="font-bold text-sm">Account details</p>
            </div>
            <ChevronRight size={20} className="text-outline-variant group-hover:translate-x-1 transition-transform" />
          </div>

          <div 
            onClick={() => setActiveModal('notifications')}
            className="flex items-center justify-between p-4 hover:bg-surface-variant/50 transition-colors rounded-2xl group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-surface-variant flex items-center justify-center text-on-surface-variant">
                <Bell size={20} />
              </div>
              <p className="font-bold text-sm">Crisis audio</p>
            </div>
            <ChevronRight size={20} className="text-outline-variant group-hover:translate-x-1 transition-transform" />
          </div>

          <div 
            className="flex items-center justify-between p-4 hover:bg-error/5 transition-colors rounded-2xl group cursor-pointer"
            onClick={async () => {
              try {
                await logoutUser();
              } catch {
                setErrorMsg('Could not sign out. Please try again.');
              }
            }}
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-error/10 flex items-center justify-center text-error">
                <LogOut size={20} />
              </div>
              <p className="font-bold text-sm text-error">Log Out</p>
            </div>
            <ChevronRight size={20} className="text-error/30" />
          </div>
        </Card>
      </section>

      <footer className="text-center py-10 space-y-4">
        <OfflineReady />
        <p className="text-[10px] font-bold text-on-surface-variant/40 tracking-[0.2em] uppercase">PanicAnchor</p>
        <div className="flex justify-center gap-6 text-[10px] font-bold text-on-surface-variant/60 uppercase tracking-widest">
          <button onClick={() => setActiveModal('privacy')} className="hover:text-primary transition-colors cursor-pointer">Privacy Policy</button>
          <button onClick={() => setActiveModal('terms')} className="hover:text-primary transition-colors cursor-pointer">Terms of Service</button>
        </div>
      </footer>

      {/* Interactive Modals */}
      <AnimatePresence>
        {activeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-card w-full max-w-md rounded-3xl p-6 soft-shadow border border-outline-variant/20 space-y-6 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex justify-between items-center border-b border-outline-variant/10 pb-4">
                <h3 className="font-bold text-lg text-on-surface capitalize">
                  {activeModal === 'profile' && 'Edit Profile'}
                  {activeModal === 'sos' && 'Emergency Contacts'}
                  {activeModal === 'personal' && 'Personal Info'}
                  {activeModal === 'notifications' && 'Crisis audio'}
                  {activeModal === 'privacy' && 'Privacy Policy'}
                  {activeModal === 'terms' && 'Terms of Service'}
                </h3>
                <button 
                  onClick={() => { setErrorMsg(''); setActiveModal(null); }}
                  className="p-2 text-on-surface-variant hover:text-on-surface"
                >
                  <X size={20} />
                </button>
              </div>

              {errorMsg && <p role="alert" className="mb-3 text-sm text-error">{errorMsg}</p>}
              {/* Profile Modal */}
              {activeModal === 'profile' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2">Display Name</label>
                    <input 
                      type="text"
                      value={editName} maxLength={80}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full bg-surface-variant/40 border border-outline-variant/20 rounded-xl px-4 py-3 text-sm font-bold text-on-surface"
                      placeholder="Your Name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-on-surface-variant uppercase mb-2">Choose Avatar</label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200",
                        "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200",
                        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200",
                        "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&q=80&w=200"
                      ].map((url, i) => (
                        <button 
                          key={i} 
                          onClick={() => setEditPhoto(url)}
                          className={cn(
                            "w-16 h-16 rounded-full overflow-hidden border-2 transition-all cursor-pointer",
                            editPhoto === url ? "border-primary scale-105 ring-4 ring-primary/20" : "border-transparent opacity-60"
                          )}
                        >
                          <img src={url} alt="preset" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button 
                    onClick={handleSaveProfile}
                    disabled={savingProfile}
                    className="w-full py-4 font-bold text-sm"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </Button>
                </div>
              )}

              {activeModal === 'sos' && (
                <div className="space-y-4">
                  <p className="text-sm text-on-surface-variant">Crisis Mode can open your phone dialer to call these contacts.</p>
                  {contacts.map((contact, index) => (
                    <div key={index} className="space-y-2 rounded-xl bg-surface-variant/30 p-3">
                      <input aria-label={`Name for contact ${index + 1}`} placeholder="Name" maxLength={80}
                        className="w-full rounded-lg bg-card p-2"
                        value={contact.name} onChange={event => {
                          setContacts(contacts.map((item, i) => i === index ? { ...item, name: event.target.value } : item));
                        }}
                      />
                      <input aria-label={`Phone for contact ${index + 1}`} placeholder="Phone number" type="tel" maxLength={30}
                        className="w-full rounded-lg bg-card p-2"
                        value={contact.phone} onChange={event => {
                          setContacts(contacts.map((item, i) => i === index ? { ...item, phone: event.target.value } : item));
                        }}
                      />
                      <button type="button" className="text-sm text-error" onClick={() => setContacts(contacts.filter((_, i) => i !== index))}>Remove contact</button>
                    </div>
                  ))}
                  <Button variant="ghost" onClick={() => setContacts([...contacts, { name: '', phone: '' }])}>
                    Add contact
                  </Button>
                  <Button onClick={handleSaveContacts} className="w-full py-4 font-bold text-sm">Save contacts</Button>
                </div>
              )}

              {/* Personal Info Modal */}
              {activeModal === 'personal' && (
                <div className="space-y-4 text-sm">
                  <div className="p-4 bg-surface-variant/30 rounded-2xl space-y-2">
                    <p className="text-xs text-on-surface-variant uppercase font-bold">Email Address</p>
                    <p className="font-bold text-on-surface">{user?.email || 'Demo User'}</p>
                  </div>
                  <div className="p-4 bg-surface-variant/30 rounded-2xl space-y-2">
                    <p className="text-xs text-on-surface-variant uppercase font-bold">Account UID</p>
                    <p className="font-mono text-xs text-on-surface">{user?.uid || 'guest-session-id'}</p>
                  </div>
                  <div className="p-4 bg-surface-variant/30 rounded-2xl space-y-2">
                    <p className="text-xs text-on-surface-variant uppercase font-bold">Account access</p>
                    <p className="text-xs font-bold text-primary flex items-center gap-2">
                      <Lock size={14} /> Saved data is accessible to your signed-in account
                    </p>
                  </div>
                </div>
              )}

              {activeModal === 'notifications' && (
                <label className="flex items-center justify-between gap-4">
                  <span>Enable spoken instructions when opening Crisis Mode</span>
                  <input type="checkbox" checked={crisisAudio} onChange={event => {
                    try {
                      saveCrisisAudio(accountId, event.target.checked);
                      setCrisisAudio(event.target.checked);
                    } catch {
                      setErrorMsg('Could not save the audio setting.');
                    }
                  }} />
                </label>
              )}

              {activeModal === 'privacy' && (
                <div className="space-y-4 text-xs text-on-surface-variant leading-relaxed">
                  <p><strong className="text-on-surface">PanicAnchor privacy</strong> New check-ins, journals with attachments, recordings, recovery times, and exposure plans stay on this device. Earlier synced ZenFlow records remain accessible through the earlier entries views. Mantra history can still sync to your account.</p>
                  <p>Messages sent to ZenBot and mantra details requested for AI guidance may be processed by Google Gemini.</p>
                </div>
              )}

              {/* Terms of Service Modal */}
              {activeModal === 'terms' && (
                <div className="space-y-4 text-xs text-on-surface-variant leading-relaxed">
                  <p><strong className="text-on-surface">ZenFlow Terms of Service:</strong> ZenFlow is designed to support mindfulness, guided breathing, and CBT exposure tracking. It is not a substitute for emergency medical care or clinical psychiatry.</p>
                  <p>In an emergency, call your local emergency services.</p>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

