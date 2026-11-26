import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const categories = ["Ordinateur", "Écran", "Imprimante", "Périphérique", "Toner", "Souris", "Clavier", "Casque", "Accessoire PC", "Câble", "Adaptateur", "Station d'accueil", "Chargeur", "Mémoire / stockage", "Accessoire réseau", "Téléphonie", "Autre"];
const departments = ["Informatique", "Administration", "Finance", "Ressources humaines", "Commercial", "Opérations"];
const customOption = "__autre__";
const isPrinter = (item) => item.category.toLocaleLowerCase("fr").startsWith("imprimante");
const spreadsheetColumns = [
  { header: "Nom du matériel", key: "name", width: 30 },
  { header: "Catégorie", key: "category", width: 22 },
  { header: "Département", key: "department", width: 22 },
  { header: "Quantité", key: "quantity", width: 12 },
  { header: "Seuil minimum", key: "minimumQuantity", width: 16 },
  { header: "Numéro de série / code-barres", key: "serialNumber", width: 28 },
  { header: "Emplacement", key: "location", width: 24 },
  { header: "Fournisseur", key: "supplier", width: 24 },
  { header: "Prix d'achat unitaire", key: "purchasePrice", width: 22 },
  { header: "Numéro de facture", key: "invoiceNumber", width: 22 },
  { header: "Date préventive", key: "preventiveDate", width: 18 },
  { header: "Couleurs toner", key: "tonerColors", width: 20 },
];
const iconPaths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z",
  box: "M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.3 7l8.7 5 8.7-5 M12 22V12",
  history: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5 M12 7v5l4 2",
  users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 8v6 M23 11h-6",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.35-4.35",
  plus: "M12 5v14 M5 12h14",
  arrowDown: "M12 5v14 M19 12l-7 7-7-7",
  arrowUp: "M12 19V5 M5 12l7-7 7 7",
  alert: "M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3l-8.47-14.14a2 2 0 0 0-3.42 0z M12 9v4 M12 17h.01",
  trend: "M22 7l-8.5 8.5-5-5L2 17 M16 7h6v6",
  chevron: "m9 18 6-6-6-6",
  more: "M12 5h.01 M12 12h.01 M12 19h.01",
  close: "M18 6 6 18 M6 6l12 12",
  edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  monitor: "M2 3h20v14H2z M8 21h8 M12 17v4",
  keyboard: "M2 7h20v10H2z M6 11h.01 M10 11h.01 M14 11h.01 M18 11h.01 M8 14h8",
  barcode: "M3 5v14 M6 5v14 M10 5v14 M13 5v14 M17 5v14 M21 5v14",
  sun: "M12 3v2 M12 19v2 M5.64 5.64l1.42 1.42 M16.94 16.94l1.42 1.42 M3 12h2 M19 12h2 M5.64 18.36l1.42-1.42 M16.94 7.06l1.42-1.42 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  moon: "M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z",
  download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  upload: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12",
};

function Icon({ name, size = 18, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name] || iconPaths.box} />
    </svg>
  );
}

function formatShortDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function daysUntilDate(value) {
  const target = Date.parse(`${value}T00:00:00Z`);
  const today = Date.parse(`${localDateString()}T00:00:00Z`);
  return Math.round((target - today) / 86_400_000);
}

function preventiveStatus(value) {
  const days = daysUntilDate(value);
  if (days < 0) return { label: "En retard", className: "badge-warning" };
  if (days === 0) return { label: "À faire aujourd'hui", className: "badge-warning" };
  return { label: `Dans ${days} jour${days === 1 ? "" : "s"}`, className: "badge-warning" };
}

function ThemeToggle({ theme, onToggle, className = "" }) {
  const label = theme === "dark" ? "Passer en mode clair" : "Passer en mode sombre";
  return <button className={`icon-button theme-toggle ${className}`} type="button" title={label} aria-label={label} onClick={onToggle}>
    <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
  </button>;
}

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Une erreur est survenue.");
  return data;
}

function formatDate(value) {
  if (!value) return "À l'instant";
  const date = value.includes("T") ? new Date(value) : new Date(`${value.replace(" ", "T")}Z`);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function formatPrice(value) {
  return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value || 0);
}

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function App() {
  const [session, setSession] = useState(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [page, setPage] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [stockFilter, setStockFilter] = useState("");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const importInputRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem("inventory-theme") === "dark" ? "dark" : "light");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("inventory-theme", theme);
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const notify = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  }, []);

  const loadWorkspace = useCallback(async () => {
    setError("");
    try {
      const [summary, stock, supplierNames] = await Promise.all([
        api("/dashboard"),
        api("/items"),
        api("/suppliers"),
      ]);
      setDashboard(summary);
      setItems(stock);
      setSuppliers(supplierNames);
      if (session?.role === "admin") {
        setTechnicians(await api("/technicians"));
      }
      if (page === "activity") setMovements(await api("/movements"));
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [page, session?.role]);

  useEffect(() => {
    api("/session")
      .then(({ user, needsSetup: setupRequired }) => {
        setSession(user);
        setNeedsSetup(setupRequired);
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (session) loadWorkspace();
  }, [session, loadWorkspace]);

  useEffect(() => {
    if (!session) return undefined;
    const timer = window.setInterval(() => loadWorkspace(), 60_000);
    return () => window.clearInterval(timer);
  }, [session, loadWorkspace]);

  const visibleItems = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("fr");
    return items.filter((item) => {
      if (isPrinter(item)) return false;
      const matchesTerm = !term || [item.name, item.category, item.department, item.serialNumber]
        .some((value) => value.toLocaleLowerCase("fr").includes(term));
      return matchesTerm
        && (!categoryFilter || item.category === categoryFilter)
        && (!departmentFilter || item.department === departmentFilter)
        && (!stockFilter || item.quantity <= item.minimumQuantity);
    });
  }, [items, query, categoryFilter, departmentFilter, stockFilter]);
  const printers = useMemo(() => items.filter(isPrinter), [items]);
  const visiblePrinters = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("fr");
    return printers.filter((item) => !term || [item.name, item.model, item.serialNumber, item.location]
      .some((value) => value.toLocaleLowerCase("fr").includes(term)));
  }, [printers, query]);

  async function submitAuth(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      matricule: form.get("matricule"),
      password: form.get("password"),
    };
    if (needsSetup) {
      payload.displayName = form.get("displayName");
      payload.jobTitle = form.get("jobTitle");
    }
    try {
      const result = await api(needsSetup ? "/setup" : "/login", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setSession(result.user);
      setNeedsSetup(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    try {
      await api("/logout", { method: "POST", body: "{}" });
      setSession(null);
      setPage("overview");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function saveItem(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    payload.category = modal?.type === "printer"
      ? "Imprimante"
      : payload.categoryChoice === customOption ? payload.customCategory : payload.categoryChoice;
    payload.tonerColors = form.get("tonerColors") ? [form.get("tonerColors")] : [];
    if (payload.category.toLocaleLowerCase("fr") === "toner" && payload.tonerColors.length !== 1) {
      setError("Sélectionnez une seule couleur pour le toner.");
      setSaving(false);
      return;
    }
    payload.department ||= modal.item?.department || "Informatique";
    payload.quantity = Number(payload.quantity || modal.item?.quantity || 1);
    payload.minimumQuantity = Number(payload.minimumQuantity || modal.item?.minimumQuantity || 0);
    if (!payload.preventiveDate) delete payload.preventiveDate;
    payload.supplier = payload.supplierChoice === customOption ? payload.supplier : payload.supplierChoice;
    payload.purchasePrice = Number(payload.purchasePrice || 0);
    try {
      await api(modal?.item ? `/items/${modal.item.id}` : "/items", {
        method: modal?.item ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      setModal(null);
      await loadWorkspace();
      notify(modal?.type === "printer"
        ? modal.item ? "Imprimante mise à jour." : "Imprimante ajoutée."
        : modal.item ? "Matériel mis à jour." : "Matériel ajouté à l'inventaire.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function exportInventoryExcel() {
    setExcelBusy(true);
    setError("");
    try {
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Inventaire");
      worksheet.columns = spreadsheetColumns;
      worksheet.addRows(items.filter((item) => !isPrinter(item)).map((item) => ({
        name: item.name,
        category: item.category,
        department: item.department,
        quantity: item.quantity,
        minimumQuantity: item.minimumQuantity,
        serialNumber: item.serialNumber,
        location: item.location,
        supplier: item.supplier,
        purchasePrice: item.purchasePrice,
        invoiceNumber: item.invoiceNumber,
        preventiveDate: item.preventiveDate,
        tonerColors: item.tonerColors.join(", "),
      })));
      worksheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
      worksheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF4666D9" } };
      worksheet.autoFilter = { from: "A1", to: "L1" };
      worksheet.views = [{ state: "frozen", ySplit: 1 }];
      const content = await workbook.xlsx.writeBuffer();
      const blob = new Blob([content], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `inventaire-materiel-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify("Le fichier Excel a été exporté.");
    } catch (exportError) {
      setError(`Export Excel impossible : ${exportError.message}`);
    } finally {
      setExcelBusy(false);
    }
  }

  async function importInventoryExcel(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setExcelBusy(true);
    setError("");
    try {
      if (!file.name.toLocaleLowerCase("fr").endsWith(".xlsx")) {
        throw new Error("Sélectionnez un fichier Excel au format .xlsx.");
      }
      if (file.size > 5_000_000) {
        throw new Error("Le fichier dépasse la taille maximale de 5 Mo.");
      }
      const { default: ExcelJS } = await import("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.worksheets[0];
      if (!worksheet || worksheet.rowCount < 2) {
        throw new Error("Le classeur doit contenir une feuille avec les en-têtes puis au moins une ligne de matériel.");
      }
      if (worksheet.rowCount > 501) {
        throw new Error("L'import est limité à 500 lignes de matériel par fichier.");
      }
      const normalizeHeader = (value) => String(value || "").normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase("fr");
      const headerRow = worksheet.getRow(1);
      const columnsByHeader = new Map();
      headerRow.eachCell((cell, columnNumber) => {
        const key = normalizeHeader(cell.text);
        if (key) columnsByHeader.set(key, columnNumber);
      });
      const requiredColumns = spreadsheetColumns.filter(({ key }) => !["serialNumber", "location", "preventiveDate", "supplier", "purchasePrice", "invoiceNumber", "tonerColors"].includes(key));
      const missingColumns = requiredColumns
        .filter(({ header }) => !columnsByHeader.has(normalizeHeader(header)))
        .map(({ header }) => header);
      if (missingColumns.length) {
        throw new Error(`Colonnes obligatoires manquantes : ${missingColumns.join(", ")}. Utilisez le modèle fourni par l’export Excel.`);
      }
      const rowValue = (row, key) => {
        const column = spreadsheetColumns.find((entry) => entry.key === key);
        const columnNumber = columnsByHeader.get(normalizeHeader(column.header));
        if (!columnNumber) return "";
        const cell = row.getCell(columnNumber);
        if (key === "preventiveDate" && cell.value instanceof Date) return localDateString(cell.value);
        if (cell.value !== null && typeof cell.value === "object") {
          throw new Error(`Ligne ${row.number} : les cellules avec formules ne sont pas acceptées.`);
        }
        return cell.text.trim();
      };
      const numericValue = (row, key) => {
        const text = rowValue(row, key).replace(/\s/g, "").replace(",", ".");
        return text ? Number(text) : Number.NaN;
      };
      const importedItems = [];
      for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
        const row = worksheet.getRow(rowNumber);
        if (!row.hasValues) continue;
        const values = Object.fromEntries(spreadsheetColumns.map(({ key }) => [key, rowValue(row, key)]));
        if (Object.values(values).every((value) => !value)) continue;
        importedItems.push({
          ...values,
          quantity: numericValue(row, "quantity"),
          minimumQuantity: numericValue(row, "minimumQuantity"),
          purchasePrice: rowValue(row, "purchasePrice") ? numericValue(row, "purchasePrice") : 0,
          tonerColors: rowValue(row, "tonerColors")
            ? rowValue(row, "tonerColors").split(/[,\s/]+/).filter(Boolean)
            : [],
        });
      }
      if (importedItems.length === 0) {
        throw new Error("Aucune ligne de matériel à importer n’a été trouvée.");
      }
      if (!window.confirm(`Importer ${importedItems.length} matériel(s) depuis « ${file.name} » ?\n\nL'import ajoute des fiches et ne modifie pas les matériels déjà enregistrés. Les lignes doivent toutes être valides.`)) {
        return;
      }
      const result = await api("/items/import", {
        method: "POST",
        body: JSON.stringify({ items: importedItems }),
      });
      await loadWorkspace();
      notify(`${result.imported} matériel${result.imported === 1 ? "" : "s"} importé${result.imported === 1 ? "" : "s"}.`);
    } catch (importError) {
      setError(`Import Excel impossible : ${importError.message}`);
    } finally {
      input.value = "";
      setExcelBusy(false);
    }
  }

  async function saveMovement(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const itemId = modal.item?.id || form.get("item");
      const purchase = modal.movementType === "in" ? {
        supplier: form.get("supplierChoice") === customOption ? form.get("supplier") : form.get("supplierChoice"),
        purchasePrice: Number(form.get("purchasePrice")),
        invoiceNumber: form.get("invoiceNumber"),
      } : {};
      await api(`/items/${itemId}/movements`, {
        method: "POST",
        body: JSON.stringify({
          type: modal.movementType,
          quantity: Number(form.get("quantity")),
          note: form.get("note"),
          ...purchase,
        }),
      });
      const direction = modal.movementType === "in" ? "Entrée" : "Sortie";
      setModal(null);
      await loadWorkspace();
      notify(`${direction} de stock enregistrée.`);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveTechnician(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api("/technicians", { method: "POST", body: JSON.stringify(payload) });
      setModal(null);
      await loadWorkspace();
      notify("Le compte technicien a été créé.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveTechnicianPassword(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api(`/technicians/${modal.technician.id}/password`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setModal(null);
      notify("Le mot de passe du technicien a été modifié.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveOwnPassword(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api("/account/password", { method: "POST", body: JSON.stringify(payload) });
      setModal(null);
      notify("Votre mot de passe administrateur a été modifié.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleTechnician(technician) {
    try {
      await api(`/technicians/${technician.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !technician.active }),
      });
      await loadWorkspace();
      notify(technician.active ? "Compte désactivé." : "Compte réactivé.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteTechnician(technician) {
    const confirmed = window.confirm(
      `Supprimer le compte de ${technician.displayName} (${technician.matricule}) ?\n\nLe compte sera désactivé définitivement. Les mouvements resteront dans l’historique sous le nom « Compte supprimé ».`,
    );
    if (!confirmed) return;
    try {
      await api(`/technicians/${technician.id}`, { method: "DELETE" });
      await loadWorkspace();
      notify("Le compte technicien a été supprimé.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteItem(item) {
    if (!window.confirm(`Supprimer « ${item.name} » et son historique ?`)) return;
    try {
      await api(`/items/${item.id}`, { method: "DELETE" });
      await loadWorkspace();
      notify("Matériel supprimé.");
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <div className="loading-screen"><div className="loading-mark"><Icon name="box" size={25} /></div><p>Préparation de votre espace…</p></div>;
  if (!session) {
    return (
      <main className="auth-page">
        <ThemeToggle
          theme={theme}
          onToggle={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="auth-theme-toggle"
        />
        <section className="auth-card">
          <div className="brand-mark"><Icon name="box" size={23} /></div>
          <p className="eyebrow">ESPACE IT · INVENTAIRE</p>
          <h1>{needsSetup ? "Bienvenue dans votre inventaire." : "Ravi de vous revoir."}</h1>
          <p className="auth-copy">{needsSetup
            ? "Créez le compte administrateur pour configurer votre espace et ajouter vos techniciens."
            : "Connectez-vous pour suivre le matériel et les stocks de vos départements."}</p>
          <form onSubmit={submitAuth} className="auth-form">
            {needsSetup && <>
              <label>Nom complet<input name="displayName" autoComplete="name" required maxLength="80" placeholder="Ex. Sophie Martin" /></label>
              <label>Titre de poste<input name="jobTitle" required maxLength="80" placeholder="Ex. Administrateur système" /></label>
            </>}
            <label>Matricule<input name="matricule" autoComplete="username" required maxLength="40" placeholder="Votre matricule" /></label>
            <label>Mot de passe<input name="password" type="password" autoComplete={needsSetup ? "new-password" : "current-password"} required minLength={needsSetup ? 12 : 1} placeholder={needsSetup ? "12 caractères minimum" : "Votre mot de passe"} /></label>
            {error && <div className="form-error">{error}</div>}
            <button className="button button-primary auth-submit" disabled={saving}>{saving ? "Connexion…" : needsSetup ? "Créer l'espace administrateur" : "Se connecter"}<Icon name="chevron" size={17} /></button>
          </form>
          <div className="auth-foot"><span className="status-dot" /> Un espace de travail sécurisé pour votre équipe</div>
        </section>
        <div className="auth-aside"><div className="aside-glow" /><div className="aside-content">
          <span className="aside-label">UN INVENTAIRE SOUS CONTRÔLE</span>
          <h2>Tout votre matériel.<br /><span>Une vue claire.</span></h2>
          <p>Suivez les équipements, les stocks et les mouvements de chaque département depuis un seul endroit.</p>
          <div className="aside-stat"><div className="stat-icon"><Icon name="monitor" /></div><div><strong>De l'achat au terrain</strong><small>Un suivi simple, pour toute l'équipe.</small></div></div>
        </div><span className="aside-version">INVENTAIRE IT <span>·</span> VOTRE ESPACE DE TRAVAIL</span></div>
      </main>
    );
  }

  const nav = [
    { id: "overview", label: "Vue d'ensemble", icon: "grid" },
    { id: "inventory", label: "Inventaire", icon: "box", count: items.filter((item) => !isPrinter(item)).length },
    { id: "printers", label: "Imprimantes", icon: "monitor", count: printers.length },
    { id: "activity", label: "Mouvements", icon: "history" },
    ...(session.role === "admin" ? [{ id: "team", label: "Équipe", icon: "users", count: technicians.length }] : []),
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Icon name="box" size={21} /></div><div><strong>inventaire<span>.</span></strong><small>GESTION IT</small></div></div>
        <div className="workspace-label">ESPACE DE TRAVAIL</div>
        <div className="workspace-switch"><span className="workspace-avatar">IT</span><span className="workspace-name"><strong>Équipe informatique</strong><small>Inventaire principal</small></span><Icon name="chevron" size={15} /></div>
        <div className="nav-label">MENU</div>
        <nav className="main-nav" aria-label="Navigation principale">
          {nav.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? "active" : ""}`} onClick={() => { setPage(item.id); setError(""); }}>
            <Icon name={item.icon} size={18} /><span>{item.label}</span>{item.count !== undefined && <span className="nav-count">{item.count}</span>}
          </button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-card"><div className="support-icon"><Icon name="keyboard" size={17} /></div><strong>Un besoin particulier ?</strong><span>Votre espace de gestion IT, à portée de main.</span></div>
          <div className="profile"><div className="avatar">{initials(session.displayName)}</div><div className="profile-copy"><strong>{session.displayName}</strong><span>{session.role === "admin" ? "Administrateur" : "Technicien"}</span></div>{session.role === "admin" && <button className="icon-button" title="Changer mon mot de passe" aria-label="Changer mon mot de passe" onClick={() => setModal({ type: "account-password" })}><Icon name="edit" size={16} /></button>}<button className="icon-button logout-button" title="Se déconnecter" onClick={logout}><Icon name="logout" size={17} /></button></div>
        </div>
      </aside>
      <main className="main-content">
        <header className="topbar"><div className="breadcrumb">Espace IT <Icon name="chevron" size={14} /> <strong>{nav.find((item) => item.id === page)?.label}</strong></div><div className="topbar-right"><span className="today-label">{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(now)} · <time>{new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now)}</time></span><ThemeToggle theme={theme} onToggle={() => setTheme(theme === "dark" ? "light" : "dark")} /><div className="avatar avatar-small">{initials(session.displayName)}</div></div></header>
        <div className="page-content">
          {error && <div className="inline-error"><Icon name="alert" size={17} />{error}<button onClick={() => setError("")} aria-label="Fermer"><Icon name="close" size={15} /></button></div>}
          {page === "overview" && <Overview dashboard={dashboard} items={items} setPage={setPage} setModal={setModal} />}
          {page === "inventory" && <Inventory items={visibleItems} allItems={items.filter((item) => !isPrinter(item))} query={query} setQuery={setQuery} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} departmentFilter={departmentFilter} setDepartmentFilter={setDepartmentFilter} stockFilter={stockFilter} setStockFilter={setStockFilter} setModal={setModal} onDelete={deleteItem} isAdmin={session.role === "admin"} onExport={exportInventoryExcel} onImport={importInventoryExcel} importInputRef={importInputRef} excelBusy={excelBusy} />}
          {page === "printers" && <Printers items={visiblePrinters} allItems={printers} query={query} setQuery={setQuery} setModal={setModal} onDelete={deleteItem} isAdmin={session.role === "admin"} />}
          {page === "activity" && <Activity movements={movements} />}
          {page === "team" && session.role === "admin" && <Team technicians={technicians} setModal={setModal} onToggle={toggleTechnician} onDelete={deleteTechnician} />}
        </div>
      </main>
      {modal && <Modal key={`${modal.type}-${modal.item?.id || modal.technician?.id || ""}`} modal={modal} items={items} suppliers={suppliers} onClose={() => setModal(null)} onSaveItem={saveItem} onSaveMovement={saveMovement} onSaveTechnician={saveTechnician} onSaveTechnicianPassword={saveTechnicianPassword} onSaveOwnPassword={saveOwnPassword} saving={saving} />}
      {toast && <div className="toast"><span className="toast-check">✓</span>{toast}</div>}
    </div>
  );
}

function Overview({ dashboard, items, setPage, setModal }) {
  if (!dashboard) return <div className="empty-state"><p>Chargement de l'inventaire…</p></div>;
  const lowItems = items.filter((item) => !isPrinter(item) && item.quantity <= item.minimumQuantity).slice(0, 4);
  return <>
    <div className="page-heading"><div><p className="eyebrow">VOTRE PARC INFORMATIQUE</p><h1>Vue d'ensemble</h1><p className="page-subtitle">Voici ce qui se passe dans votre inventaire aujourd'hui.</p></div><button className="button button-primary" onClick={() => setModal({ type: "item" })}><Icon name="plus" size={17} /> Ajouter du matériel</button></div>
    <section className="stats-grid">
      <StatCard label="Références matériel" value={dashboard.itemTypes} note="Types d'équipements suivis" icon="box" color="blue" />
      <StatCard label="Unités en stock" value={dashboard.totalUnits} note="Toutes références confondues" icon="monitor" color="violet" />
      <StatCard label="Stocks à surveiller" value={dashboard.lowStock} note={dashboard.lowStock ? "Sous le seuil minimum" : "Aucune alerte en cours"} icon="alert" color="amber" warning={dashboard.lowStock > 0} />
      <StatCard label="Techniciens" value={dashboard.technicianCount} note="Comptes actifs dans l'équipe" icon="users" color="green" />
    </section>
    <section className="panel maintenance-panel">
      <div className="panel-heading"><div><h2>Maintenance préventive des imprimantes</h2><p>{dashboard.preventiveItems.length ? `${dashboard.preventiveItems.length} imprimante${dashboard.preventiveItems.length === 1 ? "" : "s"} à entretenir` : "Aucune maintenance prévue dans les 7 prochains jours"}</p></div><span className={`badge ${dashboard.preventiveItems.length ? "badge-warning" : "badge-success"}`}><i />{dashboard.preventiveItems.length ? "Rappel" : "À jour"}</span></div>
      {dashboard.preventiveItems.length ? <div className="maintenance-list">{dashboard.preventiveItems.slice(0, 6).map((item) => { const status = preventiveStatus(item.preventiveDate); return <div className="maintenance-row" key={item.id}><div><strong>{item.name}</strong><span>{item.model ? `${item.model} · ` : ""}{item.department}{item.serialNumber ? ` · ${item.serialNumber}` : ""}</span></div><span className={`badge ${status.className}`}><i />{status.label} · {formatShortDate(item.preventiveDate)}</span><button className="button button-secondary button-small" onClick={() => setModal({ type: "printer", item: items.find((entry) => entry.id === item.id) })}>Modifier la date</button></div>; })}</div> : <div className="empty-inline"><span className="success-icon">✓</span><strong>Tout est à jour</strong><span>Le rappel apparaît une semaine avant la date prévue.</span></div>}
      {dashboard.preventiveItems.length > 6 && <div className="maintenance-footer"><button className="text-button" onClick={() => setPage("printers")}>Voir les {dashboard.preventiveItems.length} imprimantes à entretenir <Icon name="chevron" size={15} /></button></div>}
    </section>
    <section className="overview-grid">
      <div className="panel inventory-preview"><div className="panel-heading"><div><h2>Stocks à surveiller</h2><p>Matériel au seuil minimum ou en dessous</p></div><button className="text-button" onClick={() => { setPage("inventory"); }}>Voir l'inventaire <Icon name="chevron" size={15} /></button></div>
        {lowItems.length ? <div className="table-wrap"><table><thead><tr><th>MATÉRIEL</th><th>DÉPARTEMENT</th><th>EN STOCK</th><th>DISPONIBILITÉ</th></tr></thead><tbody>
          {lowItems.map((item) => <tr key={item.id}><td><div className="item-cell"><span className="item-icon"><Icon name={item.category === "Ordinateur" ? "monitor" : "box"} size={17} /></span><span><strong>{item.name}</strong><small>{item.category}</small></span></div></td><td>{item.department}</td><td><strong className="quantity-low">{item.quantity}</strong><small className="sub-cell"> / min. {item.minimumQuantity}</small></td><td><span className="badge badge-warning">À commander</span></td></tr>)}
        </tbody></table></div> : <div className="empty-inline"><span className="success-icon">✓</span><strong>Tout est en ordre</strong><span>Aucun stock faible pour le moment.</span></div>}
      </div>
      <div className="panel category-panel"><div className="panel-heading"><div><h2>Par catégorie</h2><p>Répartition du matériel</p></div><span className="panel-heading-icon"><Icon name="grid" size={17} /></span></div>
        <div className="category-list">{dashboard.categories.length ? dashboard.categories.map((category, index) => {
          const total = dashboard.categories.reduce((sum, entry) => sum + entry.count, 0) || 1;
          const colors = ["#4c72e8", "#8773e6", "#35a689", "#e7a74f", "#e27876"];
          return <div className="category-row" key={category.name}><div className="category-name"><i style={{ backgroundColor: colors[index % colors.length] }} />{category.name}<strong>{category.count}</strong></div><div className="progress-track"><span style={{ width: `${Math.max(4, category.count / total * 100)}%`, backgroundColor: colors[index % colors.length] }} /></div></div>;
        }) : <div className="empty-category">Ajoutez du matériel pour voir la répartition.</div>}</div>
        {dashboard.departments.length > 0 && <div className="department-summary"><div className="summary-title">Départements équipés <span>{dashboard.departments.length}</span></div><div className="department-pills">{dashboard.departments.slice(0, 3).map((department) => <span key={department.name}>{department.name}</span>)}</div></div>}
      </div>
    </section>
    <div className="overview-footer"><div><span className="footer-icon"><Icon name="trend" size={17} /></span><span><strong>Gardez votre stock à jour</strong><small>Enregistrez chaque entrée ou sortie pour un suivi fiable.</small></span></div><button className="button button-secondary" onClick={() => setModal({ type: "movement", movementType: "in" })}>Enregistrer un mouvement<Icon name="chevron" size={15} /></button></div>
  </>;
}

function BarcodeScanner({ onScan, onClose }) {
  const videoRef = React.useRef(null);
  const [status, setStatus] = useState("Initialisation de la caméra…");

  useEffect(() => {
    let active = true;
    let stream;
    let interval;

    async function startScanner() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus("La caméra n’est pas disponible. Saisissez le code-barres dans le champ numéro de série.");
        return;
      }
      if (!("BarcodeDetector" in window)) {
        setStatus("La lecture automatique n’est pas prise en charge par ce navigateur. Saisissez le code dans le champ numéro de série.");
        return;
      }
      try {
        const supportedFormats = await window.BarcodeDetector.getSupportedFormats();
        const formats = ["code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e", "itf", "codabar"]
          .filter((format) => supportedFormats.includes(format));
        if (!formats.length) {
          setStatus("Aucun format de code-barres compatible. Saisissez le code dans le champ numéro de série.");
          return;
        }
        const detector = new window.BarcodeDetector({ formats });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setStatus("Placez le code-barres dans le cadre.");
        let detecting = false;
        interval = window.setInterval(async () => {
          if (!active || detecting || !videoRef.current || videoRef.current.readyState < 2) return;
          detecting = true;
          try {
            const results = await detector.detect(videoRef.current);
            if (results.length && results[0].rawValue) {
              onScan(results[0].rawValue);
              onClose();
            }
          } catch (scanError) {
            setStatus(`Lecture impossible : ${scanError.message || "réessayez ou saisissez le code manuellement."}`);
          } finally {
            detecting = false;
          }
        }, 300);
      } catch (cameraError) {
        setStatus(`Accès caméra impossible : ${cameraError.message || "vérifiez les autorisations du navigateur."}`);
      }
    }

    startScanner();
    return () => {
      active = false;
      window.clearInterval(interval);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onClose, onScan]);

  return <div className="scanner-panel">
    <video ref={videoRef} muted playsInline aria-label="Aperçu de la caméra pour scanner un code-barres" />
    <p>{status}</p>
    <button className="button button-secondary button-small" type="button" onClick={onClose}>Fermer le scanner</button>
  </div>;
}

function StatCard({ label, value, note, icon, color, warning }) {
  return <article className="stat-card"><div className={`stat-icon stat-${color}`}><Icon name={icon} size={19} /></div><span className="stat-label">{label}</span><div className="stat-value">{value.toLocaleString("fr-FR")}{warning && <span className="alert-dot" />}</div><span className="stat-note">{note}</span></article>;
}

function Printers({ items, allItems, query, setQuery, setModal, onDelete, isAdmin }) {
  return <>
    <div className="page-heading">
      <div><p className="eyebrow">SUIVI DES ÉQUIPEMENTS</p><h1>Imprimantes</h1><p className="page-subtitle">Le rappel de maintenance apparaît une semaine avant la date prévue.</p></div>
      <button className="button button-primary" onClick={() => setModal({ type: "printer" })}><Icon name="plus" size={17} /> Ajouter une imprimante</button>
    </div>
    <div className="inventory-toolbar"><div className="search-field"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher une imprimante…" /></div></div>
    <div className="inventory-table-panel">
      <div className="table-title"><div><h2>Parc des imprimantes</h2><span>{items.length} résultat{items.length === 1 ? "" : "s"} sur {allItems.length} imprimante{allItems.length === 1 ? "" : "s"}</span></div></div>
      <div className="table-wrap">
        <table className="full-table"><thead><tr><th>IMPRIMANTE</th><th>MODÈLE</th><th>PROCHAINE MAINTENANCE</th><th>N° DE SÉRIE / CODE-BARRES</th><th>EMPLACEMENT</th><th></th></tr></thead>
          <tbody>{items.map((item) => <tr key={item.id}>
            <td><div className="item-cell"><span className="item-icon"><Icon name="monitor" size={17} /></span><strong>{item.name}</strong></div></td>
            <td>{item.model || "—"}</td>
            <td>{item.preventiveDate ? <span className={`badge ${daysUntilDate(item.preventiveDate) <= 7 ? "badge-warning" : "badge-success"}`}><i />{daysUntilDate(item.preventiveDate) <= 7 ? `${preventiveStatus(item.preventiveDate).label} · ` : ""}{formatShortDate(item.preventiveDate)}</span> : <span className="badge badge-muted">À définir</span>}</td>
            <td>{item.serialNumber || "—"}</td><td>{item.location || "—"}</td>
            <td><div className="row-actions"><button title="Modifier" onClick={() => setModal({ type: "printer", item })}><Icon name="edit" size={15} /></button>{isAdmin && <button title="Supprimer" onClick={() => onDelete(item)}><Icon name="close" size={15} /></button>}</div></td>
          </tr>)}</tbody>
        </table>
        {items.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="monitor" size={22} /></span><strong>{allItems.length ? "Aucun résultat" : "Aucune imprimante enregistrée"}</strong><p>{allItems.length ? "Aucune imprimante ne correspond à votre recherche." : "Ajoutez une imprimante pour commencer son suivi préventif."}</p>{!allItems.length && <button className="button button-primary" onClick={() => setModal({ type: "printer" })}><Icon name="plus" size={16} /> Ajouter une imprimante</button>}</div>}
      </div>
    </div>
  </>;
}

function Inventory({ items, allItems, query, setQuery, categoryFilter, setCategoryFilter, departmentFilter, setDepartmentFilter, stockFilter, setStockFilter, setModal, onDelete, isAdmin, onExport, onImport, importInputRef, excelBusy }) {
  const availableCategories = [...new Set([
    ...categories.filter((category) => !category.toLocaleLowerCase("fr").startsWith("imprimante")),
    ...allItems.filter((item) => item.category.toLocaleLowerCase("fr") !== "cartouche d'encre").map((item) => item.category),
  ])]
    .sort((left, right) => left.localeCompare(right, "fr"));
  const availableDepartments = [...new Set([...departments, ...allItems.map((item) => item.department)])]
    .sort((left, right) => left.localeCompare(right, "fr"));

  return <>
    <div className="page-heading">
      <div><p className="eyebrow">GESTION DU PARC</p><h1>Inventaire</h1><p className="page-subtitle">Retrouvez et gérez les équipements de tous vos départements.</p></div>
      <div className="inventory-heading-actions">
        <input ref={importInputRef} className="visually-hidden" type="file" accept=".xlsx" onChange={onImport} />
        <button className="button button-secondary" onClick={onExport} disabled={excelBusy}><Icon name="download" size={16} />Exporter Excel</button>
        <button className="button button-secondary" onClick={() => importInputRef.current?.click()} disabled={excelBusy}><Icon name="upload" size={16} />{excelBusy ? "Traitement…" : "Importer Excel"}</button>
        <button className="button button-primary" onClick={() => setModal({ type: "item" })}><Icon name="plus" size={17} /> Ajouter du matériel</button>
      </div>
    </div>
    <div className="inventory-toolbar">
      <div className="search-field"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un matériel, un numéro de série…" /></div>
      <select aria-label="Filtrer par catégorie" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">Toutes les catégories</option>{availableCategories.map((category) => <option key={category}>{category}</option>)}</select>
      <select aria-label="Filtrer par département" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="">Tous les départements</option>{availableDepartments.map((department) => <option key={department}>{department}</option>)}</select>
      <button className={`filter-button ${stockFilter ? "filter-active" : ""}`} onClick={() => setStockFilter(stockFilter ? "" : "low")}><Icon name="alert" size={16} />Stocks faibles</button>
    </div>
    <div className="inventory-table-panel">
      <div className="table-title"><div><h2>Matériel enregistré</h2><span>{items.length} résultat{items.length === 1 ? "" : "s"} sur {allItems.length} référence{allItems.length === 1 ? "" : "s"}</span></div></div>
      <div className="table-wrap">
        <table className="full-table"><thead><tr><th>MATÉRIEL</th><th>CATÉGORIE</th><th>DÉPARTEMENT</th><th>EN STOCK</th><th>FOURNISSEUR / FACTURE</th><th>PRIX D'ACHAT</th><th>PRÉVENTIVE</th><th>EMPLACEMENT</th><th></th></tr></thead>
          <tbody>{items.map((item) => <tr key={item.id}>
            <td><div className="item-cell"><span className="item-icon"><Icon name={item.category === "Ordinateur" || item.category === "Écran" ? "monitor" : item.category === "Périphérique" ? "keyboard" : "box"} size={17} /></span><span><strong>{item.name}</strong><small>{item.serialNumber || "N° de série non renseigné"}</small></span></div></td>
            <td><span className="category-tag">{item.category}</span>{item.tonerColors?.length > 0 && <small className="toner-colors">{item.tonerColors.join(" · ")}</small>}</td><td>{item.department}</td>
            <td><span className={item.quantity <= item.minimumQuantity ? "quantity-low" : "quantity-ok"}>{item.quantity}</span><span className="sub-cell"> / min. {item.minimumQuantity}</span></td>
            <td><span className="purchase-summary">{item.supplier || "Non renseigné"}<small>{item.invoiceNumber || "Facture non renseignée"}</small></span></td>
            <td>{item.purchasePrice ? formatPrice(item.purchasePrice) : "—"}</td>
            <td>{item.category.toLocaleLowerCase("fr").startsWith("imprimante") ? <span className={`badge ${item.preventiveDate && item.preventiveDate <= localDateString() ? "badge-warning" : "badge-muted"}`}><i />{item.preventiveDate ? formatShortDate(item.preventiveDate) : "Date à définir"}</span> : "—"}</td>
            <td>{item.location || "—"}</td>
            <td><div className="row-actions">
              <button title="Entrée de stock" onClick={() => setModal({ type: "movement", movementType: "in", item })}><Icon name="arrowDown" size={16} /></button>
              <button title="Sortie de stock" onClick={() => setModal({ type: "movement", movementType: "out", item })}><Icon name="arrowUp" size={16} /></button>
              <button title="Modifier" onClick={() => setModal({ type: "item", item })}><Icon name="edit" size={15} /></button>
              {isAdmin && <button title="Supprimer" onClick={() => onDelete(item)}><Icon name="close" size={15} /></button>}
            </div></td>
          </tr>)}</tbody>
        </table>
        {items.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="search" size={22} /></span><strong>{allItems.length ? "Aucun résultat" : "Votre inventaire est encore vide"}</strong><p>{allItems.length ? "Essayez de modifier votre recherche ou vos filtres." : "Ajoutez votre premier équipement pour commencer le suivi."}</p>{!allItems.length && <button className="button button-primary" onClick={() => setModal({ type: "item" })}><Icon name="plus" size={16} /> Ajouter du matériel</button>}</div>}
      </div>
    </div>
  </>;
}

function Activity({ movements }) {
  return <>
    <div className="page-heading"><div><p className="eyebrow">JOURNAL DE L'ÉQUIPE</p><h1>Mouvements</h1><p className="page-subtitle">Gardez une trace des entrées et sorties de votre matériel.</p></div></div>
    <div className="inventory-table-panel">
      <div className="table-title"><div><h2>Historique des mouvements</h2><span>Les 100 mouvements les plus récents</span></div></div>
      <div className="table-wrap">
        <table className="full-table"><thead><tr><th>TYPE</th><th>MATÉRIEL</th><th>QUANTITÉ</th><th>FOURNISSEUR</th><th>PRIX UNITAIRE</th><th>FACTURE</th><th>EFFECTUÉ PAR</th><th>NOTE</th><th>DATE</th></tr></thead>
          <tbody>{movements.map((movement) => {
            const isDecrease = movement.type === "out" || (movement.type === "adjust" && movement.quantity < 0);
            return <tr key={movement.id}>
              <td><span className={`movement-type movement-${movement.type}`}>{movement.type === "in" ? <Icon name="arrowDown" size={14} /> : movement.type === "out" ? <Icon name="arrowUp" size={14} /> : <Icon name="edit" size={14} />}{movement.type === "in" ? "Entrée" : movement.type === "out" ? "Sortie" : "Ajustement"}</span></td>
              <td><strong>{movement.itemName}</strong></td>
              <td className={isDecrease ? "quantity-low" : "quantity-ok"}>{isDecrease ? "−" : "+"}{Math.abs(movement.quantity)}</td>
              <td>{movement.supplier || "—"}</td><td>{movement.type === "in" && movement.purchasePrice ? formatPrice(movement.purchasePrice) : "—"}</td>
              <td>{movement.invoiceNumber || "—"}</td><td>{movement.userName}</td><td>{movement.note || "—"}</td><td>{formatDate(movement.createdAt)}</td>
            </tr>;
          })}</tbody>
        </table>
        {movements.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="history" size={22} /></span><strong>Aucun mouvement pour l'instant</strong><p>Les entrées et sorties de stock apparaîtront ici.</p></div>}
      </div>
    </div>
  </>;
}

function Team({ technicians, setModal, onToggle, onDelete }) {
  return <><div className="page-heading"><div><p className="eyebrow">VOTRE ÉQUIPE IT</p><h1>Techniciens</h1><p className="page-subtitle">Gérez les comptes ayant accès à l'inventaire de l'équipe.</p></div><button className="button button-primary" onClick={() => setModal({ type: "technician" })}><Icon name="plus" size={17} /> Ajouter un technicien</button></div>
    <div className="inventory-table-panel"><div className="table-title"><div><h2>Comptes de l'équipe</h2><span>{technicians.length} technicien{technicians.length === 1 ? "" : "s"}</span></div></div><div className="team-list">{technicians.map((technician) => <div className="team-row" key={technician.id}><div className="avatar">{initials(technician.displayName)}</div><div className="team-copy"><strong>{technician.displayName}</strong><span>{technician.jobTitle || "Poste non renseigné"} · Matricule : {technician.matricule}</span></div><div className="team-account-state"><span className={`badge ${technician.active ? "badge-success" : "badge-muted"}`}><i />{technician.active ? "Compte actif" : technician.failedLoginAttempts >= 5 ? "Verrouillé après 5 échecs" : "Désactivé"}</span>{technician.active && technician.failedLoginAttempts > 0 && <small>{technician.failedLoginAttempts}/5 échecs de connexion</small>}</div><span className="team-created">Ajouté le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(new Date(`${technician.createdAt.replace(" ", "T")}Z`))}</span><button className="button button-secondary button-small" onClick={() => setModal({ type: "technician-password", technician })}>Changer le mot de passe</button><button className="button button-secondary button-small" onClick={() => onToggle(technician)}>{technician.active ? "Désactiver" : "Réactiver"}</button><button className="button button-danger button-small" aria-label={`Supprimer le compte de ${technician.displayName}`} onClick={() => onDelete(technician)}>Supprimer</button></div>)}
      {technicians.length === 0 && <div className="empty-state"><span className="empty-icon"><Icon name="users" size={22} /></span><strong>Votre équipe n'a pas encore de compte</strong><p>Créez un accès individuel pour chaque technicien.</p><button className="button button-primary" onClick={() => setModal({ type: "technician" })}><Icon name="plus" size={16} /> Ajouter un technicien</button></div>}
    </div></div>
  </>;
}

function Modal({ modal, items, suppliers, onClose, onSaveItem, onSaveMovement, onSaveTechnician, onSaveTechnicianPassword, onSaveOwnPassword, saving }) {
  const printerModal = modal.type === "printer";
  const isEdit = Boolean(modal.item && (modal.type === "item" || printerModal));
  const availableCategories = [...new Set([
    ...categories.filter((category) => printerModal || !category.toLocaleLowerCase("fr").startsWith("imprimante")),
    ...items.filter((item) => (printerModal || !isPrinter(item))
      && item.category.toLocaleLowerCase("fr") !== "cartouche d'encre").map((item) => item.category),
  ])]
    .sort((left, right) => left.localeCompare(right, "fr"));
  const initialCategory = modal.item?.category;
  const [categoryChoice, setCategoryChoice] = useState(
    printerModal ? "Imprimante"
      : initialCategory && availableCategories.includes(initialCategory) ? initialCategory : initialCategory ? customOption : "",
  );
  const [supplierChoice, setSupplierChoice] = useState(
    modal.item?.supplier && suppliers.includes(modal.item.supplier) ? modal.item.supplier : "",
  );
  const [tonerColor, setTonerColor] = useState(modal.item?.tonerColors?.[0] || "");
  const [serialNumber, setSerialNumber] = useState(modal.item?.serialNumber || "");
  const [scannerOpen, setScannerOpen] = useState(false);
  const closeScanner = useCallback(() => setScannerOpen(false), []);
  const allSuppliers = [...new Set([...suppliers, ...(modal.item?.supplier ? [modal.item.supplier] : [])])]
    .sort((left, right) => left.localeCompare(right, "fr"));
  const availableDepartments = [...new Set([...departments, ...items.map((item) => item.department)])]
    .sort((left, right) => left.localeCompare(right, "fr"));
  const printerCategory = printerModal || (categoryChoice !== customOption
    && categoryChoice.toLocaleLowerCase("fr").startsWith("imprimante"));

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="modal-heading">
        <div><p className="eyebrow">{modal.type.startsWith("technician") ? "GESTION DE L'ÉQUIPE" : modal.type === "account-password" ? "SÉCURITÉ DU COMPTE" : modal.type === "movement" ? "SUIVI DU STOCK" : printerModal ? "SUIVI DES IMPRIMANTES" : "PARC INFORMATIQUE"}</p><h2 id="modal-title">{modal.type === "technician" ? "Ajouter un technicien" : modal.type === "technician-password" ? `Mot de passe · ${modal.technician.displayName}` : modal.type === "account-password" ? "Changer mon mot de passe" : modal.type === "movement" ? `${modal.movementType === "in" ? "Entrée" : "Sortie"} de stock` : printerModal ? isEdit ? "Modifier l'imprimante" : "Ajouter une imprimante" : isEdit ? "Modifier le matériel" : "Ajouter du matériel"}</h2></div>
        <button className="icon-button" onClick={onClose} aria-label="Fermer"><Icon name="close" size={18} /></button>
      </div>
      {(modal.type === "item" || printerModal) && <form className="modal-form" onSubmit={onSaveItem}>
        <div className="form-grid">
          <label>{printerModal ? "Nom de l'imprimante *" : "Nom du matériel *"}<input name="name" required maxLength="100" defaultValue={modal.item?.name} placeholder={printerModal ? "Ex. HP LaserJet Pro" : "Ex. Ordinateur portable Dell"} /></label>
          {printerModal ? <>
            <label>Modèle *<input name="model" required maxLength="100" defaultValue={modal.item?.model || ""} placeholder="Ex. LaserJet Pro M404dn" /></label>
            <label>Prochaine date de maintenance préventive<input name="preventiveDate" type="date" defaultValue={modal.item?.preventiveDate || ""} /><small>Un rappel s’affichera dans la vue d’ensemble une semaine avant cette date.</small></label>
            <label>Numéro de série ou code-barres<input name="serialNumber" maxLength="100" value={serialNumber} onChange={(event) => setSerialNumber(event.target.value)} placeholder="Saisissez ou scannez le code" />{!isEdit && <button className="button button-secondary button-small scan-button" type="button" onClick={() => setScannerOpen(!scannerOpen)}><Icon name="barcode" size={16} />{scannerOpen ? "Masquer le scanner" : "Scanner le code-barres"}</button>}</label>
            {scannerOpen && <BarcodeScanner onScan={setSerialNumber} onClose={closeScanner} />}
            <label>Emplacement<input name="location" maxLength="100" defaultValue={modal.item?.location} placeholder="Ex. Bureau 204" /></label>
          </> : <>
            <label>Catégorie *<select name="categoryChoice" required value={categoryChoice} onChange={(event) => setCategoryChoice(event.target.value)}><option value="" disabled>Choisir une catégorie</option>{availableCategories.map((category) => <option key={category}>{category}</option>)}<option value={customOption}>Autre catégorie…</option></select>{categoryChoice === customOption && <input name="customCategory" required maxLength="100" defaultValue={initialCategory && !availableCategories.includes(initialCategory) ? initialCategory : ""} placeholder="Saisir une catégorie" />}</label>
            {categoryChoice.toLocaleLowerCase("fr") === "toner" && <fieldset className="toner-color-field"><legend>Couleur du toner *</legend><div>{["BK", "C", "M", "Y"].map((color) => <label key={color}><input type="radio" name="tonerColors" value={color} checked={tonerColor === color} onChange={() => setTonerColor(color)} required />{color}</label>)}</div><small>Sélectionnez une seule couleur.</small></fieldset>}
            {printerCategory && <label>Prochaine date de maintenance préventive<input name="preventiveDate" type="date" defaultValue={modal.item?.preventiveDate || ""} /><small>Un rappel s’affichera dans la vue d’ensemble une semaine avant cette date.</small></label>}
            <label>Département *<input name="department" list="department-options" required maxLength="100" defaultValue={modal.item?.department} placeholder="Ex. Informatique" /><datalist id="department-options">{availableDepartments.map((department) => <option key={department} value={department} />)}</datalist></label>
            <label>Quantité en stock *<input name="quantity" type="number" min="0" step="1" required defaultValue={modal.item?.quantity ?? 1} /></label>
            <label>Seuil minimum *<input name="minimumQuantity" type="number" min="0" step="1" required defaultValue={modal.item?.minimumQuantity ?? 2} /></label>
            <label>Numéro de série ou code-barres<input name="serialNumber" maxLength="100" value={serialNumber} onChange={(event) => setSerialNumber(event.target.value)} placeholder="Scannez ou saisissez le code" />{!isEdit && <button className="button button-secondary button-small scan-button" type="button" onClick={() => setScannerOpen(!scannerOpen)}><Icon name="barcode" size={16} />{scannerOpen ? "Masquer le scanner" : "Scanner le code-barres"}</button>}</label>
            {scannerOpen && <BarcodeScanner onScan={setSerialNumber} onClose={closeScanner} />}
            <label>Emplacement<input name="location" maxLength="100" defaultValue={modal.item?.location} placeholder="Ex. Stock informatique" /></label>
            <label>Fournisseur (facultatif)<select name="supplierChoice" value={supplierChoice} onChange={(event) => setSupplierChoice(event.target.value)}><option value="">Aucun fournisseur</option>{allSuppliers.map((supplier) => <option key={supplier}>{supplier}</option>)}<option value={customOption}>Autre fournisseur…</option></select>{supplierChoice === customOption && <input name="supplier" maxLength="100" defaultValue={modal.item?.supplier || ""} placeholder="Nom du fournisseur" />}</label>
            <label>Prix d'achat unitaire (facultatif)<input name="purchasePrice" type="number" min="0" step="0.01" defaultValue={modal.item?.purchasePrice || ""} placeholder="Ex. 249,90" /></label>
            <label>Numéro de facture (facultatif)<input name="invoiceNumber" maxLength="100" defaultValue={modal.item?.invoiceNumber || ""} placeholder="Ex. FAC-2026-001" /></label>
          </>}
        </div>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={saving}>{saving ? "Enregistrement…" : isEdit ? printerModal ? "Enregistrer l'imprimante" : "Enregistrer les modifications" : printerModal ? "Ajouter l'imprimante" : "Ajouter à l'inventaire"}</button></div>
      </form>}
      {modal.type === "movement" && <form className="modal-form" onSubmit={onSaveMovement}>
        <label>Matériel<select name="item" required disabled={Boolean(modal.item)} defaultValue={modal.item?.id || ""}><option value="" disabled>Choisir un matériel</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.department} ({item.quantity} en stock)</option>)}</select></label>
        <label>Quantité *<input name="quantity" type="number" required min="1" max={modal.item && modal.movementType === "out" ? modal.item.quantity : undefined} step="1" placeholder="Quantité à enregistrer" /></label>
        {modal.movementType === "in" && <>
          <label>Fournisseur (facultatif)<select name="supplierChoice" value={supplierChoice} onChange={(event) => setSupplierChoice(event.target.value)}><option value="">Aucun fournisseur</option>{allSuppliers.map((supplier) => <option key={supplier}>{supplier}</option>)}<option value={customOption}>Autre fournisseur…</option></select>{supplierChoice === customOption && <input name="supplier" maxLength="100" placeholder="Nom du fournisseur" />}</label>
          <label>Prix d'achat unitaire (facultatif)<input name="purchasePrice" type="number" min="0" step="0.01" placeholder="Ex. 249,90" /></label>
          <label>Numéro de facture (facultatif)<input name="invoiceNumber" maxLength="100" placeholder="Ex. FAC-2026-001" /></label>
        </>}
        <label>Note (facultatif)<input name="note" maxLength="200" placeholder={modal.movementType === "out" ? "Ex. Matériel attribué à un collaborateur" : "Ex. Réapprovisionnement"} /></label>
        <div className="modal-hint">{modal.item ? `Stock actuel : ${modal.item.quantity} unité${modal.item.quantity === 1 ? "" : "s"}.` : "Choisissez un matériel dans la liste pour enregistrer son mouvement."}</div>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={saving || (!modal.item && !items.length)}>{saving ? "Enregistrement…" : "Confirmer le mouvement"}</button></div>
      </form>}
      {modal.type === "technician" && <form className="modal-form" onSubmit={onSaveTechnician}>
        <div className="modal-hint">Le mot de passe initial sera le matricule. Le technicien pourra se connecter avec son matricule et ce mot de passe ; l'administrateur peut ensuite le modifier.</div>
        <label>Nom complet *<input name="displayName" autoComplete="name" required maxLength="80" placeholder="Ex. Alex Dupont" /></label>
        <label>Matricule *<input name="matricule" required maxLength="40" placeholder="Ex. TCH-001" /></label>
        <label>Titre de poste *<input name="jobTitle" required maxLength="80" placeholder="Ex. Technicien support informatique" /></label>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={saving}>{saving ? "Création…" : "Créer le compte"}</button></div>
      </form>}
      {modal.type === "technician-password" && <form className="modal-form" onSubmit={onSaveTechnicianPassword}>
        <div className="modal-hint">Le nouveau mot de passe doit contenir au moins 12 caractères. Cette action déconnectera le technicien de ses sessions actives.</div>
        <label>Nouveau mot de passe *<input name="password" type="password" autoComplete="new-password" required minLength="12" maxLength="200" placeholder="12 caractères minimum" /></label>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={saving}>{saving ? "Modification…" : "Changer le mot de passe"}</button></div>
      </form>}
      {modal.type === "account-password" && <form className="modal-form" onSubmit={onSaveOwnPassword}>
        <div className="modal-hint">Saisissez votre mot de passe actuel pour confirmer votre identité. Un mot de passe d'au moins 12 caractères est requis. Vos autres sessions seront déconnectées.</div>
        <label>Mot de passe actuel *<input name="currentPassword" type="password" autoComplete="current-password" required maxLength="200" /></label>
        <label>Nouveau mot de passe *<input name="newPassword" type="password" autoComplete="new-password" required minLength="12" maxLength="200" placeholder="12 caractères minimum" /></label>
        <div className="modal-actions"><button type="button" className="button button-secondary" onClick={onClose}>Annuler</button><button className="button button-primary" disabled={saving}>{saving ? "Modification…" : "Changer mon mot de passe"}</button></div>
      </form>}
    </section>
  </div>;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
