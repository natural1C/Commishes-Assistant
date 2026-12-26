import { useEffect, useState, type ReactNode } from "react";
import {
  Activity, Archive, ArrowDownRight, ArrowUpRight, Bell,
  CalendarDays, ChevronDown, Clock3, FolderHeart, FolderOpen,
  Gauge, Heart, Image, Layers3, LayoutDashboard, ListChecks,
  Plus, RefreshCw, Settings2, ShieldCheck, Sparkles,
  Wallet, WandSparkles,
} from "lucide-react";
import {
  getArtworkFolder,
  getDashboardSummary,
  saveArtworkFolder,
  selectArtworkFolder,
  type DashboardSummary
} from "./lib/tauri";

type Page = "overview" | "library" | "queue" | "auctions" | "activity" | "settings";

const initialSummary: DashboardSummary = {
  artworks_total: 0,
  published_last_30_days: 0,
  prepared_total: 0,
  queued_total: 0,
  favorite_total: 0,
  optimal_activity_reference: 40,
};

const pageLabels: Record<Page, string> = {
  overview: "Обзор",
  library: "Библиотека артов",
  queue: "Очередь аукционов",
  auctions: "Аукционы",
  activity: "История активности",
  settings: "Настройки",
};

function App() {
  const [page, setPage] = useState<Page>("overview");
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [dbReady, setDbReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [artworkFolder, setArtworkFolder] = useState<string | null>(null);
  const [openingFolder, setOpeningFolder] = useState(false);
  const [folderDialogError, setFolderDialogError] = useState<string | null>(null);

  async function refreshDashboard() {
    setRefreshing(true);
    try {
      const data = await getDashboardSummary();
      setSummary(data);
      setDbReady(true);
    } catch {
      // Browser preview can run without the Tauri backend. The desktop app uses SQLite.
      setDbReady(false);
    } finally {
      setRefreshing(false);
    }
  }
async function chooseArtworkFolder() {
  setOpeningFolder(true);
  setFolderDialogError(null);

  try {
    const selectedFolder = await selectArtworkFolder();

    if (selectedFolder !== null) {
      await saveArtworkFolder(selectedFolder);
      setArtworkFolder(selectedFolder);
    }
  } catch (error) {
    setFolderDialogError(
      error instanceof Error ? error.message : String(error)
    );
  } finally {
    setOpeningFolder(false);
  }
}

async function loadArtworkFolder() {
  try {
    const savedFolder = await getArtworkFolder();
    setArtworkFolder(savedFolder);
  } catch (error) {
    setFolderDialogError(
      error instanceof Error ? error.message : String(error)
    );
  }
}

useEffect(() => {
  void refreshDashboard();
  void loadArtworkFolder();
}, []);

  const remaining = summary.optimal_activity_reference - summary.published_last_30_days;
  const aboveReference = remaining < 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Sparkles size={20} strokeWidth={1.8} /></div>
          <div>
            <div className="brand-name">commishes</div>
            <div className="brand-caption">ASSISTANT STUDIO</div>
          </div>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">A</div>
          <div className="workspace-copy">
            <strong>Моя мастерская</strong>
            <span>Локальное пространство</span>
          </div>
          <ChevronDown size={15} className="muted-icon" />
        </div>

        <div className="nav-group-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="main-nav" aria-label="Главная навигация">
          <NavItem active={page === "overview"} onClick={() => setPage("overview")} icon={<LayoutDashboard size={18} />} label="Обзор" />
          <NavItem active={page === "library"} onClick={() => setPage("library")} icon={<Image size={18} />} label="Библиотека артов" count={summary.artworks_total} />
          <NavItem active={page === "queue"} onClick={() => setPage("queue")} icon={<ListChecks size={18} />} label="Очередь аукционов" count={summary.queued_total} />
          <NavItem active={page === "auctions"} onClick={() => setPage("auctions")} icon={<Wallet size={18} />} label="Аукционы" />
          <NavItem active={page === "activity"} onClick={() => setPage("activity")} icon={<Activity size={18} />} label="История активности" />
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><ShieldCheck size={17} /></div>
            <div>
              <strong>Данные хранятся локально</strong>
              <p>Библиотека и история остаются на этом устройстве.</p>
            </div>
          </div>
          <NavItem active={page === "settings"} onClick={() => setPage("settings")} icon={<Settings2 size={18} />} label="Настройки" />
          <div className="profile-row">
            <div className="profile-avatar">✿</div>
            <div className="profile-copy"><strong>Artist workspace</strong><span>Локальный профиль</span></div>
            <span className="online-dot" title="Приложение запущено" />
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs"><span>Мастерская</span><span className="crumb-sep">/</span><strong>{pageLabels[page]}</strong></div>
          <div className="topbar-actions">
            <div className={`connection-pill ${dbReady ? "connected" : "offline"}`}>
              <span className="connection-dot" />{dbReady ? "Локальная база подключена" : "Режим предварительного просмотра"}
            </div>
            <button className="icon-button" aria-label="Уведомления" title="Уведомления появятся в следующем этапе"><Bell size={18} /></button>
            <div className="top-avatar">A</div>
          </div>
        </header>

        {page === "overview" ? (
          <section className="page-content">
            <div className="welcome-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" /> ВАША ТВОРЧЕСКАЯ МАСТЕРСКАЯ</div>
                <h1>С возвращением<span className="title-sparkle"> ✦</span></h1>
                <p className="page-subtitle">Всё важное для ваших артов и аукционов — в одном спокойном месте.</p>
              </div>
              <button className="soft-button" onClick={() => void refreshDashboard()} disabled={refreshing}>
                <RefreshCw size={15} className={refreshing ? "spin" : ""} /> Обновить данные
              </button>
            </div>

            <div className="summary-grid">
              <MetricCard icon={<Image size={18} />} tone="lilac" label="Артов в библиотеке" value={summary.artworks_total.toString()} note="Все сохранённые работы" />
              <MetricCard icon={<CalendarDays size={18} />} tone="peach" label="Опубликовано за 30 дней" value={summary.published_last_30_days.toString()} note="Только реальные публикации" />
              <MetricCard icon={<Clock3 size={18} />} tone="sage" label="Подготовлено" value={summary.prepared_total.toString()} note="Ещё не опубликованы" />
              <MetricCard icon={<ListChecks size={18} />} tone="rose" label="В очереди" value={summary.queued_total.toString()} note="Ожидают своей очереди" />
            </div>

            <div className="content-grid">
              <section className="panel activity-panel">
                <div className="panel-heading">
                  <div><div className="section-kicker">РИТМ ПУБЛИКАЦИЙ</div><h2>Активность за 30 дней</h2></div>
                  <div className="panel-icon"><Gauge size={18} /></div>
                </div>
                <div className="activity-overview">
                  <div className="activity-number">{summary.published_last_30_days}<span> / {summary.optimal_activity_reference}</span></div>
                  <span className={`activity-status ${aboveReference ? "status-above" : "status-within"}`}>
                    {aboveReference ? <><ArrowUpRight size={14} /> Выше ориентира на {Math.abs(remaining)}</> : <><ArrowDownRight size={14} /> До ориентира: {remaining}</>}
                  </span>
                </div>
                <div className="progress-track"><div className="progress-fill" style={{ width: `${Math.min(100, (summary.published_last_30_days / Math.max(1, summary.optimal_activity_reference)) * 100)}%` }} /></div>
                <div className="progress-labels"><span>0 публикаций</span><span>Ориентир активности: {summary.optimal_activity_reference}</span></div>
                <div className="note-box"><div className="note-symbol">✧</div><p><strong>40 публикаций — ориентир, а не лимит.</strong> Приложение продолжит учитывать все публикации сверх этого значения. Это не гарантия отсутствия ограничений со стороны площадки.</p></div>
              </section>

              <section className="panel quick-panel">
                <div className="panel-heading">
                  <div><div className="section-kicker">БЫСТРЫЙ ДОСТУП</div><h2>Продолжить работу</h2></div>
                  <div className="panel-icon peach-icon"><WandSparkles size={18} /></div>
                </div>
                <div className="quick-actions">
                  <QuickAction icon={<FolderHeart size={18} />} tone="lilac" title="Открыть библиотеку" detail="Просмотр и организация артов" onClick={() => setPage("library")} />
                  <QuickAction icon={<Plus size={18} />} tone="rose" title="Перейти к очереди" detail="Порядок будущих аукционов" onClick={() => setPage("queue")} />
                  <QuickAction icon={<Archive size={18} />} tone="sage" title="История аукционов" detail="Подготовленные и опубликованные" onClick={() => setPage("auctions")} />
                </div>
              </section>
            </div>

            <div className="bottom-grid">
              <section className="panel mini-panel">
                <div className="mini-panel-title"><Heart size={16} /> Избранное</div>
                <div className="mini-panel-value">{summary.favorite_total}</div>
                <p>Арты с приоритетом в очереди</p>
              </section>
              <section className="panel mini-panel storage-panel">
                <div className="mini-panel-title"><ShieldCheck size={16} /> Локальное хранение</div>
                <p className="storage-copy">База данных, настройки и история будут храниться на вашем компьютере. Резервное копирование будет добавлено отдельным этапом.</p>
              </section>
              <section className="panel mini-panel next-panel">
                <div className="mini-panel-title"><Sparkles size={16} /> Следующий этап</div>
                <p className="storage-copy">Подключение папки с работами, Live Scan и создание карточек артов.</p>
                <span className="coming-soon">В разработке</span>
              </section>
            </div>
            <footer className="page-footer"><span>Commishes Assistant</span><span>Локальная мастерская · версия 0.1.0</span></footer>
          </section>
        ) : (
          <section className="page-content subpage-content">
            <div className="welcome-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-dot" /> РАБОЧЕЕ ПРОСТРАНСТВО</div>
                <h1>{pageLabels[page]}<span className="title-sparkle"> ✦</span></h1>
                <p className="page-subtitle">Этот раздел предусмотрен архитектурой приложения и будет подключён на следующем этапе.</p>
              </div>
            </div>
            <div className="panel placeholder-panel">
  {page === "library" ? (
    <>
      <div className="placeholder-art">
        <FolderHeart size={30} strokeWidth={1.5} />
      </div>

      <h2>Подключите папку с артами</h2>

      <p>
        Выберите папку, в которой хранятся ваши работы.
        На следующем этапе приложение научится находить изображения
        и создавать карточки библиотеки.
      </p>

      <button
        className="soft-button folder-pick-button"
        onClick={() => void chooseArtworkFolder()}
        disabled={openingFolder}
      >
        <FolderOpen size={16} />
        {openingFolder
          ? "Открываем диалог..."
          : artworkFolder
            ? "Выбрать другую папку"
            : "Выбрать папку с артами"}
      </button>

      {artworkFolder && (
        <div className="selected-folder">
          <strong>Папка выбрана</strong>
          <span>{artworkFolder}</span>
          <small>
            Путь сохранён в настройках приложения.
          </small>
        </div>
      )}

      {folderDialogError && (
        <p className="folder-error" role="alert">
          Не удалось открыть папку: {folderDialogError}
        </p>
      )}
    </>
  ) : (
    <>
      <div className="placeholder-art">
        <Layers3 size={30} strokeWidth={1.5} />
      </div>

      <h2>{placeholderTitle(page)}</h2>
      <p>{placeholderDescription(page)}</p>

      <span className="coming-soon">
        Раздел подготовлен · функциональность в разработке
      </span>
    </>
  )}
</div></section>
        )}
      </main>
    </div>
  );
}

function NavItem({ active, onClick, icon, label, count }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; count?: number }) {
  return <button className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>{icon}<span>{label}</span>{typeof count === "number" && count > 0 && <span className="nav-count">{count}</span>}</button>;
}

function MetricCard({ icon, tone, label, value, note }: { icon: ReactNode; tone: string; label: string; value: string; note: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div>;
}

function QuickAction({ icon, tone, title, detail, onClick }: { icon: ReactNode; tone: string; title: string; detail: string; onClick: () => void }) {
  return <button className="quick-action" onClick={onClick}><span className={`quick-icon ${tone}`}>{icon}</span><span className="quick-copy"><strong>{title}</strong><small>{detail}</small></span><span className="quick-arrow">↗</span></button>;
}

function placeholderTitle(page: Page) {
  const titles: Record<Page, string> = {
    overview: "Обзор", library: "Ваша библиотека скоро наполнится", queue: "Удобная очередь публикаций", auctions: "Полная история аукционов", activity: "История изменений и событий", settings: "Настройки мастерской",
  };
  return titles[page];
}

function placeholderDescription(page: Page) {
  const descriptions: Record<Page, string> = {
    overview: "", library: "Здесь появятся превью работ, категории, статусы, избранное, поиск и Live Scan выбранной папки.", queue: "Здесь будут избранная и обычная очереди, ручная сортировка и планирование без автоматической публикации на Commishes.", auctions: "Здесь будут черновики, подготовленные и опубликованные аукционы, цены, ссылки и история каждой работы.", activity: "Здесь будут фиксироваться изменения, операции пакетного редактирования, сканирование и резервные копии.", settings: "Здесь можно будет настроить папки, ориентир активности, резервные копии, шаблоны, водяные знаки и параметры приложения.",
  };
  return descriptions[page];
}

export default App;