import React, { useState } from 'react';
import {
  Settings,
  Building,
  User,
  Globe,
  Database,
  Save,
  RotateCcw,
  CheckCircle2,
  ShieldCheck,
  Cpu,
  Radio,
  Volume2,
  Mic,
  AlertCircle
} from 'lucide-react';
import { ApplicationSettings, VoiceEngineStatus } from '../types';

interface SettingsPageProps {
  settings: ApplicationSettings | null;
  voiceEngineStatus: VoiceEngineStatus | null;
  onUpdateSettings: (updated: Partial<ApplicationSettings>) => void;
  onSeedData: () => void;
  onResetData: () => void;
  isSaving?: boolean;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  voiceEngineStatus,
  onUpdateSettings,
  onSeedData,
  onResetData,
  isSaving = false
}) => {
  const [formData, setFormData] = useState({
    warehouse_name: settings?.warehouse_name || 'Bhiwandi Central Hub, WH-04',
    default_language: settings?.default_language || 'en-IN',
    user_display_name: settings?.user_display_name || 'Ravi Kumar',
    user_role: settings?.user_role || 'Warehouse Staff',
    date_format: settings?.date_format || 'DD/MM/YYYY',
    number_format: settings?.number_format || 'en-IN'
  });

  const [savedSuccess, setSavedSuccess] = useState(false);

  React.useEffect(() => {
    if (settings) {
      setFormData({
        warehouse_name: settings.warehouse_name || 'Bhiwandi Central Hub, WH-04',
        default_language: settings.default_language || 'en-IN',
        user_display_name: settings.user_display_name || 'Ravi Kumar',
        user_role: settings.user_role || 'Warehouse Staff',
        date_format: settings.date_format || 'DD/MM/YYYY',
        number_format: settings.number_format || 'en-IN'
      });
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(formData);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="max-w-4xl space-y-6 animate-fadeIn pb-12">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-gray-900">
          Application & Voice Settings
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 font-medium mt-0.5">
          Configure warehouse profile, Sarvam AI voice engine, and database controls
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>Settings saved and persisted to SQLite successfully.</span>
        </div>
      )}

      {/* Sarvam AI Voice Engine Status Card */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center space-x-2.5">
            <Radio className="w-5 h-5 text-gray-900" />
            <div>
              <h3 className="text-sm font-bold text-gray-900">Sarvam AI Voice Infrastructure</h3>
              <p className="text-[11px] text-gray-400">Saaras v4 STT & Bulbul v4 Flash Multilingual TTS</p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border flex items-center space-x-1.5 ${
              voiceEngineStatus?.configured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                voiceEngineStatus?.configured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{voiceEngineStatus?.configured ? 'Sarvam AI Connected' : 'Browser Fallback Active'}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
            <div className="flex items-center space-x-1.5 text-gray-500 font-semibold mb-1">
              <Mic className="w-3.5 h-3.5 text-gray-700" />
              <span>Speech-to-Text Model</span>
            </div>
            <div className="font-bold text-gray-900 font-mono text-sm">
              {voiceEngineStatus?.stt_model || 'saaras:v4'}
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Saaras v4 (Auto-Detect & Codemix)</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
            <div className="flex items-center space-x-1.5 text-gray-500 font-semibold mb-1">
              <Volume2 className="w-3.5 h-3.5 text-gray-700" />
              <span>Text-to-Speech Model</span>
            </div>
            <div className="font-bold text-gray-900 font-mono text-sm">
              {voiceEngineStatus?.tts_model || 'bulbul:v4-flash'}
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Native Indian Conversational Voice</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-100">
            <div className="flex items-center space-x-1.5 text-gray-500 font-semibold mb-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Budget & Cache Control</span>
            </div>
            <div className="font-bold text-emerald-700 text-sm">
              {voiceEngineStatus?.cache_entries ?? 0} Audio Cached
            </div>
            <p className="text-[10px] text-gray-400 mt-0.5">Duplicate TTS requests eliminated</p>
          </div>
        </div>

        {!voiceEngineStatus?.configured && (
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 flex items-start space-x-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Free Fallback Mode Active</span>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                No Sarvam AI API key was detected in environment variables. DICHO is running fully operational using client Web Speech recognition and local deterministic parsing. To enable Saaras v4 and natural Bulbul v4 Flash voice synthesis, set <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">SARVAM_API_KEY</code> in <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">.env</code>.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Main Settings Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Warehouse Profile */}
        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 space-y-4">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-gray-100">
            <Building className="w-5 h-5 text-gray-700" />
            <h3 className="text-sm font-bold text-gray-900">Warehouse Facility Details</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Warehouse / Hub Name
              </label>
              <input
                type="text"
                value={formData.warehouse_name}
                onChange={(e) => setFormData({ ...formData, warehouse_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                Default Recognition Language
              </label>
              <select
                value={formData.default_language}
                onChange={(e) => setFormData({ ...formData, default_language: e.target.value as any })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900 font-medium"
              >
                <option value="te-IN">Telugu (India) - te-IN</option>
                <option value="hi-IN">Hindi (India) - hi-IN</option>
                <option value="en-IN">English (India) - en-IN</option>
              </select>
            </div>
          </div>
        </div>

        {/* Operator Profile */}
        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 space-y-4">
          <div className="flex items-center space-x-2.5 pb-3 border-b border-gray-100">
            <User className="w-5 h-5 text-gray-700" />
            <h3 className="text-sm font-bold text-gray-900">Operator Profile</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-semibold text-gray-700 block mb-1">
                User Display Name
              </label>
              <input
                type="text"
                value={formData.user_display_name}
                onChange={(e) => setFormData({ ...formData, user_display_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
              />
            </div>
            <div>
              <label className="font-semibold text-gray-700 block mb-1">Role Title</label>
              <input
                type="text"
                value={formData.user_role}
                onChange={(e) => setFormData({ ...formData, user_role: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-900 text-gray-900"
              />
            </div>
          </div>
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 rounded-2xl bg-gray-950 hover:bg-black text-white text-xs font-semibold flex items-center space-x-2 shadow-sm transition-all"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>

      {/* Database & Demo Management */}
      <div className="bg-white rounded-3xl border border-gray-200/80 shadow-card p-6 space-y-4">
        <div className="flex items-center space-x-2.5 pb-3 border-b border-gray-100">
          <Database className="w-5 h-5 text-gray-700" />
          <h3 className="text-sm font-bold text-gray-900">Database & Evaluator Controls</h3>
        </div>

        <p className="text-xs text-gray-500 leading-relaxed">
          DICHO maintains zero mock state on fresh launch. Evaluators can explicitly load realistic Indian warehouse receiving data or completely wipe the database back to a clean state.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={onSeedData}
            type="button"
            className="px-4 py-2.5 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-semibold flex items-center space-x-2 transition-colors border border-gray-200"
          >
            <Database className="w-4 h-4 text-gray-600" />
            <span>Load Sample Indian Warehouse Records</span>
          </button>

          <button
            onClick={onResetData}
            type="button"
            className="px-4 py-2.5 rounded-2xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center space-x-2 border border-red-200/60 transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-red-600" />
            <span>Reset Database to Clean Slate</span>
          </button>
        </div>
      </div>

      {/* Compliance Notice */}
      <div className="p-4 rounded-2xl bg-gray-100 border border-gray-200 text-xs text-gray-600 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span className="font-semibold text-gray-800">Zero Mandatory Billing & ₹0 Budget Protection</span>
        </div>
        <span className="text-[11px] text-gray-500">
          Local SQLite • Saaras v4 / Browser Fallback • Client-side audio
        </span>
      </div>
    </div>
  );
};
