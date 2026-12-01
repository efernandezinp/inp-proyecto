import sql from "mssql";

let poolPromise;
let schemaPromise;

export function databaseConfigured() {
  return Boolean(process.env.SQL_SERVER && process.env.SQL_DATABASE && process.env.SQL_USER && process.env.SQL_PASSWORD);
}

export async function database() {
  if (!databaseConfigured()) throw Object.assign(new Error("Configurá SQL_SERVER, SQL_DATABASE, SQL_USER y SQL_PASSWORD."), { status: 503 });
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool({
      server: process.env.SQL_SERVER,
      port: Number(process.env.SQL_PORT || 1433),
      database: process.env.SQL_DATABASE,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      options: {
        encrypt: process.env.SQL_ENCRYPT !== "false",
        trustServerCertificate: process.env.SQL_TRUST_CERT === "true",
      },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
    }).connect().catch((error) => { poolPromise = undefined; throw error; });
  }
  return poolPromise;
}

export async function initializeSchema() {
  if (schemaPromise) return schemaPromise;
  schemaPromise = createSchema().catch((error) => { schemaPromise = undefined; throw error; });
  return schemaPromise;
}

async function createSchema() {
  const pool = await database();
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.Contacts', N'U') IS NULL
      CREATE TABLE dbo.Contacts (
        Id NVARCHAR(128) NOT NULL PRIMARY KEY,
        Name NVARCHAR(500) NOT NULL,
        Email NVARCHAR(500) NOT NULL DEFAULT '',
        Phone NVARCHAR(200) NOT NULL DEFAULT '',
        Company NVARCHAR(500) NOT NULL DEFAULT '',
        Province NVARCHAR(200) NOT NULL DEFAULT '',
        City NVARCHAR(200) NOT NULL DEFAULT '',
        [Group] NVARCHAR(300) NOT NULL DEFAULT '',
        Status NVARCHAR(200) NOT NULL DEFAULT '',
        Created NVARCHAR(100) NOT NULL DEFAULT '',
        FieldsJson NVARCHAR(MAX) NOT NULL DEFAULT '{}',
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
      );
    IF OBJECT_ID(N'dbo.ContactSegments', N'U') IS NULL
      CREATE TABLE dbo.ContactSegments (
        Id NVARCHAR(128) NOT NULL PRIMARY KEY,
        Name NVARCHAR(300) NOT NULL,
        JoinMode NVARCHAR(3) NOT NULL,
        RulesJson NVARCHAR(MAX) NOT NULL,
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
      );
  `);
}

export async function listContacts() {
  const result = await (await database()).request().query("SELECT Id AS id, Name AS name, Email AS email, Phone AS phone, Company AS company, Province AS province, City AS city, [Group] AS [group], Status AS status, Created AS created, FieldsJson AS fieldsJson FROM dbo.Contacts ORDER BY Name");
  return result.recordset.map(({ fieldsJson, ...row }) => ({ ...row, fields: JSON.parse(fieldsJson || "{}") }));
}

// The SQL result is the source of truth. Keep its original column names in FieldsJson.
const sourceName = "DATOS_CLIENTES_EMBLUE";
const pick = (row, ...names) => {
  const entries = Object.entries(row);
  for (const name of names) {
    const entry = entries.find(([key]) => key.toLocaleLowerCase().replace(/[^a-z0-9]/g, "") === name);
    if (entry?.[1] != null && String(entry[1]).trim()) return String(entry[1]).trim();
  }
  return "";
};

export async function refreshContactsFromSql() {
  const pool = await database();
  // A custom SELECT/EXEC can be supplied if the named object is in another schema.
  let source;
  try {
    let query = process.env.SQL_CONTACTS_QUERY;
    if (!query) {
      const object = await pool.request().input("objectName", sql.NVarChar(300), `dbo.${sourceName}`)
        .query("SELECT type FROM sys.objects WHERE object_id = OBJECT_ID(@objectName)");
      const type = object.recordset[0]?.type;
      if (["P", "PC"].includes(type)) query = `EXEC dbo.[${sourceName}]`;
      else if (["V", "U"].includes(type)) query = `SELECT * FROM dbo.[${sourceName}]`;
      else if (["IF", "TF"].includes(type)) query = `SELECT * FROM dbo.[${sourceName}]()`;
      else throw Object.assign(new Error(`No se encontró dbo.${sourceName} como vista, tabla, función o procedimiento. Configurá SQL_CONTACTS_QUERY si está en otro esquema.`), { status: 422 });
    }
    source = await pool.request().query(query);
  }
  catch (error) {
    console.error("Error al ejecutar la consulta SQL:", error);
    if (error.status) throw error;
    throw Object.assign(new Error(`No se pudo consultar ${sourceName}. Revisá SQL_CONTACTS_QUERY y los permisos de lectura.`), { status: 502 });
  }
  if (!Array.isArray(source.recordset) || !source.recordset.length) throw Object.assign(new Error("La consulta SQL no devolvió contactos; no se modificaron los datos existentes."), { status: 422 });
  const contacts = source.recordset.map((row, index) => {
    const fields = Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value == null ? "" : value instanceof Date ? value.toISOString() : String(value)]));
    const id = process.env.SQL_CONTACT_ID_COLUMN ? String(row[process.env.SQL_CONTACT_ID_COLUMN] ?? "").trim() : pick(row, "nrocuenta", "id", "idcliente", "clienteid", "codigocliente", "codcliente", "codigo", "nrocliente", "numerocliente");
    if (!id) throw Object.assign(new Error(`La fila ${index + 1} de SQL no tiene un identificador de cliente reconocido.`), { status: 422 });
    if (id.length > 128) throw Object.assign(new Error(`El identificador de la fila ${index + 1} supera 128 caracteres.`), { status: 422 });
    return {
      id, name: pick(row, "razonsocial", "nombrefantasia", "nombre", "nombrecliente", "cliente", "name") || id,
      email: pick(row, "email", "correo", "correoelectronico", "mail"),
      phone: pick(row, "telefono", "telefonocelular", "celular", "movil", "phone"),
      company: pick(row, "nombrefantasia", "empresa", "compania", "razonsocial"),
      province: pick(row, "provincia"), city: pick(row, "localidad", "ciudad"),
      group: pick(row, "actividad", "grupo", "tipocliente", "tipocontacto"),
      status: pick(row, "activo", "estado", "status"), created: pick(row, "creado", "fechacreacion", "fechaalta"), fields,
    };
  });
  const ids = new Set(contacts.map((contact) => contact.id));
  if (ids.size !== contacts.length) throw Object.assign(new Error("La consulta SQL devolvió identificadores duplicados; no se modificaron los contactos."), { status: 422 });
  // A transaction prevents the directory from showing a partial refresh.
  const transaction = new sql.Transaction(pool);
  await transaction.begin();
  try {
    await new sql.Request(transaction).query("DELETE FROM dbo.Contacts");
    for (let index = 0; index < contacts.length; index += 100) {
      const payload = JSON.stringify(contacts.slice(index, index + 100).map(({ fields, ...contact }) => ({ ...contact, fieldsJson: JSON.stringify(fields) })));
      await new sql.Request(transaction).input("payload", sql.NVarChar(sql.MAX), payload).query(`
        INSERT INTO dbo.Contacts (Id, Name, Email, Phone, Company, Province, City, [Group], Status, Created, FieldsJson)
        SELECT Id, Name, Email, Phone, Company, Province, City, [Group], Status, Created, FieldsJson
        FROM OPENJSON(@payload) WITH (
          Id NVARCHAR(128) '$.id', Name NVARCHAR(500) '$.name', Email NVARCHAR(500) '$.email',
          Phone NVARCHAR(200) '$.phone', Company NVARCHAR(500) '$.company', Province NVARCHAR(200) '$.province',
          City NVARCHAR(200) '$.city', [Group] NVARCHAR(300) '$.group', Status NVARCHAR(200) '$.status',
          Created NVARCHAR(100) '$.created', FieldsJson NVARCHAR(MAX) '$.fieldsJson'
        );`);
    }
    await transaction.commit();
    return { updated: contacts.length, columns: Object.keys(contacts[0].fields) };
  } catch (error) { await transaction.rollback(); throw error; }
}

export async function listSegments() {
  const result = await (await database()).request().query("SELECT Id AS id, Name AS name, JoinMode AS [join], RulesJson AS rulesJson FROM dbo.ContactSegments ORDER BY Name");
  return result.recordset.map(({ rulesJson, ...row }) => ({ ...row, rules: JSON.parse(rulesJson || "[]") }));
}

export async function upsertSegment(segment) {
  await (await database()).request()
    .input("id", sql.NVarChar(128), segment.id)
    .input("name", sql.NVarChar(300), segment.name)
    .input("join", sql.NVarChar(3), segment.join)
    .input("rules", sql.NVarChar(sql.MAX), JSON.stringify(segment.rules))
    .query(`MERGE dbo.ContactSegments WITH (HOLDLOCK) AS target
      USING (SELECT @id AS Id) AS source ON target.Id = source.Id
      WHEN MATCHED THEN UPDATE SET Name=@name, JoinMode=@join, RulesJson=@rules, UpdatedAt=SYSUTCDATETIME()
      WHEN NOT MATCHED THEN INSERT (Id, Name, JoinMode, RulesJson) VALUES (@id, @name, @join, @rules);`);
}

