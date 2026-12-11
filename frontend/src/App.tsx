
import { useEffect, useState } from "react";
import { Sidebar } from "./view/Sidebar";
import { Topbar } from "./view/Topbar";
import { BoardList } from "./view/BoardList";
import { BoardEditor } from "./view/BoardEditor";
import { Workspace } from "./view/Workspace";
import { Graph } from "./view/Graph";
import { ProjectSettingsModal } from "./view/ProjectSettingsModal";
import { useBoardStore } from "./viewmodel/useBoardStore";
import { useProjectStore } from "./viewmodel/useProjectStore";
import { boardNavigation } from "./services/BoardNavigation";
import "./App.css";
import "./AppLayout.css";

const pageTitles: Record<string, string> = {
  workspace: "Рабочее пространство",
  boards: "Мои доски",
  graph: "Граф связей",
  favorites: "Избранное",
  team: "Команда",
  settings: "Настройки",
  archive: "Архив",
  profile: "Профиль",
};

function App() {
  const [activePage, setActivePage] = useState("boards");
  
  const [theme, setTheme] = useState<"light" | "dark">(() => {
  let savedTheme: string | null = null;
  try { savedTheme = localStorage.getItem("hydra-theme"); } catch { /* use the default theme */ }

  return savedTheme === "light" ? "light" : "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("hydra-theme", theme); } catch { /* theme stays active in memory */ }
  }, [theme]);

  const selectBoard = useBoardStore((state) => state.selectBoard);
  const boards = useBoardStore((state) => state.boards);
  const selectedBoardId = useBoardStore((state) => state.selectedBoardId);
  const toggleFavorite = useBoardStore((state) => state.toggleFavorite);
  const loadBoards = useBoardStore((state) => state.loadBoards);
  const createBoard = useBoardStore((state) => state.createBoard);

  const loadProjects = useProjectStore((state) => state.loadProjects);
  const projects = useProjectStore((state) => state.projects);
  const archiveProject = useProjectStore((state) => state.archiveProject);
  const deleteProject = useProjectStore((state) => state.deleteProject);
  const updateProject = useProjectStore((state) => state.updateProject);
  const toggleProjectFavorite = useProjectStore(
  (state) => state.toggleProjectFavorite
  );

  const favoriteBoards = boards.filter((board) => board.isFavorite);
  const favoriteProjects = projects.filter(
  (project) => project.isFavorite && !project.isArchived
);

const [favoriteFilter, setFavoriteFilter] = useState<
  "all" | "boards" | "projects"
>("all");
  const archivedProjects = projects.filter((project) => project.isArchived);

  const isProjectPage = activePage.startsWith("project:");
  const isProjectSettingsPage = activePage.startsWith("project-settings:");
  const isBoardPage = activePage.startsWith("board:");
  const isGraphPage = activePage === "graph";

  const activeProjectId = isProjectPage
    ? activePage.replace("project:", "")
    : null;

  const settingsProjectId = isProjectSettingsPage
    ? activePage.replace("project-settings:", "")
    : null;

  const activeBoardId = isBoardPage
    ? activePage.replace("board:", "")
    : null;

  const activeProject = projects.find(
    (project) => project.id === activeProjectId
  );

  const settingsProject = projects.find(
    (project) => project.id === settingsProjectId
  );

  const activeBoard = boards.find((board) => board.id === activeBoardId);

  useEffect(() => {
    void loadBoards();
    void loadProjects();
  }, [loadBoards, loadProjects]);

  useEffect(() => {
    if (activeBoardId && activeBoardId !== selectedBoardId) {
      selectBoard(activeBoardId);
    }
  }, [activeBoardId, selectedBoardId, selectBoard]);

  // Фигура-ссылка на доске не знает про состояние приложения,
  // поэтому открывает доску через сервис навигации.
  useEffect(
    () =>
      boardNavigation.subscribe((boardId) => {
        selectBoard(boardId);
        setActivePage(`board:${boardId}`);
      }),
    [selectBoard]
  );

  const handleOpenBoard = (boardId: string) => {
    selectBoard(boardId);
    setActivePage(`board:${boardId}`);
  };

  const handleBackFromBoard = () => {
    if (activeBoard?.projectId) {
      setActivePage(`project:${activeBoard.projectId}`);
    } else {
      setActivePage("boards");
    }
  };

  const handleDeleteArchivedProject = async (
    id: string,
    title: string
  ) => {
    const confirmed = window.confirm(
      `Удалить проект «${title}» навсегда? Его доски сохранятся в разделе «Мои доски».`
    );

    if (!confirmed) return;
    await deleteProject(id);
  };

  const handleSaveProject = async (
    project: NonNullable<typeof settingsProject>
  ) => {
    await updateProject(project);
    setActivePage(`project:${project.id}`);
  };

  const currentTitle = isGraphPage
    ? "Граф связей"
    : isProjectSettingsPage
    ? "Настройки проекта"
    : isBoardPage
      ? activeBoard?.title ?? "Доска"
      : isProjectPage
        ? activeProject?.title ?? "Проект"
        : pageTitles[activePage] ?? "Hydra";

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
      />

      <main className="main-area">
        <Topbar
          title={currentTitle}
          boards={boards}
          onOpenBoard={handleOpenBoard}
          onNavigate={setActivePage}
          onBack={isBoardPage ? handleBackFromBoard : undefined}
        />

        <div
          className={
            isBoardPage ? "page-content page-content--board" : "page-content"
          }
        >
          {activePage === "boards" && (
            <BoardList onOpenBoard={handleOpenBoard} />
          )}

          {isProjectPage && activeProject && (
            <div className="project-page">
              <div className="project-header">
                <div className="project-header-info">
                  <div
                    className="project-header-icon"
                    style={{
                      background: `${activeProject.color}20`,
                      color: activeProject.color,
                    }}
                  >
                    <span>▱</span>
                  </div>

                  <div>
                    <div className="project-header-title">
                      <h1>{activeProject.title}</h1>
                      <button
  className={`project-header-star ${
    activeProject.isFavorite ? "active" : ""
  }`}
  onClick={() => void toggleProjectFavorite(activeProject.id)}
  title={
    activeProject.isFavorite
      ? "Убрать проект из избранного"
      : "Добавить проект в избранное"
  }
  aria-label={
    activeProject.isFavorite
      ? "Убрать проект из избранного"
      : "Добавить проект в избранное"
  }
>
  ★
</button>
                    </div>

                    <p>
                      {activeProject.description || "Проект Hydra"} ·{" "}
                      {boards.filter(
                        (board) => board.projectId === activeProject.id
                      ).length}{" "}
                      доски
                    </p>
                  </div>
                </div>

                <button
                  className="project-header-add-board"
                  onClick={async () => {
                    const title = window.prompt("Название новой доски:");
                    if (!title?.trim()) return;
                    await createBoard(title.trim(), activeProject.id);
                  }}
                >
                  <span>＋</span> Доска
                </button>
              </div>

              <Graph
                projectId={activeProject.id}
                onOpenBoard={handleOpenBoard}
              />
            </div>
          )}

          {isProjectPage && !activeProject && (
            <div className="card">
              <h2>Проект не найден</h2>
              <button onClick={() => setActivePage("boards")}>
                Вернуться к моим доскам
              </button>
            </div>
          )}

          {isBoardPage && activeBoard && <BoardEditor />}

          {isBoardPage && !activeBoard && (
            <div className="card">
              <h2>Доска не найдена</h2>
              <button onClick={() => setActivePage("boards")}>
                Вернуться к моим доскам
              </button>
            </div>
          )}

          {isGraphPage && <Graph onOpenBoard={handleOpenBoard} />}

          {activePage === "workspace" && (
            <Workspace
              onOpenBoard={handleOpenBoard}
              onOpenProject={(projectId) =>
                setActivePage(`project:${projectId}`)
              }
              onOpenAllBoards={() => setActivePage("boards")}
            />
          )}

          

{activePage === "favorites" && (
  <div className="favorites-page">
    <div className="favorites-header">
      <div className="favorites-title-row">
        <h2>Избранное</h2>
        <span className="favorites-total">
          {favoriteBoards.length + favoriteProjects.length}
        </span>
      </div>
      <p>Только отмеченные доски и проекты</p>
    </div>

    <div className="favorites-tabs">
      <button
        className={favoriteFilter === "all" ? "active" : ""}
        onClick={() => setFavoriteFilter("all")}
      >
        Все <span>{favoriteBoards.length + favoriteProjects.length}</span>
      </button>

      <button
        className={favoriteFilter === "boards" ? "active" : ""}
        onClick={() => setFavoriteFilter("boards")}
      >
        Доски <span>{favoriteBoards.length}</span>
      </button>

      <button
        className={favoriteFilter === "projects" ? "active" : ""}
        onClick={() => setFavoriteFilter("projects")}
      >
        Проекты <span>{favoriteProjects.length}</span>
      </button>
    </div>

    <div className="favorites-grid">
      {(favoriteFilter === "all" || favoriteFilter === "projects") &&
        favoriteProjects.map((project) => (
          <div className="favorite-board-card" key={`project-${project.id}`}>
            <button
              className="favorite-board-open"
              onClick={() => setActivePage(`project:${project.id}`)}
            >
              <span className="favorite-board-icon">▱</span>
              <span className="favorite-board-title">{project.title}</span>
              
            </button>

            <button
              className="favorite-remove"
              onClick={() => void toggleProjectFavorite(project.id)}
              title="Убрать проект из избранного"
              aria-label={`Убрать проект ${project.title} из избранного`}
            >
              ★
            </button>
          </div>
        ))}

      {(favoriteFilter === "all" || favoriteFilter === "boards") &&
        favoriteBoards.map((board) => (
          <div className="favorite-board-card" key={`board-${board.id}`}>
            <button
              className="favorite-board-open"
              onClick={() => handleOpenBoard(board.id)}
            >
              <span className="favorite-board-icon">▦</span>
              <span className="favorite-board-title">{board.title}</span>
              
            </button>

            <button
              className="favorite-remove"
              onClick={() => void toggleFavorite(board.id)}
              title="Убрать доску из избранного"
              aria-label={`Убрать доску ${board.title} из избранного`}
            >
              ★
            </button>
          </div>
        ))}
    </div>

    {favoriteBoards.length + favoriteProjects.length === 0 && (
      <div className="favorites-empty">
        <span>☆</span>
        <h3>Пока ничего нет</h3>
        <p>Добавляйте проекты и доски в избранное.</p>
      </div>
    )}

    {favoriteFilter === "boards" && favoriteBoards.length === 0 && (
      <div className="favorites-empty">
        <h3>Нет избранных досок</h3>
        <p>Отмечайте доски звёздочкой, чтобы они появились здесь.</p>
      </div>
    )}

    {favoriteFilter === "projects" && favoriteProjects.length === 0 && (
      <div className="favorites-empty">
        <h3>Нет избранных проектов</h3>
        <p>Отмечайте проекты звёздочкой, чтобы они появились здесь.</p>
      </div>
    )}
  </div>
)}



          {activePage === "archive" && (
            <div className="card">
              <h2>Архив проектов</h2>

              {archivedProjects.length === 0 ? (
                <p>В архиве пока нет проектов.</p>
              ) : (
                <ul>
                  {archivedProjects.map((project) => (
                    <li key={project.id}>
                      <strong>{project.title}</strong>

                      {project.description && (
                        <p>{project.description}</p>
                      )}

                      <button
                        onClick={() => void archiveProject(project.id)}
                      >
                        Восстановить
                      </button>

                      <button
                        onClick={() =>
                          void handleDeleteArchivedProject(
                            project.id,
                            project.title
                          )
                        }
                      >
                        Удалить навсегда
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activePage === "team" && (
            <div className="card">
              <h2>Команда</h2>
              <p>Здесь будет управление участниками команды.</p>
            </div>
          )}

          {activePage === "settings" && (
  <div className="settings-page">
    <div className="settings-header">
      <h1>Настройки</h1>
      <p>Параметры оформления приложения</p>
    </div>

    <div className="settings-content">
      <div className="settings-tabs">
        <button className="settings-tab active">
          ⚙ Общее
        </button>
      </div>

      <div className="card settings-card">
        <h2>Общее</h2>

        <div className="theme-setting">
          <h3>Тема оформления</h3>
          <p>Выберите удобное оформление Hydra</p>

          <div className="theme-options">
            <button
              className={`theme-option ${theme === "light" ? "active" : ""}`}
              onClick={() => setTheme("light")}
            >
              <span>☀</span>
              Светлая
            </button>

            <button
              className={`theme-option ${theme === "dark" ? "active" : ""}`}
              onClick={() => setTheme("dark")}
            >
              <span>☾</span>
              Тёмная
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
)}

          {activePage === "profile" && (
            <div className="card profile-page">
              <h2>Профиль пользователя</h2>
              <div className="profile-page-avatar">U</div>
              <p>Пользователь</p>
              <p>Личный аккаунт Hydra</p>
            </div>
          )}

          {isProjectSettingsPage && !settingsProject && (
            <div className="card">
              <h2>Проект не найден</h2>
              <button onClick={() => setActivePage("boards")}>
                Вернуться к моим доскам
              </button>
            </div>
          )}
        </div>
      </main>

      {isProjectSettingsPage && settingsProject && (
        <ProjectSettingsModal
          key={settingsProject.id}
          project={settingsProject}
          onSave={handleSaveProject}
          onClose={() =>
            setActivePage(`project:${settingsProject.id}`)
          }
        />
      )}
    </div>
  );
}

export default App;
