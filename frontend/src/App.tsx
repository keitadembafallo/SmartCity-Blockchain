import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  MapPin,
  Menu,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  connectWallet,
  getAllIssues,
  createIssue,
  getIssueHistory,
  assignTeam,
  updateStatus,
  getErrorMessage,
  STATUSES,
  getRecentActivity,
} from "./services/blockchain";
import ImportIssues from "./components/ImportIssues";
import "./App.css";

type Issue = {
  issueId: string;
  issueType: string;
  location: string;
  description: string;
  reportDate: string;
  priority: string;
  reportedBy: string;
  assignedTo: string;
  status: string;
  statusNumber: number;
  creator: string;
};

type HistoryEntry = {
  action: string;
  comment: string;
  assignedTeam: string;
  status: string;
  timestamp: Date;
  actor: string;
};

type Activity = {
  issueId: string;
  action: string;
  actor: string;
  timestamp: Date;
};

const ACTION_LABELS: Record<string, string> = {
  CREATED: "Nouveau signalement",
  TEAM_ASSIGNED: "Équipe assignée",
  STATUS_UPDATED: "Statut mis à jour",
};

function App() {
  const [account, setAccount] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [activePage, setActivePage] = useState("Tableau de bord");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loadingIssues, setLoadingIssues] = useState(false);
  const [dataError, setDataError] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingIssue, setCreatingIssue] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  const [newIssue, setNewIssue] = useState({
    issueType: "Voirie",
    location: "",
    description: "",
    reportDate: new Date().toISOString().slice(0, 10),
    priority: "Moyenne",
    reportedBy: "Utilisateur de démonstration",
  });

  // Détail d'un signalement + actions municipalité
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [actionTeam, setActionTeam] = useState("");
  const [actionComment, setActionComment] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [activity, setActivity] = useState<Activity[]>([]);

  useEffect(() => {
    refreshIssues();
  }, []);

  async function handleCreateIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setCreatingIssue(true);
      setCreateError("");
      setCreateSuccess("");

      const issueId = `CITY-${new Date().getFullYear()}-${Date.now()}`;

      await createIssue({
        issueId,
        ...newIssue,
      });

      setCreateSuccess(`Le signalement ${issueId} a été enregistré sur la blockchain.`);

      setNewIssue({
        issueType: "Voirie",
        location: "",
        description: "",
        reportDate: new Date().toISOString().slice(0, 10),
        priority: "Moyenne",
        reportedBy: "Utilisateur de démonstration",
      });

      setShowCreateForm(false);
      await refreshIssues();
    } catch (error) {
      setCreateError(getErrorMessage(error));
    } finally {
      setCreatingIssue(false);
    }
  }

  async function refreshIssues() {
    try {
      setLoadingIssues(true);
      setDataError("");

      const data = await getAllIssues();
      setIssues(data as Issue[]);
      setActivity(await getRecentActivity());
    } catch (error) {
      setDataError(getErrorMessage(error));
    } finally {
      setLoadingIssues(false);
    }
  }

  async function openIssue(issue: Issue) {
    setSelectedIssue(issue);
    setHistory([]);
    setActionError("");
    try {
      setHistory(await getIssueHistory(issue.issueId));
    } catch (error) {
      setActionError(getErrorMessage(error));
    }
  }

  async function afterAction(issueId: string) {
    const data = (await getAllIssues()) as Issue[];
    setIssues(data);
    setActivity(await getRecentActivity());
    const updated = data.find((i) => i.issueId === issueId);
    if (updated) await openIssue(updated);
  }

  async function handleAssign() {
    if (!selectedIssue) return;
    if (!actionTeam.trim()) {
      setActionError("Indiquez le nom de l'équipe.");
      return;
    }
    try {
      setActionLoading(true);
      setActionError("");
      await assignTeam(selectedIssue.issueId, actionTeam.trim(), actionComment.trim());
      setActionTeam("");
      setActionComment("");
      await afterAction(selectedIssue.issueId);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleNextStatus() {
    if (!selectedIssue) return;
    try {
      setActionLoading(true);
      setActionError("");
      await updateStatus(
        selectedIssue.issueId,
        selectedIssue.statusNumber + 1,
        actionComment.trim()
      );
      setActionComment("");
      await afterAction(selectedIssue.issueId);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  }

  const totalIssues = issues.length;
  const pendingIssues = issues.filter(
    (issue) => issue.statusNumber <= 1
  ).length;
  const inProgressIssues = issues.filter(
    (issue) => issue.statusNumber === 2
  ).length;
  const resolvedIssues = issues.filter(
    (issue) => issue.statusNumber >= 3
  ).length;

  const resolvedPercentage = totalIssues
    ? (resolvedIssues / totalIssues) * 100
    : 0;
  const progressPercentage = totalIssues
    ? (inProgressIssues / totalIssues) * 100
    : 0;
  const pendingPercentage = totalIssues
    ? (pendingIssues / totalIssues) * 100
    : 0;

  async function handleConnectWallet() {
    try {
      setConnecting(true);
      setWalletError("");

      const { address } = await connectWallet();
      setAccount(address);
      await refreshIssues();
    } catch (error) {
      setWalletError(getErrorMessage(error));
    } finally {
      setConnecting(false);
    }
  }

  const navigation = [
    { label: "Tableau de bord", icon: LayoutDashboard },
    { label: "Signalements", icon: ClipboardList },
    { label: "Équipes d'intervention", icon: Users },
    { label: "Carte urbaine", icon: MapPin },
    { label: "Import Excel", icon: ClipboardList },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Building2 size={23} />
          </div>
          <div>
            <h2>UrbanChain</h2>
            <span>SMART CITY PLATFORM</span>
          </div>
          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer le menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="municipality-card">
          <div className="municipality-icon">
            <Building2 size={18} />
          </div>
          <div>
            <strong>Administration</strong>
            <span>Gestion municipale</span>
          </div>
          <ChevronDown size={16} />
        </div>

        <p className="nav-heading">MENU PRINCIPAL</p>
        <nav className="navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => {
                setActivePage(label);
                setSidebarOpen(false);
              }}
            >
              <Icon size={19} />
              <span>{label}</span>
              {label === "Signalements" && (
                <span className="nav-count">{issues.length}</span>
              )}
            </button>
          ))}
        </nav>

        <p className="nav-heading tools-heading">CONFIGURATION</p>
        <nav className="navigation">
          <button
            className={`nav-item ${activePage === "Paramètres" ? "active" : ""}`}
            onClick={() => setActivePage("Paramètres")}
          >
            <Settings size={19} />
            <span>Paramètres</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="blockchain-status">
            <span className="status-dot" />
            <div>
              <strong>Réseau Blockchain</strong>
              <span>Hardhat Local · Chain 31337</span>
            </div>
          </div>
          <div className="sidebar-footer">
            <ShieldCheck size={16} />
            <span>Données sécurisées par Blockchain</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fermer le menu"
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu size={22} />
            </button>
            <div>
              <span className="breadcrumb">Administration /</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <button className="icon-button notification-button" aria-label="Notifications">
              <Bell size={19} />
              <span />
            </button>

            <div className="topbar-divider" />

            <button
              className={`wallet-button ${account ? "wallet-connected" : ""}`}
              onClick={handleConnectWallet}
              disabled={connecting}
            >
              <Wallet size={17} />
              <span>
                {connecting
                  ? "Connexion..."
                  : account
                    ? `${account.slice(0, 6)}...${account.slice(-4)}`
                    : "Connecter MetaMask"}
              </span>
            </button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-section">
            <div>
              <div className="date-label">
                <span className="date-dot" />
                DIMANCHE 22 NOVEMBRE 2026
              </div>
              <h1>{activePage}</h1>
              <p>
                Bienvenue sur votre espace de gestion des services urbains.
              </p>
            </div>
            <button className="primary-button" onClick={() => { setCreateError(""); setCreateSuccess(""); setShowCreateForm(true); }}>
              <Plus size={18} />
              Nouveau signalement
            </button>
          </section>

          {dataError && (
            <div className="wallet-error">
              <AlertTriangle size={17} />
              <span>{dataError}</span>
              <button onClick={() => setDataError("")} aria-label="Fermer">
                <X size={16} />
              </button>
            </div>
          )}

          {createSuccess && (
            <div className="wallet-success">
              <CheckCircle2 size={17} />
              <span>{createSuccess}</span>
              <button onClick={() => setCreateSuccess("")} aria-label="Fermer">
                <X size={16} />
              </button>
            </div>
          )}

          {walletError && (
            <div className="wallet-error">
              <AlertTriangle size={17} />
              <span>{walletError}</span>
              <button onClick={() => setWalletError("")} aria-label="Fermer">
                <X size={16} />
              </button>
            </div>
          )}

          {activePage === "Tableau de bord" && (
            <>
              <section className="stats-grid">
                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Total des signalements</span>
                    <div className="stat-icon blue">
                      <ClipboardList size={20} />
                    </div>
                  </div>
                  <div className="stat-value">{totalIssues}</div>
                  <div className="stat-bottom"><span className="stat-neutral">Données blockchain</span></div>
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">En attente</span>
                    <div className="stat-icon orange">
                      <Clock3 size={20} />
                    </div>
                  </div>
                  <div className="stat-value">{pendingIssues}</div>
                  <div className="stat-bottom"><span className="stat-neutral">Données blockchain</span></div>
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">En cours</span>
                    <div className="stat-icon purple">
                      <Activity size={20} />
                    </div>
                  </div>
                  <div className="stat-value">{inProgressIssues}</div>
                  <div className="stat-bottom"><span className="stat-neutral">Données blockchain</span></div>
                </article>

                <article className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Signalements résolus</span>
                    <div className="stat-icon green">
                      <CheckCircle2 size={20} />
                    </div>
                  </div>
                  <div className="stat-value">{resolvedIssues}</div>
                  <div className="stat-bottom"><span className="stat-neutral">Données blockchain</span></div>
                </article>
              </section>

              <section className="content-grid">
                <article className="panel recent-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Signalements récents</h3>
                      <p>Signalements enregistrés sur la blockchain</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setActivePage("Signalements")}
                    >
                      Voir tout
                      <ArrowUpRight size={16} />
                    </button>
                  </div>

                  <button
                    className="text-button"
                    onClick={refreshIssues}
                    disabled={loadingIssues}
                  >
                    {loadingIssues ? "Actualisation..." : "Actualiser"}
                  </button>
                  <div className="table-wrapper">
                    <table className="issues-table">
                      <thead>
                        <tr>
                          <th>IDENTIFIANT</th>
                          <th>CATÉGORIE</th>
                          <th>LOCALISATION</th>
                          <th>PRIORITÉ</th>
                          <th>STATUT</th>
                        </tr>
                      </thead>
                      <tbody>
                        {issues.map((issue) => (
                          <tr key={issue.issueId}>
                            <td className="issue-id">{issue.issueId}</td>
                            <td>{issue.issueType}</td>
                            <td>
                              <span className="location-cell">
                                <MapPin size={14} />
                                {issue.location}
                              </span>
                            </td>
                            <td>
                              <span className={`priority priority-${issue.priority.toLowerCase()}`}>
                                {issue.priority}
                              </span>
                            </td>
                            <td>
                              <span className={`issue-status status-${issue.status.toLowerCase().replaceAll(" ", "-")}`}>
                                <span />
                                {issue.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {!loadingIssues && issues.length === 0 && (
                          <tr>
                            <td colSpan={5} className="empty-state">
                              Aucun signalement enregistré sur la blockchain.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="panel overview-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Vue d'ensemble</h3>
                      <p>Répartition des signalements</p>
                    </div>
                  </div>

                  <div className="overview-chart">
                    <div
                      className="donut-chart"
                      style={{
                        background: `conic-gradient(
                          #16a34a 0% ${resolvedPercentage}%,
                          #8b5cf6 ${resolvedPercentage}% ${resolvedPercentage + progressPercentage}%,
                          #f59e0b ${resolvedPercentage + progressPercentage}% 100%
                        )`,
                      }}
                    >
                      <div className="donut-center">
                        <strong>{totalIssues}</strong>
                        <span>Total</span>
                      </div>
                    </div>
                    <div className="chart-legend">
                      <div><span className="legend-color resolved" />Résolus <strong>{resolvedPercentage.toFixed(1)} %</strong></div>
                      <div><span className="legend-color progress" />En cours <strong>{progressPercentage.toFixed(1)} %</strong></div>
                      <div><span className="legend-color pending" />En attente <strong>{pendingPercentage.toFixed(1)} %</strong></div>
                    </div>
                  </div>

                  <div className="overview-note">
                    <Activity size={17} />
                    <span>Répartition calculée à partir des données de la blockchain.</span>
                  </div>
                </article>
              </section>

              <section className="bottom-grid">
                <article className="panel activity-panel">
                  <div className="panel-header">
                    <div>
                      <h3>Activité récente</h3>
                      <p>Dernières opérations enregistrées</p>
                    </div>
                  </div>
                  <div className="activity-list">
                    {activity.length === 0 && (
                      <p className="empty-state">Aucune activité enregistrée.</p>
                    )}
                    {activity.map((a, i) => {
                      const issue = issues.find((x) => x.issueId === a.issueId);
                      const color =
                        a.action === "CREATED"
                          ? "orange"
                          : a.action === "TEAM_ASSIGNED"
                            ? "blue"
                            : "green";
                      return (
                        <div className="activity-item" key={i}>
                          <div className={`activity-icon ${color}`}>
                            {a.action === "CREATED" ? (
                              <Plus size={17} />
                            ) : a.action === "TEAM_ASSIGNED" ? (
                              <Users size={17} />
                            ) : (
                              <CheckCircle2 size={17} />
                            )}
                          </div>
                          <div>
                            <strong>{ACTION_LABELS[a.action] ?? a.action}</strong>
                            <p>
                              {a.issueId}
                              {issue ? ` · ${issue.issueType}` : ""}
                            </p>
                          </div>
                          <time>{a.timestamp.toLocaleString("fr-FR")}</time>
                        </div>
                      );
                    })}
                  </div>
                </article>

                <article className="blockchain-panel">
                  <div className="blockchain-panel-icon">
                    <ShieldCheck size={23} />
                  </div>
                  <span className="blockchain-eyebrow">TRANSPARENCE & SÉCURITÉ</span>
                  <h3>Vos opérations sont traçables.</h3>
                  <p>
                    Chaque signalement et chaque changement de statut sont
                    enregistrés dans l'historique de la blockchain.
                  </p>
                  <div className="blockchain-tag">
                    <span className="status-dot" />
                    Réseau local opérationnel
                  </div>
                </article>
              </section>
            </>
          )}

          {activePage === "Signalements" && (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h3>Tous les signalements</h3>
                  <p>{issues.length} signalement(s) sur la blockchain</p>
                </div>
                <button className="text-button" onClick={refreshIssues} disabled={loadingIssues}>
                  {loadingIssues ? "Actualisation..." : "Actualiser"}
                </button>
              </div>
              <div className="table-wrapper">
                <table className="issues-table">
                  <thead>
                    <tr>
                      <th>IDENTIFIANT</th>
                      <th>CATÉGORIE</th>
                      <th>LOCALISATION</th>
                      <th>PRIORITÉ</th>
                      <th>STATUT</th>
                      <th>ÉQUIPE</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {issues.map((issue) => (
                      <tr key={issue.issueId}>
                        <td className="issue-id">{issue.issueId}</td>
                        <td>{issue.issueType}</td>
                        <td>{issue.location}</td>
                        <td>{issue.priority}</td>
                        <td>
                          <span className={`issue-status status-${issue.status.toLowerCase().replaceAll(" ", "-")}`}>
                            <span />
                            {issue.status}
                          </span>
                        </td>
                        <td>{issue.assignedTo || "-"}</td>
                        <td>
                          <button className="text-button" onClick={() => openIssue(issue)}>
                            Détails
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!loadingIssues && issues.length === 0 && (
                      <tr>
                        <td colSpan={7} className="empty-state">
                          Aucun signalement.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activePage === "Import Excel" && <ImportIssues onDone={refreshIssues} />}
          {activePage !== "Tableau de bord" && activePage !== "Signalements" && activePage !== "Import Excel" && (
            <section className="panel">
              <p className="empty-state">Cette page sera disponible prochainement.</p>
            </section>
          )}

          {showCreateForm && (
            <div className="modal-overlay">
              <section className="issue-modal">
                <div className="modal-header">
                  <div>
                    <h2>Nouveau signalement</h2>
                    <p>Enregistrer un problème urbain sur la blockchain</p>
                  </div>
                  <button
                    className="icon-button"
                    onClick={() => setShowCreateForm(false)}
                    aria-label="Fermer le formulaire"
                    type="button"
                  >
                    <X size={20} />
                  </button>
                </div>

                {createError && (
                  <div className="wallet-error">
                    <AlertTriangle size={17} />
                    <span>{createError}</span>
                  </div>
                )}

                <form onSubmit={handleCreateIssue} className="issue-form">
                  <label>
                    Catégorie
                    <select
                      value={newIssue.issueType}
                      onChange={(event) => setNewIssue({ ...newIssue, issueType: event.target.value })}
                    >
                      <option>Voirie</option>
                      <option>Éclairage public</option>
                      <option>Collecte des déchets</option>
                      <option>Réseau d'eau</option>
                      <option>Assainissement</option>
                      <option>Espaces verts</option>
                      <option>Autre</option>
                    </select>
                  </label>

                  <label>
                    Localisation
                    <input
                      type="text"
                      required
                      placeholder="Ex. : Avenue Mohammed V"
                      value={newIssue.location}
                      onChange={(event) => setNewIssue({ ...newIssue, location: event.target.value })}
                    />
                  </label>

                  <label>
                    Description
                    <textarea
                      required
                      rows={4}
                      placeholder="Décrivez le problème constaté..."
                      value={newIssue.description}
                      onChange={(event) => setNewIssue({ ...newIssue, description: event.target.value })}
                    />
                  </label>

                  <div className="form-row">
                    <label>
                      Date du signalement
                      <input
                        type="date"
                        required
                        value={newIssue.reportDate}
                        onChange={(event) => setNewIssue({ ...newIssue, reportDate: event.target.value })}
                      />
                    </label>

                    <label>
                      Priorité
                      <select
                        value={newIssue.priority}
                        onChange={(event) => setNewIssue({ ...newIssue, priority: event.target.value })}
                      >
                        <option>Faible</option>
                        <option>Moyenne</option>
                        <option>Élevée</option>
                        <option>Urgente</option>
                      </select>
                    </label>
                  </div>

                  <label>
                    Nom ou pseudonyme du déclarant
                    <input
                      type="text"
                      required
                      value={newIssue.reportedBy}
                      onChange={(event) => setNewIssue({ ...newIssue, reportedBy: event.target.value })}
                    />
                  </label>

                  <p className="form-notice">
                    La transaction sera signée avec MetaMask. Utilisez des données fictives pour cette démonstration.
                  </p>

                  <div className="modal-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setShowCreateForm(false)}
                      disabled={creatingIssue}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={creatingIssue}
                    >
                      {creatingIssue ? "Enregistrement..." : "Enregistrer sur la blockchain"}
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {selectedIssue && (
            <div className="modal-overlay">
              <section className="issue-modal">
                <div className="modal-header">
                  <div>
                    <h2>{selectedIssue.issueId}</h2>
                    <p>{selectedIssue.issueType} · {selectedIssue.location}</p>
                  </div>
                  <button
                    className="icon-button"
                    type="button"
                    onClick={() => setSelectedIssue(null)}
                    aria-label="Fermer"
                  >
                    <X size={20} />
                  </button>
                </div>

                <p>{selectedIssue.description}</p>
                <p>
                  <strong>Statut :</strong> {selectedIssue.status} ·{" "}
                  <strong>Priorité :</strong> {selectedIssue.priority} ·{" "}
                  <strong>Équipe :</strong> {selectedIssue.assignedTo || "-"}
                </p>
                <p>
                  <strong>Déclaré le :</strong> {selectedIssue.reportDate} par {selectedIssue.reportedBy}
                </p>

                {actionError && (
                  <div className="wallet-error">
                    <AlertTriangle size={17} />
                    <span>{actionError}</span>
                  </div>
                )}

                {selectedIssue.statusNumber < 4 && (
                  <div className="issue-form">
                    <h3>Actions de la municipalité</h3>
                    {selectedIssue.statusNumber === 0 && (
                      <label>
                        Équipe d'intervention
                        <input
                          type="text"
                          placeholder="Ex. : UrbanTeam01"
                          value={actionTeam}
                          onChange={(e) => setActionTeam(e.target.value)}
                        />
                      </label>
                    )}
                    <label>
                      Commentaire
                      <input
                        type="text"
                        value={actionComment}
                        onChange={(e) => setActionComment(e.target.value)}
                      />
                    </label>
                    {selectedIssue.statusNumber === 0 ? (
                      <button className="primary-button" onClick={handleAssign} disabled={actionLoading}>
                        {actionLoading ? "Transaction en cours..." : "Affecter l'équipe"}
                      </button>
                    ) : (
                      <button className="primary-button" onClick={handleNextStatus} disabled={actionLoading}>
                        {actionLoading
                          ? "Transaction en cours..."
                          : `Passer à « ${STATUSES[selectedIssue.statusNumber + 1]} »`}
                      </button>
                    )}
                  </div>
                )}

                <h3>Historique</h3>
                <ul>
                  {history.map((h, index) => (
                    <li key={index}>
                      <strong>{h.timestamp.toLocaleString("fr-FR")}</strong> · {h.action} · {h.status}
                      {h.assignedTeam && ` · Équipe : ${h.assignedTeam}`}
                      {h.comment && ` · « ${h.comment} »`}
                      <br />
                      <small>Acteur : {h.actor}</small>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}

          <footer className="page-footer">
            <span>UrbanChain © 2026 · Plateforme de gestion urbaine décentralisée</span>
            <span>Propulsé par Ethereum & Hardhat</span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;
