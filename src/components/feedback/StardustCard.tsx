// DOC-DEPS: src/features/chat/README.md -> src/types/stardust.ts
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { StardustCardData } from '../../types/stardust';

interface StardustCardProps {
  isOpen: boolean;
  data?: StardustCardData;
  position?: { x: number; y: number }; // 弹出位置（相对于视口）
  onClose: () => void;
  onRetry?: () => void; // 重试回调（用于错误状态）
}

function StardustReply({ message }: { message: string }) {
  const { t } = useTranslation();
  const textRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);

  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;
    return watchReplyOverflow(text, expanded, (overflow) => {
      setClipped(overflow);
      if (!overflow) setExpanded(false);
    });
  }, [message, expanded]);

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain">
      <p ref={textRef} className={`break-words text-sm text-gray-800 leading-relaxed ${expanded ? '' : 'line-clamp-4'}`}>
        {message}
      </p>
      {clipped && (
        <button type="button" aria-expanded={expanded} className="min-h-[44px] min-w-[44px] text-left text-sm text-purple-700"
          onClick={() => setExpanded(value => !value)}>
          {expanded ? t('report_section_collapse') : t('expand')}
        </button>
      )}
    </div>
  );
}

function watchReplyOverflow(text: HTMLElement, expanded: boolean, onChange: (value: boolean) => void) {
  const measure = () => {
    if (!text.isConnected || !text.clientWidth) return;
    // Compare against the original preview even while reading the full reply.
    const previewHeight = expanded ? Math.ceil(parseFloat(getComputedStyle(text).lineHeight) * 4) : text.clientHeight;
    onChange(text.scrollHeight > previewHeight);
  };
  measure();
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
  observer?.observe(text);
  window.addEventListener('resize', measure);
  document.fonts?.addEventListener('loadingdone', measure);
  return () => {
    observer?.disconnect();
    window.removeEventListener('resize', measure);
    document.fonts?.removeEventListener('loadingdone', measure);
  };
}

function measurePosition(card: HTMLElement, anchor: StardustCardProps['position']) {
  const bounds = card.parentElement!.getBoundingClientRect();
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  const y = (anchor?.y ?? 0) - bounds.top;
  const above = y >= height + 8;
  const top = anchor ? y + (above ? -height - 8 : 32) : (bounds.height - height) / 2;
  const left = (anchor ? anchor.x - bounds.left : bounds.width / 2) - width / 2;
  return {
    top: Math.max(0, Math.min(top, bounds.height - height)),
    left: Math.max(0, Math.min(left, bounds.width - width)),
    above,
  };
}

function useCardPosition(ref: React.RefObject<HTMLDivElement>, open: boolean, anchor: StardustCardProps['position']) {
  const [position, setPosition] = useState({ top: 0, left: 0, above: false });
  useLayoutEffect(() => {
    const card = ref.current;
    const frame = card?.parentElement;
    if (!open || !card || !frame) return;
    const viewport = window.visualViewport;
    const place = () => {
      const bottom = viewport ? document.documentElement.clientHeight - viewport.height - viewport.offsetTop : 0;
      frame.style.setProperty('--reply-bottom', `${Math.max(0, bottom)}px`);
      frame.style.setProperty('--reply-top', `${viewport?.offsetTop ?? 0}px`);
      setPosition(measurePosition(card, anchor));
    };
    place();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
    observer?.observe(card);
    observer?.observe(frame);
    window.addEventListener('resize', place);
    viewport?.addEventListener('resize', place);
    viewport?.addEventListener('scroll', place);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', place);
      viewport?.removeEventListener('resize', place);
      viewport?.removeEventListener('scroll', place);
    };
  }, [open, anchor, ref]);
  return position;
}

/**
 * 星尘珍藏查看卡片
 * 
 * 特点：
 * - 毛玻璃背景效果（backdrop-blur）
 * - 从Emoji位置附近弹出
 * - 显示珍藏的完整信息
 * - 支持加载状态和错误状态
 * - 点击外部关闭
 */
export const StardustCard: React.FC<StardustCardProps> = ({
  isOpen,
  data,
  position,
  onClose,
  onRetry,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  // 点击外部关闭
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  // ESC键关闭
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  const { top, left, above } = useCardPosition(cardRef, isOpen, position);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="stardust-viewport">
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={cardRef}
          initial={{ opacity: 0, scale: 0.9, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 10 }}
          transition={{ type: 'spring', stiffness: 300, damping: 25 }}
          style={{
            position: 'absolute',
            top, left,
            zIndex: 100,
          }}
          className="pointer-events-auto flex max-h-full w-[280px] max-w-full flex-col"
        >
          {/* 毛玻璃卡片 */}
          <div
            className="relative flex min-h-0 flex-col overflow-hidden bg-white/80 backdrop-blur-lg rounded-2xl p-4
                       shadow-2xl border border-white/50"
            style={{
              boxShadow: '0 8px 32px rgba(31, 38, 135, 0.2), 0 0 0 1px rgba(255, 255, 255, 0.3)',
            }}
          >
            {/* 关闭按钮 */}
            <button
              type="button"
              aria-label={t('close')}
              onClick={onClose}
              className="absolute top-0 right-0 h-[44px] w-[44px] flex items-center justify-center
                         text-gray-500 active:bg-gray-100/50 rounded-full"
            >
              <X size={16} />
            </button>

            {/* 加载状态 */}
            {!data && (
              <div className="flex flex-col items-center justify-center py-8 space-y-3">
                <Loader2 size={24} className="text-purple-500 animate-spin" />
                <span className="text-sm text-gray-500">{t('stardust_loading')}</span>
              </div>
            )}

            {/* 错误状态 */}
            {data?.isError && (
              <div className="flex flex-col items-center justify-center py-6 space-y-3">
                <AlertCircle size={32} className="text-red-400" />
                <p className="text-sm text-gray-600 text-center px-2">
                  {data.message || t('stardust_error_default')}
                </p>
                {onRetry && (
                  <button
                    onClick={onRetry}
                    className="flex min-h-[44px] items-center space-x-1 text-sm text-purple-600
                               hover:text-purple-700 transition-colors"
                  >
                    <RefreshCw size={14} />
                    <span>{t('retry')}</span>
                  </button>
                )}
              </div>
            )}

            {/* 正常内容 */}
            {data && !data.isError && (
              <div className="flex min-h-0 flex-col gap-3">
                {/* Emoji标题 */}
                <div className="flex shrink-0 items-start space-x-3 pr-7">
                  <span className="text-3xl filter drop-shadow-sm">{data.emojiChar}</span>
                  <div className="flex-1 min-w-0 pt-1">
                    <p className="text-xs text-gray-500">
                      {t('stardust_from', { name: data.alienName, date: format(data.createdAt, 'MM-dd HH:mm') })}
                    </p>
                  </div>
                </div>

                {/* 消息内容 */}
                <StardustReply key={`${data.createdAt}:${data.message}`} message={data.message} />
              </div>
            )}

            {/* 装饰性光晕 */}
            <div
              className="absolute -inset-1 bg-gradient-to-r from-purple-400/10 to-blue-400/10 
                         rounded-2xl blur-xl -z-10 pointer-events-none"
            />
          </div>

          {/* 指向Emoji的小三角 */}
          <div
            className="absolute w-3 h-3 bg-white/80 border-l border-t border-white/50
                       transform rotate-45 -z-10"
            style={{
              top: above ? '100%' : '-6px',
              left: '50%',
              marginLeft: '-6px',
              marginTop: above ? '-6px' : '0',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
    </div>,
    document.body,
  );
};

export default StardustCard;
