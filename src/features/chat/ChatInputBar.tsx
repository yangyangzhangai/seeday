// DOC-DEPS: src/features/chat/README.md -> src/services/native/keyboardService.ts
import React from 'react';
import { triggerLightHaptic } from '../../lib/haptics';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowUp, Wand2 } from 'lucide-react';
import {
  APP_GREEN_GLASS_BUTTON_STYLE,
  APP_GREEN_GLASS_TEXT,
} from '../../lib/modalTheme';

const blueGlowBg =
  'linear-gradient(135deg, rgba(219,234,254,0.95) 0%, rgba(191,219,254,0.90) 45%, rgba(147,197,253,0.72) 100%) padding-box, linear-gradient(140deg, rgba(147,197,253,0.52) 0%, rgba(239,246,255,0.95) 55%, rgba(255,255,255,0.98) 100%) border-box';
const blueGlowBorder = '0.5px solid transparent';
const blueGlowShadow = '0 6px 14px rgba(59,130,246,0.14)';

interface ChatInputBarProps {
  input: string;
  isLoading: boolean;
  isReadOnly?: boolean;
  readOnlyMessage?: string;
  isMagicPenModeOn: boolean;
  onInputChange: (v: string) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onToggleMagicPenMode: () => void;
  inputError?: string | null;
}

export const ChatInputBar: React.FC<ChatInputBarProps> = ({
  input,
  isLoading,
  isReadOnly = false,
  readOnlyMessage,
  isMagicPenModeOn,
  onInputChange,
  onSend,
  onKeyDown,
  onToggleMagicPenMode,
  inputError,
}) => {
  const { t } = useTranslation();
  const disabled = isLoading || isReadOnly;
  const hasInput = input.trim().length > 0;

  return (
    <div className="chat-input-dock">
      <div style={{
        background: 'linear-gradient(to top, rgba(252,250,247,0.58) 55%, rgba(252,250,247,0))',
        paddingTop: 24, pointerEvents: 'none',
      }}>
        {/* Error / readonly hint */}
        {(inputError || (isReadOnly && readOnlyMessage)) && (
          <div style={{ paddingLeft: 'var(--app-page-gutter-x)', paddingRight: 'var(--app-page-gutter-x-right)', marginBottom: 6, pointerEvents: 'auto' }}>
            <p className="app-caption" style={{ color: inputError ? '#EF4444' : '#94a3b8', margin: 0 }}>
              {inputError || readOnlyMessage}
            </p>
          </div>
        )}

        {/* Input bar */}
        <div style={{ paddingLeft: 'var(--app-page-gutter-x)', paddingRight: 'var(--app-page-gutter-x-right)', paddingBottom: 12, pointerEvents: 'auto' }}>
          <div style={{
            background: '#ffffff',
            borderRadius: 9999,
            border: inputError ? '2px solid #EF4444' : '1px solid rgba(0,0,0,0.05)',
            boxShadow: '0 8px 24px rgba(0,0,0,0.04)',
            display: 'flex', alignItems: 'center', gap: 10, padding: '7px 7px 7px 14px',
          }}
          data-chat-input-box
          >
            {/* Magic pen toggle */}
            <button
              type="button"
              onClick={() => {
                if (disabled) return;
                triggerLightHaptic();
                onToggleMagicPenMode();
              }}
              disabled={disabled}
              aria-label={t(isMagicPenModeOn ? 'chat_magic_pen_mode_on' : 'chat_magic_pen_mode_off')}
              title={t(isMagicPenModeOn ? 'chat_magic_pen_mode_on' : 'chat_magic_pen_mode_off')}
              className="app-hit-target-44"
              style={{
                width: 34, height: 34, borderRadius: '50%',
                background: isMagicPenModeOn ? blueGlowBg : 'rgba(219,234,254,0.32)',
                border: isMagicPenModeOn ? blueGlowBorder : 'none',
                boxShadow: isMagicPenModeOn ? blueGlowShadow : 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, cursor: disabled ? 'not-allowed' : 'pointer',
                transition: 'all 0.2s', opacity: disabled ? 0.5 : 1,
              }}
            >
              <Wand2
                size={18}
                style={{
                  color: isMagicPenModeOn ? '#1D4ED8' : '#94A3B8',
                  transition: 'color 0.2s',
                }}
              />
            </button>

            <input
              type="text"
              value={input}
              onChange={e => onInputChange(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={t('chat_placeholder_neutral')}
              disabled={disabled}
              className="app-form-text"
              style={{
                flex: '1 1 0%', minWidth: 0, background: 'transparent', border: 'none', outline: 'none',
                color: '#0f172a',
              }}
            />

            <button
              onClick={() => {
                if (!hasInput || disabled) return;
                triggerLightHaptic();
                onSend();
              }}
              disabled={!hasInput || disabled}
              className="app-hit-target-44"
              style={{
                ...APP_GREEN_GLASS_BUTTON_STYLE,
                width: 34, height: 34, borderRadius: 17,
                color: APP_GREEN_GLASS_TEXT,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: (!hasInput || disabled) ? 'not-allowed' : 'pointer',
                flexShrink: 0,
                opacity: (!hasInput || disabled) ? 0.5 : 1,
                transition: 'opacity 0.2s',
              }}
            >
              {isLoading
                ? <Activity size={18} style={{ animation: 'spin 1s linear infinite' }} />
                : <ArrowUp size={18} color={APP_GREEN_GLASS_TEXT} />
              }
            </button>
          </div>
        </div>

      </div>

      {/* Spin animation for loading */}
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};
