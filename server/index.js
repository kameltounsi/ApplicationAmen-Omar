import { createServer } from "node:http";
import { randomBytes, scrypt as scryptCallback, randomUUID, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCallback);
const root = fileURLToPath(new URL("../", import.meta.url));
const dataDirectory = join(root, "data");
const databasePath = process.env.INVENTORY_DB_PATH || join(dataDirectory, "inventory.db");
mkdirSync(dirname(databasePath), { recursive: true });

const database = new DatabaseSync(databasePath);
database.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'technician')),
    active INTEGER NOT NULL DEFAULT 1,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    job_title TEXT NOT NULL DEFAULT '',
    deleted_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    minimum_quantity INTEGER NOT NULL DEFAULT 1 CHECK (minimum_quantity >= 0),
    serial_number TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    supplier TEXT NOT NULL DEFAULT '',
    purchase_price REAL NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
    invoice_number TEXT NOT NULL DEFAULT '',
    preventive_date TEXT NOT NULL DEFAULT '',
    toner_colors TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS movements (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL CHECK (type IN ('in', 'out', 'adjust')),
    quantity INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    supplier TEXT NOT NULL DEFAULT '',
    purchase_price REAL NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
    invoice_number TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS movements_created_at_idx ON movements(created_at DESC);
`);

addColumnIfMissing("users", "job_title", "TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("users", "deleted_at", "TEXT");
addColumnIfMissing("users", "failed_login_attempts", "INTEGER NOT NULL DEFAULT 0");

function addColumnIfMissing(table, column, definition) {
  const columns = database.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

if (database.prepare("PRAGMA table_info(items)").all().some((column) => column.name === "condition")) {
  database.exec("ALTER TABLE items DROP COLUMN condition");
}

for (const [column, definition] of [
  ["supplier", "TEXT NOT NULL DEFAULT ''"],
  ["purchase_price", "REAL NOT NULL DEFAULT 0 CHECK (purchase_price >= 0)"],
  ["invoice_number", "TEXT NOT NULL DEFAULT ''"],
]) {
  addColumnIfMissing("items", column, definition);
  addColumnIfMissing("movements", column, definition);
}
addColumnIfMissing("items", "preventive_date", "TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("items", "model", "TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("items", "toner_colors", "TEXT NOT NULL DEFAULT ''");

const cookieName = "inventaire_session";
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;
const allowedOrigin = process.env.APP_ORIGIN || "http://localhost:5173";
const production = process.env.NODE_ENV === "production";
const secureCookie = process.env.COOKIE_SECURE === undefined
  ? production
  : process.env.COOKIE_SECURE === "true";

function transaction(callback) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = callback();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function send(response, status, value, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  response.end(JSON.stringify(value));
}

function readCookie(request, name) {
  const cookie = request.headers.cookie?.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : "";
}

function cookieHeader(value, maxAge) {
  return `${cookieName}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secureCookie ? "; Secure" : ""}`;
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function publicUser(user) {
  return {
    id: user.id,
    matricule: user.username,
    displayName: user.display_name,
    jobTitle: user.job_title || "",
    role: user.role,
  };
}

function authenticatedUser(request) {
  const token = readCookie(request, cookieName);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = database.prepare(`
    SELECT users.* FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.active = 1
      AND users.deleted_at IS NULL
  `).get(tokenHash, Date.now());
  if (!session) {
    database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  return session;
}

async function bodyJson(request, maximumSize = 32_768) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (Buffer.byteLength(raw, "utf8") > maximumSize) throw new Error("La requête est trop volumineuse.");
  }
  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw new Error("Le format de la requête est invalide.");
  }
}

function validText(value, label, maxLength = 100) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new Error(`${label} est obligatoire (maximum ${maxLength} caractères).`);
  }
  return value.trim();
}

function validInteger(value, label, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${label} doit être un nombre entier supérieur ou égal à ${minimum}.`);
  }
  return value;
}

function validPrice(value, label, required = false) {
  if (value === undefined && !required) return 0;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1_000_000_000_000) {
    throw new Error(`${label} doit être un nombre positif ou nul.`);
  }
  return Math.round(value * 100) / 100;
}

function validOptionalDate(value, label) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)
    || new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} doit être une date valide.`);
  }
  return value;
}

function purchaseValues(body) {
  return {
    supplier: typeof body.supplier === "string" ? body.supplier.trim().slice(0, 100) : "",
    purchasePrice: validPrice(body.purchasePrice, "Le prix d'achat"),
    invoiceNumber: typeof body.invoiceNumber === "string" ? body.invoiceNumber.trim().slice(0, 100) : "",
  };
}

function itemValues(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("Chaque ligne doit contenir les informations d'un matériel.");
  }
  const category = validText(body.category, "La catégorie");
  const printer = category.toLocaleLowerCase("fr").startsWith("imprimante");
  const toner = category.toLocaleLowerCase("fr") === "toner";
  const allowedTonerColors = ["BK", "C", "M", "Y"];
  const tonerColors = toner ? body.tonerColors : [];
  if (toner && (!Array.isArray(tonerColors) || tonerColors.length !== 1
    || tonerColors.some((color) => !allowedTonerColors.includes(color))
    || new Set(tonerColors).size !== tonerColors.length)) {
    throw new Error("Sélectionnez une seule couleur valide pour le toner : BK, C, M ou Y.");
  }
  return {
    name: validText(body.name, "Le nom"),
    category,
    tonerColors: toner ? tonerColors.join(",") : "",
    model: printer
      ? validText(body.model, "Le modèle")
      : "",
    department: printer && !body.department ? "Informatique" : validText(body.department, "Le département"),
    quantity: printer && body.quantity === undefined ? 1 : validInteger(body.quantity, "La quantité"),
    minimumQuantity: printer && body.minimumQuantity === undefined ? 0 : validInteger(body.minimumQuantity, "Le seuil minimum"),
    serialNumber: typeof body.serialNumber === "string" ? body.serialNumber.trim().slice(0, 100) : "",
    location: typeof body.location === "string" ? body.location.trim().slice(0, 100) : "",
    preventiveDate: category.toLocaleLowerCase("fr").startsWith("imprimante")
      ? validOptionalDate(body.preventiveDate, "La date préventive")
      : "",
    ...purchaseValues(body),
  };
}

function itemResponse(item) {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    tonerColors: item.toner_colors ? item.toner_colors.split(",") : [],
    model: item.model || "",
    department: item.department,
    quantity: item.quantity,
    minimumQuantity: item.minimum_quantity,
    serialNumber: item.serial_number,
    location: item.location,
    supplier: item.supplier,
    purchasePrice: item.purchase_price,
    invoiceNumber: item.invoice_number,
    preventiveDate: item.preventive_date || "",
    updatedAt: item.updated_at,
  };
}

function queryItems(search = "", category = "", department = "", stock = "") {
  const filters = [];
  const parameters = [];
  if (search) {
    filters.push("(name LIKE ? OR category LIKE ? OR department LIKE ? OR serial_number LIKE ? OR supplier LIKE ? OR invoice_number LIKE ?)");
    const term = `%${search.slice(0, 100)}%`;
    parameters.push(term, term, term, term, term, term);
  }
  if (category) {
    filters.push("category = ?");
    parameters.push(category);
  }
  if (department) {
    filters.push("department = ?");
    parameters.push(department);
  }
  if (stock === "low") filters.push("quantity <= minimum_quantity");
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  return database.prepare(`SELECT * FROM items ${where} ORDER BY updated_at DESC, name COLLATE NOCASE`)
    .all(...parameters).map(itemResponse);
}

function dashboardData() {
  const summary = database.prepare(`
    SELECT COUNT(*) AS itemTypes, COALESCE(SUM(quantity), 0) AS totalUnits,
      SUM(CASE WHEN quantity <= minimum_quantity THEN 1 ELSE 0 END) AS lowStock
    FROM items
  `).get();
  const categories = database.prepare(`
    SELECT category AS name, COUNT(*) AS count FROM items GROUP BY category
    ORDER BY count DESC, name COLLATE NOCASE LIMIT 5
  `).all();
  const departments = database.prepare(`
    SELECT department AS name, SUM(quantity) AS count FROM items GROUP BY department
    ORDER BY count DESC, name COLLATE NOCASE LIMIT 5
  `).all();
  const movements = database.prepare(`
    SELECT movements.*, items.name AS item_name, users.display_name AS user_name
    FROM movements JOIN items ON items.id = movements.item_id
    JOIN users ON users.id = movements.user_id
    ORDER BY movements.created_at DESC, movements.rowid DESC LIMIT 8
  `).all().map(movementResponse);
  const today = new Date().toISOString().slice(0, 10);
  const preventiveItems = database.prepare(`
    SELECT id, name, model, department, serial_number, preventive_date
    FROM items
    WHERE lower(category) LIKE 'imprimante%' AND preventive_date <> '' AND preventive_date <= date(?, '+7 days')
    ORDER BY preventive_date, name COLLATE NOCASE
  `).all(today).map((item) => ({
    id: item.id,
    name: item.name,
    model: item.model,
    department: item.department,
    serialNumber: item.serial_number,
    preventiveDate: item.preventive_date,
  }));
  return {
    itemTypes: summary.itemTypes,
    totalUnits: summary.totalUnits,
    lowStock: summary.lowStock || 0,
    preventiveItems,
    technicianCount: database.prepare("SELECT COUNT(*) AS count FROM users WHERE active = 1 AND role = 'technician'").get().count,
    categories,
    departments,
    movements,
  };
}

function movementResponse(row) {
  return {
    id: row.id,
    itemId: row.item_id,
    itemName: row.item_name,
    userName: row.user_name,
    type: row.type,
    quantity: row.quantity,
    note: row.note,
    supplier: row.supplier,
    purchasePrice: row.purchase_price,
    invoiceNumber: row.invoice_number,
    createdAt: row.created_at,
  };
}

function ensureSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin || origin !== allowedOrigin) {
    const error = new Error("Origine de la requête non autorisée.");
    error.status = 403;
    throw error;
  }
}

async function route(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const path = url.pathname;
  const method = request.method || "GET";
  if (!path.startsWith("/api/")) return serveStatic(path, response);

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    ensureSameOrigin(request);
  }

  if (path === "/api/session" && method === "GET") {
    const user = authenticatedUser(request);
    return send(response, 200, {
      needsSetup: database.prepare("SELECT COUNT(*) AS count FROM users").get().count === 0,
      user: user ? publicUser(user) : null,
    });
  }

  if (path === "/api/setup" && method === "POST") {
    const body = await bodyJson(request);
    const username = validText(body.matricule, "Le matricule", 40);
    const displayName = validText(body.displayName, "Le nom complet", 80);
    const jobTitle = validText(body.jobTitle, "Le titre de poste", 80);
    if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 200) {
      return send(response, 400, { error: "Le mot de passe doit contenir au moins 12 caractères." });
    }
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(body.password, salt, 64)).toString("hex");
    const createAdmin = () => transaction(() => {
      if (database.prepare("SELECT COUNT(*) AS count FROM users").get().count !== 0) {
        const error = new Error("La configuration initiale est déjà terminée.");
        error.status = 409;
        throw error;
      }
      const id = randomUUID();
      database.prepare(`
        INSERT INTO users (id, username, display_name, job_title, password_hash, password_salt, role)
        VALUES (?, ?, ?, ?, ?, ?, 'admin')
      `).run(id, username, displayName, jobTitle, passwordHash, salt);
      return database.prepare("SELECT * FROM users WHERE id = ?").get(id);
    });
    const user = createAdmin();
    return createSession(user, response);
  }

  if (path === "/api/login" && method === "POST") {
    const body = await bodyJson(request);
    const matricule = typeof body.matricule === "string" ? body.matricule : body.username;
    if (typeof matricule !== "string" || typeof body.password !== "string") {
      return send(response, 400, { error: "Matricule et mot de passe requis." });
    }
    const user = database.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE AND deleted_at IS NULL")
      .get(matricule.trim());
    const salt = user?.password_salt || "invalid-user-salt";
    const candidate = Buffer.from(await scrypt(body.password.slice(0, 200), salt, 64));
    const expected = Buffer.from(user?.password_hash || "0".repeat(128), "hex");
    const validPassword = user && candidate.length === expected.length && timingSafeEqual(candidate, expected);
    if (!user || !user.active || !validPassword) {
      if (user?.role === "technician" && user.active && !validPassword) {
        const failedAttempts = transaction(() => {
          const current = database.prepare("SELECT active, failed_login_attempts FROM users WHERE id = ?").get(user.id);
          if (!current?.active) return current?.failed_login_attempts || 0;
          const attempts = current.failed_login_attempts + 1;
          database.prepare("UPDATE users SET failed_login_attempts = ?, active = ? WHERE id = ?")
            .run(attempts, Number(attempts < 5), user.id);
          if (attempts >= 5) database.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
          return attempts;
        });
        if (failedAttempts >= 5) {
          return send(response, 401, { error: "Compte désactivé après cinq tentatives incorrectes. Contactez l'administrateur pour le réactiver." });
        }
      } else if (user?.role === "technician" && user.failed_login_attempts >= 5) {
        return send(response, 401, { error: "Compte désactivé après cinq tentatives incorrectes. Contactez l'administrateur pour le réactiver." });
      }
      return send(response, 401, { error: "Identifiant ou mot de passe incorrect." });
    }
    const canLogin = transaction(() => {
      const current = database.prepare("SELECT active, failed_login_attempts FROM users WHERE id = ?").get(user.id);
      if (!current?.active) return false;
      if (user.role === "technician" && current.failed_login_attempts !== 0) {
        database.prepare("UPDATE users SET failed_login_attempts = 0 WHERE id = ?").run(user.id);
      }
      return true;
    });
    if (!canLogin) {
      return send(response, 401, { error: "Compte désactivé après cinq tentatives incorrectes. Contactez l'administrateur pour le réactiver." });
    }
    return createSession(user, response);
  }

  if (path === "/api/logout" && method === "POST") {
    const token = readCookie(request, cookieName);
    if (token) database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    return send(response, 200, { ok: true }, { "Set-Cookie": cookieHeader("", 0) });
  }

  const user = authenticatedUser(request);
  if (!user) return send(response, 401, { error: "Veuillez vous connecter pour continuer." });

  if (path === "/api/account/password" && method === "POST") {
    if (user.role !== "admin") return send(response, 403, { error: "Cette action est réservée à l'administrateur." });
    const body = await bodyJson(request);
    if (typeof body.currentPassword !== "string" || typeof body.newPassword !== "string") {
      return send(response, 400, { error: "Mot de passe actuel et nouveau mot de passe requis." });
    }
    if (body.newPassword.length < 12 || body.newPassword.length > 200) {
      return send(response, 400, { error: "Le nouveau mot de passe doit contenir au moins 12 caractères." });
    }
    const currentCandidate = Buffer.from(await scrypt(body.currentPassword.slice(0, 200), user.password_salt, 64));
    const currentHash = Buffer.from(user.password_hash, "hex");
    if (currentCandidate.length !== currentHash.length || !timingSafeEqual(currentCandidate, currentHash)) {
      return send(response, 401, { error: "Le mot de passe actuel est incorrect." });
    }
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(body.newPassword, salt, 64)).toString("hex");
    const token = readCookie(request, cookieName);
    transaction(() => {
      database.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?")
        .run(passwordHash, salt, user.id);
      database.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?")
        .run(user.id, hashToken(token));
    });
    return send(response, 200, { ok: true });
  }

  if (path === "/api/dashboard" && method === "GET") {
    return send(response, 200, dashboardData());
  }

  if (path === "/api/items" && method === "GET") {
    return send(response, 200, queryItems(
      url.searchParams.get("search") || "",
      url.searchParams.get("category") || "",
      url.searchParams.get("department") || "",
      url.searchParams.get("stock") || "",
    ));
  }

  if (path === "/api/suppliers" && method === "GET") {
    const suppliers = database.prepare(`
      SELECT supplier AS name FROM items WHERE supplier <> ''
      UNION
      SELECT supplier AS name FROM movements WHERE supplier <> ''
      ORDER BY name COLLATE NOCASE
    `).all();
    return send(response, 200, suppliers.map((supplier) => supplier.name));
  }

  if (path === "/api/items/import" && method === "POST") {
    const body = await bodyJson(request, 2_000_000);
    if (!body || !Array.isArray(body.items) || body.items.length === 0 || body.items.length > 500) {
      return send(response, 400, { error: "Le fichier doit contenir entre 1 et 500 lignes de matériel." });
    }
    const errors = [];
    const values = body.items.map((row, index) => {
      try {
        const values = itemValues(row);
        if (values.category.toLocaleLowerCase("fr").startsWith("imprimante")) {
          throw new Error("Les imprimantes doivent être enregistrées depuis la page Imprimantes.");
        }
        return values;
      } catch (validationError) {
        errors.push(`Ligne ${index + 2} : ${validationError.message}`);
        return null;
      }
    });
    if (errors.length) {
      const details = errors.slice(0, 10).join(" ");
      const remaining = errors.length > 10 ? ` Et ${errors.length - 10} autre(s) erreur(s).` : "";
      return send(response, 400, { error: `Aucune ligne importée. ${details}${remaining}` });
    }

    transaction(() => {
      for (const item of values) {
        const id = randomUUID();
        database.prepare(`
          INSERT INTO items (id, name, category, model, department, quantity, minimum_quantity, serial_number, location, supplier, purchase_price, invoice_number, preventive_date, toner_colors)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, item.name, item.category, item.model, item.department, item.quantity, item.minimumQuantity,
          item.serialNumber, item.location, item.supplier, item.purchasePrice, item.invoiceNumber, item.preventiveDate, item.tonerColors);
        if (item.quantity > 0) {
          database.prepare(`
            INSERT INTO movements (id, item_id, user_id, type, quantity, note, supplier, purchase_price, invoice_number)
            VALUES (?, ?, ?, 'in', ?, 'Import Excel', ?, ?, ?)
          `).run(randomUUID(), id, user.id, item.quantity, item.supplier, item.purchasePrice, item.invoiceNumber);
        }
      }
    });
    return send(response, 201, { imported: values.length });
  }

  if (path === "/api/items" && method === "POST") {
    const values = itemValues(await bodyJson(request));
    const id = randomUUID();
    transaction(() => {
      database.prepare(`
        INSERT INTO items (id, name, category, model, department, quantity, minimum_quantity, serial_number, location, supplier, purchase_price, invoice_number, preventive_date, toner_colors)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, values.name, values.category, values.model, values.department, values.quantity, values.minimumQuantity,
        values.serialNumber, values.location, values.supplier, values.purchasePrice, values.invoiceNumber, values.preventiveDate, values.tonerColors);
      if (values.quantity > 0) {
        database.prepare(`
          INSERT INTO movements (id, item_id, user_id, type, quantity, note, supplier, purchase_price, invoice_number)
          VALUES (?, ?, ?, 'in', ?, 'Stock initial', ?, ?, ?)
        `).run(randomUUID(), id, user.id, values.quantity, values.supplier, values.purchasePrice, values.invoiceNumber);
      }
    });
    return send(response, 201, itemResponse(database.prepare("SELECT * FROM items WHERE id = ?").get(id)));
  }

  const itemMatch = path.match(/^\/api\/items\/([0-9a-f-]+)$/i);
  if (itemMatch && method === "PUT") {
    const existing = database.prepare("SELECT * FROM items WHERE id = ?").get(itemMatch[1]);
    if (!existing) return send(response, 404, { error: "Matériel introuvable." });
    const values = itemValues(await bodyJson(request));
    const updateItem = () => transaction(() => {
      database.prepare(`
        UPDATE items SET name = ?, category = ?, model = ?, department = ?, quantity = ?,
          minimum_quantity = ?, serial_number = ?, location = ?, supplier = ?, purchase_price = ?,
          invoice_number = ?, preventive_date = ?, toner_colors = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(values.name, values.category, values.model, values.department, values.quantity, values.minimumQuantity,
        values.serialNumber, values.location, values.supplier, values.purchasePrice, values.invoiceNumber, values.preventiveDate, values.tonerColors, itemMatch[1]);
      if (values.quantity !== existing.quantity) {
        database.prepare(`
          INSERT INTO movements (id, item_id, user_id, type, quantity, note)
          VALUES (?, ?, ?, 'adjust', ?, 'Ajustement depuis la fiche matériel')
        `).run(randomUUID(), itemMatch[1], user.id, values.quantity - existing.quantity);
      }
    });
    updateItem();
    return send(response, 200, itemResponse(database.prepare("SELECT * FROM items WHERE id = ?").get(itemMatch[1])));
  }

  if (itemMatch && method === "DELETE") {
    if (user.role !== "admin") return send(response, 403, { error: "Seul un administrateur peut supprimer un matériel." });
    const result = database.prepare("DELETE FROM items WHERE id = ?").run(itemMatch[1]);
    return result.changes ? send(response, 200, { ok: true }) : send(response, 404, { error: "Matériel introuvable." });
  }

  const movementMatch = path.match(/^\/api\/items\/([0-9a-f-]+)\/movements$/i);
  if (movementMatch && method === "POST") {
    const body = await bodyJson(request);
    if (body.type !== "in" && body.type !== "out") {
      return send(response, 400, { error: "Le type de mouvement est invalide." });
    }
    const quantity = validInteger(body.quantity, "La quantité", 1);
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 200) : "";
    const purchase = body.type === "in" ? purchaseValues(body) : { supplier: "", purchasePrice: 0, invoiceNumber: "" };
    const recordMovement = () => transaction(() => {
      const item = database.prepare("SELECT * FROM items WHERE id = ?").get(movementMatch[1]);
      if (!item) {
        const error = new Error("Matériel introuvable.");
        error.status = 404;
        throw error;
      }
      const updatedQuantity = item.quantity + (body.type === "in" ? quantity : -quantity);
      if (updatedQuantity < 0) {
        const error = new Error("La sortie dépasse le stock disponible.");
        error.status = 409;
        throw error;
      }
      if (body.type === "in") {
        database.prepare(`
          UPDATE items SET quantity = ?, supplier = ?, purchase_price = ?, invoice_number = ?,
            updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).run(updatedQuantity, purchase.supplier, purchase.purchasePrice, purchase.invoiceNumber, item.id);
      } else {
        database.prepare("UPDATE items SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
          .run(updatedQuantity, item.id);
      }
      const id = randomUUID();
      database.prepare(`
        INSERT INTO movements (id, item_id, user_id, type, quantity, note, supplier, purchase_price, invoice_number)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, item.id, user.id, body.type, quantity, note,
        purchase.supplier, purchase.purchasePrice, purchase.invoiceNumber);
      return id;
    });
    const movementId = recordMovement();
    const row = database.prepare(`
      SELECT movements.*, items.name AS item_name, users.display_name AS user_name
      FROM movements JOIN items ON items.id = movements.item_id
      JOIN users ON users.id = movements.user_id WHERE movements.id = ?
    `).get(movementId);
    return send(response, 201, movementResponse(row));
  }

  if (path === "/api/movements" && method === "GET") {
    const movements = database.prepare(`
      SELECT movements.*, items.name AS item_name, users.display_name AS user_name
      FROM movements JOIN items ON items.id = movements.item_id
      JOIN users ON users.id = movements.user_id
      ORDER BY movements.created_at DESC, movements.rowid DESC LIMIT 100
    `).all().map(movementResponse);
    return send(response, 200, movements);
  }

  if (path === "/api/technicians" && method === "GET") {
    if (user.role !== "admin") return send(response, 403, { error: "Accès réservé à l'administrateur." });
    const technicians = database.prepare(`
      SELECT id, username, display_name, job_title, active, failed_login_attempts, created_at FROM users
      WHERE role = 'technician' AND deleted_at IS NULL ORDER BY display_name COLLATE NOCASE
    `).all();
    return send(response, 200, technicians.map((technician) => ({
      id: technician.id,
      matricule: technician.username,
      displayName: technician.display_name,
      jobTitle: technician.job_title,
      active: Boolean(technician.active),
      failedLoginAttempts: technician.failed_login_attempts,
      createdAt: technician.created_at,
    })));
  }

  if (path === "/api/technicians" && method === "POST") {
    if (user.role !== "admin") return send(response, 403, { error: "Seul un administrateur peut créer des comptes." });
    const body = await bodyJson(request);
    const username = validText(body.matricule, "Le matricule", 40);
    const displayName = validText(body.displayName, "Le nom complet", 80);
    const jobTitle = validText(body.jobTitle, "Le titre de poste", 80);
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(username, salt, 64)).toString("hex");
    const id = randomUUID();
    database.prepare(`
      INSERT INTO users (id, username, display_name, job_title, password_hash, password_salt, role)
      VALUES (?, ?, ?, ?, ?, ?, 'technician')
    `).run(id, username, displayName, jobTitle, passwordHash, salt);
    return send(response, 201, { id, matricule: username, displayName, jobTitle, active: true });
  }

  const passwordMatch = path.match(/^\/api\/technicians\/([0-9a-f-]+)\/password$/i);
  if (passwordMatch && method === "POST") {
    if (user.role !== "admin") return send(response, 403, { error: "Accès réservé à l'administrateur." });
    const body = await bodyJson(request);
    if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 200) {
      return send(response, 400, { error: "Le nouveau mot de passe doit contenir au moins 12 caractères." });
    }
    const technician = database.prepare("SELECT id FROM users WHERE id = ? AND role = 'technician' AND deleted_at IS NULL").get(passwordMatch[1]);
    if (!technician) return send(response, 404, { error: "Technicien introuvable." });
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(body.password, salt, 64)).toString("hex");
    transaction(() => {
      database.prepare("UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?")
        .run(passwordHash, salt, technician.id);
      database.prepare("DELETE FROM sessions WHERE user_id = ?").run(technician.id);
    });
    return send(response, 200, { ok: true });
  }

  const activeMatch = path.match(/^\/api\/technicians\/([0-9a-f-]+)$/i);
  if (activeMatch && method === "DELETE") {
    if (user.role !== "admin") return send(response, 403, { error: "Seul un administrateur peut supprimer un compte." });
    const technician = database.prepare("SELECT id FROM users WHERE id = ? AND role = 'technician' AND deleted_at IS NULL")
      .get(activeMatch[1]);
    if (!technician) return send(response, 404, { error: "Technicien introuvable." });
    transaction(() => {
      database.prepare(`
        UPDATE users SET username = ?, display_name = 'Compte supprimé', job_title = '',
          password_hash = ?, password_salt = ?, active = 0, deleted_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        `deleted-${technician.id.replaceAll("-", "")}`,
        randomBytes(64).toString("hex"),
        randomBytes(16).toString("hex"),
        technician.id,
      );
      database.prepare("DELETE FROM sessions WHERE user_id = ?").run(technician.id);
    });
    return send(response, 200, { ok: true });
  }

  if (activeMatch && method === "PATCH") {
    if (user.role !== "admin") return send(response, 403, { error: "Accès réservé à l'administrateur." });
    const body = await bodyJson(request);
    if (typeof body.active !== "boolean") return send(response, 400, { error: "État du compte invalide." });
    if (activeMatch[1] === user.id && !body.active) {
      return send(response, 400, { error: "Vous ne pouvez pas désactiver votre propre compte." });
    }
    const result = transaction(() => {
      const update = database.prepare(`UPDATE users SET active = ?, failed_login_attempts = 0
        WHERE id = ? AND role = 'technician' AND deleted_at IS NULL`)
        .run(Number(body.active), activeMatch[1]);
      if (!body.active && update.changes) {
        database.prepare("DELETE FROM sessions WHERE user_id = ?").run(activeMatch[1]);
      }
      return update;
    });
    return result.changes ? send(response, 200, { ok: true }) : send(response, 404, { error: "Technicien introuvable." });
  }

  return send(response, 404, { error: "Route introuvable." });
}

function createSession(user, response) {
  const token = randomBytes(32).toString("base64url");
  database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  database.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .run(hashToken(token), user.id, Date.now() + sessionLifetime);
  return send(response, 200, { user: publicUser(user) }, {
    "Set-Cookie": cookieHeader(token, sessionLifetime / 1000),
  });
}

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

function serveStatic(path, response) {
  const buildDirectory = join(root, "dist");
  if (!existsSync(join(buildDirectory, "index.html"))) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Application non compilée. Lancez `npm run build`.");
    return;
  }
  let requested = normalize(decodeURIComponent(path)).replace(/^(\.\.[\\/])+/, "").replace(/^[/\\]+/, "");
  if (!requested || requested.endsWith("/")) requested += "index.html";
  let file = resolve(buildDirectory, requested);
  if (!file.startsWith(resolve(buildDirectory))) file = join(buildDirectory, "index.html");
  if (!existsSync(file) || !statSync(file).isFile()) file = join(buildDirectory, "index.html");
  const contentType = mimeTypes[extname(file)] || "application/octet-stream";
  response.writeHead(200, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  response.end(readFileSync(file));
}

createServer((request, response) => {
  route(request, response).catch((error) => {
    const status = error.status || (error.message.includes("UNIQUE constraint failed") ? 409 : 400);
    const message = error.message.includes("UNIQUE constraint failed")
      ? "Cet identifiant existe déjà."
      : error.message || "Une erreur est survenue.";
    send(response, status, { error: message });
  });
}).listen(Number(process.env.PORT || 3001), "0.0.0.0", () => {
  console.log(`API Inventaire IT disponible sur le port ${process.env.PORT || 3001}`);
});
