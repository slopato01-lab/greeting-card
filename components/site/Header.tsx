"use client";

import { type MouseEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { AuthMode } from "@/components/auth/AuthForm";
import { AuthPopup } from "@/components/auth/AuthPopup";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useAuth } from "@/lib/auth/client";
import { t, type TextKey } from "@/lib/i18n";

/**
 * Шапка сайта. Вид — из design/главная greetinh-cards.jpg: знак
 * и название слева, навигация капсом по центру (текущий раздел
 * подчёркнут), справа — у гостя «Войти» и «Зарегистрироваться»,
 * у вошедшего — «Личный кабинет» /account (просьба пользователя
 * 09.10.2026). Одна на все страницы.
 *
 * Шапка прилипает к верху экрана на всех страницах и ширинах
 * (решение 08.10.2026). Фон сплошной --canvas: контент под ней не
 * просвечивает. Линия --line снизу появляется, только когда страница
 * прокручена, — наверху страницы шапка лежит на основе, как в макете.
 * Высота — токены --spacing-header / -d, на них же отступает прокрутка
 * к фокусу (globals.css).
 *
 * На мобильном — название и бургер. Панели раскрытого меню в макете
 * нет — спроектирована от токенов, описание в docs/DESIGN.md, раздел
 * «Панель мобильного меню». С 08.10.2026 панель накладывается поверх
 * страницы под шапкой, а не сдвигает первый экран вниз (просьба
 * пользователя). Закрывается по Esc, нажатию и фокусу вне шапки —
 * поэтому ни блокировка прокрутки, ни ловушка фокуса не нужны.
 *
 * «Войти» и «Зарегистрироваться» с 27.12.2026 открывают попап поверх
 * страницы (AuthPopup). Это по-прежнему ссылки на /login и /register:
 * с Ctrl или средней кнопкой они открываются страницей в новой вкладке.
 */
const NAV: ReadonlyArray<{ href: string; key: TextKey }> = [
  { href: "/cards", key: "nav.cards" },
  { href: "/games", key: "nav.games" },
  { href: "/how", key: "nav.how" },
];

const NAV_LINK =
  "font-ui caps text-body hover:text-ink active:text-ink transition-colors " +
  "aria-[current=page]:text-ink";

/**
 * Плашка «2 открытки бесплатно после регистрации» с подарком у кнопки
 * регистрации (27.12.2026, просьба пользователя).
 */
function GiftNote({ className }: { className: string }) {
  return (
    <p
      className={`text-ink font-ui text-note flex items-center justify-center gap-[8px] font-medium ${className}`}
    >
      {t("nav.register.gift")}
      <Icon name="gift" size={20} className="shrink-0" />
    </p>
  );
}

export function Header() {
  const pathname = usePathname();
  const auth = useAuth();
  // Пока сервер не ответил, верим подсказке «в прошлый раз вы входили».
  const signedIn = auth.status === "user" || (auth.status === "loading" && auth.hint);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panelId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  // Открыли с клавиатуры — фокус уходит в панель (см. эффект ниже).
  const focusPanel = useRef(false);

  // На самих страницах входа форма уже перед глазами — обычный переход.
  const onAuthPage = pathname === "/login" || pathname === "/register";
  const openAuth = (mode: AuthMode) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (onAuthPage || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setOpen(false);
    setAuthMode(mode);
  };
  const closeAuth = useCallback(() => {
    setAuthMode(null);
    // Попап открыли из панели меню, её кнопки уже нет — фокус бургеру.
    // Событие close приходит, когда фокус формально ещё в закрытом окне.
    const active = document.activeElement;
    if (active === document.body || active?.closest("dialog")) burgerRef.current?.focus();
  }, []);

  // Плашка ждёт ответа сервера, чтобы не мелькать у вошедшего. В редакторе
  // она закрыла бы его панель, на страницах входа повторяла бы вводку.
  const giftNote = !signedIn && auth.status !== "loading" && !onAuthPage && pathname !== "/editor";

  // Пока панель открыта, слушаем Esc, нажатие и фокус вне шапки.
  // Все слушатели снимаются одним AbortSignal — вместе с закрытием
  // панели и при размонтировании.
  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    const { signal } = controller;

    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape") return;
        setOpen(false);
        burgerRef.current?.focus();
      },
      { signal },
    );

    // Фокус ушёл из шапки (Tab за последний пункт) — панель закрывается:
    // шапка прилипает к экрану, и открытая панель накрыла бы элемент
    // в фокусе.
    document.addEventListener(
      "focusin",
      (event) => {
        const target = event.target;
        if (target instanceof Node && headerRef.current?.contains(target)) return;
        setOpen(false);
      },
      { signal },
    );

    document.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target;
        if (target instanceof Node && headerRef.current?.contains(target)) return;
        setOpen(false);
      },
      { signal },
    );

    return () => controller.abort();
  }, [open]);

  // Прокручена ли страница — от этого зависит линия под шапкой.
  // Слушатель пассивный и снимается по AbortSignal.
  useEffect(() => {
    const controller = new AbortController();
    const update = () => setScrolled(window.scrollY > 0);
    window.addEventListener("scroll", update, { passive: true, signal: controller.signal });
    update();
    return () => controller.abort();
  }, []);

  // Фокус уходит в панель сразу после раскрытия: иначе с клавиатуры
  // следующий Tab уводит мимо только что открытого меню. Только
  // с клавиатуры: после касания iOS Safari считает программный фокус
  // клавиатурным и обводит «Открытки» рамкой фокуса (жалоба 09.10.2026).
  useEffect(() => {
    if (!open || !focusPanel.current) return;
    panelRef.current?.querySelector("a")?.focus();
  }, [open]);

  // Текущий раздел: сам адрес или любая страница под ним.
  // Статический экспорт отдаёт адреса без хвостового слэша.
  const current = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined;

  return (
    <>
      <header
        ref={headerRef}
        className={`bg-canvas sticky top-0 z-40 border-b transition-colors ${scrolled ? "border-line" : "border-transparent"}`}
      >
        <div className="page-shell min-h-header xl:min-h-header-d flex items-center">
          <Link
            href="/"
            className="font-display text-logo xl:text-logo-d min-h-tap inline-flex items-center gap-[10px] font-medium"
          >
            <Icon name="planet" size={28} className="text-gold-deep" />
            {t("brand.name")}
          </Link>

          <nav aria-label={t("nav.menu")} className="hidden flex-1 justify-center xl:flex">
            <ul className="flex items-center gap-[40px]">
              {NAV.map((item) => (
                <li key={item.href}>
                  {/* Подчёркивание — нижняя граница пункта, а не text-decoration:
                    так оно ровно под всей строкой и одной толщины в любом шрифте. */}
                  <Link
                    href={item.href}
                    aria-current={current(item.href)}
                    className={`${NAV_LINK} text-nav-d min-h-tap min-w-tap aria-[current=page]:border-ink inline-flex items-center justify-center border-b border-transparent`}
                  >
                    {t(item.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Вход (09.10.2026, просьба пользователя): гость видит «Войти»
            и кнопку «Зарегистрироваться», вошедший — только «Личный
            кабинет». На мобильном места на обе нет: в строке «Войти»,
            «Зарегистрироваться» — первой кнопкой в панели меню. */}
          {signedIn ? (
            <Link
              href="/account"
              aria-current={current("/account")}
              className="border-line text-ink hover:bg-raised hover:border-muted active:bg-line aria-[current=page]:bg-gold aria-[current=page]:border-gold ms-auto flex h-[44px] shrink-0 items-center justify-center gap-[8px] rounded-full border transition-colors max-xl:w-[44px] xl:ms-0 xl:px-[18px]"
            >
              <Icon name="user" size={24} />
              <span className="font-ui caps text-nav-d font-medium max-xl:sr-only">
                {t("nav.account")}
              </span>
            </Link>
          ) : (
            <div className="ms-auto flex shrink-0 items-center gap-[8px] xl:ms-0 xl:gap-[20px]">
              <Link
                href="/login"
                onClick={openAuth("login")}
                aria-current={current("/login")}
                className={`${NAV_LINK} text-nav-d min-h-tap min-w-tap aria-[current=page]:border-ink inline-flex items-center justify-center border-b border-transparent px-[4px]`}
              >
                {t("nav.login")}
              </Link>
              {/* Кнопка прячется обёрткой, а не своим классом: у самой кнопки
                в базовых классах уже есть inline-flex, и он перебивает hidden. */}
              <div className="relative hidden xl:block">
                <Button
                  href="/register"
                  labelKey="nav.register"
                  variant="header"
                  onClick={openAuth("register")}
                />
                {/* Висит под кнопкой и заходит на страницу, поэтому прячется
                  при прокрутке и пропускает нажатия сквозь себя. */}
                {giftNote ? (
                  <div
                    className={`pointer-events-none absolute end-0 top-full pt-[7px] transition-[opacity,visibility] ${scrolled ? "invisible opacity-0" : ""}`}
                  >
                    <div className="gift-note relative">
                      <span
                        aria-hidden="true"
                        className="bg-gold absolute end-[40px] top-[-5px] size-[12px] rotate-45"
                      />
                      <GiftNote className="bg-gold relative rounded-full px-[16px] py-[6px] whitespace-nowrap" />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}

          <button
            ref={burgerRef}
            type="button"
            onClick={(event) => {
              // detail 0 — нажатие Enter или пробелом, без указателя.
              focusPanel.current = event.detail === 0;
              setOpen((value) => !value);
            }}
            aria-label={t("nav.menu")}
            aria-expanded={open}
            aria-controls={panelId}
            className="size-tap text-ink hover:text-gold-deep active:text-gold-deep ms-[6px] flex items-center justify-center transition-colors xl:hidden"
          >
            <Icon name="burger" size={32} />
          </button>
        </div>

        {open ? (
          // Поверх страницы: абсолютом от низа шапки (она sticky — это
          // тоже позиционированный предок), во всю ширину экрана.
          <div
            id={panelId}
            ref={panelRef}
            className="bg-canvas border-line shadow-card absolute inset-x-0 top-full border-b xl:hidden"
          >
            <div className="page-shell pb-5">
              <nav aria-label={t("nav.menu")}>
                <ul>
                  {NAV.map((item) => (
                    <li key={item.href} className="border-line border-t">
                      <Link
                        href={item.href}
                        aria-current={current(item.href)}
                        onClick={() => setOpen(false)}
                        className={`${NAV_LINK} text-menu min-h-tap flex items-center`}
                      >
                        {t(item.key)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              {/* Гостю — регистрация (в строке шапки для неё нет места),
              вошедшему — «Создать открытку»: кабинет уже значком в шапке. */}
              {signedIn ? (
                <Button href="/editor" labelKey="cta.create" className="mt-5" />
              ) : (
                <>
                  <Button
                    href="/register"
                    labelKey="nav.register"
                    className="mt-5"
                    onClick={openAuth("register")}
                  />
                  <GiftNote className="mt-[12px]" />
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>
      <AuthPopup mode={authMode} onSwitch={setAuthMode} onClose={closeAuth} />
    </>
  );
}
