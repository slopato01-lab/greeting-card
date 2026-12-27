"use client";

import { Suspense, useEffect, useRef } from "react";

import { AuthForm, type AuthMode } from "@/components/auth/AuthForm";
import { Icon } from "@/components/Icon";
import { t } from "@/lib/i18n";

/**
 * Попап входа и регистрации (27.12.2026, просьба пользователя): поверх
 * страницы, фон размыт. Открывается из шапки; страницы /login
 * и /register остались для прямых ссылок.
 *
 * Нативный <dialog> через showModal(), как попап игры: фокус заперт
 * внутри, Esc закрывает, страница под ним inert. Форма монтируется,
 * только пока окно открыто.
 */
export function AuthPopup({
  mode,
  onSwitch,
  onClose,
}: {
  /** null — окно закрыто. */
  mode: AuthMode | null;
  onSwitch: (mode: AuthMode) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Нажатие началось на фоне. Без этого выделение текста в поле,
  // отпущенное за краем окна, закрывало бы его вместе с введённым.
  const pressedBackdrop = useRef(false);
  const open = mode !== null;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Сам <dialog> отдал бы фокус крестику — он первый в окне.
      dialog.querySelector("input")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Esc закрывает <dialog> сам — состояние догоняет по событию close.
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    const controller = new AbortController();
    dialog.addEventListener("close", onClose, { signal: controller.signal });
    return () => controller.abort();
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="auth-popup-title"
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedBackdrop.current) {
          event.currentTarget.close();
        }
      }}
      className="bg-paper text-ink rounded-panel xl:rounded-panel-d backdrop:bg-ink/30 backdrop:backdrop-blur-overlay m-auto max-h-[calc(100dvh-16px)] w-[calc(100%-16px)] max-w-[640px] overflow-y-auto overscroll-contain p-0"
    >
      {mode === null ? null : (
        <div className="relative flex flex-col gap-[28px] px-[24px] pt-[68px] pb-[32px] md:px-[56px] md:pt-[64px] md:pb-[56px]">
          <button
            type="button"
            aria-label={t("auth.close")}
            title={t("auth.close")}
            onClick={() => ref.current?.close()}
            className="bg-surface text-ink hover:bg-raised active:bg-line size-tap absolute end-[16px] top-[16px] flex items-center justify-center rounded-full transition-colors"
          >
            <Icon name="close" size={20} />
          </button>

          <div className="flex flex-col gap-[12px]">
            <h2
              id="auth-popup-title"
              className="font-display text-h1 md:text-h2-d font-medium tracking-tight"
            >
              {t(mode === "login" ? "page.login.title" : "page.register.title")}
            </h2>
            <p className="font-ui text-sub md:text-sub-d text-body leading-[1.5]">
              {t(mode === "login" ? "page.login.lead" : "page.register.lead")}
            </p>
          </div>

          <Suspense fallback={null}>
            <AuthForm mode={mode} onSwitch={onSwitch} />
          </Suspense>
        </div>
      )}
    </dialog>
  );
}
